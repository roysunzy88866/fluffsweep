import fs from 'node:fs'

export const RULE_IDS = ['FS-A', 'FS-B', 'FS-C', 'FS-D', 'FS-L']

export const DEFAULT_POLICY = {
  canvases: ['[data-ui-canvas]', 'main', '#root', '#app', 'body'],
  tabs: '[role=tab], .tab, .tab-btn, [data-tab]',
  panels: '[role=tabpanel], .tab-panel, .tab-pane, .tab-content',
  rawQuote: '[data-raw-quote="true"], blockquote[data-raw-quote], .raw-quote',
  entityTitle: '[data-entity-title="true"], .task-name, .task-title, .item-title, td[data-field=title], td[data-field=name], [role=cell][data-field=title]',
  rules: {
    'FS-A': {
      severity: 'error',
      patterns: [
        '(?:点击|點擊|轻点|輕點|单击|單擊|点选|點選|点此|點此|按此).{0,12}(?:查看|切换|切換|展开|展開|试用|試用|体验|體驗|预览|預覽|编辑|編輯|筛选|篩選|选择|選擇)',
        '(?:点击|點擊)(?:切换|切換|查看|展开|展開|试用|試用|此处|此處|这里|這裡|按钮即可|按鈕即可)',
        '可(?:点击|點擊).{0,8}(?:查看|切换|切換|试用|試用|展开|展開|体验|體驗)',
        '(?:鼠标|滑鼠)?(?:悬停|懸停).{0,8}(?:查看|显示|顯示|预览|預覽)',
        '一键试用|一鍵試用',
        '(?:^|[（(:：·,，;；\\s])点.{0,6}(?:演示|切换|切換|查看|试用|試用|体验|體驗)',
        '\\b(?:click|tap|press)\\s+(?:here|any\\s+\\w+|above|below|left|right|the\\s+button)\\s+to\\s+(?:view|see|switch|expand|try|explore|preview|edit|select|filter)\\b',
        '\\bhover\\s+(?:here|over)\\b.{0,24}\\bto\\s+(?:view|see|preview)\\b',
        '\\b(?:click|tap)\\s+to\\s+(?:switch|try|preview|explore|demo|toggle|cycle)\\b',
        '\\btry\\s+one-click\\s+demo\\b',
        '\\bclick\\s+(?:left|top|bottom)\\s+\\w+\\s+to\\s+switch\\b',
      ],
    },
    'FS-B': {
      severity: 'error',
      patterns: [
        '绝不自动|絕不自動',
        '不乱报警|不亂報警|不会误报|不會誤報',
        '只提醒.{0,4}不拦截|只提醒.{0,4}不攔截',
        '无需填.{0,6}(?:表单|表單|原因|理由)',
        '零改表',
        '零侵扰|零侵擾',
        '零学习成本|零學習成本',
        '低噪比对|低噪比對',
        '仅展示.{0,8}建议|僅展示.{0,8}建議',
        '需你确认才落盘|需你確認才落盘',
        '\\bzero-friction\\b',
        '\\bnever\\s+auto-(?:modify|overwrite|change|save|mutate)\\b',
        '\\bno\\s+(?:delay\\s+)?form\\s+required\\b',
        '\\balert\\s+only,?\\s*never\\s+block\\b',
        '\\bno\\s+false\\s+alarms?\\b',
        '\\blow-noise\\s+(?:matching|comparison|alerts?)\\b',
        '\\bhigh-confidence\\s+suggestions?\\s+only\\b',
        '\\bseamless\\s+(?:workflow|experience)\\b',
        '\\beffortless\\s+(?:tracking|scheduling|management)\\b',
      ],
      prototypeOnlyPatterns: [
        '异常兜底|異常兜底',
      ],
    },
    'FS-C': {
      severity: 'error',
      patterns: [
        '(?:本页|此页|此处|以下)(?:用于|用来)?(?:展示|显示|呈现|演示)(?!.{0,8}(?:近|仅|只|过去|最近|有权限|当前|本[月周季度年]))',
        '原型说明|原型說明|设计说明|設計說明|交互说明|交互說明|方案亮点|方案亮點',
        '\\bthis\\s+page\\s+(?:showcases|demonstrates|displays\\s+all|lets\\s+you)\\b',
        '\\bprototype\\s+note\\b',
        '\\bdesign\\s+rationale\\b',
        '\\binteractive\\s+prototype\\b',
      ],
      prototypeOnlyPatterns: [
        '已内置.{0,12}(?:年|规则|模板|日历|节假日)',
        '已启用.{0,10}(?:日历|规则|模式)',
        '重置演示|重点原型|交互原型|演示数据|演示模式|示例数据',
        '阈值\\s*[≥≤><=]',
        '\\bbuilt-in\\s+20\\d\\d(?:/20\\d\\d)?\\s+(?:calendar|holidays?)\\b',
        '\\breset\\s+demo\\b',
        '\\bdemo\\s+(?:mode|data|preset)\\b',
        '\\bsample\\s+data\\b',
        '\\bkey\\s+prototype\\b',
      ],
      prototypeBadgeWords: ['演示', '示例', '原型', '亮点', '重点', 'Demo', 'Sample', 'Prototype', 'Highlight'],
    },
    'FS-D': {
      severity: 'warn',
      prototypeSeverity: 'error',
      minLengthZh: 6,
      minLengthEn: 22,
      whitelist: [
        // 会计负数、金额、货币
        '^[¥$€£+-]?\\d{1,3}(?:,\\d{3})*(?:\\.\\d+)?(?:元|万元|亿元|万|亿|USD|CNY|EUR|HKD)?$',
        '^[¥$€£+-]?\\d+(?:\\.\\d+)?(?:元|万元|亿元|万|亿|USD|CNY|EUR|HKD)?$',
        // 单位与税务口径
        '^(?:单位[：:]?.{1,8}|人民币(?:元|万元|亿元)?|不含税|含税|不含增值税|含增值税|税率\\s*\\d+(?:\\.\\d+)?[%％]|年化|未税)$',
        // 比例、时间占比、同比/环比、状态箭头
        '^(?:(?:同比|环比|较上期|增长|下降|时间|进度|完成|占比)?\\s*[+-]?\\d+(?:\\.\\d+)?[%％])$',
        '^(?:[→↑↓↗↘⇒]|->)\\s*(?:\\d+(?:\\.\\d+)?[%％]|未开始|进行中|已完成|已暂停|已取消|已延期|已交付|待确认)$',
        // 数值范围与计数
        '^\\d+(?:\\.\\d+)?\\s*[–—~～至-]\\s*\\d+(?:\\.\\d+)?(?:天|人天|人|位|名|项|个|条|次|小时|分钟|%|％|元|万元)?$',
        '^(?:共\\s*)?\\d+(?:\\.\\d+)?(?:/\\d+(?:\\.\\d+)?)?(?:d|h|人|位|名|项|个|条|次|件|笔|天|人天|个工作日|工作日)?$',
        // 日期、日期范围、周次、季度、时间、时区
        '^(?:\\d{4}年?)?W(?:0[1-9]|[1-4]\\d|5[0-3])周?$',
        '^(?:\\d{4}[-/.年])?\\d{1,2}[-/.月]\\d{1,2}日?(?:[–—~～至-](?:\\d{4}[-/.年])?\\d{1,2}[-/.月]\\d{1,2}日?)?(?:·\\d+个?工作日)?$',
        '^(?:\\d{4}\\s*)?(?:Q[1-4]|H[12])$',
        '^\\d{1,2}:\\d{2}(?:[–—~～-]\\d{1,2}:\\d{2})?$',
        '^(?:UTC|GMT)[+-]\\d{1,2}(?::\\d{2})?$',
        // 英文常见限定与缩写
        '^(?:optional|required|default|readonly|beta|new|draft|e\\.g\\..{1,24}|[A-Z]{2,6})$',
      ],
    },
    'FS-L': {
      severity: 'warn',
      shortWarnZh: 10,
      shortErrorZh: 14,
      shortWarnEn: 24,
      shortErrorEn: 36,
      longWarnZh: 18,
      longErrorZh: 22,
      longWarnEn: 72,
      longErrorEn: 96,
    },
  },
  allowPhrases: [],
  ignoreSelectors: [],
}

function applyListOp(baseList, op) {
  if (Array.isArray(op)) return [...op]
  if (!op || typeof op !== 'object') return baseList
  let next = Array.isArray(op.$set) ? [...op.$set] : [...baseList]
  if (Array.isArray(op.$remove)) {
    const rm = new Set(op.$remove)
    next = next.filter((item) => !rm.has(item))
  }
  if (Array.isArray(op.$add)) {
    for (const item of op.$add) {
      if (!next.includes(item)) next.push(item)
    }
  }
  return next
}

export function buildPolicy({ profile = 'app', configPath = null } = {}) {
  if (!['prototype', 'app'].includes(profile)) {
    throw Error('无效的 profile: ' + profile + '（仅支持 prototype 或 app）')
  }
  const policy = structuredClone(DEFAULT_POLICY)
  policy.profile = profile

  if (configPath) {
    const raw = JSON.parse(fs.readFileSync(configPath, 'utf8'))
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      throw Error('配置文件必须是 JSON 对象: ' + configPath)
    }
    if (raw.profile && ['prototype', 'app'].includes(raw.profile)) policy.profile = raw.profile
    if (raw.canvases) policy.canvases = applyListOp(policy.canvases, raw.canvases)
    if (typeof raw.tabs === 'string' && raw.tabs.trim()) policy.tabs = raw.tabs
    if (typeof raw.panels === 'string' && raw.panels.trim()) policy.panels = raw.panels
    if (typeof raw.rawQuote === 'string' && raw.rawQuote.trim()) policy.rawQuote = raw.rawQuote
    if (typeof raw.entityTitle === 'string' && raw.entityTitle.trim()) policy.entityTitle = raw.entityTitle
    if (raw.allowPhrases) policy.allowPhrases = applyListOp(policy.allowPhrases, raw.allowPhrases)
    if (raw.ignoreSelectors) policy.ignoreSelectors = applyListOp(policy.ignoreSelectors, raw.ignoreSelectors)
    if (raw.rules && typeof raw.rules === 'object') {
      for (const [id, patch] of Object.entries(raw.rules)) {
        if (!policy.rules[id]) continue
        if (patch === 'off') {
          policy.rules[id].severity = 'off'
          continue
        }
        if (!patch || typeof patch !== 'object') continue
        for (const [key, val] of Object.entries(patch)) {
          if (Array.isArray(policy.rules[id][key])) {
            policy.rules[id][key] = applyListOp(policy.rules[id][key], val)
          } else {
            policy.rules[id][key] = val
          }
        }
      }
    }
  }

  // Validate compiled regexes cannot match empty strings
  for (const id of ['FS-A', 'FS-B', 'FS-C']) {
    const r = policy.rules[id]
    for (const pat of [...(r.patterns || []), ...(r.prototypeOnlyPatterns || [])]) {
      if (new RegExp(pat, 'iu').test('')) throw Error(`规则 ${id} 存在匹配空串的正则: ${pat}`)
    }
  }
  for (const pat of policy.rules['FS-D'].whitelist) {
    if (new RegExp(pat, 'iu').test('')) throw Error(`FS-D 白名单存在匹配空串的正则: ${pat}`)
  }

  return policy
}

export function applySuppressions(findings, policy) {
  const active = []
  const suppressed = []
  const rejectedExemptions = []

  for (const f of findings) {
    if (policy.allowPhrases.some((p) => p && f.text.includes(p))) {
      suppressed.push({ ...f, suppressedBy: 'config:allowPhrases' })
      continue
    }

    const hints = f.ignoreHints || []
    if (!hints.length) {
      active.push(f)
      continue
    }

    // prototype 档默认零豁免：任何页面内豁免注释/属性均不生效，记入审计！
    if (policy.profile === 'prototype') {
      rejectedExemptions.push({
        rule: f.rule,
        text: f.text,
        selector: f.selector,
        hints,
        reason: 'prototype 档默认零豁免，页面内豁免标记不生效',
      })
      active.push(f)
      continue
    }

    // app 档：仅接受带明确规则 ID 和必填原因（>= 4 字）的 <!-- fluffsweep-ignore FS-X: 原因 -->
    const validHint = hints.find((h) => h.kind === 'comment' && h.rule === f.rule && h.reason && [...h.reason].length >= 4)
    if (validHint) {
      suppressed.push({ ...f, suppressedBy: `inline:${validHint.rule}:${validHint.reason}` })
    } else {
      rejectedExemptions.push({
        rule: f.rule,
        text: f.text,
        selector: f.selector,
        hints,
        reason: '行内豁免无效（须使用 <!-- fluffsweep-ignore 规则ID: 不少于4字的原因 -->，禁止通配或无原因）',
      })
      active.push(f)
    }
  }

  return { active, suppressed, rejectedExemptions }
}
