/**
 * [OPENPRD 文件说明书]
 * ## 核心功能
 * 生活助手场景的关键词库。用于 scene-dispatcher 的规则分发。
 *
 * ## 场景定位
 * 覆盖老人日常事务管理:提醒/备忘/记账/事项安排。
 * 与 health 区分:health 管"身体",life 管"事情";
 * 与 info 区分:info 管"查询",life 管"记录/安排"。
 *
 * ## 注意(与 health 的边界)
 * "吃药提醒"归 health(身体相关);"记一下明天买菜"归 life(事务)。
 * 关键词设计避免与 health 重叠。
 */
import type { LifeScenario } from './life-agent.ts'

export interface LifeKeyword {
  readonly keyword: string
  readonly scenario: LifeScenario
}

export const LIFE_KEYWORDS: readonly LifeKeyword[] = Object.freeze([
  // 提醒/备忘(老人常说"记着点""别忘了""怕忘了")
  { keyword: '提醒', scenario: 'reminder' },
  { keyword: '别忘了', scenario: 'reminder' },
  { keyword: '记一下', scenario: 'reminder' },
  { keyword: '备忘', scenario: 'reminder' },
  { keyword: '怕忘', scenario: 'reminder' },
  { keyword: '怕忘记', scenario: 'reminder' },
  { keyword: '记着', scenario: 'reminder' },
  { keyword: '别忘', scenario: 'reminder' },
  { keyword: '帮我想着', scenario: 'reminder' },
  { keyword: '帮记', scenario: 'reminder' },
  { keyword: '备忘录', scenario: 'reminder' },
  // 事项/安排(老人常说"明天干啥""几点出门""有什么事")
  { keyword: '明天', scenario: 'schedule' },
  { keyword: '后天', scenario: 'schedule' },
  { keyword: '几点', scenario: 'schedule' },
  { keyword: '安排', scenario: 'schedule' },
  { keyword: '约定', scenario: 'schedule' },
  { keyword: '有什么事', scenario: 'schedule' },
  { keyword: '干什么', scenario: 'schedule' },
  { keyword: '干啥', scenario: 'schedule' },
  { keyword: '办事', scenario: 'schedule' },
  { keyword: '取快递', scenario: 'schedule' },
  { keyword: '接孩子', scenario: 'schedule' },
  { keyword: '去超市', scenario: 'schedule' },
  // 记账/花钱(注意:"退款/中奖/补贴"在反诈库,不在此重复)
  { keyword: '记账', scenario: 'expense' },
  { keyword: '花了多少', scenario: 'expense' },
  { keyword: '花了钱', scenario: 'expense' },
  { keyword: '多少钱', scenario: 'expense' },
  { keyword: '买贵了', scenario: 'expense' },
  { keyword: '算账', scenario: 'expense' },
  { keyword: '水电费', scenario: 'expense' },
  { keyword: '话费', scenario: 'expense' },
  { keyword: '养老金', scenario: 'expense' },
  // 出行(老人常说"怎么坐车""去哪坐地铁")。
  // 注意:不放裸词"出门"——太泛,会吞掉"出门要不要带伞"(天气)等场景;
  // 出行场景由"怎么走/怎么去/坐车/打车"等更具体的词覆盖。
  { keyword: '买菜', scenario: 'errand' },
  { keyword: '坐车', scenario: 'errand' },
  { keyword: '坐地铁', scenario: 'errand' },
  { keyword: '坐公交', scenario: 'errand' },
  { keyword: '怎么走', scenario: 'errand' },
  { keyword: '怎么去', scenario: 'errand' },
  { keyword: '打车', scenario: 'errand' },
  { keyword: '坐几路', scenario: 'errand' },
  { keyword: '排队', scenario: 'errand' },
])
