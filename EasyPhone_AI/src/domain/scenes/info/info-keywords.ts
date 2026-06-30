/**
 * [OPENPRD 文件说明书]
 * ## 核心功能
 * 信息查询场景的关键词库。用于 scene-dispatcher 的规则分发。
 *
 * ## 设计(同 risk-keywords 哲学)
 * - 关键词小写存储(分发前 normalize)。
 * - 子类目(scenario)便于产物生成时给更精准的回答。
 * - 纯数据,无逻辑。
 *
 * ## 维护规则
 * 扩库按"真实用户输入驱动",不凭想象写。
 */
import type { InfoScenario } from './info-agent.ts'

export interface InfoKeyword {
  readonly keyword: string
  readonly scenario: InfoScenario
}

/**
 * 信息查询关键词。覆盖天气/新闻/日历/黄页/生活常识五类。
 * 每条只属于一个 scenario(同 risk-keywords 决策:避免同义重复维护负担)。
 */
export const INFO_KEYWORDS: readonly InfoKeyword[] = Object.freeze([
  // 天气(老人常说"会不会下雨""要不要带伞""穿多厚")
  { keyword: '天气', scenario: 'weather' },
  { keyword: '下雨', scenario: 'weather' },
  { keyword: '会不会下雨', scenario: 'weather' },
  { keyword: '带伞', scenario: 'weather' },
  { keyword: '气温', scenario: 'weather' },
  { keyword: '多少度', scenario: 'weather' },
  { keyword: '穿什么', scenario: 'weather' },
  { keyword: '穿多厚', scenario: 'weather' },
  { keyword: '穿多少', scenario: 'weather' },
  { keyword: '冷不冷', scenario: 'weather' },
  { keyword: '热不热', scenario: 'weather' },
  { keyword: '下雪', scenario: 'weather' },
  { keyword: '刮风', scenario: 'weather' },
  // 新闻(老人常说"今天有啥大事""出了什么事")
  { keyword: '新闻', scenario: 'news' },
  { keyword: '时事', scenario: 'news' },
  { keyword: '今天发生', scenario: 'news' },
  { keyword: '有啥大事', scenario: 'news' },
  { keyword: '出了什么事', scenario: 'news' },
  { keyword: '大事', scenario: 'news' },
  // 日历/时间(注意:"明天"归 life 场景,此处不放,避免冲突死词)
  { keyword: '今天', scenario: 'date' },
  { keyword: '星期几', scenario: 'date' },
  { keyword: '几号', scenario: 'date' },
  { keyword: '节假日', scenario: 'date' },
  { keyword: '放假', scenario: 'date' },
  { keyword: '什么时候', scenario: 'date' },
  // 黄页/电话(老人常问"某某电话多少""怎么找客服")
  { keyword: '电话', scenario: 'directory' },
  { keyword: '客服', scenario: 'directory' },
  { keyword: '怎么联系', scenario: 'directory' },
  { keyword: '热线', scenario: 'directory' },
  { keyword: '电话多少', scenario: 'directory' },
  { keyword: '号码多少', scenario: 'directory' },
  { keyword: '怎么找', scenario: 'directory' },
  // 生活常识(老人常问"这个怎么用""是干嘛的")
  { keyword: '怎么做', scenario: 'howto' },
  { keyword: '怎么办', scenario: 'howto' },
  { keyword: '是什么', scenario: 'howto' },
  { keyword: '是干嘛的', scenario: 'howto' },
  { keyword: '怎么用', scenario: 'howto' },
  { keyword: '啥意思', scenario: 'howto' },
])
