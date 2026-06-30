'use client'

/**
 * [OPENPRD 文件说明书]
 * ## 核心功能
 * 多场景结果展示 client 组件。接收 server 重算的 SceneResult,适老化渲染。
 *
 * ## 输入
 * props.text(原始问题,回显用)、props.result(server 重算的 SceneResult)。
 *
 * ## 输出
 * 场景标题 + summary + 分步说明 + 语音播报 + 返回首页。
 *
 * ## 定位
 * 纯展示组件,不做风险判断/分发(已在 server 完成)。复用适老化样式约定。
 *
 * ## 依赖
 * react、next/link、@/domain/scenes/types(SceneResult)、
 * @/lib/speech/speak-button、@/lib/speech/speech-rate。
 */
import Link from 'next/link'

import type { SceneResult } from '@/domain/scenes/types'
import { SpeakButton } from '@/lib/speech/speak-button'
import { SpeechRateControl } from '@/lib/speech/speech-rate'

interface Props {
  text: string
  result: SceneResult
}

/** 场景图标 + 中文名(给标题区用)。 */
const SCENE_META: Record<SceneResult['scene'], { emoji: string; label: string }> = {
  info: { emoji: 'ℹ️', label: '信息查询' },
  health: { emoji: '💊', label: '健康关怀' },
  life: { emoji: '📋', label: '生活助手' },
}

export function AgentResultClient({ text, result }: Props) {
  const meta = SCENE_META[result.scene]
  // 语音播报全文:title + summary + steps
  const speakText = [
    result.title,
    result.summary,
    ...(result.steps ?? []),
  ].join('。')

  return (
    <main className="flex flex-col items-center min-h-full w-full max-w-2xl mx-auto px-6 py-8 sm:py-12">
      {/* 标题区:场景标识 + 用户问题 */}
      <header className="w-full text-center mb-6">
        <p className="text-base text-(--color-muted) mb-1">{meta.label}</p>
        <div className="text-5xl mb-3" aria-hidden>
          {meta.emoji}
        </div>
        <p className="text-lg sm:text-xl text-(--color-foreground) mb-3 break-words">
          「{text}」
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold">{result.title}</h1>
      </header>

      {/* 语速控制(适老化) */}
      <section className="w-full mb-4">
        <SpeechRateControl />
      </section>

      {/* 核心回答(summary) */}
      <section className="w-full mb-6 px-6 py-5 rounded-2xl bg-(--color-primary-soft) border border-(--color-border)">
        <p className="text-xl sm:text-2xl leading-relaxed text-(--color-foreground)">
          {result.summary}
        </p>
        <div className="mt-4">
          <SpeakButton text={speakText} />
        </div>
      </section>

      {/* 分步说明(若有) */}
      {result.steps && result.steps.length > 0 && (
        <section className="w-full mb-8">
          <h2 className="text-lg text-(--color-muted) mb-3 px-1">您可以这样做</h2>
          <ol className="flex flex-col gap-3">
            {result.steps.map((step, i) => (
              <li
                key={i}
                className="w-full min-h-[64px] px-5 py-4 rounded-xl bg-white border border-(--color-border) flex items-start gap-4"
              >
                <span
                  className="flex-shrink-0 w-8 h-8 rounded-full bg-(--color-primary) text-white text-base font-semibold flex items-center justify-center"
                  aria-hidden
                >
                  {i + 1}
                </span>
                <span className="flex-1 text-lg sm:text-xl leading-relaxed text-(--color-foreground) pt-0.5">
                  {step}
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* 产物来源标识(答辩/审计用,小字) */}
      <p className="text-sm text-(--color-muted) mb-6">
        {result.source === 'agent' ? '由智能体生成' : '由规则引擎生成'}
      </p>

      {/* 返回首页 */}
      <Link
        href="/"
        className="w-full text-center min-h-[64px] px-6 py-3 rounded-xl bg-(--color-primary) hover:bg-(--color-primary-hover) text-white text-xl font-semibold flex items-center justify-center"
      >
        返回首页
      </Link>
    </main>
  )
}
