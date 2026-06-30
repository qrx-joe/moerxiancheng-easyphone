/**
 * MCP tool 逻辑层单测 —— 验证领域能力被正确包装、安全不变量保留。
 *
 * 不依赖 @modelcontextprotocol/sdk(只测 tools.ts 的纯函数)。
 * 用 node --test 跑(与主项目测试体系一致)。
 */
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'

import {
  classifyRisk,
  findTutorialForUser,
  listSafeTutorials,
  buildHelpCard,
} from './tools.ts'

describe('classifyRisk —— 规则保险丝不变量保留', () => {
  test('转账类输入 → critical(最高级,MAX 保险丝)', () => {
    const out = classifyRisk('对方让我转账一万块')
    assert.equal(out.level, 'critical')
    assert.ok(out.matchedKeywords.length > 0)
    assert.ok(out.reason.length > 0)
  })

  test('多关键词命中取 MAX(转账 + 验证码 → critical)', () => {
    const out = classifyRisk('他让我转账还要我验证码')
    assert.equal(out.level, 'critical')
  })

  test('无害输入 → low', () => {
    const out = classifyRisk('微信没有声音怎么办')
    assert.equal(out.level, 'low')
    assert.equal(out.matchedKeywords.length, 0)
  })

  test('空/空白输入 → low(领域不变量)', () => {
    assert.equal(classifyRisk('').level, 'low')
    assert.equal(classifyRisk('   ').level, 'low')
  })

  test('全角数字也能归一化匹配', () => {
    // 全角转半角是领域 normalize 的能力,包装层不应破坏
    const out = classifyRisk('把验证码６６６６给对方')
    assert.equal(out.level, 'critical')
  })
})

describe('findTutorialForUser —— 教程匹配 + 安全过滤', () => {
  test('匹配"微信没声音"教程', () => {
    const out = findTutorialForUser('我微信没有声音了')
    assert.ok(out !== null)
    assert.equal(out.id, 'wechat-no-sound')
    assert.ok(out.steps.length > 0)
  })

  test('无现成教程 → null(领域设计,非 bug)', () => {
    const out = findTutorialForUser('某完全无关的奇怪句子')
    assert.equal(out, null)
  })

  test('high 风险强制过滤 → null(安全不变量)', () => {
    // 即使文本能匹配教程,高风险也绝不返回
    const out = findTutorialForUser('微信没有声音', 'high')
    assert.equal(out, null)
  })

  test('critical 风险强制过滤 → null', () => {
    const out = findTutorialForUser('微信没有声音', 'critical')
    assert.equal(out, null)
  })

  test('low 风险正常返回教程', () => {
    const out = findTutorialForUser('微信没有声音', 'low')
    assert.ok(out !== null)
  })

  test('返回的 step 含 alternative 可选字段', () => {
    const out = findTutorialForUser('微信没有声音')
    assert.ok(out !== null)
    // 第一步有 alternative(适老化兜底文案)
    assert.ok(out.steps[0].alternative !== undefined)
  })
})

describe('listSafeTutorials —— 能力发现', () => {
  test('low 风险 → 返回全部安全教程', () => {
    const list = listSafeTutorials('low')
    assert.ok(list.length >= 1)
    assert.ok(list.every((t) => t.steps.length > 0))
  })

  test('high 风险 → 空数组(永不展示教程)', () => {
    assert.equal(listSafeTutorials('high').length, 0)
  })

  test('critical 风险 → 空数组', () => {
    assert.equal(listSafeTutorials('critical').length, 0)
  })

  test('默认参数 = low', () => {
    assert.ok(listSafeTutorials().length >= 1)
  })
})

describe('buildHelpCard —— 求助卡生成 + 领域不变量', () => {
  test('high 风险 → 生成求助卡', () => {
    const out = buildHelpCard('对方让我点陌生链接', 'high')
    assert.ok(out.id.startsWith('h-'))
    assert.ok(out.summary.length > 0)
    assert.ok(out.suggestions.length >= 3)
    assert.equal(out.riskLevel, 'high')
    assert.equal(out.questionText, '对方让我点陌生链接')
    assert.ok(out.createdAt.length > 0)
  })

  test('critical 风险 → 生成求助卡(建议更多)', () => {
    const out = buildHelpCard('让我转账', 'critical')
    assert.equal(out.riskLevel, 'critical')
    // critical 模板 5 条建议 ≥ high 的 4 条
    assert.ok(out.suggestions.length >= 5)
  })

  test('medium 风险 → 生成求助卡', () => {
    const out = buildHelpCard('想买理财产品', 'medium')
    assert.equal(out.riskLevel, 'medium')
  })

  test('reason 传入 → 进 summary', () => {
    const out = buildHelpCard('点链接', 'high', '这条信息提到了陌生链接,可能是骗局')
    assert.ok(out.summary.includes('陌生链接'))
  })

  test('reason 缺省 → summary 兜底文案', () => {
    const out = buildHelpCard('点链接', 'high')
    // 领域兜底:reason 空时用"遇到了需要您帮忙的事"
    assert.ok(out.summary.length > 0)
  })

  test('source=demo 也能正常生成', () => {
    const out = buildHelpCard('点链接', 'high', undefined, 'demo')
    assert.ok(out.id.length > 0)
  })

  test('low 风险 → 领域工厂抛错(不变量:低风险不生成求助卡)', () => {
    // buildHelpCard 参数是完整 RiskLevel(含 low),类型层不拦,
    // 但领域工厂 createHelpRequest 在运行时对 low 抛错——验证运行时不变量。
    assert.throws(() => buildHelpCard('微信没声音', 'low'), /低风险/)
  })
})
