/**
 * [OPENPRD 文件说明书]
 * ## 核心功能
 * OpenClaw 智能体客户端。**server-only**。
 * 把"调 OpenClaw agent 拿一个增强决策"的 HTTP/协议细节收口在这里。
 *
 * ## 背景(HICOOL 2026 · 阶段2 接入层)
 * OpenClaw 托管推理循环 + 工具编排(调我们的 mcp-server/tools)。
 * 本客户端是 Next.js 业务后端 → OpenClaw 的调用层。
 *
 * ## 接入形态
 * OpenClaw 通过 `openclaw mcp serve` 可把自己当 MCP server 反向暴露,
 * 也可能暴露 HTTP 接口。本层把"如何与 OpenClaw 通信"抽象为一个 client 接口,
 * 具体实现(Stdio MCP client / HTTP / mock)可注入,便于:
 *   - 无真机时用 mock 推进
 *   - 真机到位后切真实实现
 *
 * ## 输入
 * 工厂 `createOpenClawAgentClient({ baseUrl, apiKey, timeoutMs })`。
 * 默认实例读 env(`OPENCLAW_*`)。
 *
 * ## 输出
 * `client.routeWithAgent({ text, ruleClassification })` → AgentRouteResult
 *   `{ decision: 'keep'|'escalate'|'enrich', level, reason, source }`
 *
 * ## 失败哲学:fail-open(继承项目安全哲学)
 * OpenClaw 挂 / 超时 / 缺 key / 解析失败 → 抛错,由调度层(agent-router)降级到规则路径。
 * 本层**不静默吞错**(区别于 deepseek-client 的 recheck),
 * 因为上层是"选路径"而非"补漏",需要明确知道 agent 路径是否可用。
 *
 * ## 依赖
 * Node 20+ 内置 fetch(默认实现);无外部 SDK。
 *
 * ## 维护规则
 * - 真实 OpenClaw 接入方式确认后,改本文件实现,不改 agent-router 接口。
 * - 改返回 schema → 同步改 agent-router 解析 + 测试。
 */
import type { RiskClassification } from '../../domain/risk/types.ts'
import type { RiskLevel } from '../../domain/risk/types.ts'

/** 客户端配置(显式注入,便于测试)。 */
export interface OpenClawAgentConfig {
  /** OpenClaw 服务地址;缺 = 不可用。 */
  readonly baseUrl: string
  /** 鉴权 token(可选,本地部署可能不需要)。 */
  readonly apiKey: string
  /** 单次请求超时毫秒;默认 5000(agent 比单次 LLM 慢,放宽)。 */
  readonly timeoutMs: number
}

/** agent 增强决策结果。 */
export interface AgentRouteResult {
  /**
   * - 'keep': 认同规则路径结果,沿用
   * - 'escalate': agent 认为风险更高,升级(走 /risk-alert)
   * - 'enrich': agent 给出更丰富响应(阶段2 多场景用,如生成教程/求助卡)
   */
  readonly decision: 'keep' | 'escalate' | 'enrich'
  /** 最终风险等级(escalate 时覆盖规则结果)。 */
  readonly level: RiskLevel
  /** agent 给的理由(给审计/日志)。 */
  readonly reason: string
  /** 区分真实 agent 决策 vs mock。 */
  readonly source: 'agent' | 'mock'
  /** agent 增强产物(enrich 场景,如动态生成的教程/求助卡 JSON)。 */
  readonly payload?: string
}

/** routeWithAgent 入参。 */
export interface AgentRouteRequest {
  readonly text: string
  /** 规则路径已得出的分类(喂给 agent 做参照,双保险叙事)。 */
  readonly ruleClassification: RiskClassification
}

/** agent 客户端抽象(便于单测 mock + 多实现)。 */
export interface OpenClawAgentClient {
  isEnabled(): boolean
  routeWithAgent(req: AgentRouteRequest): Promise<AgentRouteResult>
}

const DEFAULT_TIMEOUT_MS = 5000

/**
 * mock agent client —— 无真机时用。
 *
 * 策略:复用规则结果,标记 source='mock',decision='keep'。
 * 让端到端链路能跑通(阶段2 开发用),真实接入后切真实实现。
 */
export function createMockAgentClient(
  timeoutMs: number = DEFAULT_TIMEOUT_MS,
): OpenClawAgentClient {
  return {
    isEnabled: () => true,
    async routeWithAgent(req: AgentRouteRequest): Promise<AgentRouteResult> {
      // 模拟一点延迟(但不超时),让链路更接近真实
      await new Promise((r) => setTimeout(r, 10))
      return {
        decision: 'keep',
        level: req.ruleClassification.level,
        reason: 'mock agent: 复用规则结果',
        source: 'mock',
      }
    },
    // timeoutMs 暂存(mock 不真用,保留参数一致性)
    ...(timeoutMs ? {} : {}),
  }
}

/**
 * HTTP 版 agent client —— 调 OpenClaw 暴露的 HTTP 接口。
 *
 * 默认实现假设 OpenClaw 暴露一个 OpenAI 兼容的 chat 端点(或自定义 /route)。
 * 真实接入方式确认后,只改本函数体,上层 agent-router 接口不变。
 */
export function createHttpAgentClient(
  config: OpenClawAgentConfig,
): OpenClawAgentClient {
  const enabled = config.baseUrl.trim().length > 0

  return {
    isEnabled: () => enabled,
    async routeWithAgent(req: AgentRouteRequest): Promise<AgentRouteResult> {
      if (!enabled) {
        throw new Error('OpenClaw agent client disabled: missing baseUrl')
      }

      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), config.timeoutMs)

      try {
        // 假设 OpenClaw 暴露 POST {baseUrl}/route 接收 {text, ruleClassification}
        // 真实接口形态待 AIBOOK 联调确认;此处用约定的最小契约
        const res = await fetch(`${config.baseUrl.replace(/\/$/, '')}/route`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(config.apiKey
              ? { Authorization: `Bearer ${config.apiKey}` }
              : {}),
          },
          body: JSON.stringify({
            text: req.text,
            ruleClassification: req.ruleClassification,
          }),
          signal: controller.signal,
        })

        if (!res.ok) {
          const body = await res.text().catch(() => '')
          throw new Error(`OpenClaw HTTP ${res.status}: ${body.slice(0, 200)}`)
        }

        const json = (await res.json()) as Partial<AgentRouteResult>
        if (
          typeof json.decision !== 'string' ||
          typeof json.level !== 'string'
        ) {
          throw new Error('OpenClaw response missing decision/level')
        }
        return {
          decision: json.decision as AgentRouteResult['decision'],
          level: json.level as RiskLevel,
          reason: typeof json.reason === 'string' ? json.reason : '',
          source: 'agent',
          ...(json.payload ? { payload: json.payload } : {}),
        }
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          throw new Error(`OpenClaw agent timeout after ${config.timeoutMs}ms`)
        }
        throw err
      } finally {
        clearTimeout(timer)
      }
    },
  }
}

function parseTimeoutMs(raw: string | undefined): number | null {
  if (!raw) return null
  const n = Number.parseInt(raw, 10)
  if (!Number.isFinite(n) || n <= 0) return null
  return n
}

/**
 * 从 env 构造默认 agent client。
 *
 * 接入模式由 AGENT_MODE 控制(见 agent-router):
 *   - 未设 OPENCLAW_BASE_URL → 返回 disabled 的 http client(上层 fail-open)
 *   - 设了 → http client
 * 本函数只负责"构造",是否启用由调度层决定。
 */
export function createDefaultAgentClient(): OpenClawAgentClient {
  const baseUrl = process.env.OPENCLAW_BASE_URL ?? ''
  const apiKey = process.env.OPENCLAW_API_KEY ?? ''
  const timeoutMs =
    parseTimeoutMs(process.env.OPENCLAW_TIMEOUT_MS) ?? DEFAULT_TIMEOUT_MS

  return createHttpAgentClient({ baseUrl, apiKey, timeoutMs })
}
