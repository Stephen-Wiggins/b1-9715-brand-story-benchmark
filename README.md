# Nordic Loom Archive (`B1-9715`)

## 题目概述
对应任务 **#9715 · Visual Coding 网站开发 · 专家**，虚构品牌为 **Nordic Loom Archive（`nordicloom.exam`）**。

## 目录结构
- `01_prompt/prompt_evolution.md`：3 轮演进式需求说明书
- `02_assets/`：原始 SVG 矢量素材、12 条合成 JSON 数据与授权声明
- `03_reference_solution/`：React 19 + TypeScript + Vite 可运行参考实现
- `04_rubric/`：36 项自动化 Playwright 验收脚本（`evaluate.mjs`）与书面 Rubric

## 本地复现与验收
```bash
cd 03_reference_solution
npm ci
npx tsc --noEmit && npm run build
node ../04_rubric/evaluate.mjs
```
