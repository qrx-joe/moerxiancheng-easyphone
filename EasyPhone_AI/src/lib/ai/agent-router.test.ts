/**
 * [OPENPRD 文件说明书]
 * ## 核心功能
 * 调度层(agent-router)单元测试 —— 验证双路径调度 + fail-open 安全哲学。
 *
 * ## 覆盖维度
 * 1. resolveAgentMode:rules(默认)/ agent / agent-only 解析
 * 2. rules 模式:完全等同改造前(规则路径)
 * 3. agent 模式:agent escalate → 升级 /risk-alert;agent keep → 沿用规则
 * 4. fail-open:agent 挂/超时/不可用 → 回退规则路径
 * 5. 安全铁律:agent 只能升级,不能降级规则已判的高风险
 * 6. agent-only 模式:agent 不可用即抛错(不 fail-open)
 *
 * ## 依赖
 * node:test;`./agent-router.ts`;`./agent-client.ts` 的 mock 构造器。
 */
import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, test } from 'node:test'

import {
  createAgentRouter,
  createMockAgentRouter,
  resolveAgentMode,
} from './agent-router.ts'
import type { OpenClawAgentClient, AgentRouteResult } from './agent-client.ts'

/**
 * 造一个可控 agent client。
 * behavior 控制每次 routeWithAgent 的返回/抛错。
 */
function makeAgentClient(
  behavior:
    | { kind: 'ok'; result: Partial<AgentRouteResult> }
    | { kind: 'throw'; error: string }
    | { kind: 'disabled' },
): OpenClawAgentClient {
  if (behavior.kind === 'disabled') {
    return {
      isEnabled: () => false,
      routeWithAgent: async () => {
        throw new Error('should not be called')
      },
    }
  }
  return {
    isEnabled: () => true,
    async routeWithAgent(req) {
      if (behavior.kind === 'throw') {
        throw new Error(behavior.error)
      }
      return {
        decision: behavior.result.decision ?? 'keep',
        level: behavior.result.level ?? req.ruleClassification.level,
        reason: behavior.result.reason ?? 'test',
        source: 'agent',
      } as AgentRouteResult
    },
  }
}

describe('resolveAgentMode', () => {
  test('未设 → rules(向后兼容)', () => {
    assert.equal(resolveAgentMode({}), 'rules')
  })

  test('agent / agent-only 正确解析', () => {
    assert.equal(resolveAgentMode({ AGENT_MODE: 'agent' }), 'agent')
    assert.equal(resolveAgentMode({ AGENT_MODE: 'agent-only' }), 'agent-only')
  })

  test('非法值 → rules(安全默认)', () => {
    assert.equal(resolveAgentMode({ AGENT_MODE: 'garbage' }), 'rules')
    assert.equal(resolveAgentMode({ AGENT_MODE: 'rules' }), 'rules')
  })

  test('大小写不敏感', () => {
    assert.equal(resolveAgentMode({ AGENT_MODE: 'AGENT' }), 'agent')
  })
})

describe('rules 模式 —— 规则路径 + 场景分发(阶段2)', () => {
  beforeEach(() => {
    process.env.AGENT_MODE = 'rules'
    delete process.env.DEEPSEEK_API_KEY // 关 recheck,只测规则路径
  })

  test('低风险中性输入 → 场景分发(兜底 info → /agent-result)', async () => {
    const router = createAgentRouter(makeAgentClient({ kind: 'ok', result: { decision: 'keep' } }))
    const decision = await router('微信没有声音')
    // 阶段2:低风险走场景分发,"微信没有声音"无明确场景词→info 兜底→/agent-result
    assert.ok(decision.href.startsWith('/agent-result'))
    assert.ok(decision.href.includes('scene=info'))
    assert.equal(decision.level, 'low')
  })

  test('转账输入 → /risk-alert(规则保险丝,不分发到场景)', async () => {
    const router = createAgentRouter(makeAgentClient({ kind: 'ok', result: { decision: 'keep' } }))
    const decision = await router('对方让我转账')
    assert.ok(decision.href.startsWith('/risk-alert'))
    assert.equal(decision.level, 'critical')
  })

  test('健康关键词 → /agent-result?scene=health', async () => {
    const router = createAgentRouter(makeAgentClient({ kind: 'ok', result: { decision: 'keep' } }))
    const decision = await router('我该吃药了吗')
    assert.ok(decision.href.startsWith('/agent-result'))
    assert.ok(decision.href.includes('scene=health'))
  })

  test('信息关键词 → /agent-result?scene=info', async () => {
    const router = createAgentRouter(makeAgentClient({ kind: 'ok', result: { decision: 'keep' } }))
    const decision = await router('今天天气怎么样')
    assert.ok(decision.href.startsWith('/agent-result'))
    assert.ok(decision.href.includes('scene=info'))
  })
})

describe('agent 模式 —— agent 增强 + fail-open', () => {
  beforeEach(() => {
    process.env.AGENT_MODE = 'agent'
    delete process.env.DEEPSEEK_API_KEY
  })

  test('agent escalate → 升级到 /risk-alert', async () => {
    // 输入是规则判 low 的,agent 嗅到风险要升级
    const router = createAgentRouter(
      makeAgentClient({
        kind: 'ok',
        result: { decision: 'escalate', level: 'high', reason: '新型骗局话术' },
      }),
    )
    const decision = await router('帮我把这个链接打开看看')
    assert.ok(decision.href.startsWith('/risk-alert'))
    assert.ok(decision.href.includes('source=agent'))
    assert.equal(decision.level, 'high')
  })

  test('agent keep → 沿用规则路径(低风险走场景分发)', async () => {
    const router = createAgentRouter(
      makeAgentClient({ kind: 'ok', result: { decision: 'keep' } }),
    )
    const decision = await router('微信没有声音')
    // 阶段2:agent keep 后仍走场景分发 → /agent-result
    assert.ok(decision.href.startsWith('/agent-result'))
    assert.equal(decision.level, 'low')
  })

  test('安全铁律:agent 不能降级规则已判的高风险', async () => {
    // 规则判 critical(转账),agent 说 keep → 仍必须走 /risk-alert
    const router = createAgentRouter(
      makeAgentClient({ kind: 'ok', result: { decision: 'keep' } }),
    )
    const decision = await router('对方让我转账')
    assert.ok(decision.href.startsWith('/risk-alert'))
    assert.equal(decision.level, 'critical')
  })

  test('fail-open:agent 抛错 → 回退规则路径(含场景分发)', async () => {
    const router = createAgentRouter(
      makeAgentClient({ kind: 'throw', error: 'OpenClaw down' }),
    )
    // 不应抛错,应回退规则 + 场景分发
    const decision = await router('微信没有声音')
    assert.ok(decision.href.startsWith('/agent-result'))
  })

  test('fail-open:agent disabled → 回退规则路径', async () => {
    const router = createAgentRouter(makeAgentClient({ kind: 'disabled' }))
    const decision = await router('对方让我转账')
    assert.ok(decision.href.startsWith('/risk-alert'))
    assert.equal(decision.level, 'critical')
  })
})

describe('agent-only 模式 —— 不 fail-open', () => {
  beforeEach(() => {
    process.env.AGENT_MODE = 'agent-only'
    delete process.env.DEEPSEEK_API_KEY
  })

  test('agent disabled → 抛错(不兜底)', async () => {
    const router = createAgentRouter(makeAgentClient({ kind: 'disabled' }))
    await assert.rejects(() => router('微信没有声音'))
  })

  test('agent 抛错 → 向上传播(不兜底)', async () => {
    const router = createAgentRouter(
      makeAgentClient({ kind: 'throw', error: 'boom' }),
    )
    await assert.rejects(() => router('微信没有声音'), /boom/)
  })

  test('agent 正常 → 照常增强', async () => {
    const router = createAgentRouter(
      makeAgentClient({
        kind: 'ok',
        result: { decision: 'escalate', level: 'high' },
      }),
    )
    const decision = await router('打开这个链接')
    assert.ok(decision.href.startsWith('/risk-alert'))
  })
})

describe('mock agent router —— 无真机可跑通', () => {
  beforeEach(() => {
    process.env.AGENT_MODE = 'agent'
    delete process.env.DEEPSEEK_API_KEY
  })

  test('mock router 默认 keep,低风险走场景分发', async () => {
    const router = createMockAgentRouter()
    const decision = await router('微信没有声音')
    // 阶段2:mock agent keep → 场景分发 → /agent-result
    assert.ok(decision.href.startsWith('/agent-result'))
  })

  test('mock router 对高风险仍走规则保险丝', async () => {
    const router = createMockAgentRouter()
    const decision = await router('转账')
    assert.ok(decision.href.startsWith('/risk-alert'))
  })
})

// 清理 env,避免污染其他测试文件
afterEach(() => {
  delete process.env.AGENT_MODE
  delete process.env.DEEPSEEK_API_KEY
})
