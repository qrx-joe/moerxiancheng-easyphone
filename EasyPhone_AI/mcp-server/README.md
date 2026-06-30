# EasyPhone AI MCP-Server

> **HICOOL 2026 · AI 智能体赛道 · 阶段1 产物**
> 把 EasyPhone 的领域能力（风险研判 / 分步教学 / 家人求助卡）通过 **MCP 协议**暴露给 **OpenClaw** 智能体框架，让 agent 编排时可调用这些工具。

## 为什么需要这个

赛道要求"基于摩尔线程智能体框架（OpenClaw）开发"。OpenClaw 通过 **MCP-Server** 注册外部工具给 agent 调用。本 server 把 EasyPhone 原有的领域纯函数（反诈规则研判、教程匹配、求助卡生成）封装成 MCP tool，**不改动 domain 层任何代码**（阶段1 的"加法"原则），实现：

> **规则保险丝 + 智能体研判** 双保险 —— agent 调用 `classify_risk` 拿规则结果，再做语义级研判增强。

## 提供的 MCP 工具

| 工具 | 输入 | 作用 | 复用的领域函数 |
|---|---|---|---|
| `classify_risk` | `{text}` | 规则版风险研判（MAX 保险丝） | `classifyRiskByRules` |
| `find_tutorial` | `{text, riskLevel?}` | 匹配分步教程（高风险过滤） | `findTutorial` + `safeTutorialsFor` |
| `list_tutorials` | `{riskLevel?}` | 列出可用教程（能力发现） | `safeTutorialsFor` |
| `build_help_request` | `{text, riskLevel, reason?, source?}` | 生成家人求助卡 | `createQuestion` + `buildHelpRequest` |

**安全不变量**（领域哲学原样保留，在 MCP 入口即生效）：
- 多关键词命中取最高风险等级（MAX 保险丝）
- high/critical 风险永不返回教程
- low 风险拒绝生成求助卡（schema 层 + 运行时双保险）

## 目录结构

```
mcp-server/                  # 独立子包（不污染 Next.js 构建）
├── package.json             # type:module + ESM 依赖隔离
├── tsconfig.json            # noEmit 类型检查（运行靠 tsx）
└── src/
    ├── server.ts            # MCP server 入口（stdio 传输 + tool 注册）
    ├── tools.ts             # tool 逻辑层（纯函数，复用 src/domain/**）
    └── tools.test.ts        # 22 个单测（领域不变量验证）
```

> **架构关键**：通过相对路径 `../../src/domain/**` 复用主项目领域纯函数。这些函数无 React/Next 依赖，纯 TS，可直接跨包引用。这样做到"领域能力单一真相源"——MCP 和 Next.js 共用同一份 domain 代码。

## 快速开始

### 1. 安装依赖

```bash
cd mcp-server
npm install
```

### 2. 跑测试（22 个，验证领域不变量保留）

```bash
npm test
```

### 3. 类型检查

```bash
npm run typecheck
```

### 4. 启动 server（stdio 传输）

```bash
npm start    # = node --import tsx src/server.ts
```

启动后 server 监听 stdin/stdout（MCP 协议）。直接运行不会输出（stdio 模式下 stdout 是协议通道），需通过 MCP 客户端调用。

## 注册到 OpenClaw

### 方式 A：命令行注册（推荐）

```bash
openclaw mcp add easyphone-tools \
  --command node \
  --args "--import,tsx,<repo>/EasyPhone_AI/mcp-server/src/server.ts"
```

> `<repo>` 替换为 `D:\code\moerxiancheng`（或 AIBOOK 上的实际路径）。
> 用 `--import tsx` 让 node 直接运行 .ts，无需编译步骤。

### 方式 B：手动编辑 `~/.openclaw/openclaw.json`

```json
{
  "mcpServers": {
    "easyphone-tools": {
      "command": "node",
      "args": ["--import", "tsx", "/path/to/mcp-server/src/server.ts"],
      "env": {}
    }
  }
}
```

### 验证注册成功

```bash
openclaw mcp list              # 应列出 easyphone-tools
openclaw mcp probe easyphone-tools   # 探测 server 是否可连接
```

注册后，OpenClaw 启动时自动拉起本 server，发现 4 个工具，agent 即可在对话中调用。

## 端到端冒烟测试（不依赖 OpenClaw）

直接用 stdin 模拟 MCP 客户端握手 + 调用：

```bash
printf '%s\n' \
'{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2024-11-05","capabilities":{},"clientInfo":{"name":"smoke","version":"0.0.1"}}}' \
'{"jsonrpc":"2.0","method":"notifications/initialized"}' \
'{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"classify_risk","arguments":{"text":"对方让我转账"}}}' \
| node --import tsx src/server.ts
```

预期返回 `level: critical` 的风险研判结果。

## 与 OpenClaw + vLLM-MUSA 的集成关系（阶段1 完整闭环）

```
OpenClaw (agent 编排，托管推理循环)
   ├── model provider → vLLM-MUSA (localhost:8000/v1, MUSA 国产算力)  [阶段0 provider 层接入]
   └── MCP tools
         └── easyphone-tools (本 server)
               ├── classify_risk      → 规则保险丝
               ├── find_tutorial      → 教程匹配
               ├── list_tutorials     → 能力发现
               └── build_help_request → 求助卡生成
```

agent 工作流示例（反诈研判）：
1. 收到老人输入"对方让我转账"
2. 调 `classify_risk` → 拿到 `critical`（规则保险丝第一道）
3. agent 自身做语义研判增强（第二道，MUSA 算力）
4. 双重确认 critical → 调 `build_help_request` 生成求助卡
5. 返回结构化结果给前端

## 技术选型说明

- **为何独立子包而非放 src/ 下**：MCP SDK 要求 ESM，主项目 package.json 无 `type:module`（Next.js 默认）。隔离子包避免给整个项目加 type:module 破坏 Next 构建。
- **为何用 tsx 运行而非 tsc 编译**：领域函数用 `.ts` 扩展名 import（主项目 bundler 约定），`allowImportingTsExtensions` 与 emit 冲突。tsx 运行时即时转译，零编译步骤，官方文档推荐方式之一。
- **为何 tool 逻辑与 MCP 注册分离**：`tools.ts` 是纯函数可独立单测，不依赖 MCP SDK；`server.ts` 只做注册。关注点分离。

## 维护规则

- **新增 tool**：在 `tools.ts` 加纯函数 → 在 `server.ts` 加 `server.tool()` 注册 → 补 `tools.test.ts` 单测
- **改领域函数**：动主项目 `src/domain/**`（保持单一真相源），本 server 自动复用，但需重跑 `npm test` 验证不变量
- **安全不变量改动**：MAX 保险丝、高风险过滤、低风险拒生成求助卡——改任一项需 review + 补测试
