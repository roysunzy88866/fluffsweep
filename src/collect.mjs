import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { once } from 'node:events'
import { homedir } from 'node:os'
import { createRequire } from 'node:module'
import { extractSnapshotInPage } from './extract.mjs'

const require = createRequire(import.meta.url)

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
}

export function resolvePlaywright() {
  const home = homedir()
  const searchDirs = [
    process.cwd(),
    path.dirname(import.meta.dirname),
    home + '/.npm-global/lib/node_modules',
    home + '/.cache/codex-runtimes/codex-primary-runtime/dependencies/node',
  ]
  const npxCache = home + '/.npm/_npx'
  if (fs.existsSync(npxCache)) {
    for (const entry of fs.readdirSync(npxCache)) searchDirs.push(path.join(npxCache, entry))
  }

  const explicitExe = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
  let fallbackMod = null
  for (const dir of searchDirs) {
    try {
      const mod = require.resolve('playwright', { paths: [dir] })
      if (!fallbackMod) fallbackMod = mod
      if (explicitExe && fs.existsSync(explicitExe)) return { mod, executablePath: explicitExe }
      const core = path.dirname(createRequire(mod).resolve('playwright-core'))
      const { browsers } = JSON.parse(fs.readFileSync(path.join(core, 'browsers.json'), 'utf8'))
      const rev = browsers.find((b) => b.name === 'chromium-headless-shell')?.revision
      if (rev) {
        for (const base of ['/.cache/ms-playwright', '/Library/Caches/ms-playwright']) {
          const folder = home + base + '/chromium_headless_shell-' + rev
          if (!fs.existsSync(folder)) continue
          for (const name of fs.readdirSync(folder)) {
            const shell = path.join(folder, name, 'chrome-headless-shell')
            if (fs.existsSync(shell)) return { mod, executablePath: shell }
          }
        }
      }
    } catch { /* 继续查找下一个目录 */ }
  }
  if (fallbackMod) return { mod: fallbackMod, executablePath: undefined }
  throw Error('未找到可用的 Playwright，请安装 playwright 或设置 PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH')
}

async function startTempFileServer(filePath) {
  const abs = path.resolve(filePath)
  const dir = path.dirname(abs)
  const entryName = path.basename(abs)
  const server = http.createServer((req, res) => {
    const reqUrl = new URL(req.url || '/', 'http://127.0.0.1')
    const rel = decodeURIComponent(reqUrl.pathname).replace(/^\/+/, '') || entryName
    const target = path.resolve(dir, rel)
    if (!target.startsWith(dir + path.sep) && target !== dir) {
      res.writeHead(403).end('Forbidden')
      return
    }
    if (!fs.existsSync(target) || !fs.statSync(target).isFile()) {
      res.writeHead(404).end('Not found')
      return
    }
    const ext = path.extname(target).toLowerCase()
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' })
    fs.createReadStream(target).pipe(res)
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const port = server.address().port
  return {
    url: `http://127.0.0.1:${port}/${encodeURIComponent(entryName)}`,
    close: async () => { server.close(); await once(server, 'close') },
  }
}

async function waitPageStable(page, waitForSelector) {
  if (waitForSelector) {
    await page.waitForSelector(waitForSelector, { state: 'visible', timeout: 8000 })
  }
  await page.evaluate(() => new Promise((resolve, reject) => {
    let idle
    const finish = (err) => {
      clearTimeout(idle)
      clearTimeout(deadline)
      observer.disconnect()
      err ? reject(err) : resolve()
    }
    const reset = () => {
      clearTimeout(idle)
      idle = setTimeout(() => {
        const busy = [...document.querySelectorAll('[aria-busy=true], .ant-skeleton, .el-skeleton, .ant-spin-spinning')]
          .some((el) => el.checkVisibility())
        if (busy) reset()
        else finish()
      }, 250)
    }
    const observer = new MutationObserver(reset)
    const deadline = setTimeout(() => finish(Error('页面未在 5 秒内稳定')), 5000)
    observer.observe(document.body, {
      subtree: true, childList: true, characterData: true,
      attributes: true, attributeFilter: ['class', 'hidden', 'aria-selected', 'aria-busy', 'style'],
    })
    reset()
  }))
}

export async function collectViews({ target, isFile, policy, canvas, waitFor }) {
  const tempServer = isFile ? await startTempFileServer(target) : null
  const url = tempServer ? tempServer.url : target
  const { mod, executablePath } = resolvePlaywright()
  const pw = require(mod)
  const browser = await pw.chromium.launch({
    headless: true,
    ...(executablePath ? { executablePath } : {}),
  })

  try {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 960 },
      reducedMotion: 'reduce',
    })
    const page = await context.newPage()
    page.setDefaultTimeout(5000)

    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('response', (res) => {
      if (res.request().isNavigationRequest() && res.status() >= 400) {
        errors.push(`HTTP ${res.status()} ${res.url()}`)
      }
    })
    // 安全隔离：拦截非 GET/HEAD 写请求，避免误改测试后端数据
    await page.route('**/*', (route) => {
      const method = route.request().method()
      if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
        return route.fulfill({ status: 409, body: 'Blocked mutation by FluffSweep' })
      }
      return route.continue()
    })

    const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 15000 })
    if (!response?.ok()) throw Error(`目标不可达 ${response?.status() ?? ''} ${url}`)

    const readSnap = async () => {
      await waitPageStable(page, waitFor)
      if (errors.length) throw Error(errors.join(' / '))
      const isHtml = await page.evaluate(() =>
        document.contentType === 'text/html' || document.contentType === 'application/xhtml+xml'
      )
      if (!isHtml) throw Error('目标不是 HTML 页面: ' + page.url())
      return page.evaluate(extractSnapshotInPage, { canvas, policy })
    }

    let current = await readSnap()
    const initial = current
    const views = []
    const skippedNavTabs = []

    const fingerprint = (snap) => JSON.stringify(snap.units.map(({ selector, ...rest }) => rest))
    const initialFp = fingerprint(initial)
    let coveredInitial = false

    const pending = [...initial.tabs].sort((a, b) => Number(b.nested) - Number(a.nested))
    const known = new Set(pending.map((t) => t.key))

    for (let i = 0; i < pending.length; i++) {
      if (pending.length > 2 * initial.tabs.length + 100) {
        throw Error('动态页签数量异常，未能遍历完毕')
      }
      const wanted = pending[i]
      if (wanted.isExternalNav) {
        skippedNavTabs.push(wanted.label)
        continue
      }
      const tab = current.tabs.find((t) => t.key === wanted.key)
      if (!tab) throw Error('页签已丢失: ' + wanted.label)

      const beforeFp = fingerprint(current)
      await page.locator('css=' + policy.tabs).nth(tab.index).click()

      const start = Date.now()
      let after, afterFp, activated
      do {
        current = await readSnap()
        after = current.tabs.find((t) => t.key === tab.key)
        afterFp = fingerprint(current)
        activated = Boolean(
          after?.panelVisible &&
          after.selected !== false &&
          (tab.selected || !tab.panelVisible || afterFp !== beforeFp || (after.selected === null && Date.now() - start >= 1000))
        )
      } while (!activated && Date.now() - start < 5000)

      if (!activated) throw Error('未能激活页签或验证面板更新: ' + tab.label)

      if (after.selected === null && tab.panelVisible && beforeFp === afterFp && current.tabs.length > 1) {
        if (wanted.retried || i + 1 >= pending.length) throw Error('无法验证页签切换: ' + tab.label)
        pending.push({ ...tab, retried: true })
        continue
      }

      if (afterFp === initialFp) coveredInitial = true
      views.push({ name: tab.label, canvas: current.selector, units: current.units, rawQuotes: current.rawQuotes })

      const nested = current.tabs.filter((t) => !known.has(t.key))
      for (const nt of nested) known.add(nt.key)
      pending.splice(i + 1, 0, ...nested)
    }

    if (!coveredInitial) {
      views.unshift({ name: '初始画布', canvas: initial.selector, units: initial.units, rawQuotes: initial.rawQuotes })
    }

    return {
      url,
      chromium: browser.version(),
      canvas: views[0].canvas,
      views,
      coverage: {
        verifiedViews: views.map((v) => v.name),
        skippedExternalNavTabs: skippedNavTabs,
        blindSpots: [
          '未自动打开 Modal/Drawer 弹窗与 Hover Tooltip',
          '仅检查 1440×960 桌面视口',
        ],
      },
    }
  } finally {
    await browser.close()
    if (tempServer) await tempServer.close()
  }
}
