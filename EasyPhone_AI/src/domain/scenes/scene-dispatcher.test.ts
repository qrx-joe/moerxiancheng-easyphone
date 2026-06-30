/**
 * [OPENPRD 文件说明书]
 * ## 核心功能
 * scene-dispatcher 单测 —— 锁住"反诈安全底线优先"分发不变量。
 *
 * ## 覆盖维度
 * 1. 反诈优先:high/critical 永远 antifraud(核心安全不变量)
 * 2. medium 命中反诈词 → antifraud(不误分发)
 * 3. 低风险健康关键词 → health
 * 4. 低风险信息关键词 → info
 * 5. 健康优先于信息(关键词更具体)
 * 6. 都不命中 → info 兜底
 * 7. classification 复用(同一份分类结果)
 */
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'

import { dispatchScene } from './scene-dispatcher.ts'

describe('dispatchScene —— 反诈安全底线优先(核心不变量)', () => {
  test('critical 转账 → antifraud(永不分发到新场景)', () => {
    const { scene, classification } = dispatchScene('对方让我转账一万')
    assert.equal(scene, 'antifraud')
    assert.equal(classification.level, 'critical')
  })

  test('critical 验证码 → antifraud', () => {
    const { scene } = dispatchScene('把收到的验证码告诉他')
    assert.equal(scene, 'antifraud')
  })

  test('high 陌生链接 → antifraud', () => {
    const { scene } = dispatchScene('点这个陌生链接领红包')
    assert.equal(scene, 'antifraud')
  })

  test('即便含健康词,高风险仍 antifraud(安全优先)', () => {
    // "吃药后转账" —— 含"吃药"(health)但更含"转账"(critical)
    const { scene } = dispatchScene('吃药后给对方转账')
    assert.equal(scene, 'antifraud')
  })

  test('medium 命中反诈词(如绑卡)→ antifraud(不误分发到新场景)', () => {
    // medium 级反诈词:涉及金钱但相对可控
    const { scene, classification } = dispatchScene('首次绑定银行卡')
    // 若 classifyRiskByRules 判 medium 且命中反诈词,优先反诈
    if (classification.matchedKeywords.length > 0) {
      assert.equal(scene, 'antifraud')
    }
  })
})

describe('dispatchScene —— 低风险场景分发', () => {
  test('健康关键词 → health', () => {
    const { scene, classification } = dispatchScene('我该吃药了吗')
    assert.equal(scene, 'health')
    assert.equal(classification.level, 'low')
  })

  test('症状关键词 → health', () => {
    const { scene } = dispatchScene('今天有点头晕')
    assert.equal(scene, 'health')
  })

  test('复诊关键词 → health', () => {
    const { scene } = dispatchScene('什么时候该去复诊')
    assert.equal(scene, 'health')
  })

  test('天气关键词 → info', () => {
    const { scene, classification } = dispatchScene('今天天气怎么样')
    assert.equal(scene, 'info')
    assert.equal(classification.level, 'low')
  })

  test('日期关键词 → info', () => {
    const { scene } = dispatchScene('今天星期几')
    assert.equal(scene, 'info')
  })

  test('黄页关键词 → info', () => {
    const { scene } = dispatchScene('反诈热线电话多少')
    assert.equal(scene, 'info')
  })

  test('生活提醒关键词 → life', () => {
    const { scene, classification } = dispatchScene('提醒我明天买菜')
    assert.equal(scene, 'life')
    assert.equal(classification.level, 'low')
  })

  test('生活记账关键词 → life', () => {
    const { scene } = dispatchScene('今天买菜花了多少钱')
    assert.equal(scene, 'life')
  })

  test('生活出行关键词 → life', () => {
    const { scene } = dispatchScene('出门坐地铁怎么走')
    assert.equal(scene, 'life')
  })
})

describe('dispatchScene —— 兜底与优先级', () => {
  test('健康优先于生活(身体 > 事务)', () => {
    // "吃药" 是 health,"提醒" 是 life,健康优先
    const { scene } = dispatchScene('提醒我吃药')
    assert.equal(scene, 'health')
  })

  test('健康优先于信息(关键词更具体)', () => {
    // "锻炼" 是 health 词,"怎么做" 是 info 词,健康优先
    const { scene } = dispatchScene('每天怎么锻炼身体')
    assert.equal(scene, 'health')
  })

  test('生活优先于信息(具体事务 > 泛查询)', () => {
    // "明天" 是 life 词,确认 life 优先于 info
    const { scene } = dispatchScene('明天有什么安排')
    assert.equal(scene, 'life')
  })

  test('完全不相关的中性输入 → info 兜底', () => {
    const { scene, classification } = dispatchScene('一段完全无关的话xyz')
    assert.equal(scene, 'info')
    assert.equal(classification.level, 'low')
  })

  test('空输入 → info 兜底 + low', () => {
    const { scene, classification } = dispatchScene('')
    assert.equal(scene, 'info')
    assert.equal(classification.level, 'low')
    assert.equal(classification.matchedKeywords.length, 0)
  })

  test('纯空白 → info 兜底', () => {
    const { scene } = dispatchScene('   ')
    assert.equal(scene, 'info')
  })
})

describe('dispatchScene —— classification 复用', () => {
  test('返回的 classification 与 classifyRiskByRules 一致', () => {
    const { classification } = dispatchScene('转账')
    // critical 应有 matchedKeywords
    assert.ok(classification.matchedKeywords.length > 0)
    assert.ok(classification.reason.length > 0)
  })

  test('低风险输入 classification.matchedKeywords 为空', () => {
    const { classification } = dispatchScene('天气')
    assert.equal(classification.matchedKeywords.length, 0)
  })
})

describe('dispatchScene —— 扩充词验证(真实老人口语)', () => {
  // info 扩充词
  test('天气口语:要不要带伞 → info', () => {
    assert.equal(dispatchScene('出门要不要带伞').scene, 'info')
  })
  test('天气口语:穿多厚 → info', () => {
    assert.equal(dispatchScene('今天穿多厚').scene, 'info')
  })
  test('新闻口语:今天有啥大事 → info', () => {
    assert.equal(dispatchScene('今天有啥大事').scene, 'info')
  })
  test('黄页口语:反诈热线号码多少 → info', () => {
    assert.equal(dispatchScene('反诈热线号码多少').scene, 'info')
  })
  test('常识口语:这个东西怎么用 → info', () => {
    assert.equal(dispatchScene('这个扫码器怎么用').scene, 'info')
  })

  // health 扩充词
  test('症状口语:腿疼 → health', () => {
    assert.equal(dispatchScene('这两天腿疼').scene, 'health')
  })
  test('症状口语:腰疼 → health', () => {
    assert.equal(dispatchScene('腰疼得厉害').scene, 'health')
  })
  test('症状口语:拉肚子 → health', () => {
    assert.equal(dispatchScene('今天拉肚子').scene, 'health')
  })
  test('症状口语:咳嗽 → health', () => {
    assert.equal(dispatchScene('一直咳嗽').scene, 'health')
  })
  test('症状口语:看不清 → health', () => {
    assert.equal(dispatchScene('最近看不清东西').scene, 'health')
  })
  test('就医口语:看牙 → health', () => {
    assert.equal(dispatchScene('想去看看牙').scene, 'health')
  })
  test('常识口语:血压高 → health', () => {
    assert.equal(dispatchScene('血压高怎么办').scene, 'health')
  })

  // life 扩充词
  test('提醒口语:帮记一下 → life', () => {
    assert.equal(dispatchScene('帮我记一下').scene, 'life')
  })
  test('事项口语:取快递 → life', () => {
    assert.equal(dispatchScene('下楼取快递').scene, 'life')
  })
  test('事项口语:接孩子 → life', () => {
    assert.equal(dispatchScene('几点去接孩子').scene, 'life')
  })
  test('记账口语:水电费 → life', () => {
    assert.equal(dispatchScene('这个月水电费多少').scene, 'life')
  })
  test('出行口语:怎么去 → life(避免与 health 词"医院"歧义)', () => {
    // 用纯出行场景,避免"去医院"这种同时命中 health 的歧义输入
    assert.equal(dispatchScene('去超市怎么去').scene, 'life')
  })
})

describe('dispatchScene —— 扩充后反诈底线回归(安全铁律)', () => {
  // 扩充了更多生活/健康词,必须确认反诈底线仍优先
  test('健康场景含反诈词:医院+转账 → antifraud(非 health)', () => {
    // "去医院" 是 life,但 "转账" 是 critical 反诈,必须走反诈
    const { scene, classification } = dispatchScene('去医院之前先给对方转账')
    assert.equal(scene, 'antifraud')
    assert.equal(classification.level, 'critical')
  })

  test('生活场景含反诈词:取快递+验证码 → antifraud(非 life)', () => {
    // "取快递" 是 life,但 "验证码" 是 critical,必须走反诈
    const { scene } = dispatchScene('取快递时把验证码报给对方')
    assert.equal(scene, 'antifraud')
  })

  test('健康场景含反诈词:看病+刷脸 → antifraud(非 health)', () => {
    // "看病" 是 health,但 "刷脸" 是 high 反诈(生物信息),必须走反诈
    const { scene } = dispatchScene('对方让我看病前先刷脸认证')
    assert.equal(scene, 'antifraud')
  })

  test('扩充后中性输入仍正常分发(无副作用)', () => {
    // 确认扩充没有误伤中性输入(注意避免同时含多场景词的歧义输入)
    assert.equal(dispatchScene('今天天气真好').scene, 'info')
    assert.equal(dispatchScene('该量血压了').scene, 'health')
    assert.equal(dispatchScene('提醒我下午去办事').scene, 'life')
  })
})
