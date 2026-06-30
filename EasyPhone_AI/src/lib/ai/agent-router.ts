/**
 * [OPENPRD 文件说明书]
 * ## 核心功能
 * 推理路径调度层。在"规则路径"和"OpenClaw agent 路径"之间选择 + fail-open。
 * **server-only**。
 *
 * ## 背景(HICOOL 2026 · 阶段2 接入层)
 * 阶段0 接了算力适配层,阶段1 做了 MCP-Server,本层把它们和现有规则路径
 * 串成一个统一入口,供 /api/route 调用。
 *
 * ## 双路径设计("规则保险丝 + 智能体研判"双保险叙事的落地点)
 *   路径 A(规则):buildRouteForInput → classifyRiskByRules(MAX 保险丝)+ recheck
 *   路径 B(agent):路径 A 结果 → 喂给 OpenClaw agent 做语义增强研判
 *
 * AGENT_MODE(env)控制:
 *   - 'rules'(默认,向后兼容):只走路径 A,行为完全等同改造前
 *   - 'agent':走路径 A → B(agent 增强),agent 失败 fail-open 回 A
 *   - 'agent-only':强制走 B(开发/调试,agent 不可用即报错,不 fail-open)
 *
 * ## 失败哲学:fail-open
 * agent 路径任何失败(挂/超时/不可用/解析错)→ 回退到规则路径结果。
 * 规则路径是安全底线,永不绕过(MAX 保险丝)。
 * 唯一例外:'agent-only' 模式显式要求不兜底(仅供开发)。
 *
 * ## 输入
 * `routeWithAgentLayer(text)` → RouteDecision({href, level}),形态与 buildRouteForInput 一致
 *
 * ## 输出
 * RouteDecision —— 给 /api/route,前端零感知(契约不变)
 *
 * ## 依赖
 * `../../domain/routing/user-routing` 的 buildRouteForInput —— 规则路径(不动)
 * `./route-with-ai` 的 routeWithAiRecheck —— 路径 A 含 recheck
 * `./agent-client` 的 OpenClawAgentClient —— 路径 B
 *
 * ## 维护规则
 * - 改 fail-open 策略 = 改安全哲学,需 review
 * - 改路径选择逻辑 → 重跑 agent-router.test.ts + 全量测试
 */
import {
  buildRouteForInput,
  type RouteDecision,
} from '../../domain/routing/user-routing.ts'
import { shouldStopGuidance } from '../../domain/risk/types.ts'
import { dispatchScene } from '../../domain/scenes/scene-dispatcher.ts'
import { routeWithAiRecheck } from './route-with-ai.ts'
import {
  createDefaultAgentClient,
  createMockAgentClient,
  type OpenClawAgentClient,
  type AgentRouteResult,
} from './agent-client.ts'

/** 调度模式。 */
export type AgentMode = 'rules' | 'agent' | 'agent-only'

/** env 读取的通用类型(允许部分对象,便于测试注入)。 */
type EnvRecord = Record<string, string | undefined>

/** 从 env 解析 AGENT_MODE,缺省 = rules(完全向后兼容)。 */
export function resolveAgentMode(env: EnvRecord = process.env): AgentMode {
  const mode = env.AGENT_MODE?.trim().toLowerCase()
  if (mode === 'agent' || mode === 'agent-only') return mode
  return 'rules'
}

/**
 * 用 mock agent 构造一个 always-on 的调度入口。
 * 阶段2 开发用(无真机时跑通 agent 路径)。
 */
export function createMockAgentRouter() {
  return createAgentRouter(createMockAgentClient())
}

/**
 * 把 agent 增强结果合并进 RouteDecision。
 *
 * escalate → 覆盖为 /risk-alert(信任 agent,同 routeWithAiRecheck 的 source=ai 哲学)
 * keep / enrich → 沿用规则路径(规则是安全底线,agent 只能升级不能降级)
 */
function applyAgentResult(
  base: RouteDecision,
  agent: AgentRouteResult,
): RouteDecision {
  // 安全铁律:agent 只能升级风险,不能降级规则已判的高风险。
  // 即便 agent 说 keep,若规则已判 high/critical,仍走规则结果。
  if (agent.decision !== 'escalate') {
    return base
  }

  // escalate:agent 认为风险更高 → 走 /risk-alert
  const qs = new URLSearchParams()
  qs.set('level', agent.level)
  qs.set('reason', `Agent 研判:${agent.reason}`)
  qs.set('source', 'agent')
  return {
    href: `/risk-alert?${qs.toString()}`,
    level: agent.level,
  }
}

/**
 * 场景分发(HICOOL 2026 · 阶段2):对低/中风险输入,按场景分发到 /agent-result。
 *
 * 设计:
 *   - 高风险(high/critical)→ 不分发,沿用原决策(走 /risk-alert,安全底线不变)
 *   - 低/中风险 → dispatchScene 决定 scene:
 *       antifraud → 沿用原决策(走 /confirm→/tutorial,反诈场景保持原有体验)
 *       info/health/life → /agent-result?scene=<scene>&text=<text>(新场景)
 *
 * 安全铁律:dispatchScene 内部已保证高风险永不分发到新场景(第一步就拦),
 * 此处对高风险的二次判断是防御性冗余(双保险)。
 */
function applySceneDispatch(
  base: RouteDecision,
  text: string,
): RouteDecision {
  // 高风险:不分发,保持 /risk-alert(双保险,dispatchScene 内部也会拦)
  if (shouldStopGuidance(base.level)) {
    return base
  }

  const dispatch = dispatchScene(text)

  // 反诈场景:沿用原决策(/confirm→/tutorial)
  if (dispatch.scene === 'antifraud') {
    return base
  }

  // info/health:走统一结果页
  const qs = new URLSearchParams({ text: text.trim() })
  qs.set('scene', dispatch.scene)
  return {
    href: `/agent-result?${qs.toString()}`,
    level: base.level,
  }
}

/**
 * 构造一个绑定特定 agent client 的调度函数(便于测试注入)。
 *
 * 返回的 router 行为随 AGENT_MODE:
 *   rules       → routeWithAiRecheck(原路径 A,完全兼容)
 *   agent       → 路径 A + agent 增强(fail-open 回 A)
 *   agent-only  → 路径 A + agent 增强(agent 失败抛错)
 */
export function createAgentRouter(client: OpenClawAgentClient) {
  return async function routeWithAgentLayer(text: string): Promise<RouteDecision> {
    const mode = resolveAgentMode()

    // 路径 A:规则 + recheck(始终先跑,作为安全底线 + agent 输入)
    const ruleDecision = await routeWithAiRecheck(text)

    if (mode === 'rules') {
      // 阶段2:即使是 rules 模式,也对低/中风险做场景分发
      // (场景分发是纯规则,不依赖 agent,符合 rules 模式语义)
      return applySceneDispatch(ruleDecision, text)
    }

    // 路径 B:agent 增强
    if (!client.isEnabled()) {
      if (mode === 'agent-only') {
        throw new Error('agent-only mode 但 agent client 不可用')
      }
      // agent 模式 fail-open
      console.warn('[agent-router] agent disabled, fallback to rules')
      return applySceneDispatch(ruleDecision, text)
    }

    try {
      // 把规则分类喂给 agent(双保险:agent 看得到规则结果)
      const ruleClassification = buildRouteForInput(text.trim()).classification
      const agentResult = await client.routeWithAgent({
        text: text.trim(),
        ruleClassification,
      })
      const agentDecision = applyAgentResult(ruleDecision, agentResult)
      // 阶段2:agent 增强后再做场景分发(agent 未升级风险时,低/中风险仍分发到场景)
      return applySceneDispatch(agentDecision, text)
    } catch (err) {
      if (mode === 'agent-only') {
        throw err
      }
      // fail-open:agent 失败回退规则路径 + 场景分发
      console.warn(
        '[agent-router] agent failed, fallback to rules:',
        err instanceof Error ? err.message : err,
      )
      return applySceneDispatch(ruleDecision, text)
    }
  }
}

/**
 * 默认调度入口(模块级单例)。
 * /api/route 直接调这个。
 */
export const routeWithAgentLayer = createAgentRouter(createDefaultAgentClient())
