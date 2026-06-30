#!/usr/bin/env node
/**
 * EasyPhone AI MCP-Server 入口 (HICOOL 2026 · 阶段1)
 *
 * 把 EasyPhone 的领域能力(风险研判 / 分步教学 / 家人求助卡)通过 MCP 协议
 * 暴露给 OpenClaw 智能体框架,让 agent 编排时可调用这些工具。
 *
 * 注册到 OpenClaw:
 *   openclaw mcp add easyphone-tools --command node --args <repo>/mcp-server/dist/server.js
 *
 * 运行方式:stdio 传输(OpenClaw 把本进程作为子进程拉起,通过 stdin/stdout 通信)。
 *
 * 维护规则:
 * - 不要在本文件写 console.log(stdout 是 MCP 传输通道,会被污染)。
 *   调试用 console.error(走 stderr)。
 * - 新增 tool:在 tools.ts 加纯函数,在这里加 server.tool() 注册。
 */

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { z } from 'zod'

import {
  classifyRisk,
  findTutorialForUser,
  listSafeTutorials,
  buildHelpCard,
} from './tools.ts'

const server = new McpServer({
  name: 'easyphone-tools',
  version: '0.1.0',
})

// ─────────────────────────────────────────────────────────────────────
// Tool 1: classify_risk —— 规则版风险研判(安全保险丝)
// ─────────────────────────────────────────────────────────────────────
server.tool(
  'classify_risk',
  '对老人输入的文本做规则版风险研判。命中多关键词时取最高风险等级(MAX 保险丝)。返回 level(low/medium/high/critical)、命中的关键词、人话理由。这是"规则保险丝 + 智能体研判"双保险的规则那一极——agent 应先调本工具,再做语义级研判增强。',
  {
    text: z.string().describe('老人输入的自然语言文本(语音转写或打字)'),
  },
  async ({ text }) => {
    try {
      const out = classifyRisk(text)
      return {
        content: [
          {
            type: 'text' as const,
            text: JSON.stringify(out),
          },
        ],
      }
    } catch (err) {
      return {
        isError: true,
        content: [
          {
            type: 'text' as const,
            text: `classify_risk 失败: ${err instanceof Error ? err.message : String(err)}`,
          },
        ],
      }
    }
  },
)

// ─────────────────────────────────────────────────────────────────────
// Tool 2: find_tutorial —— 匹配分步教程
// ─────────────────────────────────────────────────────────────────────
server.tool(
  'find_tutorial',
  '从老人输入匹配一个分步手机操作教程(如"让微信声音回来")。可选传入 riskLevel 做安全过滤:high/critical 风险下永不返回教程。若无现成教程返回 null,agent 可据此转 AI 兜底生成步骤。',
  {
    text: z.string().describe('老人输入的自然语言文本'),
    riskLevel: z
      .enum(['low', 'medium', 'high', 'critical'])
      .optional()
      .describe('可选:当前风险等级,用于安全过滤。建议先调 classify_risk 拿到后再传'),
  },
  async ({ text, riskLevel }) => {
    try {
      const out = findTutorialForUser(text, riskLevel)
      return {
        content: [
          {
            type: 'text' as const,
            text: out === null ? 'null' : JSON.stringify(out),
          },
        ],
      }
    } catch (err) {
      return {
        isError: true,
        content: [
          {
            type: 'text' as const,
            text: `find_tutorial 失败: ${err instanceof Error ? err.message : String(err)}`,
          },
        ],
      }
    }
  },
)

// ─────────────────────────────────────────────────────────────────────
// Tool 3: list_tutorials —— 列出可用教程(能力发现)
// ─────────────────────────────────────────────────────────────────────
server.tool(
  'list_tutorials',
  '列出当前可安全展示的分步教程清单(给 agent 做能力发现或兜底建议)。high/critical 风险下返回空数组。',
  {
    riskLevel: z
      .enum(['low', 'medium', 'high', 'critical'])
      .optional()
      .describe('可选:按风险等级过滤,默认 low'),
  },
  async ({ riskLevel }) => {
    const out = listSafeTutorials(riskLevel ?? 'low')
    return {
      content: [
        {
          type: 'text' as const,
          text: JSON.stringify(out),
        },
      ],
    }
  },
)

// ─────────────────────────────────────────────────────────────────────
// Tool 4: build_help_request —— 生成家人求助卡
// ─────────────────────────────────────────────────────────────────────
server.tool(
  'build_help_request',
  '生成一张可发给家人的求助卡(summary + suggestions)。注意:riskLevel=low 时返回错误(领域不变量——低风险不生成求助卡,应走教程路径)。建议先调 classify_risk 确认 level ≥ medium 再调用。',
  {
    text: z.string().describe('老人输入的自然语言文本'),
    riskLevel: z
      .enum(['medium', 'high', 'critical'])
      .describe('风险等级(low 不允许,会报错)'),
    reason: z.string().optional().describe('可选:风险理由(来自 classify_risk 的 reason)'),
    source: z
      .enum(['voice', 'text', 'demo'])
      .optional()
      .describe('可选:输入来源,默认 text'),
  },
  async ({ text, riskLevel, reason, source }) => {
    try {
      const out = buildHelpCard(text, riskLevel, reason, source ?? 'text')
      return {
        content: [
          {
            type: 'text' as const,
            text: JSON.stringify(out),
          },
        ],
      }
    } catch (err) {
      // 领域工厂对低风险/空 summary 抛错——这里转成结构化错误供 agent 判断
      return {
        isError: true,
        content: [
          {
            type: 'text' as const,
            text: `build_help_request 失败: ${err instanceof Error ? err.message : String(err)}`,
          },
        ],
      }
    }
  },
)

// ─────────────────────────────────────────────────────────────────────
// 启动
// ─────────────────────────────────────────────────────────────────────
async function main() {
  const transport = new StdioServerTransport()
  await server.connect(transport)
  // 仅 stderr 输出,不污染 stdout MCP 通道
  console.error('[easyphone-mcp] server started (stdio)')
}

main().catch((err) => {
  console.error('[easyphone-mcp] fatal:', err)
  process.exit(1)
})
