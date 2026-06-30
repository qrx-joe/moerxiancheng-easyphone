/**
 * [OPENPRD 文件说明书]
 * ## 核心功能
 * 多场景类型协议层。SceneType 联合类型 + SceneResult 产物接口。
 *
 * ## 背景(HICOOL 2026 · 阶段2 多工作场景)
 * 从单场景(反诈)扩展到多场景(信息查询/健康关怀),需要一个统一的场景产物契约,
 * 让 /agent-result 页能据 scene 参数调对应 agent 重算同一形态的产物。
 *
 * ## 设计原则
 * 1. **与 RiskClassification 同构**:产物全 readonly + 冻结,遵循项目数据最小化原则。
 * 2. **服务端重算友好**:SceneResult 仅含可从 text 重算的纯数据,不含一次性状态
 *    (延续项目"URL 驱动 + 服务端重算"的无状态架构)。
 * 3. **场景无关**:接口对 info/health/未来场景通用,新增场景不改本接口。
 *
 * ## 依赖
 * 无运行时依赖(纯类型)。
 */

/**
 * 场景类型。
 * - antifraud: 反诈安全(原核心,高风险走 /risk-alert,不产生 SceneResult)
 * - info: 信息查询(天气/新闻/日历/黄页)
 * - health: 健康关怀(用药/症状/复诊)
 * - life: 生活助手(提醒/备忘/记账/出行)
 *
 * antifraud 在 SceneType 里保留是为了"分发结果完整性",但反诈实际走 /risk-alert
 * 不产生 SceneResult(它的产物是 HelpRequest,已有独立类型)。
 */
export type SceneType = 'antifraud' | 'info' | 'health' | 'life'

/**
 * 场景产物。/agent-result 页据此渲染。
 *
 * - scene:    来源场景(供 UI 显示场景标识/审计)。
 * - title:    大标题(适老化,如"今天天气情况")。
 * - summary:  一句话核心回答(老人一眼懂)。
 * - steps:    可选分步说明(如健康关怀的用药步骤)。
 * - source:   区分规则产物 vs agent 产物(审计/答辩用)。
 *
 * 字段全 readonly,服务端生成后冻结(防"显示后又偷改",同 HelpRequest 哲学)。
 */
export interface SceneResult {
  readonly scene: Exclude<SceneType, 'antifraud'>
  readonly title: string
  readonly summary: string
  readonly steps?: readonly string[]
  readonly source: 'rules' | 'agent'
}

/**
 * 场景分发结果。
 *
 * - scene:         分发到的场景。
 * - classification: 反诈分类结果(复用 buildRouteForInput 的同一份,避免二次跑分类)。
 *
 * antifraud 时上层走 /risk-alert;info/health 时上层走 /agent-result。
 */
export interface SceneDispatch {
  readonly scene: SceneType
  readonly classification: import('../risk/types.ts').RiskClassification
}
