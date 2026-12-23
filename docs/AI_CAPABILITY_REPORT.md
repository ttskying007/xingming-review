# AI 能力盘点报告（C1 交付物）

> 版本：v1（2026-08-07）｜范围：主应用（星命溯源）与批命子应用全部 AI 相关能力｜
> 后续：C2 短期增强已在本阶段同步实施（见 §5），C3 中期蓝图见 §6。

## 1. 盘点结论摘要

- 算命层 AI 能力已**基本闭环**：对话（咨询/审计双模式）、SSE 流式、本地规则降级、审计快照 sha1 缓存、双 provider 网关均已落地。
- 缺口集中在**横向覆盖**：风水层无审计目标、系统/代码/性能层无意图、无 Agent 工具调用框架、批命与主应用两套独立 AI 体系。
- 本期（C2）已补齐：`fengshui-audit` 审计目标、`knowledgeContext` 知识上下文、`perf` 性能分析意图、`/api/chat` 集成测试。

## 2. 现状矩阵（算命层）

| 能力项 | 位置 | 状态 | 说明 |
| --- | --- | --- | --- |
| 对话（咨询模式） | `src/engine/ai_chat_engine.ts` `buildSystemPrompt` | ✅ 已落地 | 咨询角色 + 命盘数据格式化注入（`formatAnalysisForChat`） |
| 对话（审计模式） | 同上 + `ai_audit/` | ✅ 已落地 | 全量命盘快照 + 目标指令 + 输出规范 + 禁止事项 |
| 审计目标（R2-R8） | `ai_audit/injection_policy.ts` `AuditTarget` | ✅ 8 目标 | chart-check / conclusion-audit / conflict-arbitration / clause-crossover / time-rectification / annual-audit / shenshu-crossover / general（C2 新增 fengshui-audit → 9 目标） |
| 审计意图自动切换 | `detectAuditIntent` + `detectAuditTarget` | ✅ 已落地 | 关键词收窄策略防咨询劫持；服务端回写 `auditTarget` 保证三处一致 |
| 批命 K 线 | `批命/services/geminiService.ts` | ✅ 已落地 | 独立子应用，结构化输出 K 线预测 |
| 知识库 R4 | `批命/services/knowledgeService.ts` `identifyKnowledge` | ✅ 已落地 | `GET /api/knowledge/identify` + X-Profile-Token 鉴权；C2 抽出通用接口 |
| 客户资料库 | `server/` 资料服务 + 前端消费 | ✅ 已落地 | 命主/六亲档案、关键字识别候选返回 |
| 双 provider | `server.ts` `resolveLLMConfig`（Gemini/OpenAI 兼容） | ✅ 已落地 | `chatLLM`/`streamLLM` 统一入口 |
| SSE 流式 | `sendChatMessageStream` + 服务端 `streamLLM` | ✅ 已落地 | 客户端断开 EPIPE 防护、error 事件中断语义 |
| 本地规则降级 | `buildLocalReply` | ✅ 已落地 | 无 API Key 时基于命盘事实 + 意图模板作答；审计分支输出离线审计摘要 |
| 审计快照缓存 | `server.ts` `auditSnapshotCache`（sha1 key + `AUDIT_SNAPSHOT_VERSION=v2`） | ✅ 已落地 | 出生指纹 + 事件指纹 + 目标 + 版本；50 条 / 10min TTL |

## 3. Gap 清单

| 编号 | 缺口 | 现状 | 影响 | 处置 |
| --- | --- | --- | --- | --- |
| A1 | **风水层审计缺失** | 审计目标仅覆盖排盘/结论/冲突/条文/时辰/流年/神数，无风水维度 | 风水分析结果无人复核，形理冲突/立向/水法问题无法被 AI 发现 | ✅ C2 新增 `fengshui-audit` |
| A2 | **系统/代码/性能层未覆盖** | AI 只能谈命盘，不能谈"系统性能/构建体积/运行卡顿" | "页面卡顿/包太大"类问题无 AI 应答闭环 | ✅ C2 新增 `perf` 意图（读 build 产物摘要） |
| A3 | **无 Agent 工具调用框架** | LLM 只能被动接收快照文本，不能自主调用排盘/查询工具 | 多步编排（"三神数流年对比+风水校验"）需服务端硬编码链路 | 📌 C3 蓝图（function calling + 工具注册表） |
| A4 | **批命与主应用两套独立 AI 体系** | 批命 `geminiService` 与主应用 `ai_chat_engine` 各自实现 provider/降级/输出 | 重复维护、行为漂移、K 线与审计无法复用结构化 schema | 📌 C3 统一 AI 网关 |

## 4. 关键设计资产

- **注入分级**：`INJECTION_LEVELS` L1（~2-3k）→ L2（~5-8k）→ L3（~10-15k），`TARGET_POLICIES` 按目标定制序列化器集合。
- **快照序列化器**：9 大序列化器（八字/紫微/七政/铁板/邵子/皇极/大定/交叉/事件 + C2 风水），全部空值安全、纯"字段→文本"转换、不重新排盘。
- **防幻觉**：输出规范 5 条（标注依据/严重度排序/置信度/不可断）、禁止事项 3 条（禁编造条文/禁预测性断言/仅供参）。
- **审计意图收窄原则**：仅保留"审计动作词 + 审计领域词"，剔除"验证/矛盾/核对/复核/时辰/算法"等高频咨询词，防答非所问。

## 5. C2 短期增强（本阶段已实施）

| 增强 | 改动 | 验证 |
| --- | --- | --- |
| 风水审计目标 | `AuditTarget`/`SerializerKey` 增 `fengshui-audit`/`fengshui`；`serializeFengshuiFull`（坐向/立向度/门位/水口/飞星/各学派得分/吉凶/条文证据，描述截断 2KB）；`AUDIT_TARGET_NAMES`/`TARGET_INSTRUCTIONS` 增条目；关键词表置顶 | 集成测试：快照含【风水盘】坐向字段、提示词含审计任务 |
| 知识库 RAG | `src/services/knowledge_identify.ts` 通用接口（抽出批命 `identifyKnowledge` 逻辑）；`ChatContext.knowledgeContext` 可选注入（轻量 JSON 内置知识先行，qmind 库为二期） | 单测：buildSystemPrompt 注入【知识库上下文】 |
| perf 意图 | `ChatIntent` 增 `perf`；`readPerfArtifactsSync` 读 `docs/build_analyze_log.txt`/`bundle_stats.html` 摘要（Node 运行时 `process.getBuiltinModule`，浏览器安全降级） | 单测：意图检测 + 本地降级回复含性能段 |
| 集成测试 | `tests/engine/ai_chat_fengshui_kb_perf.test.ts`：目标解析/快照结构/提示词/降级分支/SSE 完整性（mock fetch） | vitest 全绿 |

## 6. C3 中期蓝图（下一迭代，本阶段仅定架构）

- **Agent 工具调用框架**：`server/llm_client.ts` 增 tools 参数（function calling）；工具注册表 `server/agent_tools.ts`：`runQizheng/runZiwei/runTieban/runShaozi/runHuangji/runFengshui/queryPassage/getHousePlan`，模型自主编排多步计算。
- **统一 AI 网关**：合并批命 `geminiService` 与主应用 `ai_chat_engine` → 单一 LLM 客户端 + 任务队列 + 结构化输出 schema（批命 K 线/审计/咨询共用）。
- **审计覆盖面扩展**：代码/性能/系统运维层（接入诊断脚本输出，perf 意图即最小闭环先行）。

## 7. 架构演进路线（C4 蓝图）

```
接入层（各 Panel / 对话 UI）
  → 编排层（Agent 路由 / 意图识别 / 审计模式）
  → 工具层（引擎注册表 9+ 工具：排盘/条文/风水/户型）
  → LLM 网关（Gemini/OpenAI 双 provider + 本地降级 + 快照缓存）
  → 数据层（条文库 / 知识库 / 客户库 / 诊断日志）
```

- 短期 = 补缺口（C2，本期完成）
- 中期 = 工具化（C3：function calling + 统一网关）
- 长期 = 全链路自动化（性能巡检 / 回归验证由 Agent 接管）
