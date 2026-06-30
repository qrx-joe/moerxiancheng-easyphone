---
name: openprd-experience-diagnostic-candidate-turn-1780909453476-2ec97456046b4521
description: OpenPrd 在本轮回顾时自动生成的待确认项目经验草案。
---

# openprd-experience-diagnostic-candidate-turn-1780909453476-2ec97456046b4521

> 状态：draft
> 候选目录：`.openprd/knowledge/candidates/candidate-turn-1780909453476-2ec97456046b4521`
> Promote：`openprd quality . --learn --from .openprd/knowledge/candidates/candidate-turn-1780909453476-2ec97456046b4521`

## 触发条件

- 本轮结果里已经出现可复用的症状、排查线索或根因模式，不应该只留在当前对话里。
- dev-check
- quality-verify
- user-prompt
- 继续填写
- 症状: 继续填写
- dev-check: dev-check attention=0, warning=0 | touched: scripts/verify-optional-deps.mjs, vercel.json, package.json, pnpm-workspace.yaml
- quality-verify: quality needs-attention | attention gates: growth | touched: package.json, README.md, scripts/EasyPhone_AI_scripts_README.md, scripts/smoke.mjs, scripts/verify-optional-deps.mjs, src/app/api/route/EasyPhone_AI_route_README.md

## 适用范围

- 抽象模式: 同类故障通常会先在 runtime-events、timeline、root-cause-candidates 和 diagnostic-report 中留下证据。只要实现阶段就把这些结构化诊断面铺好，后续多数问题都能先靠现有证据定位，而不是临时补日志。
- 适用于再次改动 scripts/verify-optional-deps.mjs、vercel.json、package.json、pnpm-workspace.yaml 这类相关文件时，优先复用本轮模式。

## 典型输入

- 任务摘要: 继续填写
- 相关文件: scripts/verify-optional-deps.mjs、vercel.json、package.json、pnpm-workspace.yaml
- 已有证据: diagnostic-report:.openprd/harness/turn-state.json
- 验证信号: dev-check、quality-verify

## 典型输出

- knowledge candidate: .openprd/knowledge/candidates/candidate-turn-1780909453476-2ec97456046b4521/candidate.json
- 诊断报告: .openprd/knowledge/candidates/candidate-turn-1780909453476-2ec97456046b4521/diagnostic-report.json
- draft skill: .openprd/knowledge/drafts/openprd-experience-diagnostic-candidate-turn-1780909453476-2ec97456046b4521/SKILL.md
- 验证结论: dev-check attention=0, warning=0

## 下次触发时先看什么

- `scripts/verify-optional-deps.mjs`
- `vercel.json`
- `package.json`
- `pnpm-workspace.yaml`
- `.openprd/harness/turn-state.json`

## 可复用模式

- 先按本轮诊断线索复走一次，再补最小必要证据。

## 验证方式

- dev-check attention=0, warning=0
- quality needs-attention
- 复现一次同类路径，确认新的诊断包仍能导出 runtime-events、timeline、root-cause-candidates 和 diagnostic-report。
- 重点核对 dev-check -> quality-verify -> user-prompt 的顺序是否符合预期。
- 修复后再次执行同一路径，确认时间线不再在历史失败断点中断。
- 把最终诊断包与质量报告一起归档，确保后续 Agent 能直接复用已有排查路径。
