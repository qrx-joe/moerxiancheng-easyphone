/**
 * [OPENPRD 文件说明书]
 * ## 核心功能
 * 场景意图分发器。规则优先 + agent 增强。
 *
 * ## 分发优先级(安全底线优先 —— 阶段2 核心不变量)
 *   1. **反诈优先**:先跑 classifyRiskByRules,high/critical → antifraud 场景。
 *      这是安全铁律:高风险输入永不分发到 info/health(保 16+12 不变量)。
 *   2. **场景关键词匹配**:低/中风险输入,按关键词分发到 info/health。
 *   3. **兜底**:都不命中 → info(信息查询通用兜底,最安全的中性场景)。
 *
 * ## 为什么反诈优先
 * 反诈是安全底线。如果"对方让我转账"被误分发到健康场景,就是安全事故。
 * 所以分发第一步必须是反诈判定,只有低/中风险才进入场景分发。
 *
 * ## 为什么不做 agent 优先分发
 * 延续项目"规则保险丝 + 智能体"哲学:规则快、确定、无依赖;
 * agent 慢、需算力、可能错。规则不命中时才考虑 agent 增强。
 * MVP 阶段 agent 增强在 agent-router 层(走 OpenClaw),本层只做规则分发。
 *
 * ## 输入
 * `dispatchScene(text)` → SceneDispatch { scene, classification }
 *
 * ## 输出
 * SceneDispatch —— 给 agent-router 决定 href:
 *   antifraud → /risk-alert(现有)
 *   info/health → /agent-result(新)
 *
 * ## 依赖
 * `../risk/classify-risk.ts` 的 classifyRiskByRules(反诈优先判定)
 * `../risk/types.ts` 的 RiskClassification + shouldStopGuidance
 * `./info/info-agent.ts` 的 detectInfoScenario
 * `./health/health-agent.ts` 的 detectHealthScenario
 *
 * ## 维护规则
 * - 改分发优先级 = 改安全边界,需 review + 补测试
 * - 新增场景:在 SCENE_DETECTORS 加一条 + 补测试
 */
import { classifyRiskByRules } from '../risk/classify-risk.ts'
import {
  shouldStopGuidance,
  type RiskClassification,
} from '../risk/types.ts'
import { detectHealthScenario } from './health/health-agent.ts'
import { detectInfoScenario } from './info/info-agent.ts'
import { detectLifeScenario } from './life/life-agent.ts'
import type { SceneType, SceneDispatch } from './types.ts'

/**
 * 场景探测器:子类目非 unknown 即认为命中该场景。
 * 顺序决定优先级:
 *   health(身体)→ life(事务)→ info(查询)
 * health 最优先:身体不适比日常事务更紧急;
 * life 优先于 info:life 关键词更具体(明天/提醒/买菜),info 是泛查询。
 */
const SCENE_DETECTORS: ReadonlyArray<{
  scene: Exclude<SceneType, 'antifraud'>
  detect: (text: string) => boolean
}> = Object.freeze([
  {
    scene: 'health',
    detect: (text) => detectHealthScenario(text) !== 'unknown',
  },
  {
    scene: 'life',
    detect: (text) => detectLifeScenario(text) !== 'unknown',
  },
  {
    scene: 'info',
    detect: (text) => detectInfoScenario(text) !== 'unknown',
  },
])

/**
 * 场景分发主函数。规则优先,反诈安全底线优先。
 *
 * @param text 用户原始输入(调用方已 trim 亦可,内部再 trim)
 * @returns SceneDispatch { scene, classification }
 *
 * 不变量(测试锁住):
 *   1. high/critical → 永远 antifraud(不分发到新场景)
 *   2. 反诈关键词命中(即便规则判 medium)→ antifraud 优先
 *   3. 健康/信息关键词命中 → 对应场景
 *   4. 都不命中 → info(通用兜底)
 */
export function dispatchScene(text: string): SceneDispatch {
  const trimmed = text.trim()
  const classification: RiskClassification = classifyRiskByRules(trimmed)

  // 1. 反诈安全底线:高风险永不分发到新场景
  if (shouldStopGuidance(classification.level)) {
    return { scene: 'antifraud', classification }
  }

  // 2. medium 风险(涉及金钱/隐私但可控):若命中反诈关键词,仍走反诈
  //    classifyRiskByRules 已把反诈关键词算进 classification,
  //    medium 说明命中了 medium 级反诈词(如首次绑卡),优先反诈更安全。
  if (
    classification.level === 'medium' &&
    classification.matchedKeywords.length > 0
  ) {
    return { scene: 'antifraud', classification }
  }

  // 3. 低风险:进入场景关键词分发
  for (const detector of SCENE_DETECTORS) {
    if (detector.detect(trimmed)) {
      return { scene: detector.scene, classification }
    }
  }

  // 4. 兜底:info(信息查询通用场景,最中性安全)
  return { scene: 'info', classification }
}
