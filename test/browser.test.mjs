#!/usr/bin/env node
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { once } from 'node:events'
import http from 'node:http'
import path from 'node:path'

const root = path.dirname(import.meta.dirname)

async function run(expectedCode, ...args) {
  const { code, stdout, stderr } = await new Promise((resolve) =>
    execFile(
      process.execPath,
      ['bin/fluffsweep.mjs', 'check', ...args, '--json'],
      { cwd: root, timeout: 30000 },
      (error, stdout, stderr) => resolve({ code: error ? error.code : 0, stdout, stderr })
    )
  )
  assert.equal(code, expectedCode, args.join(' ') + '\nSTDERR:\n' + stderr + '\nSTDOUT:\n' + stdout.slice(0, 1200))
  const report = JSON.parse(stdout)
  assert.equal(report.exitCode, code)
  return report
}

// 1. 脏原型：双页签全扫、<span> 拆裂按钮只报一次、prototype 档驳回偷加的行内豁免
const dirty = await run(1, 'test/fixtures/prototype-dirty.html')
assert.equal(dirty.profile, 'prototype')
assert.equal(dirty.summary.views, 2)
assert.ok(dirty.summary.rejectedExemptions >= 1, 'prototype 档必须驳回页面内豁免')
const [tab1, tab2] = dirty.tabs
assert.ok(tab1.findings.some((f) => f.rule === 'FS-C' && f.text.includes('本页展示')))
assert.ok(tab1.findings.some((f) => f.rule === 'FS-C' && f.text === '演示'))
assert.ok(tab1.findings.some((f) => f.rule === 'FS-A' && f.text.includes('点击左侧菜单切换')))
assert.ok(tab1.findings.some((f) => f.rule === 'FS-B' && f.text.includes('绝不自动改表')))
assert.ok(tab1.findings.some((f) => f.rule === 'FS-D' && f.text.includes('已自动跳过周末')))
const splitBtnFindings = tab2.findings.filter((f) => f.text === '点击此处查看详情' && f.rule === 'FS-A')
assert.equal(splitBtnFindings.length, 1, '拆成两个 span 的按钮必须合并只报一次')
console.log('【测出】脏原型 exit=1，双页签命中，拆分按钮合并只报 1 次，偷加豁免已驳回')

// 2. 干净原型：零 error、零 warn（验证选人卡片、范围括号、百分比、emoji 胶囊）
const clean = await run(0, 'test/fixtures/prototype-clean.html')
assert.equal(clean.summary.views, 2)
assert.equal(clean.summary.errors, 0)
assert.equal(clean.summary.warns, 0)
assert.equal(clean.summary.rawQuotesSkipped, 1)
console.log('【测出】干净原型 exit=0，0 error / 0 warn（含选人卡片与 emoji 胶囊）')

// 3. 财务报表与 AI 报销应用（app 档）：会计负数/单位/税务/OCR/阈值/合法行内豁免全过
const fin = await run(0, 'test/fixtures/finance-report.html', '--profile', 'app')
assert.equal(fin.summary.errors, 0)
assert.equal(fin.summary.suppressed, 1, 'app 档带原因的行内豁免应生效并记入审计')
console.log('【测出】财务与报销 app 档 exit=0，0 误报，行内豁免审计记录 1 条')

// 4. AntD / Element 表单与告警 + footer（app 档）：0 误报
const antd = await run(0, 'test/fixtures/antd-element-form.html', '--profile', 'app')
assert.equal(antd.summary.errors, 0)
assert.equal(antd.summary.warns, 0)
console.log('【测出】AntD / Element 表单、告警与页脚 exit=0，0 误报')

// 5. 英文与边缘来源（::before、placeholder、.sr-only）
const edge = await run(1, 'test/fixtures/shadcn-en-edge.html', '--profile', 'app')
const edgeFindings = edge.tabs[0].findings
assert.ok(edgeFindings.some((f) => f.source === 'css:::before' && f.rule === 'FS-A'), '必须抓到 CSS ::before 里的操作指引')
assert.ok(edgeFindings.some((f) => f.source === 'attr:placeholder' && f.rule === 'FS-A'), '必须抓到 placeholder 里的操作指引')
assert.ok(edgeFindings.every((f) => !f.text.includes('sr-only') && !f.text.includes('隐藏无障碍')), '.sr-only 不得被误检')
assert.ok(edgeFindings.every((f) => !f.text.includes('optional') && !f.text.includes('2026-Q4')), '英文正当提示不得误检')
console.log('【测出】CSS ::before / placeholder 检出，.sr-only 与英文正当文案零误报')

// 6. 坏页签与缺失文件必须返回 EXIT 2（绝不出假绿灯）
await run(2, 'test/fixtures/does-not-exist.html')
const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
  res.end('<button role="tab" aria-selected="false">坏页签</button><main>正常</main>')
})
server.listen(0, '127.0.0.1')
await once(server, 'listening')
try {
  await run(2, `http://127.0.0.1:${server.address().port}`)
} finally {
  server.close()
  await once(server, 'close')
}
console.log('【测出】坏页签与缺失文件均返回 exit=2，无假绿灯')

// 7. 开源中英 Before / After 案例页全量验证（含 --lang en / --lang zh 输出）
const zhBefore = await run(1, 'examples/before-after/zh-before.html', '--lang', 'zh')
assert.ok(zhBefore.summary.errors >= 20 && zhBefore.lang === 'zh')
const zhAfter = await run(0, 'examples/before-after/zh-after.html', '--lang', 'zh')
assert.equal(zhAfter.summary.errors, 0)
assert.equal(zhAfter.summary.warns, 0)

const enBefore = await run(1, 'examples/before-after/en-before.html', '--lang', 'en')
assert.ok(enBefore.summary.errors >= 15 && enBefore.lang === 'en')
const enAfter = await run(0, 'examples/before-after/en-after.html', '--lang', 'en')
assert.equal(enAfter.summary.errors, 0)
assert.equal(enAfter.summary.warns, 0)
console.log(`【测出】开源中英案例验证通过：zh(${zhBefore.summary.errors}→0), en(${enBefore.summary.errors}→0)`)
console.log('【测出】ALL BROWSER TESTS PASS')
