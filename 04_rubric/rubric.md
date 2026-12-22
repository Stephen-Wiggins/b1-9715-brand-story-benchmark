# Task 9715 Acceptance Rubric — Nordic Loom Archive

所有验收点均通过 [evaluate.mjs](evaluate.mjs) 中的 36 项自动化 Playwright 测试严格判定（PASS / FAIL）：

1. **视觉与布局（Checks 1–5, 31–35）**：桌面 `1440x900` 与移动端 `390x844` 零水平溢出、Header 单行无折行、4 KPI 卡与 4 分类卡齐全、WCAG AA 对比度 `>= 4.5:1`、SVG 资源加载无报错。
2. **双语与路由交互（Checks 6–18, 30, 34）**：`ZH/EN` 状态与 `document.documentElement.lang` 联动；Hero 搜索及标签跳转并带 Query 参数；12 条合成条目支持双下拉框+关键词组合过滤并保留深链刷新；Lightbox 打开/复制/固定/ESC 关闭正常。
3. **定量计算与表单（Checks 19–29, 36）**：测算器实时修改 cost/gross 并移动 SVG 节点坐标；导出有效 JSON；企业通道 8 折精确计算；空/错邮箱校验拦截并生成 `NL-2026-\d{4}` 回执；零控制台/页面报错。
