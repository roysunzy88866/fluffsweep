---
name: 界面废话清理大师
description: >
  FluffSweep (界面废话清理大师) — Rendered UI fluff & AI slop cleaner/gate.
  Renders local HTML prototypes or HTTP(S) web previews in headless Chromium, clicks through every tab,
  detects UI coaching (FS-A), self-assurance boasts (FS-B), meta-narration (FS-C), verbose parentheticals (FS-D),
  and over-budget microcopy (FS-L), then presents a clear cleanup list for user confirmation before deleting.
  Triggers: 界面废话清理大师, FluffSweep, 界面废话清理, 清界面废话, 检查交互稿废话, clean UI fluff, check UI copy.
license: MIT
---

# FluffSweep · 界面废话清理大师

> **Core Principle / 核心原则**
> **能用交互和视觉表达的，就不要用备注的文案表达。**
> **If interaction and visual hierarchy can say it, delete the caption.**
> *(Guardrail / 护栏：不可逆后果、金额/税务合规约束与非显性业务规则必须保留极短直白文字，绝不为了减字而换成让人猜的纯图标。Never replace critical irreversible warnings, financial/legal rules, or non-obvious constraints with cryptic icon-only controls.)*

## Default Workflow (Diagnose → Confirm → Clean → Re-verify)

This skill focuses on **transparent UI cleanup**:

1. **Scan the rendered UI** (read-only; the CLI never mutates files):
   ```bash
   # Local interactive HTML prototype (defaults to --profile prototype, zero exemptions)
   node <skill-dir>/bin/fluffsweep.mjs check ./prototype.html

   # Live local web app preview (defaults to --profile app, low false positives)
   node <skill-dir>/bin/fluffsweep.mjs check http://127.0.0.1:5173

   # Optional: --lang en|zh|auto  --config ./fluffsweep.config.json
   ```
2. **Present a crisp cleanup plan & wait for user confirmation**:
   - Group findings by view/tab and rule (`FS-A`–`FS-L`).
   - For each item, state: **what to delete** + **how to replace it with interaction/visuals if needed** (e.g. drop `（点击切换）` → add subtle `▾` caret + hover background; drop essay lag banner → clean progress bar).
   - **Ask the user once to confirm before editing files**, unless the user already explicitly instructed "scan and clean directly".
3. **Clean & re-verify to `EXIT 0`**:
   - Apply approved edits without altering data or real functionality.
   - Re-run `fluffsweep check` and paste the actual `EXIT 0 (PASS)` output.

## Exit Codes

- `0` (`PASS`) — All verified views have 0 blocking `error` findings
- `1` (`FAIL`) — Blocking UI fluff detected
- `2` (`ERROR`) — Unreachable URL, JS error, empty canvas, or unverified tab (never treat as pass)

## Rules Summary

| ID | Category | Typical Fluff | Clean Replacement |
|---|---|---|---|
| **FS-A** | UI Coaching / 操作指引 | `点击左侧切换`、`Click here to view`、`一键试用` | Delete; rely on hover state, cursor, `▾` caret |
| **FS-B** | Self-Assurance / 自我担保 | `绝不自动改表`、`不乱报警`、`Zero-friction` | Delete; let calm color & Undo speak |
| **FS-C** | Meta-Narration / 实现自述 | `本页展示…`、`演示` 胶囊、`Built-in 2026 calendar` | Delete; keep only real filters (`近 90 天`) |
| **FS-D** | Verbose Parentheticals / 括号赘注 | `（已剔除周末和休假 3 天）` | Delete; numbers, units, `(optional)`, `(→ 50%)` pass |
| **FS-L** | Control Copy Budget / 控件字数 | Essay buttons & banners | Shorten to concise noun/verb; option-cards & alerts exempt |

## Anti-Cheat Rules

- **Never** add `<!-- fluffsweep-ignore ... -->`, `data-fluff-ignore`, `data-copy-allow`, or `data-raw-quote` to silence a failure.
- In `prototype` profile, inline exemptions are ignored and flagged in the Exemption Audit.
- In `app` profile, only human-approved exceptions may use `<!-- fluffsweep-ignore FS-X: reason >= 4 chars -->`.
- If you suspect a false positive, list it clearly for the user to decide.
