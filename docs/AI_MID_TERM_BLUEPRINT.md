# AI 中期架构蓝图：Agent 工具调用框架 + 统一 AI 网关

> 对应《三大需求综合改造方案》C3 项。本文档仅定架构、不实施，作为下一迭代的实施依据。
> 前置：《AI 能力盘点报告》（docs/AI_CAPABILITY_REPORT.md）已识别四大 Gap：
> A1 风水层审计缺失（C2 已补）、A2 系统/代码/性能层未覆盖、A3 无 Agent 工具调用框架、A4 批命与主应用两套独立 AI 体系。

---

## 1. 蓝图目标与范围

### 1.1 本期（C2，已完成）已建立的基座
- 风水审计目标 `fengshui-audit`（快照序列化 + 审计指令 + 关键词置顶防劫持）
- 知识库 RAG 轻量接入（`src/services/knowledge_identify.ts` 通用接口 + 内置知识）
- perf 性能意图（读构建工件摘要，补 A2 最小闭环）

### 1.2 中期（C3）要解决的问题
| 问题 | 现状 | 中期方案 |
|---|---|---|
| A3 无工具调用框架 | 模型只能"说"，不能"算"——无法自主编排多步计算（如"对比三神数流年+风水校验"） | `llm_client.ts` 增 tools 参数（function calling）+ `server/agent_tools.ts` 工具注册表 |
| A4 两套 AI 体系 | 主应用 `ai_chat_engine`（咨询/审计/降级）与批命 `geminiService`（K 线/结构化输出）各自为政 | 统一 AI 网关：单一 LLM 客户端 + 任务队列 + 结构化输出 schema |
| A2 审计覆盖面窄 | 仅命理数据审计（8+1 目标） | 扩展代码/性能/系统运维审计（接入诊断脚本输出） |

### 1.3 边界（本期明确不做）
- 不改部署形态（Worker/SSE/双 provider 网关基础设施维持现状）
- 批命应用保持独立工程运行，仅由网关统一阶段"软合并"（共享客户端与 schema，不强制搬迁）
- GPU 粒子 / 全表条文 JSON 化等长期项不在本蓝图

---

## 2. Agent 工具调用框架

### 2.1 总体设计

```
用户消息
  → 意图识别（detectChatIntent / detectAuditIntent，复用现有）
  → 编排层（Agent 路由）
      ├─ 咨询/审计模式（无工具）：走现有 buildSystemPrompt + chatLLM/streamLLM
      └─ Agent 模式（模型请求工具）：
           ① 请求体带 tools 声明（openai: tools=[function]；gemini: functionDeclarations）
           ② 模型返回 tool_calls（或 functionCall）
           ③ AgentExecutor 查注册表执行（校验参数 → 调引擎 → 结果截断 4KB）
           ④ 工具结果回填 messages（role: tool）→ 再次请求模型
           ⑤ 循环直至模型输出最终答复（最多 N=6 轮，防失控）
```

### 2.2 `server/llm_client.ts` 扩展（增量，不破坏现有调用方）

```ts
// LLMRequest 增字段
export interface LLMTool {
  name: string;
  description: string;
  parameters: Record<string, unknown>; // JSON Schema（openai） / Zod→JSON Schema（gemini）
}
export interface LLMRequest {
  // ...现有字段
  tools?: LLMTool[];
  /** 返回结构化结果：true 时 openai 走 response_format json_schema、gemini 走 responseSchema */
  jsonSchema?: Record<string, unknown> | null;
}
// 新增返回类型：模型可能要求调用工具
export interface LLMResult {
  text: string;
  toolCalls?: Array<{ name: string; arguments: Record<string, unknown> }>;
}
export async function chatLLMTool(req: LLMRequest): Promise<LLMResult>
export async function* streamLLMTool(req: LLMRequest): AsyncGenerator<LLMResult>
```

协议映射：
- openai：请求 `tools: [{type:"function", function:{name, description, parameters}}]`；解析 `choices[0].message.tool_calls`；工具结果回填 `{role:"tool", tool_call_id, content}`
- gemini：请求 `config.functionDeclarations`；解析 `candidates[0].content.parts[].functionCall`；结果回填 `parts[{functionResponse:{name, response}}]`
- 降级：模型不支持 tools 或调用失败 → 回退现有无工具路径（行为不变）

### 2.3 工具注册表 `server/agent_tools.ts`（新建）

```ts
export interface AgentTool {
  name: string;
  description: string;
  parameters: Record<string, unknown>; // JSON Schema
  /** 执行函数：参数已校验；返回纯数据（序列化前截断由 executor 统一做） */
  run: (args: Record<string, unknown>, ctx: ToolContext) => Promise<unknown>;
}
export interface ToolContext {
  birthInfo?: BirthInfo;           // 当前对话命主
  report?: AnalysisReport;         // 当前命盘快照（工具复用现成结果，不重复排盘）
  cache?: Map<string, unknown>;    // 会话级缓存（同命主同工具同参命中）
}
export const AGENT_TOOLS: readonly AgentTool[] = [ /* 见 2.4 */ ];
export async function executeTool(name, args, ctx): Promise<unknown>
```

### 2.4 首批 8 个工具（对应计划 C3 定义）

| 工具 | 参数 | 执行内容 | 复用现有模块 |
|---|---|---|---|
| `runQizheng` | birthDate, location, long, lat | 七政四余排盘 | src/engine/qizheng |
| `runZiwei` | birthInfo, report? | 紫微排盘 + 四化 + 大限流年 | src/engine/ziwei |
| `runTieban` | birthInfo, report? | 铁板神数（坤集条文） | src/engine/tieban |
| `runShaozi` | birthInfo, report? | 邵子神数（含混天四推） | src/engine/shaozi |
| `runHuangji` | birthInfo, report? | 皇极经世数 | src/engine/huangji |
| `runFengshui` | yangInput | 阳宅风水（玄空/八宅 + 气场模拟） | src/engine/fengshui/yang |
| `queryPassage` | system, passageId?, keyword? | 条文库检索（按编号/关键词） | src/data 条文库 + compile_passages |
| `getHousePlan` | sceneId? | 户型平面数据（房间/门窗/水景） | src/engine/fengshui/floorplan_models |

关键约定：
- **复用快照**：`runZiwei/runTieban/runShaozi/runHuangji` 优先消费 `ctx.report` 中已有结果（`report.result` 命中即直接返回，不重复计算），未命中才真实排盘——与审计快照缓存（sha1）同一思路，控制延迟与成本
- **参数白名单校验**：所有参数走 JSON Schema + 手工边界检查（出生日期格式、度数范围 0-360、楼层 1-200、条文号区间 1111-12888）
- **执行超时**：单工具 15s；超时返回"工具执行超时"错误消息给模型重试或降级
- **结果截断**：executor 统一截断 4KB（超长补"…（已截断）"），防止工具输出挤爆上下文
- **安全护栏**：工具只读、无网络出口、无文件写权限；日志记录每次调用（会话/工具/参数摘要/耗时）

### 2.5 典型链路示例（目标态）

> 用户："帮我对比三神数流年 + 风水校验"
> 1. 意图识别：非咨询/审计关键词 → Agent 模式
> 2. 首轮：模型 tool_calls=[runTieban, runShaozi, runHuangji, runFengshui]
> 3. executor 并行执行 4 工具（全部读 ctx.report 缓存 → 秒回）
> 4. 回填 4 份结果 → 次轮：模型输出对比结论（引用各工具返回数值）
> 5. 前端 SSE 流式呈现（复用现有 /api/chat 流式协议）

---

## 3. 统一 AI 网关

### 3.1 现状差异（A4 根因）

| 维度 | 主应用 `ai_chat_engine` | 批命 `geminiService` |
|---|---|---|
| 客户端 | server/llm_client.ts（双 provider） | @google/genai 直连（硬编码 GEMINI_API_KEY） |
| 调用形态 | chatLLM / streamLLM（自由文本） | generateContentStream 流式 + responseSchema 结构化 |
| 任务 | 咨询 / 审计 / 风水 / perf | 100 岁 K 线分块推演 / 蜡烛图数据 |
| 降级 | 本地规则回复（buildLocalReply） | 无（失败即返回空数组） |
| 缓存 | 审计快照 sha1 缓存 | localStorage 分块断点续推 |

### 3.2 合并方案（软合并，四步）

1. **客户端统一**：`geminiService` 的 `getAIClient`/`generateBlockWithRetry` 替换为 `server/llm_client.ts` 的 `streamLLM`（OpenAI 兼容请求天然支持 gemini 路径，重试/超时/退避逻辑已内置）。批命侧只需保留 `analyzeTechnicalTrendStream` 的分块编排逻辑（提示词工程是它的核心资产，不迁移）
2. **结构化输出 schema 下沉**：`generateLifeCandles` 的 `responseSchema`（age/open/close/high/low/title/description）与审计输出规范（正确/存疑/无法验证 + 置信度）统一登记为 `server/llm_schemas.ts` 的命名 schema 表；`LLMRequest.jsonSchema` 传入后由客户端按 provider 映射（openai: response_format；gemini: responseSchema）
3. **任务队列**：`server/llm_queue.ts`（新建）——全局并发上限（默认 2）、每任务超时（K 线类 300s、对话类 120s）、优先级（对话 > 审计 > 批命长任务）、失败重试策略复用现有 backoff；批命长任务（100 岁分块）通过队列串行化，避免与主应用对话互抢
4. **统一入口**：`server/ai_gateway.ts`（新建）——`gatewayChat(ctx)` / `gatewayAudit(ctx)` / `gatewayKline(ctx)` 三个门面，内部一致走「意图 → 上下文组装（命盘/知识库/工具结果）→ LLM → 降级」管线；现有 /api/chat 与批命调用方改为门面薄壳，业务行为不变

### 3.3 迁移风险与灰度
- **风险**：批命 K 线对提示词极度敏感，客户端替换后输出可能漂移
- **灰度**：批命侧先保留 `geminiService` 原实现，新增 `USE_GATEWAY=1` 环境变量切换；对照 5 个真实命例逐字 diff 验证后再全量切换
- **回滚**：环境变量开关即时回滚，无代码变更

---

## 4. 审计覆盖面扩展（代码/性能/系统运维）

- **代码审计目标 `code-audit`**：工具 `readDiagnosticArtifact(path, keyword?)` 读取 `tsc_*.txt`/`vitest_*.txt`/`vite_build_verify.txt` 等诊断工件；审计指令"复核类型错误、测试失败、构建告警"——复用 perf 意图的 `readPerfArtifactsSync`（getBuiltinModule fs 读取）同一模式
- **系统运维审计目标 `ops-audit`**：接入 `performance_baseline_report`/内存与请求日志（server 侧 logger），审计指令"复核响应延迟、异常请求、资源占用"
- 两个新目标沿用现有 `injection_policy`（L2 级别、白名单序列化器）+ `audit_snapshot`（SERIALIZER_MAP）+ `audit_prompts`（TARGET_INSTRUCTIONS）三件套注册，零新机制
- 验收：`docs/性能基线报告.md` 与 `tsc_*.txt` 工件可被审计目标读取并给出"正确/存疑"结论

---

## 5. C4 架构演进路线（蓝图图示）

```
接入层    各 Panel / 对话 UI / 批命 K 线视图 / 审计面板
              │  消息 + 命盘上下文（birthInfo / report / knowledgeContext）
编排层    Agent 路由（意图识别 detectChatIntent/AuditIntent）
              ├─ 咨询模式 → 上下文组装 → 网关
              ├─ 审计模式 → 快照（serializers×policy，sha1 缓存）→ 网关
              └─ Agent 模式 → 工具注册表 AGENT_TOOLS → executor → 网关
工具层    引擎注册表：runQizheng/runZiwei/runTieban/runShaozi/runHuangji/
              runFengshui/queryPassage/getHousePlan（+审计工读取 readDiagnostic）
LLM 网关   server/ai_gateway.ts：chatLLM/streamLLM（双 provider）+ 任务队列 +
              结构化输出 schema（llm_schemas.ts）+ 重试/超时/退避 + 本地降级
数据层    条文库（src/data + compile_passages） / 知识库（BUILTIN + qmind 二期） /
              客户资料库（server/routes/customer_profile） / 诊断日志（tsc/vitest/build 工件）
```

演进节奏：
- **短期（已完成）**：补缺口——风水审计、轻量 RAG、perf 意图、审计快照缓存
- **中期（本文档）**：工具化——8 工具注册表 + function calling + 统一网关 + schema 下沉 + 代码/运维审计
- **长期（下一蓝图）**：全链路自动化——性能巡检（build_analyze_log 周期采样告警）、回归验证（vitest/tsc 失败自动分析 + 修复建议）、客户复批续问（客户库 + 命盘快照联动）

---

## 6. 里程碑与验收（下一迭代用）

| 里程碑 | 内容 | 验收 |
|---|---|---|
| M1 工具框架 | llm_client tools 参数 + agent_tools 8 工具 + executor | mock LLM 返回 tool_calls → executor 正确执行并回填；无 tools 时行为不变 |
| M2 编排闭环 | Agent 模式路由 + 会话级缓存 + 流式呈现 | "对比三神数流年+风水校验"端到端产出对比结论 |
| M3 统一网关 | ai_gateway 三门面 + llm_queue + llm_schemas | 批命 K 线 USE_GATEWAY=1 灰度 5 例逐字 diff 通过；对话/审计零回归 |
| M4 审计扩展 | code-audit / ops-audit 两目标 | 诊断工件可审计并输出"正确/存疑"结论；现有 8 目标回归全绿 |

每里程碑独立可交付、可回滚；共享回归门槛：`npx vitest run` 全绿 + `npx tsc --noEmit` 零错误。
