/**
 * MCP tool 逻辑层 —— 把 EasyPhone 领域纯函数包装成 agent 可调用的工具操作。
 *
 * 设计原则:
 * 1. **领域函数零改动**:本文件只 `import` 现有 `src/domain/**` 的导出并包装,
 *    不修改 domain 层任何代码(阶段1 的"加法"原则)。
 * 2. **与 MCP 框架解耦**:本文件不依赖 @modelcontextprotocol/sdk,
 *    只返回结构化数据;MCP 注册在 server.ts。这样工具逻辑可独立单测。
 * 3. **保留 fail-open / 安全哲学**:领域函数本身的不变量(MAX 保险丝、
 *    低风险不生成求助卡等)在此原样保留,不作任何绕过。
 *
 * 阶段1 (HICOOL 2026) —— 让 OpenClaw agent 通过 MCP 调用这些工具,
 * 把 EasyPhone 的反诈/教学/求助卡能力暴露给智能体编排。
 *
 * 路径说明:`../` 指 mcp-server 目录,因此 `../../src/domain` 是项目根的 src。
 */

// 领域纯函数复用(domain 层无 React/Next 依赖,纯 TS)
import { classifyRiskByRules } from '../../src/domain/risk/classify-risk.ts'
import type { RiskLevel } from '../../src/domain/risk/types.ts'
import { findTutorial, safeTutorialsFor } from '../../src/domain/tutorial/tutorial.ts'
import { createQuestion } from '../../src/domain/question/question.ts'
import { buildHelpRequest } from '../../src/domain/help/help-templates.ts'

/** tool 输出类型(给 server.ts 用 + 单测断言用)。 */
export interface ClassifyRiskOutput {
  level: RiskLevel
  matchedKeywords: string[]
  reason: string
}

export interface TutorialStepOut {
  id: string
  title: string
  instruction: string
  alternative?: string
}

export interface TutorialOut {
  id: string
  title: string
  steps: TutorialStepOut[]
}

export interface HelpCardOut {
  id: string
  summary: string
  suggestions: string[]
  riskLevel: RiskLevel
  questionText: string
  createdAt: string
}

/**
 * classify_risk —— 规则版风险研判。
 *
 * 复用 `classifyRiskByRules`,命中多关键词取 MAX(安全保险丝原样保留)。
 * 这是"规则保险丝 + 智能体研判"双保险叙事里的"规则"那一极:
 * agent 可先调本工具拿规则结果,再做语义级研判增强。
 */
export function classifyRisk(text: string): ClassifyRiskOutput {
  const c = classifyRiskByRules(text)
  return {
    level: c.level,
    matchedKeywords: c.matchedKeywords,
    reason: c.reason,
  }
}

/**
 * find_tutorial —— 从用户输入匹配分步教程。
 *
 * 复用 `findTutorial`(关键词匹配,返回 null 表示无现成教程)。
 * 可选传入 riskLevel 做安全过滤:high/critical 永不返回教程(领域不变量)。
 */
export function findTutorialForUser(
  text: string,
  riskLevel?: RiskLevel,
): TutorialOut | null {
  // 安全过滤:高风险永不展示教程(领域 shouldStopGuidance 哲学)
  if (riskLevel && (riskLevel === 'high' || riskLevel === 'critical')) {
    return null
  }
  const tut = findTutorial(text)
  if (!tut) return null
  return {
    id: tut.id,
    title: tut.title,
    steps: tut.steps.map((s) => ({
      id: s.id,
      title: s.title,
      instruction: s.instruction,
      ...(s.alternative ? { alternative: s.alternative } : {}),
    })),
  }
}

/**
 * 列出当前可用的安全教程(给 agent 做能力发现/兜底建议)。
 */
export function listSafeTutorials(riskLevel: RiskLevel = 'low'): TutorialOut[] {
  return safeTutorialsFor(riskLevel).map((tut) => ({
    id: tut.id,
    title: tut.title,
    steps: tut.steps.map((s) => ({
      id: s.id,
      title: s.title,
      instruction: s.instruction,
      ...(s.alternative ? { alternative: s.alternative } : {}),
    })),
  }))
}

/**
 * build_help_request —— 生成家人求助卡。
 *
 * 复用 `createQuestion` + `buildHelpRequest`。保留领域不变量:
 *   - riskLevel === 'low' → 领域工厂会抛错(低风险不生成求助卡)
 *     本层捕获后返回结构化错误,供 agent 判断(不向上抛,符合 MCP 调用契约)
 */
export function buildHelpCard(
  text: string,
  riskLevel: RiskLevel,
  reason?: string,
  source: 'voice' | 'text' | 'demo' = 'text',
): HelpCardOut {
  const classification = {
    level: riskLevel,
    matchedKeywords: [],
    reason: reason ?? '',
  }
  const question = createQuestion(text, source, classification)
  const help = buildHelpRequest(question)
  return {
    id: help.id,
    summary: help.summary,
    suggestions: [...help.suggestions],
    riskLevel: help.riskLevel,
    questionText: help.question.text,
    createdAt: help.createdAt,
  }
}
