/**
 * [OPENPRD 文件说明书]
 * ## 核心功能
 * 多场景统一结果页(server)。据 scene 参数调对应 agent 重算 SceneResult,
 * 产物 props 传 client 组件。仿 /tutorial 和 /risk-alert 的无状态模式。
 *
 * ## 输入
 * URL searchParams: text(用户输入) + scene(场景提示)。
 *
 * ## 输出
 * 渲染 <AgentResultClient>,或 redirect 到安全位置。
 *
 * ## 定位(HICOOL 2026 · 阶段2)
 * info/health 场景的统一展示页。产物由 server 从 text 重算(不通过 URL 传产物),
 * 遵循项目"URL 驱动 + 服务端重算 + props 传 client"的无状态架构铁律。
 *
 * ## 安全
 * - 高风险 deep link 由 guardGuidanceRoute 拦截(防绕过分发直接进本页)
 * - scene 参数只接受白名单(info/health),非法值兜底 info
 * - 产物全 server 端生成,client 不接触原始 LLM 输出
 *
 * ## 依赖
 * next/navigation(redirect)、@/domain/scenes/scene-dispatcher、
 * @/domain/scenes/info/info-agent、@/domain/scenes/health/health-agent、
 * @/domain/routing/deep-link-guard、./agent-result-client。
 */
import { redirect } from 'next/navigation'

import { guardGuidanceRoute } from '@/domain/routing/deep-link-guard'
import { runHealthAgent } from '@/domain/scenes/health/health-agent'
import { runInfoAgent } from '@/domain/scenes/info/info-agent'
import { runLifeAgent } from '@/domain/scenes/life/life-agent'
import type { SceneResult } from '@/domain/scenes/types'
import { AgentResultClient } from './agent-result-client'

interface PageProps {
  searchParams: Promise<{ text?: string; scene?: string }>
}

/** scene 白名单(antifraud 不在此,它走 /risk-alert)。 */
const ALLOWED_SCENES = ['info', 'health', 'life'] as const
type AllowedScene = (typeof ALLOWED_SCENES)[number]

export default async function AgentResultPage({ searchParams }: PageProps) {
  const { text, scene } = await searchParams
  const cleanText = (text ?? '').trim()
  if (!cleanText) {
    redirect('/')
  }

  // Deep link 防御:手拼 URL 绕过首页时,高风险输入必须先收敛到 /risk-alert
  const guard = guardGuidanceRoute(cleanText)
  if (guard) {
    redirect(guard)
  }

  // scene 白名单校验:非法/缺失 → 兜底 info
  const safeScene: AllowedScene =
    scene === 'health'
      ? 'health'
      : scene === 'life'
        ? 'life'
        : 'info'

  // server 端重算产物(无状态铁律:产物不从 URL 来,从 text 重算)
  const result: SceneResult =
    safeScene === 'health'
      ? runHealthAgent(cleanText)
      : safeScene === 'life'
        ? runLifeAgent(cleanText)
        : runInfoAgent(cleanText)

  return <AgentResultClient text={cleanText} result={result} />
}
