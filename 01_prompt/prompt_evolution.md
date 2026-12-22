# Task 9715: Nordic Loom Archive · Visual Coding 网站开发（专家）

## Turn 1 — 核心需求与多页面信息架构
客户委托构建 **Nordic Loom Archive**（虚构品牌 `nordicloom.exam`），提供高对比导航与清晰卡片信息层级（主背景 `#F8FAFC`、深色顶栏 `#111827`、主品牌蓝 `#1D4ED8`）。网站需包含 4 条可刷新深链路由：
1. `/`（品牌故事）：Hero 检索栏、快捷标签（`indigo / merino / 1998`）、4 项 KPI 指标卡片与 4 类快捷入口卡片（Weaving, Dyeing, Fieldwork, Atelier）；
2. `/chapters`（档案年表）：基于 `02_assets/data/items.json`（12 条合成数据）实现关键词、第一维度（`Weaving, Dyeing, Fieldwork, Atelier`）及第二维度（`Nordic, Kyoto`）组合筛选，与 URL Query 参数双向同步，支持点击弹出详情 Lightbox（含一键复制指纹与收藏/固定计数更新）；
3. `/craft`（工艺测算）：动态成本与收益测算模型，输入切换实时重算成本/毛利并驱动 SVG 曲线坐标变化；
4. `/atelier`（工坊共创）：3 档服务矩阵（其中 1 档突出推荐 `.featured`），含 8 折周期切换按钮及带校验的表单（生成 `NL-2026-XXXX` 格式回执）。

## Turn 2 — 交互细节与 JSON 清单导出强化
在 Turn 1 基础之上，追加以下交付要求：
- 全站内置 `ZH / EN` 双语即时切换（持久化至 `localStorage` 并更新 `document.documentElement.lang`），所有文案与条目随语言同步变化；
- `/craft` 页面需支持将当前测算参数、已固定/收藏列表及定价结果打包导出为标准 `.json` 文件（含完整 `brand`、`totalCostCny`、`projectedGrossCny` 等结构化字段）；
- 模态 Lightbox 支持按 `Escape` 键与关闭按钮双重退出，无残余遮罩阻塞。

## Turn 3 — 响应式适配、深链刷新与无障碍收口
- 在桌面端 `1440x900` 与移动端 `390x844` 下均做到零水平溢出（`scrollWidth <= innerWidth`）；
- 小屏切换至移动端抽屉导航（hamburger button），点击抽屉内链接后自动跳转并关闭抽屉；
- 页面文字与核心按钮需满足 WCAG AA `>= 4.5:1` 对比度，且在带查询参数路径下直接刷新不丢失路由与筛选结果。
