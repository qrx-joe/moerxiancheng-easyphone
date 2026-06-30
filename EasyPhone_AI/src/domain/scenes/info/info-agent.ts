/**
 * [OPENPRD 文件说明书]
 * ## 核心功能
 * 信息查询场景 agent。纯函数:text → SceneResult。
 *
 * ## MVP 实现
 * 用规则模板按 scenario 生成产物(无需真实算力)。
 * AGENT_MODE=agent 时,上层可接 OpenClaw 增强(本文件保持纯函数,增强在 agent-client)。
 *
 * ## fail-open
 * 任何无法识别的输入 → 通用查询兜底产物(不抛错,不阻塞流程)。
 *
 * ## 依赖
 * `../types.ts` 的 SceneResult;`./info-keywords.ts` 的 INFO_KEYWORDS。
 */
import type { SceneResult } from '../types.ts'
import { INFO_KEYWORDS } from './info-keywords.ts'

/** 信息查询子类目。 */
export type InfoScenario =
  | 'weather'
  | 'news'
  | 'date'
  | 'directory'
  | 'howto'
  | 'unknown'

/** 按场景给适老化的回答模板(规则产物)。 */
const TEMPLATES: Record<
  Exclude<InfoScenario, 'unknown'>,
  { title: string; summary: string; steps?: readonly string[] }
> = {
  weather: {
    title: '天气情况',
    summary: '今天天气我帮您查一下。',
    steps: [
      '打开手机上的天气软件(图标通常是个太阳或云)。',
      '首页就能看到今天的温度和是否下雨。',
      '出门前看一眼,决定带不带伞、穿多厚。',
    ],
  },
  news: {
    title: '今天的新闻',
    summary: '今天的大事我念给您听。',
    steps: [
      '可以打开手机里的"今日头条"或微信里的"看一看"。',
      '也可以打开电视看新闻联播。',
    ],
  },
  date: {
    title: '今天的日子',
    summary: '今天的日子我告诉您。',
    steps: [
      '看手机屏幕最上方,会显示今天几月几号、星期几。',
      '也可以对着手机说"嘿,今天星期几"。',
    ],
  },
  directory: {
    title: '电话查询',
    summary: '找电话号码我帮您。',
    steps: [
      '常用号码我帮您记着:报警 110,急救 120,火警 119,反诈 96110。',
      '银行、快递的客服,可以在他们的官方 App 里找。',
    ],
  },
  howto: {
    title: '生活小帮手',
    summary: '这个我帮您想想办法。',
    steps: [
      '您慢慢说,把问题讲清楚。',
      '我帮您一步一步来,不用急。',
    ],
  },
}

/**
 * 从输入识别信息查询子类目。
 * 返回 unknown 表示无明确匹配(上层用兜底产物)。
 */
export function detectInfoScenario(text: string): InfoScenario {
  const normalized = text.toLowerCase().trim()
  if (!normalized) return 'unknown'
  for (const kw of INFO_KEYWORDS) {
    if (normalized.includes(kw.keyword)) return kw.scenario
  }
  return 'unknown'
}

/**
 * 信息查询场景 agent 主函数:text → SceneResult。
 *
 * 命中关键词 → 对应 scenario 模板;未命中 → 通用查询兜底。
 * source='rules'(MVP);agent 增强后由上层覆盖 source='agent'。
 */
export function runInfoAgent(text: string): SceneResult {
  const scenario = detectInfoScenario(text)
  const tpl =
    scenario === 'unknown' ? TEMPLATES.howto : TEMPLATES[scenario]

  return Object.freeze({
    scene: 'info',
    title: tpl.title,
    summary: tpl.summary,
    ...(tpl.steps ? { steps: tpl.steps } : {}),
    source: 'rules',
  })
}
