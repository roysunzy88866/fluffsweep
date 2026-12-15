# 界面废话清理大师 · FluffSweep

[English](README.md) · [简体中文](README.zh-CN.md)

**别再求着 AI “界面写简洁点”了。**

它嘴上答应，转身还是给每个按钮贴满灰色小字、括号备注和「演示」「绝不自动改表」的自我表扬。

**能用交互和视觉表达的，就不要用备注的文案表达。**

**界面废话清理大师（FluffSweep）** 用真浏览器点遍每个页签，把藏在角落里的界面废话全揪出来摆给你看——删不删，你拍板。

---

## 清理前后实拍对比

> 同样的数据、同样的功能，只把满屏废话小字清干净，用下拉箭头、进度条和留白说话。

### 清理前（`fluffsweep check` → `FAIL · 32 条阻塞 / 3 条提醒`）

![清理前](examples/before-after/zh-before.png)

### 清理后（`fluffsweep check` → `PASS · 0 条阻塞 / 0 条提醒`）

![清理后](examples/before-after/zh-after.png)

---

## 为什么不用纯提示词，而要用真浏览器门禁？

- **靠自觉管不住**：让 AI 删废话，它常顺手再写一行小字解释自己删得有多干净。
- **看结构角色，不靠一刀切**：
  - 自动点遍页面所有页签，点不开直接返回 `EXIT 2`（绝不出假绿灯）；
  - 合并 `<button><span>...</span></button>` 避免拆裂，自动识别多子块选人/选项按钮为 `option-card` 不误杀；
  - 同步捕捉 `placeholder`、`title` 与 CSS `::before/::after` 里的隐藏废话。
- **双档位开箱即用**：
  - **`prototype` 档**（本地 `.html` 默认）：严打 AI 原型废话，**默认零豁免**（页面内偷加豁免标记无效并入审计）。
  - **`app` 档**（`http(s)://` 预览默认）：低误报——天然放行会计负数 `(1,234,567.89)`、`（单位：万元）`、`（不含增值税）`、`高置信度 98%`、`CPU 阈值 ≥ 80%`、AntD/Element 告警与表单校验、`<footer>`。

---

## 快速开始

```bash
# 1. 检查本地交互原型 HTML（自动默认 prototype 档）
node bin/fluffsweep.mjs check examples/before-after/zh-before.html

# 2. 检查本地预览服务 URL（自动默认 app 档）
node bin/fluffsweep.mjs check http://127.0.0.1:5173

# 3. 指定输出语言或叠加项目配置（支持 $add / $remove / $set / off）
node bin/fluffsweep.mjs check ./draft.html --lang zh --config ./fluffsweep.config.json
```

### 作为 Agent Skill 使用

```bash
npx skills add roysunzy88866/fluffsweep
```

装入你的 Agent Skills 目录后，直接说「用界面废话清理大师过一遍」：Agent 会先用真浏览器扫出全部废话，**把要删的内容和交互/视觉替代方案列清楚，等你确认后再动手清理**，清完复跑直到 `EXIT 0`。

---

## 5 条核心规则

| 规则 | 类别 | 专抓什么 | 放心放行什么 |
|---|---|---|---|
| **FS-A** | 操作指引 | `点击左侧切换`、`负责人（点击切换）`、`一键试用`、`Click here to view` | `节点 / 重点 / 点数 / 考勤打点` |
| **FS-B** | 自我担保 | `绝不自动改表`、`不乱报警`、`只提醒·不拦截`、`无需填延期表单`、`Zero-friction` | 正当指标 `高置信度 98.5%` |
| **FS-C** | 实现自述 | `本页展示…`、`已内置 2026 年`、`演示` 胶囊、`重置演示` | 带条件的 `本页仅展示近 90 天数据` |
| **FS-D** | 括号语义分类 | `（已剔除周末和元旦休假 3 天）`、`（自动跳过节假日）` | `(1,234.56)`、`（万元）`、`（1–10 天）`、`（→ 50%）`、`(optional)` |
| **FS-L** | 控件字数预算 | 写成长作文的按钮与规则栏 | 多行选人卡片、AntD/Element 告警与校验、`<footer>`、实体长标题 |

## 退出码

- `0`（`PASS`）：全部视图通过校验，0 条阻塞 `error`
- `1`（`FAIL`）：检出阻塞级界面废话
- `2`（`ERROR`）：页面不可达、JS 报错、空画布或页签切换未验证

## 运行回归测试

```bash
npm test
```

## License

[MIT](LICENSE)
