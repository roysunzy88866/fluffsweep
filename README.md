# FluffSweep · 界面废话清理大师

[English](README.md) · [简体中文](README.zh-CN.md)

**Stop begging AI to "keep the UI clean."**

It nods politely, then tapes sticky notes onto every button: *(click to switch)*, *(Demo)*, *Zero-friction · Never auto-modifies your table*.

**If interaction and visuals can say it, delete the caption.**

**FluffSweep** renders your UI in a real headless browser, clicks through every tab, and lays every piece of UI fluff on the table—so you decide what gets swept away.

---

## Before & After

> Same data. Same features. Zero sticky notes.

### Before (`fluffsweep check` → `FAIL · 25 errors`)

![Before FluffSweep](examples/before-after/en-before.png)

### After (`fluffsweep check` → `PASS · 0 errors / 0 warns`)

![After FluffSweep](examples/before-after/en-after.png)

---

## Why a Real Browser Gate?

- **Prompting fails**: Telling an LLM "be concise" makes it add *another* footnote explaining how concise the page is.
- **Text linters miss the UI**: Vale and textlint can't click tabs, see CSS `::before` text, distinguish a compound `<button>` card from a short CTA, or catch `title`/`placeholder` coaching.
- **Zero-config, two modes**:
  - `prototype` (default for local `.html`): strict, **zero inline exemptions** (agents cannot sneak `ignore` attributes in to cheat).
  - `app` (default for `http(s)://`): low false positives — automatically respects accounting negatives `(1,234,567.89)`, tax/unit notes, AntD/Element alerts & form validation, `<footer>`, and `(optional)`.

---

## Quick Start

```bash
# 1. Check a local interactive HTML prototype (defaults to --profile prototype)
node bin/fluffsweep.mjs check examples/before-after/en-before.html

# 2. Check a running web app preview (defaults to --profile app)
node bin/fluffsweep.mjs check http://127.0.0.1:5173

# 3. Switch language or attach project rules ($add / $remove / $set / off)
node bin/fluffsweep.mjs check ./draft.html --lang en --config ./fluffsweep.config.json
```

### Use as an Agent Skill

```bash
npx skills add roysunzy88866/fluffsweep
```

When invoked, the agent scans the rendered UI, prints a clear cleanup list with suggested visual/interaction replacements, and **waits for your confirmation before deleting**.

---

## 5 Role-Aware Rules

| ID | Category | Catches | Leaves Alone |
|---|---|---|---|
| **FS-A** | UI Coaching | `Click here to view`, `Owner (click to switch)`, `Try one-click demo` | Real feature shortcuts & normal words |
| **FS-B** | Self-Assurance | `Zero-friction`, `No false alarms`, `Never auto-modifies`, `Alert only, never block` | Legitimate metrics like `High confidence 98%` |
| **FS-C** | Meta-Narration | `This page showcases…`, `Demo`, `Reset demo`, `Built-in 2026 calendar` | Scoped info like `Showing last 90 days only` |
| **FS-D** | Verbose Parentheticals | `(3 non-working holiday days automatically skipped)` | `(1,234.56)`, `(optional)`, `(e.g. 2026-Q4)`, `(→ 80%)` |
| **FS-L** | Control Copy Budget | Essay-length buttons & rule banners | Multi-line option cards, AntD/Element alerts, `<footer>`, entity titles |

## Exit Codes

- `0` (`PASS`) — All discovered views verified, 0 blocking errors
- `1` (`FAIL`) — Blocking UI fluff found
- `2` (`ERROR`) — Unreachable target, JS error, empty canvas, or unverified tab (never fakes a green pass)

## Run Tests

```bash
npm test
```

## License

[MIT](LICENSE)
