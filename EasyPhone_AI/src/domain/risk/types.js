"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RISK_RANK = void 0;
exports.shouldStopGuidance = shouldStopGuidance;
/**
 * 风险等级的数值优先级,数字越大风险越高。
 *
 * 用于"取最大值合并"的场景:同一段输入可能命中多个等级的关键词,
 * 永远按最高的算 —— 这是安全核心,不能反过来。
 */
exports.RISK_RANK = {
    low: 0,
    medium: 1,
    high: 2,
    critical: 3,
};
/**
 * 是否应当停止常规教程,转入风险提醒页。
 *
 * 抽成独立函数,避免在 UI、AI 合并、测试等多处写死
 * `level === 'high' || level === 'critical'` 这种重复判断
 * (规避 CLAUDE.md 里的"冗余"坏味道)。
 */
function shouldStopGuidance(level) {
    return exports.RISK_RANK[level] >= exports.RISK_RANK.high;
}
//# sourceMappingURL=types.js.map