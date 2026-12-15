// 纯函数规则引擎（零浏览器依赖，可直接对 TextUnit[] 跑单测）
import { getMessages } from './i18n.mjs'

const EMOJI_RE = /\p{Extended_Pictographic}|\uFE0F|\u200D/gu
const CJK_RE = /[\u3400-\u9FFF\uF900-\uFAFF]/gu

export function cleanText(s) {
  return String(s || '')
    .replace(/[\u200b-\u200d\ufeff]/gu, '')
    .replace(/\s+/gu, ' ')
    .trim()
}

export function isEnglishDominant(text) {
  const noSpace = text.replace(/\s/gu, '')
  const cjk = (noSpace.match(CJK_RE) || []).length
  const latin = (noSpace.match(/[A-Za-z]/g) || []).length
  return latin > 0 && cjk === 0
}

export function measureLength(text) {
  // 剔除空白与 emoji，中文/非 ASCII 算 1，ASCII 算 0.5
  const stripped = text.replace(EMOJI_RE, '').replace(/\s+/gu, '')
  if (isEnglishDominant(text)) {
    return { lang: 'en', value: [...text.replace(EMOJI_RE, '').trim()].length }
  }
  const value = [...stripped].reduce((n, ch) => n + (ch.codePointAt(0) < 128 ? 0.5 : 1), 0)
  return { lang: 'zh', value }
}

function splitSegments(text) {
  return text
    .split(/[·,，;；。\n|]+/u)
    .map((s) => s.trim())
    .filter(Boolean)
}

function extractParentheticals(text) {
  const pairs = [['（', '）'], ['(', ')']]
  const stack = []
  const items = []
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    const open = pairs.find((p) => p[0] === ch)
    if (open) {
      stack.push({ start: i, end: open[1] })
    } else if (stack.at(-1)?.end === ch) {
      const top = stack.pop()
      const inner = text.slice(top.start + 1, i).trim()
      if (inner) items.push(inner)
    }
  }
  return items
}

function compileList(list) {
  return (list || []).map((p) => new RegExp(p, 'iu'))
}

function matchAny(regexes, text) {
  const compact = text.replace(/\s+/gu, '')
  const hits = []
  for (const re of regexes) {
    const m = re.exec(text) ?? re.exec(compact)
    if (m?.[0]) hits.push(m[0])
  }
  return [...new Set(hits)]
}

export function evaluateUnits(units, policy, { lang = 'zh' } = {}) {
  const isProto = policy.profile === 'prototype'
  const rulesCfg = policy.rules
  const msg = getMessages(lang).reasons

  const fsARegex = compileList(rulesCfg['FS-A'].patterns)
  const fsBRegex = compileList([
    ...rulesCfg['FS-B'].patterns,
    ...(isProto ? rulesCfg['FS-B'].prototypeOnlyPatterns || [] : []),
  ])
  const fsCRegex = compileList([
    ...rulesCfg['FS-C'].patterns,
    ...(isProto ? rulesCfg['FS-C'].prototypeOnlyPatterns || [] : []),
  ])
  const fsDWhitelist = compileList(rulesCfg['FS-D'].whitelist)
  const protoBadgeWords = new Set(rulesCfg['FS-C'].prototypeBadgeWords || [])

  const findings = []

  for (const unit of units) {
    const text = cleanText(unit.text)
    if (!text) continue
    if (unit.role === 'raw-quote') continue

    const baseMeta = {
      text,
      role: unit.role,
      source: unit.source || 'dom',
      selector: unit.selector || '',
      ignoreHints: unit.ignoreHints || [],
    }

    const pushFinding = (rule, severity, confidence, reason) => {
      if (severity === 'off') return
      findings.push({ ...baseMeta, rule, severity, confidence, reason })
    }

    // 1. FS-A 操作指引
    if (rulesCfg['FS-A'].severity !== 'off') {
      const hits = []
      for (const seg of splitSegments(text)) {
        hits.push(...matchAny(fsARegex, seg).map((h) => h.replace(/^[（(:：·,，;；\s]+/u, '')))
      }
      if (hits.length) {
        pushFinding('FS-A', rulesCfg['FS-A'].severity, 'high', msg['FS-A']([...new Set(hits)].join(', ')))
      }
    }

    // 2. FS-B 自我担保（整句 + 按 · ， ； 切段双重判定，兼顾跨 · 搭配与复合句）
    if (rulesCfg['FS-B'].severity !== 'off') {
      const hits = [...matchAny(fsBRegex, text)]
      for (const seg of splitSegments(text)) {
        hits.push(...matchAny(fsBRegex, seg))
      }
      if (hits.length) {
        pushFinding('FS-B', rulesCfg['FS-B'].severity, 'high', msg['FS-B']([...new Set(hits)].join(', ')))
      }
    }

    // 3. FS-C 实现自述与原型自白
    if (rulesCfg['FS-C'].severity !== 'off') {
      const hits = []
      for (const seg of splitSegments(text)) {
        hits.push(...matchAny(fsCRegex, seg))
      }
      if (isProto && unit.role === 'badge' && protoBadgeWords.has(text)) {
        hits.push(text)
      }
      if (hits.length) {
        pushFinding('FS-C', rulesCfg['FS-C'].severity, 'high', msg['FS-C']([...new Set(hits)].join(', ')))
      }
    }

    // 4. FS-D 括号语义分类（不再一刀切 ≥5 字）
    const fsDSeverity = isProto ? (rulesCfg['FS-D'].prototypeSeverity || 'error') : rulesCfg['FS-D'].severity
    if (fsDSeverity !== 'off' && !unit.isRealContent && unit.role !== 'table-cell') {
      for (const inner of extractParentheticals(text)) {
        const innerCompact = inner.replace(/\s+/gu, '')
        // 先检查是否命中语义白名单（会计负数/金额/单位/税务/范围/日期/百分比/时间/英文 optional）
        if (fsDWhitelist.some((re) => re.test(inner) || re.test(innerCompact))) continue

        // 若括号内容本身已命中 FS-A/B/C，上面整句已报高置信 error，不再重复叠报
        const innerHasABC =
          matchAny(fsARegex, inner).length > 0 ||
          matchAny(fsBRegex, inner).length > 0 ||
          matchAny(fsCRegex, inner).length > 0
        if (innerHasABC) continue

        const len = measureLength(inner)
        const threshold = len.lang === 'en' ? rulesCfg['FS-D'].minLengthEn : rulesCfg['FS-D'].minLengthZh
        if (len.value >= threshold) {
          pushFinding(
            'FS-D',
            fsDSeverity,
            isProto ? 'high' : 'medium',
            msg['FS-D'](inner)
          )
        }
      }
    }

    // 5. FS-L 微文案字数预算（跳过 option-card / entity-title / real-content / table-cell / alert / footer）
    if (
      rulesCfg['FS-L'].severity !== 'off' &&
      !unit.isRealContent &&
      !unit.isEntityTitle &&
      unit.role !== 'option-card' &&
      unit.role !== 'table-cell' &&
      unit.role !== 'alert' &&
      unit.role !== 'footer' &&
      unit.source === 'dom'
    ) {
      const isShort = ['button', 'tab', 'badge'].includes(unit.role)
      const isLong = ['heading', 'hint'].includes(unit.role)
      if (isShort || isLong) {
        const len = measureLength(text)
        const cfg = rulesCfg['FS-L']
        if (isShort) {
          const warnLimit = len.lang === 'en' ? cfg.shortWarnEn : cfg.shortWarnZh
          const errLimit = len.lang === 'en' ? cfg.shortErrorEn : cfg.shortErrorZh
          if (isProto && len.value > errLimit) {
            pushFinding('FS-L', 'error', 'high', msg['FS-L-short-err'](len.value, errLimit))
          } else if (len.value > warnLimit) {
            pushFinding('FS-L', 'warn', 'medium', msg['FS-L-short-warn'](len.value, warnLimit))
          }
        } else if (isLong) {
          const warnLimit = len.lang === 'en' ? cfg.longWarnEn : cfg.longWarnZh
          const errLimit = len.lang === 'en' ? cfg.longErrorEn : cfg.longErrorZh
          if (isProto && len.value > errLimit) {
            pushFinding('FS-L', 'error', 'high', msg['FS-L-long-err'](len.value, errLimit))
          } else if (len.value > warnLimit) {
            pushFinding('FS-L', 'warn', 'medium', msg['FS-L-long-warn'](len.value, warnLimit))
          }
        }
      }
    }
  }

  return findings
}
