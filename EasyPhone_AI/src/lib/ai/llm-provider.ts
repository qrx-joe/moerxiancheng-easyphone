/**
 * [OPENPRD 文件说明书]
 * ## 核心功能
 * 算力提供方(provider)抽象层。把"用哪个推理后端"的决策从客户端里抽出来。
 * **server-only** —— 与 deepseek-client.ts 同理,误导入 client 即编译错。
 *
 * ## 背景(HICOOL 2026 参赛改造 · 阶段0)
 * 原项目只支持 DeepSeek(OpenAI 兼容)。参赛要求接入摩尔线程 MUSA 国产算力
 * (MTT AIBOOK 本地)与 MTClaw 智能体框架。本层把"endpoint/key/model/协议适配"
 * 收口为一处配置,让上层客户端(deepseek-client.ts)无需关心后端差异。
 *
 * ## 设计原则
 * 1. **向后兼容**:`DEEPSEEK_*` env 完全保留;未设新变量时行为与改造前完全一致。
 * 2. **OpenAI 兼容优先**:MUSA / MTClaw 网关均通过 OpenAI 兼容协议接入
 *    (`/v1/chat/completions` 或 `/chat/completions`),零协议适配。
 * 3. **可旁路**:任何 provider 缺 key → disabled → fail-open(继承原哲学)。
 * 4. **可 mock**:`LLM_PROVIDER=mock` 让本地无算力时也能跑通演示路径。
 *
 * ## 输入
 * `process.env` 读取 provider 配置(见 resolveLlmProvider)。
 *
 * ## 输出
 * `LlmProviderConfig`:`{ apiKey, model, baseUrl, timeoutMs }` —— 与
 *   `DeepSeekConfig` 形态对齐,可直接喂给 `createDeepSeekClient`。
 * `resolveLlmProvider()` 返回当前生效的 provider 配置 + 名称(供审计/调试)。
 *
 * ## 依赖
 * Node 内置 `process`;无运行时三方依赖。
 *
 * ## 维护规则
 * - 新增 provider(如真实 MTClaw SDK 接入)在此文件加一个 case,不动客户端。
 * - 改 env 变量名要同步 `.env.example` 与 `EasyPhone_AI_ai_README.md`。
 * - 改配置后跑 `pnpm test`(确保 fail-open 路径不被破坏)。
 */

/**
 * 上层客户端需要的最小配置(与 DeepSeekConfig 对齐)。
 * 命名刻意保持 provider 无关,便于客户端复用。
 */
export interface LlmProviderConfig {
  /** Bearer token;缺失/空 = provider 不可用(disabled)。 */
  readonly apiKey: string
  /** 模型名,如 deepseek-chat / qwen-plus / MUSA 自研模型名。 */
  readonly model: string
  /** OpenAI 兼容 endpoint,如 https://api.deepseek.com/chat/completions。 */
  readonly baseUrl: string
  /** 单次请求超时毫秒。 */
  readonly timeoutMs: number
}

/**
 * 支持的 provider 标识。
 * - `deepseek`: 原默认,OpenAI 兼容。
 * - `musa`: 摩尔线程 MUSA 本地/云推理(OpenAI 兼容网关)。
 * - `mtclaw-gateway`: MTClaw 智能体框架暴露的推理网关。
 * - `mock`: 本地无算力时的占位 provider(返回固定 JSON,供演示/测试)。
 */
export type LlmProviderName =
  | 'deepseek'
  | 'musa'
  | 'mtclaw-gateway'
  | 'mock'

/** 解析结果:配置 + provider 名(供审计日志区分来源)。 */
export interface ResolvedLlmProvider {
  readonly name: LlmProviderName
  readonly config: LlmProviderConfig
}

/** 默认值集中管理,便于审计与文档同步。 */
const DEFAULTS = {
  deepseek: {
    model: 'deepseek-chat',
    baseUrl: 'https://api.deepseek.com/chat/completions',
  },
  // MUSA 推理服务默认 OpenAI 兼容端口(待 AIBOOK 真机联调确认)。
  musa: {
    model: 'musa-chat',
    baseUrl: 'http://127.0.0.1:8000/v1/chat/completions',
  },
  // MTClaw 网关默认 OpenAI 兼容端口(待规范确认)。
  mtclawGateway: {
    model: 'mtclaw-agent',
    baseUrl: 'http://127.0.0.1:9000/v1/chat/completions',
  },
  timeoutMs: 2000,
} as const

/**
 * 读取并校验超时(与原 deepseek-client.parseTimeoutMs 行为一致,避免行为漂移)。
 */
function parseTimeoutMs(raw: string | undefined): number | null {
  if (!raw) return null
  const n = Number.parseInt(raw, 10)
  if (!Number.isFinite(n) || n <= 0) return null
  return n
}

/** env 读取的通用类型(允许部分对象,便于测试注入)。 */
type EnvRecord = Record<string, string | undefined>

/**
 * 解析当前生效的 LLM provider。
 *
 * 解析优先级(显式 > 隐式,保证向后兼容):
 *   1. `LLM_PROVIDER=mock` → mock provider(本地演示/测试,无需 key)
 *   2. `LLM_PROVIDER=musa` → 读 `MUSA_*`,缺值用默认
 *   3. `LLM_PROVIDER=mtclaw-gateway` → 读 `MTCLAW_*`,缺值用默认
 *   4. 未设 `LLM_PROVIDER` 或 `=deepseek` → 读 `DEEPSEEK_*`(原行为,完全兼容)
 *
 * `AI_RECHECK_TIMEOUT_MS` 全局生效(与原 env 一致)。
 */
export function resolveLlmProvider(
  env: EnvRecord = process.env,
): ResolvedLlmProvider {
  const timeoutMs =
    parseTimeoutMs(env.AI_RECHECK_TIMEOUT_MS) ?? DEFAULTS.timeoutMs
  const provider = env.LLM_PROVIDER?.trim().toLowerCase() || 'deepseek'

  switch (provider) {
    case 'mock': {
      // mock 无需真实算力;给占位 key 让 client.isEnabled()=true,
      // 由 mock-client.ts 实际拦截返回固定 JSON(见 createMockClient)。
      // 注:这里仅产出"启用态"配置,真正的 mock 逻辑在客户端层。
      return {
        name: 'mock',
        config: {
          apiKey: env.MOCK_LLM_KEY || 'mock-enabled',
          model: env.MOCK_LLM_MODEL || 'mock',
          baseUrl: env.MOCK_LLM_BASE_URL || 'mock://local',
          timeoutMs,
        },
      }
    }

    case 'musa': {
      return {
        name: 'musa',
        config: {
          apiKey: env.MUSA_API_KEY ?? '',
          model: env.MUSA_MODEL || DEFAULTS.musa.model,
          baseUrl: env.MUSA_BASE_URL || DEFAULTS.musa.baseUrl,
          timeoutMs,
        },
      }
    }

    case 'mtclaw-gateway': {
      return {
        name: 'mtclaw-gateway',
        config: {
          apiKey: env.MTCLAW_API_KEY ?? '',
          model: env.MTCLAW_MODEL || DEFAULTS.mtclawGateway.model,
          baseUrl: env.MTCLAW_BASE_URL || DEFAULTS.mtclawGateway.baseUrl,
          timeoutMs,
        },
      }
    }

    case 'deepseek':
    default: {
      // 原默认行为:完全沿用 deepseek-client.loadConfigFromEnv 的 env 名。
      return {
        name: 'deepseek',
        config: {
          apiKey: env.DEEPSEEK_API_KEY ?? '',
          model: env.DEEPSEEK_MODEL || DEFAULTS.deepseek.model,
          baseUrl: env.DEEPSEEK_BASE_URL || DEFAULTS.deepseek.baseUrl,
          timeoutMs,
        },
      }
    }
  }
}
