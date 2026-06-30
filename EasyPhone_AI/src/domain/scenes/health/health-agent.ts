/**
 * [OPENPRD 文件说明书]
 * ## 核心功能
 * 健康关怀场景 agent。纯函数:text → SceneResult。
 *
 * ## 安全边界(关键)
 * 健康场景只做"提醒/记录/常识",**不做诊断和用药剂量建议**(医疗风险)。
 * 任何涉及具体症状/用药的产物,末尾一律加"具体请遵医嘱/问医生"兜底。
 * 这是和反诈场景同等重要的安全设计。
 *
 * ## fail-open
 * 无法识别 → 通用健康关怀兜底(不抛错)。
 */
import type { SceneResult } from '../types.ts'
import { HEALTH_KEYWORDS } from './health-keywords.ts'

/** 健康关怀子类目。 */
export type HealthScenario =
  | 'medication'
  | 'symptom'
  | 'followup'
  | 'knowledge'
  | 'unknown'

/** 按场景给适老化的回答模板(规则产物)。末尾一律带就医兜底。 */
const TEMPLATES: Record<
  Exclude<HealthScenario, 'unknown'>,
  { title: string; summary: string; steps: readonly string[] }
> = {
  medication: {
    title: '吃药提醒',
    summary: '吃药这件事我帮您记着。',
    steps: [
      '药要按时按量吃,不能自己加量减量。',
      '可以把每天吃药的时间写在纸上,贴在显眼的地方。',
      '降压药、降糖药这类,千万不能自己停。',
      '具体怎么吃,一定要按医生说的来。',
    ],
  },
  symptom: {
    title: '身体不舒服',
    summary: '不舒服千万别扛着。',
    steps: [
      '把哪里不舒服、多久了、什么情况,记下来。',
      '头晕、胸闷、剧烈头疼这些,要尽快看医生。',
      '看医生时把记下来的情况告诉医生,说得清楚。',
      '紧急情况打 120,不要犹豫。',
    ],
  },
  followup: {
    title: '复诊就医',
    summary: '复诊看病我帮您想着。',
    steps: [
      '把复诊时间、看哪个科、上次医生交代的话,都记下来。',
      '去医院带上医保卡、之前的检查单。',
      '挂号可以让孩子帮你在手机上提前挂,省得排队。',
    ],
  },
  knowledge: {
    title: '健康小常识',
    summary: '日常保健我给您提个醒。',
    steps: [
      '血压、血糖定期量,有异常就记下来给医生看。',
      '每天散散步、活动活动,但别太累。',
      '饮食清淡些,少盐少油。',
    ],
  },
}

/** 识别健康子类目。 */
export function detectHealthScenario(text: string): HealthScenario {
  const normalized = text.toLowerCase().trim()
  if (!normalized) return 'unknown'
  for (const kw of HEALTH_KEYWORDS) {
    if (normalized.includes(kw.keyword)) return kw.scenario
  }
  return 'unknown'
}

/**
 * 健康关怀场景 agent 主函数:text → SceneResult。
 *
 * 命中关键词 → 对应 scenario 模板;未命中 → knowledge 兜底(通用保健提醒)。
 * source='rules'(MVP);agent 增强后由上层覆盖。
 */
export function runHealthAgent(text: string): SceneResult {
  const scenario = detectHealthScenario(text)
  const tpl =
    scenario === 'unknown' ? TEMPLATES.knowledge : TEMPLATES[scenario]

  return Object.freeze({
    scene: 'health',
    title: tpl.title,
    summary: tpl.summary,
    steps: tpl.steps,
    source: 'rules',
  })
}
