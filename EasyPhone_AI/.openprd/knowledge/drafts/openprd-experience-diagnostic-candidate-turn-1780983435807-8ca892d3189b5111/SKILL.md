---
name: openprd-experience-diagnostic-candidate-turn-1780983435807-8ca892d3189b5111
description: OpenPrd 在本轮回顾时自动生成的待确认项目经验草案。
---

# openprd-experience-diagnostic-candidate-turn-1780983435807-8ca892d3189b5111

> 状态：draft
> 候选目录：`.openprd/knowledge/candidates/candidate-turn-1780983435807-8ca892d3189b5111`
> Promote：`openprd quality . --learn --from .openprd/knowledge/candidates/candidate-turn-1780983435807-8ca892d3189b5111`

## 为什么值得沉淀

- 本轮结果里已经出现可复用的症状、排查线索或根因模式，不应该只留在当前对话里。
- 这次修复已经带有验证或收尾证据，适合尽快抽象成项目级研发经验。
- 症状: 要彻底关掉这两个失败用例，我需要你定方向（每一个都改安全不变量）： Fix #3 —— URL reason 不渲染到响应体的 RSC payload： - A. 删 audit log，page.tsx 不再解构 reason（RSC payload 就不含它）。最干净，但丢了诊断价值。 - B. 改用 headers().get('x-url') / 自己 parse，searchParams 类型里不放 reason。最严谨，但要碰 request 边界。 Fix #8
- quality-verify: quality production-ready
- run-verify: run verify passed
- dev-check: dev-check attention=0, warning=0 | touched: src/app/risk-alert/page.tsx, scripts/smoke.mjs

## 下次触发时先看什么

- `src/app/risk-alert/page.tsx`
- `scripts/smoke.mjs`
- `.openprd/harness/turn-state.json`

## 可复用模式

- 先按本轮诊断线索复走一次，再补最小必要证据。

## 验证方式

- quality production-ready
- run verify passed
- dev-check attention=0, warning=0
- 确认复现链路中的关键事件都带有 user_session_id。
- 重点核对 quality-verify -> run-verify -> dev-check 的顺序是否符合预期。
- 复现一次同类路径，确认新的诊断包仍能导出 runtime-events、timeline、root-cause-candidates 和 diagnostic-report。
- 修复后再次执行同一路径，确认时间线不再在历史失败断点中断。
- 把最终诊断包与质量报告一起归档，确保后续 Agent 能直接复用已有排查路径。
