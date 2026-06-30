/**
 * [OPENPRD 文件说明书]
 * ## 核心功能
 * 生活助手场景 agent。纯函数:text → SceneResult。
 *
 * ## MVP 实现
 * 用规则模板按 scenario 生成适老化事务指引。AGENT_MODE=agent 时可接 OpenClaw 增强。
 *
 * ## 安全边界
 * life 场景只做"提醒/记录/安排建议",不替老人做决策(如不替老人决定是否出门)。
 *
 * ## fail-open
 * 无法识别 → 通用生活事务兜底。
 */
import type { SceneResult } from '../types.ts'
import { LIFE_KEYWORDS } from './life-keywords.ts'

/** 生活助手子类目。 */
export type LifeScenario =
  | 'reminder'
  | 'schedule'
  | 'expense'
  | 'errand'
  | 'unknown'

/** 按场景给适老化的回答模板(规则产物)。 */
const TEMPLATES: Record<
  Exclude<LifeScenario, 'unknown'>,
  { title: string; summary: string; steps: readonly string[] }
> = {
  reminder: {
    title: '提醒备忘',
    summary: '怕忘的事我帮您记着。',
    steps: [
      '把要记的事说清楚:什么事、什么时候、要做什么。',
      '可以让孩子在手机日历里帮您设提醒,到点会响。',
      '也可以写在纸上,贴在冰箱或门上这些显眼的地方。',
    ],
  },
  schedule: {
    title: '日程安排',
    summary: '安排事情我帮您理一理。',
    steps: [
      '先把要做的事按时间排个顺序,先做什么后做什么。',
      '重要的事写下来,免得记混。',
      '出门的事要留够路上时间,别赶。',
    ],
  },
  expense: {
    title: '记账算账',
    summary: '花钱的事我帮您算。',
    steps: [
      '把每笔花了多少、花在什么上,记下来。',
      '可以用个小本子,也可以让孩子帮你在手机上记。',
      '每个月看一次,心里有数花了多少。',
    ],
  },
  errand: {
    title: '出门办事',
    summary: '出门的事我给您提个醒。',
    steps: [
      '出门前想清楚:去哪、办什么事、带什么东西(钥匙、手机、医保卡)。',
      '坐车看好线路,别坐错方向。',
      '身上别带太多现金,贵重物品贴身放好。',
    ],
  },
}

/** 识别生活子类目。 */
export function detectLifeScenario(text: string): LifeScenario {
  const normalized = text.toLowerCase().trim()
  if (!normalized) return 'unknown'
  for (const kw of LIFE_KEYWORDS) {
    if (normalized.includes(kw.keyword)) return kw.scenario
  }
  return 'unknown'
}

/**
 * 生活助手场景 agent 主函数:text → SceneResult。
 *
 * 命中关键词 → 对应 scenario 模板;未命中 → reminder 兜底(最常用事务)。
 * source='rules'(MVP);agent 增强后由上层覆盖。
 */
export function runLifeAgent(text: string): SceneResult {
  const scenario = detectLifeScenario(text)
  const tpl =
    scenario === 'unknown' ? TEMPLATES.reminder : TEMPLATES[scenario]

  return Object.freeze({
    scene: 'life',
    title: tpl.title,
    summary: tpl.summary,
    steps: tpl.steps,
    source: 'rules',
  })
}
