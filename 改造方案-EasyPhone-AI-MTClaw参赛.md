# EasyPhone AI × OpenClaw 参赛改造方案

> **HICOOL 2026 全球创业大赛 · 开发者挑战赛 · AI 智能体赛道**
> 改造对象：`D:\code\EasyPhone_AI`（"爸妈别急"）
> 目标：基于摩尔线程 **OpenClaw（龙虾）智能体框架 + vLLM-MUSA 国产算力**（MTT AIBOOK 本地），打造覆盖全工作场景的"快准狠"个人 AI 智能体。

> ⚠️ **重要更正（2026-06-30，基于官方 GitHub README 核实）**
> 原方案误把 **MTClaw** 当作"智能体框架"。事实上 **MTClaw 只是 OpenClaw 的工具调用加速代理（HTTP proxy）**，不是开发框架。本方案已全面修正为：**基于 OpenClaw 框架开发 Agent + 通过 vLLM-MUSA 消费 MUSA 国产算力 + MTClaw 作可选加速层**。阶段0 的算力适配层成果（OpenAI 兼容 provider 抽象）因此**完全成立并保留**。

---

## 一、为什么选 EasyPhone AI 作为改造基底

### 1.1 决策依据（基于代码事实，非推测）

经过对 `D:\code` 下 18 个 AI/Agent 项目的代码级扫描，最终选定 **EasyPhone AI**，核心理由：

| 维度 | 判断 | 代码证据 |
|---|---|---|
| 改造性质 | **加法**（保留全部资产，叠加 agent） | DDD 分层干净，`domain/` 规则层与 `lib/ai/` 解耦 |
| 与"个人助手"赛道契合 | ✅ 面向终端个人用户 | `src/app/page.tsx` 老人语音/文字入口 |
| 有自己的技术故事 | ✅ "规则保险丝 + 智能体研判"双保险 | `classify-risk.ts` MAX 保险丝 + fail-open |
| 演示底子最好 | ✅ 在线 Demo + 演示视频 + 16 个验收测试 | `vercel.json` + `pnpm test:risk` |
| 接入国产算力成本低 | ✅ LLM 调用收口单一、OpenAI 兼容 | `deepseek-client.ts:172` 唯一调用点 |

### 1.2 为什么不是 AgentFlow Studio

AgentFlow Studio 工程更完整，但存在**空心化陷阱**：

- 它的核心价值 = 自研 workflow 引擎（`workflow-engine.ts` 507 行）+ 自研 agent 编排。
- 赛道要求"基于摩尔线程智能体框架开发"——意味着它的自研引擎**正好要被 OpenClaw 的编排能力替换掉**。
- 换成 OpenClaw 后，自研 DAG、补偿、节点编排全部作废，项目空心化，缺少自己的技术叙事。
- 改造属于"减法工程"，憋屈且无亮点。

> 结论：AgentFlow Studio 的工程完整度反而成为参赛包袱；EasyPhone AI 的"加法"改造更顺，且有独立技术故事。

---

## 二、摩尔线程 AI 智能体生态基线（改造的技术前提）

> 以下事实均基于官方 GitHub README 与官方文档核实（2026-06-30）。

### 2.1 生态角色厘清（直接决定基于谁开发）

| 名称 | 本质 | 本项目的角色 |
|---|---|---|
| **MUSA** | 摩尔线程 GPU 软件栈（类 CUDA） | **算力后端** |
| **vLLM-MUSA** | vLLM 的 MUSA 插件，提供 **OpenAI 兼容推理** | ✅ **LLM 服务**（`http://localhost:8000/v1`） |
| **OpenClaw（龙虾）** | 开源个人 AI 助手框架（推理循环 + 工具编排，类 Claude Code） | ✅ **Agent 编排框架，基于它开发** |
| **MTClaw** | OpenClaw 的**工具调用加速代理**（Function Router，7x 加速） | 可选加速层，不是开发基座 |
| **MTT AIOS** | AI 原生 OS（基于 Ubuntu 22.04），AIBOOK 预装 | 运行环境 |

**核心结论：本项目基于 OpenClaw + vLLM-MUSA 开发。MTClaw 仅作可选加速层。**

### 2.2 关键技术事实

| 事实 | 对改造的影响 |
|---|---|
| vLLM-MUSA 暴露标准 `/v1/chat/completions`，**支持 stream + function calling** | 阶段0 的 `musa` provider 直接可用；agent tool-use 可跑通 |
| 本地端点允许占位 apiKey（如 `ollama-local`） | 无需真实 key 即可联调，符合 mock 推进策略 |
| OpenClaw **不自带 LLM**，通过 model providers（OpenAI 兼容）接 vLLM-MUSA | LLM 接入走标准协议，与阶段0 抽象层天然对齐 |
| OpenClaw 原生支持 **MCP-Server** 注册为 agent 工具（`openclaw mcp add`） | 把 EasyPhone 领域能力（风险检索/教程/求助卡）写成 MCP server 即可被 agent 调用 |
| AIBOOK 预装 OpenClaw（MT AIOS 1.3.4+），Ubuntu 22.04 原生 | Next.js + Node 技术栈可直接在 AIBOOK 运行 |

### 2.3 接入路径（三条，分层）

```
① LLM 推理层：Next.js 服务端 → openai SDK → vLLM-MUSA (localhost:8000/v1) → MUSA GPU
   【阶段0 已完成：llm-provider.ts 抽象层，musa provider】

② Agent 编排层：OpenClaw 托管推理循环 + 工具编排
   Next.js 作为业务前端/后端，通过 OpenClaw 接口或 `openclaw mcp serve` 调用
   【阶段1 落地】

③ 工具能力层：EasyPhone 领域能力封装为 MCP-Server → `openclaw mcp add` 注册
   OpenClaw 自动发现并供 agent 调用（标准 MCP SDK，Python `mcp` 或 Node `@modelcontextprotocol/sdk`）
   【阶段1 落地】

④ 可选加速层：MTClaw 作 OpenClaw 前置 Function Router（工具路由 7x 加速）
   【阶段3 按需引入】
```

> 来源：[MTClaw 仓库](https://github.com/MooreThreads/MTClaw)、[OpenClaw MCP 文档](https://docs.openclaw.ai/zh-CN/cli/mcp)、[OpenClaw 本地模型](https://docs.openclaw.ai/zh-CN/gateway/local-models)、[vLLM-MUSA](https://github.com/MooreThreads/vllm-musa)、[AIBOOK Playbook](https://docs.mthreads.com/playbook/playbook-doc-online/)

---

## 三、现状架构分析（改造前基线）

### 3.1 技术栈
- Next.js **16.2.7** + React **19.2.4** + TypeScript 5 + Tailwind CSS 4
- 包管理 pnpm（node ≥20，pnpm ≥10.28）
- 运行时依赖极轻：仅 `next`/`react`/`react-dom`/`server-only`，**无 AI SDK、无 DB 驱动、无 ORM**

### 3.2 目录结构（DDD 分层）
```
src/
├── app/                      # Next.js App Router（UI 层）
│   ├── page.tsx              # 首页入口（语音/打字/快捷问题）
│   ├── api/route/route.ts    # ★ 唯一后端端点（POST /api/route）
│   ├── confirm/              # 低风险「问对了吗」确认页
│   ├── tutorial/             # 分步教学页 + /demo
│   └── risk-alert/           # 高风险中断页 + 家人求助卡 + /demo
├── domain/                   # ★ 纯领域逻辑（无 React/IO，可单测）
│   ├── risk/                 # 风险关键词库 + 规则分类器 + 类型协议
│   ├── routing/              # 输入→页面路由 + deep-link 防御
│   ├── tutorial/             # 白名单教程库 + 匹配函数
│   ├── help/                 # 家人求助卡模板/序列化
│   └── question/             # 问题记录类型
└── lib/
    ├── ai/                   # ★ M5 AI 兜底层（DeepSeek，可选）
    └── speech/               # Web Speech API 封装（ASR+TTS）
```

### 3.3 核心交互链路
```
首页 page.tsx:74  goConfirm()
  └─ client-route.ts:75  routeWithFallback()   ← try/catch 降级
      ├─ [正常] fetch-route.ts:46  POST /api/route
      │         └─ api/route/route.ts:52  routeWithAiRecheck()
      │               ├─ user-routing.ts:91  buildRouteForInput()  ← 关键词保险丝
      │               │     └─ classify-risk.ts:87  classifyRiskByRules()
      │               └─ (仅 low) risk-recheck.ts:76  recheckLowRisk()  ← AI 复检
      └─ [降级] user-routing.ts:139  routeToInput()  ← 纯关键词，client 端兜底
```

### 3.4 LLM 调用现状（改造入口）
- **唯一调用点**：`src/lib/ai/deepseek-client.ts:172`（`recheckLowRisk` 一个函数）
- 协议：OpenAI 兼容（POST `/chat/completions`，`response_format: json_object`，temperature 0.1）
- 配置（env）：`DEEPSEEK_API_KEY` / `DEEPSEEK_MODEL` / `DEEPSEEK_BASE_URL` / `ENABLE_AI_RISK_RECHECK`
- **可旁路**：仅在规则判 LOW 时触发；任何异常/超时/缺 key 都 fail-open 回退规则结果

### 3.5 AI 含量现状（改造前痛点）
| 类别 | 占比 |
|---|---|
| 真·LLM 调用 | ~10%（且只输出 keep/escalate 二值，无自由文本生成） |
| 规则/领域逻辑 | ~30% |
| UI 页面 | ~35% |
| 语音封装 | ~10% |
| 测试 | ~15% |

**核心痛点：AI 含量偏低，教程/求助卡均为规则写死。这是必须通过 MTClaw 改造解决的核心问题。**

---

## 四、改造目标架构（改造后）

### 4.1 总体目标
将"关键词规则驱动的单场景适老化产品"升级为"**规则保险丝 + MTClaw 多智能体编排 + MUSA 国产算力**的覆盖全工作场景个人助手"。

### 4.2 三层架构设计
```
┌─────────────────────────────────────────────────────────┐
│  ① 接入层（保留）：适老化 UI + Web Speech 语音          │
│     src/app/** （原样保留，仅扩多场景入口）             │
├─────────────────────────────────────────────────────────┤
│  ② 智能体编排层（新增，核心改造）：OpenClaw 多 Agent     │
│     - 调度 Agent（意图理解 + 任务分发）★赛道评分核心   │
│     - 风险研判 Agent / 教学生成 Agent / 求助卡 Agent    │
│     - 信息查询 / 生活助手 / 健康关怀 Agent（多场景）   │
│     Agent 编排由 OpenClaw 托管，消费 vLLM-MUSA 推理    │
├─────────────────────────────────────────────────────────┤
│  ③ 安全兜底层（保留）：规则保险丝（MAX + fail-open）    │
│     src/domain/** （原规则逻辑降级为安全网）           │
└─────────────────────────────────────────────────────────┘
```

### 4.3 多 Agent 协作拓扑（命中"全工作场景"硬要求）
```
              自然语言指令（语音/文字）
                       ↓
            ┌─────────────────────┐
            │   【调度 Agent】     │ ← OpenClaw 编排
            │  意图理解 + 任务分发  │ ← 命中"指令分发"评分点
            └──────────┬──────────┘
        ┌──────────────┼──────────────┬─────────────┐
        ↓              ↓              ↓             ↓
  ┌──────────┐  ┌──────────┐   ┌──────────┐  ┌──────────┐
  │反诈安全   │  │信息查询   │   │生活助手   │  │健康关怀   │
  │Agent     │  │Agent     │   │Agent     │  │Agent     │
  │(原核心)  │  │(新增)    │   │(新增)    │  │(新增)    │
  └────┬─────┘  └──────────┘   └──────────┘  └──────────┘
       │ 风险研判/教学/求助卡 三子 agent
       └──→ MCP-Server（教程库/求助卡/风险检索 tools）
                       ↓
              vLLM-MUSA 国产算力推理（localhost:8000）
```

---

## 五、分阶段改造路线图

> 时间锚点：预选赛 7 月中下旬，巅峰赛 8 月中旬。总工期 **10-15 天**，时间充裕。

### 阶段 0｜接入 MUSA 国产算力（1-2 天，零风险打底）✅ 已完成

**目标**：让现有项目能跑在国产算力上，拿到基础分。

**实际落地（2026-06-30 完成）**：
| # | 动手点 | 文件 | 状态 |
|---|---|---|---|
| 0.1 | 算力提供方抽象层 | 🆕 `src/lib/ai/llm-provider.ts` | ✅ 支持 deepseek/musa/mtclaw-gateway/mock 四 provider |
| 0.2 | 客户端走 provider 解析 | ✏️ `src/lib/ai/deepseek-client.ts` | ✅ 向后兼容 + mock 拦截 |
| 0.3 | 环境变量文档化 | ✏️ `.env.example` | ✅ 新增 `LLM_PROVIDER` + MUSA/MTClaw/mock 配置 |
| 0.4 | provider 单测 | 🆕 `src/lib/ai/llm-provider.test.ts` | ✅ 11 个测试 |

**验收结果**：`node --test` 全量 **178 测试通过，0 失败**（含原 16 风险验收 + 12 路由不变量 + 新增 11 provider 测试）。阶段0 成果被生态核查确认**完全正确**（vLLM-MUSA 即 OpenAI 兼容 `localhost:8000/v1`）。

---

### 阶段 1｜核心单点升级为 OpenClaw Agent（3-4 天）

**目标**：把 AI 含量从 ~10% 提升到"真·智能体"水准，体现 OpenClaw 框架含金量。

#### 1.1 接入方式：MCP-Server（OpenClaw 标准工具通道）
将现有领域能力封装为 **MCP-Server**，用 `openclaw mcp add` 注册，供 OpenClaw agent 自动发现并调用：

| MCP Tool | 来源（现有文件） | 作用 |
|---|---|---|
| `query_risk_keywords` | `domain/risk/risk-keywords.ts` | 风险关键词检索（110 条） |
| `generate_help_card` | `domain/help/help-templates.ts` | 求助卡结构化生成 |
| `find_tutorial` | `domain/tutorial/tutorial.ts` | 教程库查询（few-shot 示例） |

> MCP-Server 可用标准 SDK 实现：Python `mcp`（FastMCP）或 Node `@modelcontextprotocol/sdk`。考虑到本项目是 TS 生态，**优先用 Node MCP SDK**，与 Next.js 同语言。

#### 1.2 新建三个核心 Agent（托管于 OpenClaw，业务逻辑在 `src/lib/agents/`）

| Agent | 现状（改造前） | 改造后 |
|---|---|---|
| **风险研判 Agent** | `classify-risk.ts` 规则匹配 | OpenClaw agent 做语义级研判；**保留 `classify-risk` 做 MAX 保险丝兜底**（亮点） |
| **分步教学 Agent** | `tutorial.ts` 仅 2 个白名单 | 动态生成适老化步骤；现有 2 个做 few-shot |
| **家属沟通 Agent** | `help-templates.ts` 固定模板 | 结构化整理老人模糊问题 |

#### 1.3 架构落点
- Next.js 作为**业务前端 + 轻量业务后端**，保留 `/api/route` 网关
- 推理循环与工具编排**托管给 OpenClaw**（它原生支持接 vLLM-MUSA 作 model provider）
- Next.js 通过 OpenClaw 接口（或 `openclaw mcp serve` 把 OpenClaw 当 MCP server 反向暴露）调用 agent 能力

**验收**：反诈主场景下，agent 研判结果对比纯规则，语义陷阱（关键词未覆盖的新型诈骗话术）能被 agent 识别。

---

### 阶段 2｜扩展为多工作场景（4-6 天，赛道硬要求）

**目标**：从单场景（反诈/适老）扩展到"覆盖全工作场景"，命中"场景泛化"评分维度。

#### 2.1 调度 Agent（意图理解 + 任务分发）
- **位置**：`src/lib/agents/dispatcher.agent.ts`（新增）
- **职责**：接收自然语言指令 → 意图分类 → 分发到子 agent → 汇总反馈
- **评分对齐**：直接命中赛道三个评分点（自然语言指令理解、任务匹配准确度、场景泛化）

#### 2.2 新增场景子 Agent
| 场景 Agent | 覆盖能力示例 |
|---|---|
| 反诈安全（原核心） | 风险研判 + 分步教学 + 求助卡 |
| 信息查询 | 天气 / 日历 / 资讯 / 黄页 |
| 生活助手 | 提醒 / 记账 / 备忘 / 事项 |
| 健康关怀 | 用药提醒 / 症状问答 / 复诊提示 |

#### 2.3 场景路由与兜底
- 调度 Agent 置信度不足时，**降级到反诈安全场景**（保住核心安全底线）
- 多 agent 失败时，规则保险丝接管（fail-open 哲学贯穿全栈）

**验收**：4 类场景各跑通 3+ 个典型指令；调度 Agent 任务分发准确率 ≥90%。

---

### 阶段 3｜AIBOOK 本地化与演示（2-3 天）

| # | 动作 | 说明 |
|---|---|---|
| 3.1 | AIBOOK 本地联调 | Ubuntu 22.04 + OpenClaw + vLLM-MUSA 推理，端到端跑通 |
| 3.2 | （可选）接入 MTClaw 加速 | 在 OpenClaw 前置 MTClaw Function Router，工具路由 7x 加速 |
| 3.3 | 多场景演示视频 | 复用现有演示视频结构，补"调度 Agent 多场景分发"片段 |
| 3.4 | 性能数据采集 | 响应延迟、任务匹配准确率、场景泛化指标（用于答辩） |
| 3.5 | 卖点提炼 | **vLLM-MUSA 国产算力 + OpenClaw 框架 + 规则保险丝 = 比纯 LLM 更可靠的个人助手** |

**验收**：AIBOOK 本地一键启动；演示视频覆盖 4 场景；有量化指标。

---

## 六、可保留资产清单（降低改造成本）

改造是"加法"，以下资产原样保留：

| 资产 | 位置 | 价值 |
|---|---|---|
| 适老化 UI 全套 | `src/app/**` | 7+ 页面 + Tailwind 设计令牌 |
| 语音模块 | `src/lib/speech/**` | 浏览器原生 ASR/TTS，与后端解耦 |
| 风险测试基线 | `pnpm test:risk`（16 case） | 回归保障 |
| 路由不变量测试 | 12 个 | 安全核心锁死 |
| DDD 分层架构 | `src/domain/**` | 规则层天然适合作兜底 |
| 安全哲学 | MAX 保险丝 + fail-open | **强答辩叙事** |
| 规则关键词库 | 110 条 | 作为 agent knowledge/tools |

---

## 七、工作量与风险总览

| 阶段 | 计划工期 | 实际状态 | 产出 | 赛道得分点 |
|---|---|---|---|---|
| 0 接 MUSA | 1-2 天 | ✅ 完成 | 国产算力基础分 | 国产算力适配 |
| 1 MCP-Server | 3-4 天 | ✅ 完成 | 4 工具暴露给 OpenClaw | 智能体框架含金量 |
| 2 接入层 | (并入阶段2) | ✅ 完成 | rules/agent 双路径调度 | 智能体编排 |
| 2 多场景扩展 | 4-6 天 | ✅ 完成 | 4 场景(反诈+信息+健康+生活) | **场景泛化（硬要求）** |
| 3 联调演示 | 2-3 天 | ⏳ 待真机 | AIBOOK 本地可跑 + 视频 | 响应速度/演示效果 |
| **已完成合计** | — | **阶段0-2** | **213 测试全绿 + Next build 通过** | — |

### 风险与缓解
| 风险 | 缓解措施 |
|---|---|
| ~~MTClaw 接入规范未明~~ | ✅ **已查明**：基于 OpenClaw + vLLM-MUSA，MTClaw 仅可选加速层（见第二章） |
| MUSA 推理服务 OpenAI 兼容度 | ✅ **已确认**：vLLM-MUSA 提供 `/v1/chat/completions`，支持 stream + function calling |
| ~~OpenClaw 与 Next.js 的集成方式~~ | ✅ **已落地**：MCP-Server 独立子包 + agent-router 调度层，stdio 协议握手验证通过 |
| ~~多场景调度准确率不达标~~ | ✅ **已解决**：反诈底线优先分发，17 测试锁住"高风险不分发到新场景" |
| AIBOOK 真机获取 | 本地已用 mock 跑通四场景，真机仅替换 env（P0 待办） |

---

## 八、答辩叙事（一句话定位）

> **"规则保险丝 + 智能体研判"双保险个人助手——基于摩尔线程 OpenClaw 智能体框架与 vLLM-MUSA 国产算力，比纯 LLM 更可靠，懂用户、懂场景、懂效率。**

三个支撑论点：
1. **比纯 LLM 更可靠**：规则保险丝兜底，LLM 会犯的错（新型诈骗话术误判）规则补上；规则覆盖不到的语义陷阱，agent 补上。
2. **真·多智能体**：OpenClaw 托管调度 Agent + 4 场景子 Agent + MCP tools，覆盖全工作场景。
3. **全国产算力**：vLLM-MUSA 推理 + MUSA GPU，AIBOOK 本地可跑，自主可控；可选 MTClaw 加速工具路由。

---

## 九、进展与下一步行动

### 当前进展（2026-06-30 · 阶段0-2 全部完成）

| 阶段 | 状态 | 核心产出 | 验证 |
|---|---|---|---|
| **0 算力适配** | ✅ 完成 | `llm-provider.ts` 四 provider 抽象（deepseek/musa/mtclaw-gateway/mock）+ mock 拦截 | 11 单测 |
| **1 MCP-Server** | ✅ 完成 | `mcp-server/` 独立子包，4 工具（classify_risk/find_tutorial/list_tutorials/build_help_request）暴露给 OpenClaw | 22 单测 + stdio 协议握手通过 + 真实 tool 调用验证 |
| **2 接入层** | ✅ 完成 | `agent-router.ts` 调度层（rules/agent/agent-only 三模式 + fail-open + 安全铁律）+ `agent-client.ts` | 16 单测 |
| **2 多场景** | ✅ 完成 | 4 场景（反诈+信息查询+健康关怀+生活助手）+ `scene-dispatcher.ts` 规则优先分发 + `/agent-result` 统一结果页 | 22 单测 |

**累计验证**：全量单测 **218 通过 / 0 失败**；TypeScript 类型检查 **0 错误**；Next.js 生产构建 **exit 0**；**反诈 16 风险 + 12 路由安全不变量零破坏**；curl 实测 4 场景全部正确分发。

### 实际产出文件清单

**主项目改造（`D:\code\moerxiancheng\EasyPhone_AI\`）**
```
src/lib/ai/
├── llm-provider.ts          🆕 算力 provider 抽象层(阶段0)
├── llm-provider.test.ts     🆕 11 测试
├── agent-client.ts          🆕 OpenClaw agent 客户端(阶段2接入层)
├── agent-router.ts          🆕 推理路径调度层(rules/agent/agent-only)
├── agent-router.test.ts     🆕 16 测试
├── deepseek-client.ts       ✏️ 走 provider 解析 + mock 拦截
src/domain/scenes/           🆕 多场景领域(阶段2)
├── types.ts                 SceneType/SceneResult 协议
├── scene-dispatcher.ts      ★ 规则优先分发(反诈底线优先)
├── scene-dispatcher.test.ts 22 测试
├── info/                    信息查询场景(关键词+agent)
├── health/                  健康关怀场景(关键词+agent)
└── life/                    生活助手场景(关键词+agent)
src/app/agent-result/        🆕 统一结果页(服务端重算产物)
├── page.tsx
└── agent-result-client.tsx
src/app/api/route/route.ts   ✏️ 接入调度层
.env.example                 ✏️ LLM_PROVIDER/AGENT_MODE/OPENCLAW_* 配置
```

**MCP-Server 独立子包（`mcp-server/`）**
```
mcp-server/
├── package.json             type:module + ESM 依赖隔离
├── tsconfig.json            noEmit(运行靠 tsx)
├── README.md                OpenClaw 注册命令 + 冒烟测试方法
└── src/
    ├── server.ts            MCP server 入口(stdio + 4 tool 注册)
    ├── tools.ts             tool 逻辑层(复用 src/domain/**)
    └── tools.test.ts        22 测试
```

### 安全不变量保持记录（每阶段都验证，核心价值）

| 不变量 | 来源 | 阶段0 | 阶段1 | 阶段2 | 保证机制 |
|---|---|---|---|---|---|
| 多关键词命中取 MAX | `classify-risk.ts` | ✅ | ✅ | ✅ | 16 风险测试 |
| high/critical 永不进 /confirm | `user-routing.ts` | ✅ | ✅ | ✅ | 12 路由测试 |
| 低风险不生成求助卡 | `help-request.ts` | ✅ | ✅ | ✅ | MCP schema + 运行时双保险 |
| **high/critical 永不分发到新场景** | `scene-dispatcher.ts` | — | — | ✅ | 17 分发测试(阶段2 新增) |
| agent 只能升级不能降级风险 | `agent-router.ts` | — | — | ✅ | 安全铁律测试 |

### 下一步行动（依赖真机 / 答辩准备）

1. **P0 AIBOOK 真机联调**：在 AIBOOK 上部署 vLLM-MUSA + 注册 MCP-Server 到 OpenClaw，端到端验证四场景。本地已用 mock 跑通，真机仅替换 env。
2. **P1 阶段3 演示**：录制四场景演示视频（反诈/信息/健康/生活）；采集响应延迟、任务匹配准确率指标。
3. **P2 答辩材料**：基于第八章叙事 + 本清单量化数据，准备路演稿。
4. **可选增强**：第 4 场景（生活助手）；MTClaw 加速层接入（工具路由 7x）。

> 来源：[MTClaw 仓库](https://github.com/MooreThreads/MTClaw)、[OpenClaw 文档](https://docs.openclaw.ai/zh-CN/cli/mcp)、[vLLM-MUSA](https://github.com/MooreThreads/vllm-musa)、[AIBOOK Playbook](https://docs.mthreads.com/playbook/playbook-doc-online/)
