/**
 * [OPENPRD 文件说明书]
 * ## 核心功能
 * 健康关怀场景的关键词库。用于 scene-dispatcher 的规则分发。
 *
 * ## 注意(安全边界)
 * 健康场景只做"提醒/常识",不做"诊断/用药建议"——后者有医疗风险。
 * 关键词设计聚焦:用药提醒、症状记录、复诊提示、健康常识。
 * 真正的用药剂量/诊断永远让老人"问医生",助手只帮"记/提醒"。
 */
import type { HealthScenario } from './health-agent.ts'

export interface HealthKeyword {
  readonly keyword: string
  readonly scenario: HealthScenario
}

export const HEALTH_KEYWORDS: readonly HealthKeyword[] = Object.freeze([
  // 用药提醒(老人常说"该吃药了吗""药吃没吃""忘吃药")
  { keyword: '吃药', scenario: 'medication' },
  { keyword: '服药', scenario: 'medication' },
  { keyword: '药忘了', scenario: 'medication' },
  { keyword: '该吃药', scenario: 'medication' },
  { keyword: '忘吃药', scenario: 'medication' },
  { keyword: '降压药', scenario: 'medication' },
  { keyword: '降糖药', scenario: 'medication' },
  { keyword: '感冒药', scenario: 'medication' },
  { keyword: '止痛药', scenario: 'medication' },
  { keyword: '忘了吃药', scenario: 'medication' },
  // 症状记录(老人真实说法:各部位疼痛 + 常见不适)
  { keyword: '不舒服', scenario: 'symptom' },
  { keyword: '头晕', scenario: 'symptom' },
  { keyword: '头疼', scenario: 'symptom' },
  { keyword: '头痛', scenario: 'symptom' },
  { keyword: '胸闷', scenario: 'symptom' },
  { keyword: '胸口疼', scenario: 'symptom' },
  { keyword: '失眠', scenario: 'symptom' },
  { keyword: '睡不着', scenario: 'symptom' },
  { keyword: '胃不舒服', scenario: 'symptom' },
  { keyword: '胃疼', scenario: 'symptom' },
  { keyword: '肚子疼', scenario: 'symptom' },
  { keyword: '拉肚子', scenario: 'symptom' },
  { keyword: '咳嗽', scenario: 'symptom' },
  { keyword: '腿疼', scenario: 'symptom' },
  { keyword: '腰疼', scenario: 'symptom' },
  { keyword: '腿脚不好', scenario: 'symptom' },
  { keyword: '眼睛花', scenario: 'symptom' },
  { keyword: '看不清', scenario: 'symptom' },
  { keyword: '耳朵背', scenario: 'symptom' },
  { keyword: '听不清', scenario: 'symptom' },
  { keyword: '没力气', scenario: 'symptom' },
  { keyword: '没精神', scenario: 'symptom' },
  // 复诊/就医(注意:"医保卡异常"等在反诈库,不在此重复)
  { keyword: '复诊', scenario: 'followup' },
  { keyword: '复查', scenario: 'followup' },
  { keyword: '挂号', scenario: 'followup' },
  { keyword: '看医生', scenario: 'followup' },
  { keyword: '看病', scenario: 'followup' },
  { keyword: '医院', scenario: 'followup' },
  { keyword: '体检', scenario: 'followup' },
  { keyword: '看牙', scenario: 'followup' },
  { keyword: '牙疼', scenario: 'followup' },
  // 健康常识(老人常关心:血压血糖指标 + 日常保健)
  { keyword: '血压', scenario: 'knowledge' },
  { keyword: '血压高', scenario: 'knowledge' },
  { keyword: '血糖', scenario: 'knowledge' },
  { keyword: '血糖高', scenario: 'knowledge' },
  { keyword: '锻炼', scenario: 'knowledge' },
  { keyword: '散步', scenario: 'knowledge' },
  { keyword: '饮食', scenario: 'knowledge' },
  { keyword: '养生', scenario: 'knowledge' },
  { keyword: '保健品', scenario: 'knowledge' },
  { keyword: '体检报告', scenario: 'knowledge' },
])
