/**
 * [OPENPRD 文件说明书]
 * ## 核心功能
 * `resolveLlmProvider` 单元测试 —— 算力提供方解析(阶段0 参赛改造)。
 *
 * ## 覆盖维度
 * 1. 默认(未设 LLM_PROVIDER)→ deepseek,行为与改造前一致(向后兼容)
 * 2. 显式 deepseek / musa / mtclaw-gateway / mock 各自正确解析
 * 3. musa/mtclaw 缺 key → apiKey='' (上层 client.isEnabled() 应返回 false)
 * 4. musa/mtclaw model/baseUrl 走默认值
 * 5. AI_RECHECK_TIMEOUT_MS 全局生效
 *
 * ## 依赖
 * node:test + node:assert/strict;`./llm-provider.ts`。
 *
 * ## 维护规则
 * - 新增 provider 必须补对应 case
 * - 改默认 model/baseUrl 要同步改这里的断言
 */
import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, test } from 'node:test'

import { resolveLlmProvider } from './llm-provider.ts'

/**
 * 用固定 env 调用,避免污染真实 process.env,且不依赖加载顺序。
 * resolveLlmProvider 接受可选 env 参数,正是为此设计。
 */
function resolveWith(env: Record<string, string | undefined>) {
  return resolveLlmProvider(env)
}

describe('resolveLlmProvider — 默认与向后兼容', () => {
  test('未设 LLM_PROVIDER → deepseek + 空 key(改造前行为)', () => {
    const { name, config } = resolveWith({})
    assert.equal(name, 'deepseek')
    assert.equal(config.apiKey, '')
    assert.equal(config.model, 'deepseek-chat')
    assert.equal(
      config.baseUrl,
      'https://api.deepseek.com/chat/completions',
    )
  })

  test('显式 LLM_PROVIDER=deepseek → 读 DEEPSEEK_* 配置', () => {
    const { name, config } = resolveWith({
      LLM_PROVIDER: 'deepseek',
      DEEPSEEK_API_KEY: 'sk-xxx',
      DEEPSEEK_MODEL: 'deepseek-reasoner',
      DEEPSEEK_BASE_URL: 'https://api.deepseek.com',
    })
    assert.equal(name, 'deepseek')
    assert.equal(config.apiKey, 'sk-xxx')
    assert.equal(config.model, 'deepseek-reasoner')
    assert.equal(config.baseUrl, 'https://api.deepseek.com')
  })

  test('LLM_PROVIDER 大小写不敏感(=DeepSeek 也能解析)', () => {
    const { name } = resolveWith({ LLM_PROVIDER: 'DeepSeek' })
    assert.equal(name, 'deepseek')
  })
})

describe('resolveLlmProvider — MUSA 国产算力', () => {
  test('provider=musa + 有 key → 正确解析', () => {
    const { name, config } = resolveWith({
      LLM_PROVIDER: 'musa',
      MUSA_API_KEY: 'musa-secret',
      MUSA_MODEL: 'musa-70b',
      MUSA_BASE_URL: 'http://aibook.local:8000/v1/chat/completions',
    })
    assert.equal(name, 'musa')
    assert.equal(config.apiKey, 'musa-secret')
    assert.equal(config.model, 'musa-70b')
    assert.equal(
      config.baseUrl,
      'http://aibook.local:8000/v1/chat/completions',
    )
  })

  test('provider=musa + 缺 key → apiKey=""(上层应 fail-open)', () => {
    const { config } = resolveWith({ LLM_PROVIDER: 'musa' })
    assert.equal(config.apiKey, '')
    // model/baseUrl 走默认
    assert.equal(config.model, 'musa-chat')
    assert.equal(
      config.baseUrl,
      'http://127.0.0.1:8000/v1/chat/completions',
    )
  })
})

describe('resolveLlmProvider — MTClaw 网关', () => {
  test('provider=mtclaw-gateway → 正确解析', () => {
    const { name, config } = resolveWith({
      LLM_PROVIDER: 'mtclaw-gateway',
      MTCLAW_API_KEY: 'mtclaw-secret',
      MTCLAW_MODEL: 'mtclaw-agent-v1',
      MTCLAW_BASE_URL: 'http://localhost:9000/v1/chat/completions',
    })
    assert.equal(name, 'mtclaw-gateway')
    assert.equal(config.apiKey, 'mtclaw-secret')
    assert.equal(config.model, 'mtclaw-agent-v1')
  })

  test('provider=mtclaw-gateway + 缺 key → apiKey=""', () => {
    const { config } = resolveWith({ LLM_PROVIDER: 'mtclaw-gateway' })
    assert.equal(config.apiKey, '')
  })
})

describe('resolveLlmProvider — mock 占位 provider', () => {
  test('provider=mock → 始终启用(有占位 key)', () => {
    const { name, config } = resolveWith({ LLM_PROVIDER: 'mock' })
    assert.equal(name, 'mock')
    // 占位 key 非空 → client.isEnabled() 为 true,可走 mock 拦截分支
    assert.ok(config.apiKey.length > 0)
    assert.equal(config.model, 'mock')
    assert.equal(config.baseUrl, 'mock://local')
  })

  test('provider=mock + 自定义占位值也能解析', () => {
    const { config } = resolveWith({
      LLM_PROVIDER: 'mock',
      MOCK_LLM_MODEL: 'mock-qwen',
    })
    assert.equal(config.model, 'mock-qwen')
  })
})

describe('resolveLlmProvider — 超时配置', () => {
  test('AI_RECHECK_TIMEOUT_MS 全局生效(各 provider 共享)', () => {
    const { config } = resolveWith({
      LLM_PROVIDER: 'musa',
      AI_RECHECK_TIMEOUT_MS: '5000',
    })
    assert.equal(config.timeoutMs, 5000)
  })

  test('非法/缺失超时 → 默认 2000', () => {
    assert.equal(resolveWith({ AI_RECHECK_TIMEOUT_MS: 'abc' }).config.timeoutMs, 2000)
    assert.equal(resolveWith({ AI_RECHECK_TIMEOUT_MS: '-1' }).config.timeoutMs, 2000)
    assert.equal(resolveWith({}).config.timeoutMs, 2000)
  })
})
