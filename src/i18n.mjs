export function detectLang(flag = 'auto') {
  if (flag === 'en' || flag === 'zh') return flag
  const env = (process.env.LC_ALL || process.env.LC_MESSAGES || process.env.LANG || '').toLowerCase()
  return env.startsWith('zh') ? 'zh' : 'en'
}

const DICT = {
  zh: {
    toolName: 'FluffSweep (界面废话清理大师)',
    usage: [
      'FluffSweep (界面废话清理大师) v1.0.0',
      '',
      '用法:',
      '  fluffsweep check <HTML路径或HTTP(S)URL> [选项]',
      '  fluffsweep <HTML路径或HTTP(S)URL> [选项]',
      '',
      '选项:',
      '  --profile <prototype|app>  检查档位（本地 HTML 默认 prototype，URL 默认 app）',
      '  --lang <auto|zh|en>        输出语言（默认跟随系统语言）',
      '  --config <路径>            可选项目配置文件 JSON（支持 $add/$remove/$set/off）',
      '  --canvas <CSS选择器>       显式指定检查画布',
      '  --wait-for <CSS选择器>     等待某元素可见后再开始扫描',
      '  --json                     输出机器可读 JSON',
      '  -h, --help                 显示帮助',
    ].join('\n'),
    reasons: {
      'FS-A': (hits) => `操作指引旁白 · ${hits}`,
      'FS-B': (hits) => `系统自我担保/安心话术 · ${hits}`,
      'FS-C': (hits) => `实现自述/原型自白 · ${hits}`,
      'FS-D': (inner) => `解释性括号赘注 · （${inner}）`,
      'FS-L-short-err': (v, lim) => `短控件文案严重超长 · ${v} > ${lim}`,
      'FS-L-short-warn': (v, lim) => `短控件文案偏长 · ${v} > ${lim}`,
      'FS-L-long-err': (v, lim) => `标题/提示栏小作文超长 · ${v} > ${lim}`,
      'FS-L-long-warn': (v, lim) => `标题/提示栏文案偏长 · ${v} > ${lim}`,
    },
    blindSpots: [
      '未自动打开 Modal/Drawer 弹窗与 Hover Tooltip',
      '仅检查 1440×960 桌面视口',
    ],
    errorLine: (msg) => `【测出】ERROR ${msg}`,
    headerLine: (r) =>
      `【测出】${r.status} · profile=${r.profile} · ${r.summary.views} 个视图 · ${r.summary.errors} 条阻塞(error) / ${r.summary.warns} 条提醒(warn) · 画布 ${r.canvas}`,
    auditLine: (s) =>
      `  【豁免审计】已豁免 ${s.suppressed} 条 · 已驳回无效豁免 ${s.rejectedExemptions} 条 · 跳过原始引文 ${s.rawQuotesSkipped} 处`,
    coverageLine: (views) => `  【覆盖范围】已验视图: ${views.join(' / ')}`,
    blindSpotLine: (spots) => `  【已知盲区】${spots.join('；')}`,
  },
  en: {
    toolName: 'FluffSweep',
    usage: [
      'FluffSweep v1.0.0 — Rendered UI Fluff & AI Slop Gate',
      '',
      'Usage:',
      '  fluffsweep check <html-path-or-url> [options]',
      '  fluffsweep <html-path-or-url> [options]',
      '',
      'Options:',
      '  --profile <prototype|app>  Rule profile (default: prototype for files, app for URLs)',
      '  --lang <auto|en|zh>        Output language (default: auto)',
      '  --config <path>            Optional JSON config ($add/$remove/$set/off)',
      '  --canvas <css-selector>    Explicit canvas root selector',
      '  --wait-for <css-selector>  Wait until selector is visible before scanning',
      '  --json                     Emit machine-readable JSON',
      '  -h, --help                 Show help',
    ].join('\n'),
    reasons: {
      'FS-A': (hits) => `UI coaching / click instruction · ${hits}`,
      'FS-B': (hits) => `Self-assurance / zero-friction boast · ${hits}`,
      'FS-C': (hits) => `Meta-narration / prototype confession · ${hits}`,
      'FS-D': (inner) => `Verbose explanatory parenthetical · (${inner})`,
      'FS-L-short-err': (v, lim) => `Short control copy far over budget · ${v} > ${lim}`,
      'FS-L-short-warn': (v, lim) => `Short control copy over budget · ${v} > ${lim}`,
      'FS-L-long-err': (v, lim) => `Heading/hint copy far over budget · ${v} > ${lim}`,
      'FS-L-long-warn': (v, lim) => `Heading/hint copy over budget · ${v} > ${lim}`,
    },
    blindSpots: [
      'Modals/drawers and hover-only tooltips are not auto-opened',
      'Desktop viewport only (1440x960)',
    ],
    errorLine: (msg) => `[FluffSweep] ERROR ${msg}`,
    headerLine: (r) =>
      `[FluffSweep] ${r.status} · profile=${r.profile} · ${r.summary.views} view(s) · ${r.summary.errors} error(s) / ${r.summary.warns} warn(s) · canvas ${r.canvas}`,
    auditLine: (s) =>
      `  [Exemption Audit] suppressed=${s.suppressed} · rejected=${s.rejectedExemptions} · rawQuotesSkipped=${s.rawQuotesSkipped}`,
    coverageLine: (views) => `  [Coverage] verified views: ${views.join(' / ')}`,
    blindSpotLine: (spots) => `  [Known Blind Spots] ${spots.join('; ')}`,
  },
}

export function getMessages(lang = 'en') {
  return DICT[lang === 'zh' ? 'zh' : 'en']
}
