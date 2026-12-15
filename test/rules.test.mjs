#!/usr/bin/env node
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { applySuppressions, buildPolicy } from '../src/policy.mjs'
import { evaluateUnits, measureLength } from '../src/rules.mjs'

const proto = buildPolicy({ profile: 'prototype' })
const app = buildPolicy({ profile: 'app' })

function errorsOf(units, policy) {
  return evaluateUnits(units, policy).filter((f) => f.severity === 'error')
}

// 1. 7 类真实脏交互原型样本在 prototype 档必须全部 error 拦截
const dirtySamples = [
  { text: '中国法定节假日周次日历（已内置 2026 / 2027 年）', role: 'hint', expect: 'FS-C' },
  { text: '点休假日演示：1/1', role: 'button', expect: 'FS-A' },
  { text: '已启用中国法定工作日历', role: 'badge', expect: 'FS-C' },
  { text: '只提醒 · 不拦截指派', role: 'badge', expect: 'FS-B' },
  { text: '计划开始（点击左侧日历切换）', role: 'label', expect: 'FS-A' },
  { text: '负责人（点击切换）', role: 'label', expect: 'FS-A' },
  { text: '点击任意行「负责人」查看跨项目当周负荷', role: 'hint', expect: 'FS-A' },
  { text: '一键试用：', role: 'text', expect: 'FS-A' },
  { text: '规则：已过工作日 ≥ 80% 且进度 ≤ 20% 才触发预警（不乱报警）', role: 'hint', expect: 'FS-B' },
  { text: '快捷处理（无需填延期表单）：', role: 'text', expect: 'FS-B' },
  { text: '仅展示高置信度建议 · 绝不自动改表，点击「采纳」后写入并可撤销', role: 'hint', expect: 'FS-B' },
  { text: '预警依据：周期 12/03 – 12/15 共 9 个中国工作日（已剔除周末/休假 4 天）', role: 'hint', expect: 'FS-D' },
]
for (const s of dirtySamples) {
  const errs = errorsOf([{ text: s.text, role: s.role, source: 'dom' }], proto)
  assert.ok(errs.some((e) => e.rule === s.expect), `漏拦 ${s.expect}: ${s.text}`)
}

// 2. 3 处旧版真误伤必须全部放行（0 error）
assert.equal(errorsOf([{ text: '估算人天（1–10 天）', role: 'label', source: 'dom' }], proto).length, 0)
assert.equal(errorsOf([{ text: '正常（时间 60%）', role: 'text', source: 'dom' }], proto).length, 0)
assert.equal(errorsOf([{ text: '💡 有进度建议（→ 50%）', role: 'button', source: 'dom' }], proto).length, 0)
assert.equal(measureLength('💡 有进度建议（→ 50%）').value, 9.5)
assert.equal(
  errorsOf([{ text: '许 许悦 后端 6.0/5d 已超载 云端看板 3.5d · 另占其他项目 2.5d', role: 'option-card', source: 'dom' }], proto).length,
  0
)

// 3. 单字「点」暗坑：节点 / 重点 / 点数 / 考勤打点 不得触发 FS-A
for (const safe of ['里程碑节点切换查看', '重点客户跟进', '积分点数查看', '考勤打点记录']) {
  const hits = evaluateUnits([{ text: safe, role: 'text', source: 'dom' }], app).filter((f) => f.rule === 'FS-A')
  assert.equal(hits.length, 0, '单字点误伤: ' + safe)
}

// 4. app 档财务 / OCR / 监控 / 英文正当文案必须零 error
const appSafe = [
  { text: '净利润 (1,234,567.89)', role: 'text' },
  { text: '营业收入（单位：万元）', role: 'heading' },
  { text: '合同金额（不含增值税）', role: 'label' },
  { text: '环比变化（同比 +12.3%）', role: 'text' },
  { text: 'OCR 识别结果：高置信度 98.5%', role: 'text' },
  { text: '告警规则：CPU 阈值 ≥ 80%', role: 'text' },
  { text: '本页仅展示近 90 天有权限的合同', role: 'hint' },
  { text: '重点', role: 'badge' },
  { text: '下载示例数据', role: 'button' },
  { text: 'Remark (optional)', role: 'label' },
  { text: 'Format (e.g. 2026-Q4)', role: 'hint' },
  { text: '2026 年第四季度华东区域云端服务合同执行汇总报告', role: 'heading', isEntityTitle: true },
]
for (const s of appSafe) {
  const errs = errorsOf([{ ...s, source: 'dom' }], app)
  assert.equal(errs.length, 0, `app 档误伤: ${s.text} -> ${JSON.stringify(errs)}`)
}

// 5. 英文废话必须检出
assert.ok(errorsOf([{ text: 'Click here to view details', role: 'button', source: 'dom' }], app).some((e) => e.rule === 'FS-A'))
assert.ok(errorsOf([{ text: 'Zero-friction invoice workflow', role: 'hint', source: 'dom' }], app).some((e) => e.rule === 'FS-B'))
assert.ok(errorsOf([{ text: 'This page showcases all contracts', role: 'hint', source: 'dom' }], app).some((e) => e.rule === 'FS-C'))

// 6. prototype 零豁免 vs app 行内豁免校验
const cheated = evaluateUnits([{
  text: '绝不自动改表',
  role: 'hint',
  source: 'dom',
  ignoreHints: [{ kind: 'comment', rule: 'FS-B', reason: '想偷偷绕过' }],
}], proto)
const protoSup = applySuppressions(cheated, proto)
assert.equal(protoSup.active.length, 1, 'prototype 档必须驳回页面内豁免')
assert.equal(protoSup.rejectedExemptions.length, 1)

const appSupOk = applySuppressions(cheated, app)
assert.equal(appSupOk.active.length, 0, 'app 档带合法规则与原因的注释应豁免')
assert.equal(appSupOk.suppressed.length, 1)

const cheatedNoReason = evaluateUnits([{
  text: '绝不自动改表',
  role: 'hint',
  source: 'dom',
  ignoreHints: [{ kind: 'comment', rule: 'FS-B', reason: '' }],
}], app)
assert.equal(applySuppressions(cheatedNoReason, app).active.length, 1, 'app 档缺少原因必须驳回')

// 7. 配置文件 $add / $remove / off 合并测试
const tmpCfg = path.join(os.tmpdir(), 'fluffsweep-cfg-' + process.pid + '.json')
fs.writeFileSync(tmpCfg, JSON.stringify({
  profile: 'app',
  rules: {
    'FS-B': { patterns: { $add: ['自定义项目废话'], $remove: ['零改表'] } },
    'FS-L': 'off',
  },
}))
try {
  const custom = buildPolicy({ profile: 'app', configPath: tmpCfg })
  assert.equal(custom.rules['FS-L'].severity, 'off')
  assert.ok(errorsOf([{ text: '这里有自定义项目废话', role: 'text', source: 'dom' }], custom).some((e) => e.rule === 'FS-B'))
  assert.equal(errorsOf([{ text: '零改表', role: 'text', source: 'dom' }], custom).length, 0)
} finally {
  fs.rmSync(tmpCfg, { force: true })
}

console.log('【测出】纯规则与策略单测全部通过 (rules.test.mjs PASS)')
