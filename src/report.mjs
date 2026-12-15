import { getMessages } from './i18n.mjs'
import { RULE_IDS } from './policy.mjs'

export function buildReport({ target, profile, lang = 'zh', collected, viewResults }) {
  let errorCount = 0
  let warnCount = 0
  const allSuppressed = []
  const allRejected = []
  const allRawQuotes = []

  const tabs = viewResults.map((vr) => {
    const errors = vr.active.filter((f) => f.severity === 'error')
    const warns = vr.active.filter((f) => f.severity === 'warn')
    errorCount += errors.length
    warnCount += warns.length
    allSuppressed.push(...vr.suppressed)
    allRejected.push(...vr.rejectedExemptions)
    allRawQuotes.push(...(vr.rawQuotes || []))
    return {
      name: vr.name,
      canvas: vr.canvas,
      errors: errors.length,
      warns: warns.length,
      findings: vr.active,
    }
  })

  const exitCode = errorCount > 0 ? 1 : 0
  const status = exitCode === 0 ? 'PASS' : 'FAIL'

  const msg = getMessages(lang)
  return {
    tool: msg.toolName,
    version: '1.0.0',
    lang,
    evidence: lang === 'zh' ? '测出' : 'measured',
    status,
    exitCode,
    profile,
    target,
    canvas: collected.canvas,
    chromium: collected.chromium,
    headless: true,
    summary: {
      views: tabs.length,
      errors: errorCount,
      warns: warnCount,
      suppressed: allSuppressed.length,
      rejectedExemptions: allRejected.length,
      rawQuotesSkipped: allRawQuotes.length,
    },
    coverage: {
      ...collected.coverage,
      blindSpots: msg.blindSpots,
    },
    exemptionAudit: {
      suppressed: allSuppressed.map(({ rule, text, suppressedBy, selector }) => ({ rule, text, suppressedBy, selector })),
      rejected: allRejected,
      rawQuotes: allRawQuotes,
    },
    tabs,
  }
}

export function formatReport(report, asJson = false) {
  if (asJson) return JSON.stringify(report, null, 2)
  const msg = getMessages(report.lang || 'zh')
  if (report.status === 'ERROR') return msg.errorLine(report.error)

  const lines = []
  const s = report.summary
  lines.push(msg.headerLine(report))
  for (const tab of report.tabs) {
    lines.push(`  [${tab.name}] ${tab.errors} error / ${tab.warns} warn`)
    for (const id of RULE_IDS) {
      const rows = tab.findings.filter((f) => f.rule === id)
      if (!rows.length) continue
      lines.push(`    ${id}`)
      for (const f of rows) {
        const tag = f.severity === 'error' ? 'ERROR' : 'WARN'
        lines.push(`      [${tag}|${f.role}|${f.source}] "${f.text}" ${f.reason}  (${f.selector})`)
      }
    }
  }
  if (s.suppressed || s.rejectedExemptions || s.rawQuotesSkipped) {
    lines.push(msg.auditLine(s))
  }
  lines.push(msg.coverageLine(report.coverage.verifiedViews))
  lines.push(msg.blindSpotLine(report.coverage.blindSpots))
  return lines.join('\n')
}
