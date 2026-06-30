---
name: openprd-experience-diagnostic-candidate-turn-1780673773994-2017220c451e2594
description: OpenPrd 在本轮回顾时自动生成的待确认项目经验草案。
---

# openprd-experience-diagnostic-candidate-turn-1780673773994-2017220c451e2594

> 状态：draft
> 候选目录：`.openprd/knowledge/candidates/candidate-turn-1780673773994-2017220c451e2594`
> Promote：`openprd quality . --learn --from .openprd/knowledge/candidates/candidate-turn-1780673773994-2017220c451e2594`

## 为什么值得沉淀

- 本轮结果里已经出现可复用的症状、排查线索或根因模式，不应该只留在当前对话里。
- 症状: 需要打包成安卓手机app的apk吗？如果需要的话，请你新开在项目中新开一个文件夹来做这件事情
- dev-check: dev-check attention=0, warning=0 | touched: android-apk/build-apk.ps1, docs/basic/file-structure.md, docs/basic/backend-structure.md

## 下次触发时先看什么

- `docs/basic/file-structure.md`
- `docs/basic/backend-structure.md`
- `.openprd/harness/turn-state.json`

## 可复用模式

- 先按本轮诊断线索复走一次，再补最小必要证据。

## 验证方式

- dev-check attention=0, warning=0
- 复现一次同类路径，确认新的诊断包仍能导出 runtime-events、timeline、root-cause-candidates 和 diagnostic-report。
- 重点核对 dev-check -> user-prompt 的顺序是否符合预期。
- 修复后再次执行同一路径，确认时间线不再在历史失败断点中断。
- 把最终诊断包与质量报告一起归档，确保后续 Agent 能直接复用已有排查路径。
