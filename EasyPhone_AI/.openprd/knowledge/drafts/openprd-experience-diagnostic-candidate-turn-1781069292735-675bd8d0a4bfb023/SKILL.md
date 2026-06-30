---
name: openprd-experience-diagnostic-candidate-turn-1781069292735-675bd8d0a4bfb023
description: Use when the current task overlaps this draft project experience and you should verify fit before reusing it.
use_when: Use when the current task overlaps this draft project experience and you should verify fit before reusing it.
---

# openprd-experience-diagnostic-candidate-turn-1781069292735-675bd8d0a4bfb023

> 状态：draft
> 候选目录：`.openprd/knowledge/candidates/candidate-turn-1781069292735-675bd8d0a4bfb023`
> Promote：`openprd quality . --learn --from .openprd/knowledge/candidates/candidate-turn-1781069292735-675bd8d0a4bfb023`

## 触发条件

- 本轮结果里已经出现可复用的症状、排查线索或根因模式，不应该只留在当前对话里。
- 这次修复已经带有验证或收尾证据，适合尽快抽象成项目级研发经验。
- run-verify
- quality-verify
- user-prompt
- PLEASE IMPLEMENT THIS PLAN: # EasyPhone AI 参赛 README 与提交计划 ## Summary 按“GitHub 公开仓库 + 根目录 README.md + Vercel Demo/录屏 + 飞书表单”的路径提交。README 面向评委，不再写成开发者手册，而是突出：老人手机教练、低风险一步一步教、高风险立刻停下并生成家人求助卡。 一个要清醒的风险：当前项目文档显示 **M5 AI API 接入待办**。README 里不能硬吹“
- 症状: PLEASE IMPLEMENT THIS PLAN: # EasyPhone AI 参赛 README 与提交计划 ## Summary 按“GitHub 公开仓库 + 根目录 README.md + Vercel Demo/录屏 + 飞书表单”的路径提交。README 面向评委，不再写成开发者手册，而是突出：老人手机教练、低风险一步一步教、高风险立刻停下并生成家人求助卡。 一个要清醒的风险：当前项目文档显示 **M5 AI API 接入待办**。README 里不能硬吹“
- run-verify: run verify failed: standards, validate

## 适用范围

- 抽象模式: 同类故障通常会先在 runtime-events、timeline、root-cause-candidates 和 diagnostic-report 中留下证据。只要实现阶段就把这些结构化诊断面铺好，后续多数问题都能先靠现有证据定位，而不是临时补日志。
- 适用于项目源码或核心流程已经落地、需要把实现经验固化为项目知识的任务。

## 典型输入

- 任务场景: run-verify
- 相关文件: package.json、scripts/smoke.mjs、scripts/verify-optional-deps.mjs、src/app/api/route/route.ts、src/app/confirm/confirm-actions.tsx、src/app/confirm/page.tsx
- 已有证据类型: diagnostic-report
- 验证信号: run-verify、quality-verify、dev-check

## 典型输出

- 项目经验候选与诊断包
- 待确认的项目经验草案
- 验证结论: run verify failed: standards, validate
- 可复用的验证链路与收尾动作

## 下次触发时先看什么

- `package.json`
- `scripts/smoke.mjs`
- `scripts/verify-optional-deps.mjs`
- `src/app/api/route/route.ts`
- `src/app/confirm/confirm-actions.tsx`
- `src/app/confirm/page.tsx`
- `src/app/globals.css`
- `.openprd/harness/turn-state.json`

## 不要直接套用

- 如果只是文件名、路径或个别词相似，但当前目标和验证方式不同，不要直接套用。
- 如果当前问题没有出现相似症状、事件或证据入口，不要因为改到相似模块就直接照搬旧结论。
- 如果本轮已经有更新的现场证据，先核对新证据，再决定是否复用旧经验。

## 可复用模式

- 先按本轮诊断线索复走一次，再补最小必要证据。

## 验证方式

- run verify failed: standards, validate
- quality production-ready
- dev-check attention=0, warning=0
- quality needs-attention
- 复现一次同类路径，确认新的诊断包仍能导出 runtime-events、timeline、root-cause-candidates 和 diagnostic-report。
- 重点核对 run-verify -> quality-verify -> user-prompt 的顺序是否符合预期。
- 修复后再次执行同一路径，确认时间线不再在历史失败断点中断。
- 把最终诊断包与质量报告一起归档，确保后续 Agent 能直接复用已有排查路径。
