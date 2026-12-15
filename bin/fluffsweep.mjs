#!/usr/bin/env node
import fs from 'node:fs'
import path from 'node:path'
import { parseArgs } from 'node:util'
import { collectViews } from '../src/collect.mjs'
import { detectLang, getMessages } from '../src/i18n.mjs'
import { applySuppressions, buildPolicy } from '../src/policy.mjs'
import { buildReport, formatReport } from '../src/report.mjs'
import { evaluateUnits } from '../src/rules.mjs'

function parseCli(argv) {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      profile: { type: 'string' },
      lang: { type: 'string', default: 'auto' },
      config: { type: 'string' },
      canvas: { type: 'string' },
      'wait-for': { type: 'string' },
      json: { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h', default: false },
    },
  })
  const lang = detectLang(values.lang)
  const msg = getMessages(lang)
  if (values.help) {
    console.log(msg.usage)
    process.exit(0)
  }
  const rest = positionals[0] === 'check' ? positionals.slice(1) : positionals
  if (rest.length !== 1 || !rest[0]?.trim()) {
    throw Error((lang === 'zh' ? '请提供唯一的本地 HTML 路径或 HTTP(S) URL。' : 'Provide one local HTML path or HTTP(S) URL.') + '\n\n' + msg.usage)
  }
  const rawTarget = rest[0].trim()
  const isUrl = /^https?:\/\//i.test(rawTarget)
  let target
  if (isUrl) {
    target = new URL(rawTarget).href
  } else {
    if (/^[a-z]+:/i.test(rawTarget)) {
      throw Error(lang === 'zh' ? '仅支持本地 HTML 文件路径或 HTTP(S) URL' : 'Only local HTML files and HTTP(S) URLs are supported')
    }
    if (!fs.existsSync(rawTarget) || !fs.statSync(rawTarget).isFile()) {
      throw Error((lang === 'zh' ? '目标文件不存在: ' : 'Target file not found: ') + rawTarget)
    }
    target = path.resolve(rawTarget)
  }
  const profile = values.profile || (isUrl ? 'app' : 'prototype')
  return {
    target,
    isFile: !isUrl,
    profile,
    lang,
    configPath: values.config ? path.resolve(values.config) : null,
    canvas: values.canvas?.trim() || undefined,
    waitFor: values['wait-for']?.trim() || undefined,
    asJson: Boolean(values.json),
  }
}

const asJson = process.argv.includes('--json')
const fallbackLang = detectLang(
  process.argv.includes('--lang') ? process.argv[process.argv.indexOf('--lang') + 1] : 'auto'
)

try {
  const opts = parseCli(process.argv.slice(2))
  const policy = buildPolicy({ profile: opts.profile, configPath: opts.configPath })
  const collected = await collectViews({
    target: opts.target,
    isFile: opts.isFile,
    policy,
    canvas: opts.canvas,
    waitFor: opts.waitFor,
  })
  const viewResults = collected.views.map((view) => {
    const rawFindings = evaluateUnits(view.units, policy, { lang: opts.lang })
    const { active, suppressed, rejectedExemptions } = applySuppressions(rawFindings, policy)
    return {
      name: view.name,
      canvas: view.canvas,
      rawQuotes: view.rawQuotes,
      active,
      suppressed,
      rejectedExemptions,
    }
  })
  const report = buildReport({
    target: opts.target,
    profile: policy.profile,
    lang: opts.lang,
    collected,
    viewResults,
  })
  process.exitCode = report.exitCode
  console.log(formatReport(report, opts.asJson))
} catch (err) {
  process.exitCode = 2
  const msg = getMessages(fallbackLang)
  const errReport = {
    tool: msg.toolName,
    version: '1.0.0',
    lang: fallbackLang,
    evidence: fallbackLang === 'zh' ? '测出' : 'measured',
    status: 'ERROR',
    exitCode: 2,
    error: err?.message || String(err),
  }
  if (asJson) console.log(JSON.stringify(errReport, null, 2))
  else console.error(formatReport(errReport, false))
}
