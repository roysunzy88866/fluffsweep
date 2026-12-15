// 浏览器端页面文本与结构角色抽取函数（在 page.evaluate 中执行，必须是自包含纯函数）

export function extractSnapshotInPage({ canvas, policy }) {
  const clean = (s) => String(s || '').replace(/[\u200b-\u200d\ufeff]/gu, '').replace(/\s+/gu, ' ').trim()

  const isSrOnly = (el) => {
    const cs = getComputedStyle(el)
    if (cs.clip === 'rect(0px, 0px, 0px, 0px)' || cs.clipPath === 'inset(50%)') return true
    const rect = el.getBoundingClientRect()
    if (rect.width <= 1 && rect.height <= 1 && cs.overflow === 'hidden') return true
    return false
  }

  const visible = (el) => {
    if (!el || el.nodeType !== 1) return false
    if (!el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false
    if (isSrOnly(el)) return false
    return true
  }

  // 校验选择器合法性
  for (const sel of [policy.tabs, policy.panels, policy.rawQuote, policy.entityTitle, ...policy.canvases]) {
    if (!sel?.trim()) throw Error('规则缺少 CSS 选择器')
    document.querySelector(sel)
  }

  // 1. 识别所有可见页签（支持 button[role=tab]、.tab、.tab-btn、[data-tab]）
  const seenTabs = new Map()
  const tabs = []
  document.querySelectorAll(policy.tabs).forEach((el, index) => {
    if (!visible(el) || el.matches(policy.panels)) return
    const ancestor = el.parentElement?.closest(policy.tabs)
    if (ancestor && !ancestor.matches(policy.panels)) return
    const href = el.tagName === 'A' ? (el.getAttribute('href') || '').trim() : ''
    const isExternalNav = Boolean(href && !href.startsWith('#') && !href.startsWith('javascript:'))
    const label = clean(el.innerText || el.getAttribute('aria-label') || el.id || 'Tab ' + (index + 1))
    const ref = el.getAttribute('aria-controls')
    const key = el.id || ref || el.dataset.tab || label
    const ordinal = (seenTabs.get(key) ?? 0) + 1
    seenTabs.set(key, ordinal)
    const aria = el.getAttribute('aria-selected') ?? el.getAttribute('aria-pressed')
    const selected = aria !== null
      ? aria === 'true'
      : el.matches('.active,.is-active,.selected,.is-selected,[data-state=active],[aria-current=true]') || null
    const panel = ref && document.getElementById(ref)
    const nested = Boolean(el.parentElement?.closest(policy.panels))
    tabs.push({
      key: key + ':' + ordinal,
      index,
      label,
      selected,
      nested,
      isExternalNav,
      panelVisible: !ref || (Boolean(panel) && visible(panel)),
    })
  })

  // 2. 定位画布根节点
  const selector = canvas ?? policy.canvases.find((s) => [...document.querySelectorAll(s)].some(visible))
  const roots = [...document.querySelectorAll(selector)].filter(visible)
  if (!roots.length) throw Error('未找到可见画布 ' + selector)

  const describe = (el) => {
    const parts = []
    for (let n = el; n && parts.length < 3; n = n.parentElement) {
      if (n.id) { parts.unshift('#' + CSS.escape(n.id)); break }
      let part = n.localName + (n.classList.length ? '.' + CSS.escape(n.classList[0]) : '')
      if (n.parentElement?.querySelectorAll(':scope > ' + part).length > 1) {
        part += ':nth-child(' + ([...n.parentElement.children].indexOf(n) + 1) + ')'
      }
      parts.unshift(part)
      if (n.matches(selector)) break
    }
    return parts.join(' > ')
  }

  // 解析元素前相邻的 HTML 豁免注释（<!-- fluffsweep-ignore FS-B: 原因 -->）以及节点属性豁免标记
  const collectIgnoreHints = (el) => {
    const hints = []
    for (let prev = el.previousSibling; prev; prev = prev.previousSibling) {
      if (prev.nodeType === Node.TEXT_NODE && !prev.data.trim()) continue
      if (prev.nodeType === Node.COMMENT_NODE) {
        const raw = prev.data.trim()
        const m = /^fluffsweep-ignore\s+([A-Z*-]+)(?:\s*[:：]\s*(.*))?$/i.exec(raw)
        if (m) hints.push({ kind: 'comment', rule: m[1].toUpperCase(), reason: (m[2] || '').trim(), raw })
        continue
      }
      break
    }
    for (const attr of ['data-fluff-ignore', 'data-copy-allow']) {
      const val = el.getAttribute(attr)
      if (val !== null) hints.push({ kind: 'attr', attr, raw: val })
    }
    return hints
  }

  const ALERT_SEL = '[role=alert], .ant-alert, .ant-alert-description, .ant-form-item-explain, .el-alert, .el-alert__description, .el-form-item__error'
  const FORM_LABEL_SEL = 'label, .ant-form-item-label, .el-form-item__label, [class*="field-label"]'
  const BADGE_SEL = 'mark, [data-badge], .tag-mini, .badge, .pill, .chip'
  const BADGE_CLASS_RE = /(^|[-_])(badge|tag|pill|chip|capsule|flag)($|[-_])/iu
  const HINT_SEL = '[role=status], [role=note], figcaption, small, .rule-bar'
  const HINT_CLASS_RE = /(^|[-_])(sub|subtitle|subheading|hint|tip|tips|rule|rules|explain|callout|banner)([-_](bar|text|line|strip))?($|--|__)/iu

  const isCompoundButton = (el) => {
    if (!el.matches('button, [role=button], [role=option]')) return false
    if (el.matches('[role=option]')) return true
    const childBlocks = [...el.querySelectorAll('div, p, li, section, article')].filter(visible)
    if (childBlocks.length >= 2) return true
    const visibleChildren = [...el.children].filter((c) => visible(c) && !c.matches('svg, img, i'))
    if (visibleChildren.length >= 3) {
      const hasBlockRow = visibleChildren.some((c) => ['block', 'flex', 'grid'].includes(getComputedStyle(c).display))
      if (hasBlockRow) return true
    }
    return false
  }

  const classifyRole = (el) => {
    if (el.matches(policy.rawQuote)) return 'raw-quote'
    if (el.matches('footer, [role=contentinfo]')) return 'footer'
    if (el.matches(ALERT_SEL)) return 'alert'
    if (el.matches(policy.tabs) && !el.matches(policy.panels)) return 'tab'
    if (el.matches('button, input[type=button], input[type=submit], input[type=reset], [role=button], [role=option]')) {
      return isCompoundButton(el) ? 'option-card' : 'button'
    }
    if (el.matches('h1, h2, h3, h4, h5, h6, [role=heading]')) return 'heading'
    if (el.matches(FORM_LABEL_SEL) || el.matches('th')) return 'label'
    const isBadge = !el.matches(FORM_LABEL_SEL) && (
      el.matches(BADGE_SEL) ||
      [...el.classList].some((c) => BADGE_CLASS_RE.test(c))
    )
    if (isBadge && !el.matches(policy.panels)) return 'badge'
    if (el.matches(HINT_SEL) || [...el.classList].some((c) => HINT_CLASS_RE.test(c))) return 'hint'
    if (el.matches('td, [role=cell]')) return 'table-cell'
    return 'text'
  }

  const WHOLE_CONTROL_ROLES = new Set(['button', 'option-card', 'tab', 'badge'])
  const units = []
  const rawQuotes = []
  const ignoreSelectors = (policy.ignoreSelectors || []).filter(Boolean)

  const getWholeText = (el) => {
    if (el.matches('input[type=button], input[type=submit], input[type=reset]')) return clean(el.value)
    let buf = ''
    const walkText = (node) => {
      if (node.nodeType === Node.TEXT_NODE) { buf += node.data; return }
      if (node.nodeType !== Node.ELEMENT_NODE) return
      if (node.matches('script,style,noscript,template,svg') || !visible(node)) return
      for (const ch of node.childNodes) walkText(ch)
      const disp = getComputedStyle(node).display
      if (!['inline', 'contents'].includes(disp)) buf += ' '
    }
    walkText(el)
    return clean(buf)
  }

  const pushUnit = ({ text, role, source, el, isRealContent, isEntityTitle, ignoreHints }) => {
    const cleaned = clean(text)
    if (!cleaned) return
    units.push({
      text: cleaned,
      role,
      source,
      selector: describe(el),
      isRealContent: Boolean(isRealContent),
      isEntityTitle: Boolean(isEntityTitle),
      ignoreHints: ignoreHints || [],
    })
  }

  // 补采属性与伪元素（placeholder / title / ::before / ::after）
  const collectExtraSources = (el, inheritedHints, isRealContent, isEntityTitle) => {
    if (el.matches('input:not([type=hidden]):not([type=button]):not([type=submit]):not([type=reset]), textarea')) {
      const ph = clean(el.getAttribute('placeholder'))
      if (ph && !el.value) {
        pushUnit({ text: ph, role: 'placeholder', source: 'attr:placeholder', el, isRealContent, isEntityTitle, ignoreHints: inheritedHints })
      }
    }
    const titleAttr = clean(el.getAttribute('title'))
    if (titleAttr && titleAttr !== clean(el.innerText)) {
      pushUnit({ text: titleAttr, role: 'hint', source: 'attr:title', el, isRealContent, isEntityTitle, ignoreHints: inheritedHints })
    }
    for (const pseudo of ['::before', '::after']) {
      const rawContent = getComputedStyle(el, pseudo).content
      if (!rawContent || rawContent === 'none' || rawContent === 'normal') continue
      const m = /^["'](.*)["']$/.exec(rawContent)
      if (!m) continue
      const txt = clean(m[1].replace(/\\"/g, '"').replace(/\\'/g, "'"))
      // 忽略单字符装饰符号/箭头/图标字体
      if ([...txt].length >= 2 && /[\u4e00-\u9fffA-Za-z]/.test(txt)) {
        pushUnit({ text: txt, role: 'hint', source: 'css:' + pseudo, el, isRealContent, isEntityTitle, ignoreHints: inheritedHints })
      }
    }
  }

  function flushLine(line) {
    const txt = clean(line.value)
    if (txt) {
      pushUnit({
        text: txt,
        role: line.role,
        source: 'dom',
        el: line.el,
        isRealContent: line.isRealContent,
        isEntityTitle: line.isEntityTitle,
        ignoreHints: line.ignoreHints,
      })
    }
    line.value = ''
  }

  function walk(el, parentLine, inheritedHints = []) {
    if (el.matches('script,style,noscript,template,svg')) return
    if (ignoreSelectors.some((s) => el.matches(s))) return
    const display = getComputedStyle(el).display
    if (display !== 'contents' && !visible(el)) return

    if (el.matches(policy.rawQuote)) {
      rawQuotes.push({ text: clean(el.innerText), selector: describe(el) })
      return
    }

    const ownHints = collectIgnoreHints(el)
    const hints = ownHints.length ? [...inheritedHints, ...ownHints] : inheritedHints
    const isRealContent = Boolean(el.closest('[data-real-content="true"]'))
    const isEntityTitle = Boolean(el.closest(policy.entityTitle))
    const role = classifyRole(el)

    collectExtraSources(el, hints, isRealContent, isEntityTitle)

    // 完整控件原子化抽取（解决 <button><span>点击此处</span><span>查看详情</span></button> 拆裂问题）
    if (WHOLE_CONTROL_ROLES.has(role)) {
      if (parentLine) flushLine(parentLine)
      const whole = getWholeText(el)
      if (whole) {
        pushUnit({ text: whole, role, source: 'dom', el, isRealContent, isEntityTitle, ignoreHints: hints })
      }
      return
    }

    const isBlock = !['inline', 'contents'].includes(display)
    const independent = !parentLine || isBlock || role !== 'text'
    const line = independent
      ? { el, role, value: '', isRealContent, isEntityTitle, ignoreHints: hints }
      : parentLine
    if (independent && parentLine) flushLine(parentLine)

    for (const node of el.childNodes) {
      if (node.nodeType === Node.TEXT_NODE) {
        line.value += node.data
      } else if (node.nodeType === Node.ELEMENT_NODE) {
        if (node.localName === 'br') {
          flushLine(line)
        } else {
          walk(node, line, hints)
        }
      }
    }
    if (independent) flushLine(line)
  }

  for (const root of roots) {
    if (!roots.some((other) => other !== root && other.contains(root))) {
      walk(root, null, [])
    }
  }

  if (!roots.some((root) => clean(root.innerText)) && !units.length) {
    throw Error('画布无可见文案 ' + selector)
  }

  return { selector, tabs, units, rawQuotes }
}
