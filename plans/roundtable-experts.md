# 手工录入八字 + 多Agent命理圆桌会议 — 规划 v2

## 背景

用户两项需求：
1. **手工录入八字**：出生输入表单支持手工录入四柱（年月日时干支），自动反推不同甲子的出生年月日时候选，选择后自动推算全盘。
2. **多 Agent 命理圆桌会议**：每种批算方法一个专家 Agent（大师级），对用户数据（含已录入的重要事件）与命理盘进行圆桌讨论。专业主持人控场，专家立场鲜明、深入辩论/纠错/校验、拒绝同质化，最终给出结论（结婚/升官/发财/考学/学历/换工作/病灾/离婚分手/失业等）。详细讨论记录显示在聊天窗口，高亮结论。

## 用户决策（已确认）

| 决策 | 结论 |
|------|------|
| Q1 专家体系 | **≥9 大体系**，且不同派别不同算法**可翻倍**（如八字=子平/旺衰/盲派，紫微=三合/飞星/四化，七政=果老/琴堂，奇门=转盘/飞盘）|
| Q2 辩论深度 | **C 两档可选**：快速（各专家独立分析→主持人综合）／深度（+互相质询 1 轮→主持人裁决）|
| Q3 入口 | 现有 **AIChatPanel 加模式切换**（普通对话 / 圆桌会议）|
| Q4 主持人 | **明确目标 + 控场**（防跑偏；组织辩论/纠错/裁决）|
| Q5 四柱录入 | **出生输入表单**（BirthInputForm）加"手工录入四柱"按钮 |

## 勘察结论

### 需求 1（四柱反推）——算法与 UI 已存在，缺主流程接入
- ✅ `src/engine/bazi/bazi_reverse_birth.ts`：`reverseSearchBirthBazi()` 完整（立春分界/节气黄经/日柱 JDN 基准/五虎遁/五鼠遁，±100 年）
- ✅ `src/components/panels/name/BaziReverseBirthDialog.tsx`：完整 UI（干支下拉+候选列表+onPick 回填）
- ✅ `tests/engine/bazi_reverse_birth.test.ts`
- ❌ 仅接入 NamingTab（取名），**未接入主出生输入**
- `BirthInputForm` 在 App.tsx:335/657 挂载（双实例：仪表板 + 设置抽屉 SettingsDrawer）

### 需求 2（圆桌会议）——数据基础齐备，缺编排层
- ✅ 9 大体系引擎：src/engine/runners/（bazi/ziwei/tieban/shaozi/huangji/dading/qizheng/qimen/liuyao）
- ✅ 已知事件：`KnownHistoryEvent`（types.ts:753）+ EventType 20 类 + AIChatPanel 审计模式 `parseKnownEvents`/`collectKnownEvents`（从对话文本提取）
- ✅ 命盘摘要：`formatAnalysisForChat()`（ai_chat_engine.ts:109）
- ✅ 单 Agent 对话：AIChatPanel（chatMode: 'gemini'|'local'，auditMode 开关）+ ai_chat_engine `buildSystemPrompt`
- ✅ LLM：server/llm_client.ts chatLLM（openai/gemini；视觉已验证 gpt-5.4）
- ✅ 流式：`sendChatMessageStream`（SSE）

## 方案

### 需求 1：主流程四柱录入（Step 1-2）
- **Step 1** `BirthInputForm` 增加"📜 手工录入四柱"按钮（公历输入区旁）→ 打开复用 `BaziReverseBirthDialog`（从 name/ 移至公共位置或直接 import）→ onPick 回填出生时间到本地 state + 触发 onChange 回调
- **Step 2** 回填后用户点"开始分析"走既有流程（无需改 store；BirthInputForm 已是受控表单）
- 附：对话框 onPick 已有 `date 'YYYY-MM-DD' + hour` 格式，与表单 state 桥接即可

### 需求 2：多 Agent 圆桌编排（Step 3-8）

#### 专家注册表 `src/engine/roundtable/expert_registry.ts`
```typescript
export interface RoundtableExpert {
  id: string;            // 'bazi-ziping' | 'ziwei-fei' ...
  system: string;        // '八字' | '紫微' ...
  school: string;        // '子平格局' | '旺衰派' ...
  title: string;         // 显示名
  prompt: string;        // 大师级角色提示词（方法论+术语+分析框架+立场要求）
  /** 分析主题权重（婚姻/事业/财运/学业/健康/官讼/迁移… 1-5） */
  topicFocus: Partial<Record<RoundtableTopic, number>>;
  /** 需注入的命盘子集提取器 */
  extract: (summary: string) => string;   // 默认全文
}
```
- **9 基础体系**（每体系 1 位首席）：八字/紫微/七政四余/铁板/邵子/皇极/大定数/奇门/六爻
- **派别专家（翻倍，可选启用）**：
  - 八字：子平格局 / 旺衰扶抑 / 盲派
  - 紫微：三合派 / 飞星派 / 四化派
  - 七政：果老星宗 / 琴堂派
  - 奇门：转盘 / 飞盘
  - 其余体系单派别
- 注册表含 `school` 标签 + 简述（防止内容同质化：每个 prompt 强调"从本派视角审视，若与其他派分歧必须明示"）

#### 主题与结论结构 `src/engine/roundtable/types.ts`
```typescript
export type RoundtableTopic =
  | 'marriage' | 'career' | 'wealth' | 'education' | 'health'
  | 'migration' | 'legal' | 'relationship-breakup' | 'job-change' | 'overall';

export interface ExpertVerdict {
  expertId: string;
  topic: RoundtableTopic;
  /** 时间窗口：{startYear, endYear, confidence}[] */
  windows: { startYear: number; endYear: number; confidence: number; reason: string }[];
  /** 立场（明确） */
  stance: string;
  /** 论据（引用盘面依据） */
  evidence: string;
  /** 与其他派的冲突点 */
  conflicts?: string[];
}

export interface RoundtableTurn {
  speaker: string;        // 'host' | expertId
  title: string;
  content: string;
  kind: 'opening' | 'analysis' | 'challenge' | 'rebuttal' | 'verdict' | 'conclusion';
}

export interface RoundtableResult {
  turns: RoundtableTurn[];              // 完整讨论记录（聊天窗口分块展示）
  conclusions: { topic: RoundtableTopic; consensus: string; disagreement: string; verdict: string; confidence: number; highlighted: boolean }[];
  mode: 'quick' | 'deep';
  expertsUsed: string[];
  durationMs: number;
}
```

#### 编排器 `src/engine/roundtable/orchestrator.ts`
- 输入：birthInfo + analysisSummary（复用 formatAnalysisForChat 摘要）+ knownEvents + mode + topics（默认全部 10 项）
- 流程：
  1. **主持人开场**（1 次 LLM）：明确目标（按主题清单逐项裁决）、控场规则（防跑偏/要求引用依据/禁止绝对化）
  2. **专家独立分析**（并行 N 次 LLM）：每专家收到 摘要子集 + 事件清单 + 主题清单，输出 `ExpertVerdict`（JSON）
  3. **quick 模式** → 跳到 5
  4. **deep 模式 → 质询轮**：主持人收集跨专家分歧点 → 生成质询（2-3 个最尖锐分歧）→ 相关专家各回应 1 次 → 主持人可追问（控场）
  5. **主持人裁决**（1 次 LLM）：综合全部观点 → 逐主题 `conclusion`（共识/分歧/裁决/置信度/高亮）
- 结构化解析：专家输出 JSON（复用 vision_assist 的 extractJson 思路——抽通用 `extract_json.ts`）

#### 服务端路由 `server/routes/roundtable.ts`
- `POST /api/roundtable`：body = { birthInfo, analysisSummary, knownEvents, mode, topics?, experts? }
- 服务端编排（并行专家用 Promise.all + 限流 3 并发，防 LLM 限流）
- 复用 `server/llm_client.ts chatLLM`；超时 60s×轮次；专家调用失败 → 该专家缺席标记（不阻塞）
- 鉴权：createAuthGuard（同 vision_assist）；限流 RATE_LIMITS
- 返回 `RoundtableResult`（整块 JSON；前端分块渲染）

#### 前端 AIChatPanel 圆桌模式（Step 6-7）
- 模式切换：现有 chatMode/auditMode 旁加"圆桌"开关（或三级切换：普通/审计/圆桌）
- 圆桌 UI：
  - 顶部：模式说明 + 深度档选择（快速/深度）+ 主题选择（默认全部 10 项，可取消勾选）+ "开始圆桌会议"按钮
  - 讨论区：分块渲染 turns（主持人开场卡片 → 各专家卡片[头像/体系/派别/立场/证据] → 辩论区[质询/反驳] → 结论区[高亮卡片：共识✓/分歧⚡/裁决🏛/置信度]）
  - 结论高亮：`highlighted` 卡片用 amber 边框 + 大字号；分歧用红色 ⚡ 标记
- 已知事件注入：复用 AIChatPanel `collectKnownEvents`（从对话/审计模式收集）→ 传 roundtable

#### 主持人控场提示词要点 `src/engine/roundtable/host_prompt.ts`
- 明确目标：按 10 主题逐项给出可执行裁决（时间窗口+置信度），不泛泛而谈
- 控场：要求每位专家引用具体盘面依据（四柱/星曜/条文），禁止空谈流派优劣；发现跑题立即拉回；强制要求专家对冲突点明确表态（不能模糊）
- 拒绝同质化：专家被要求"若你同意其他派结论，必须指出你同意的是哪部分、补充什么独有证据；若不同意，必须正面反驳"

### 文件清单
**新增**
- `src/engine/roundtable/types.ts`（RoundtableTopic/ExpertVerdict/Turn/Result）
- `src/engine/roundtable/expert_registry.ts`（9+ 派别专家注册表 + 提示词）
- `src/engine/roundtable/host_prompt.ts`（主持人提示词）
- `src/engine/roundtable/orchestrator.ts`（编排：开场→并行分析→质询→裁决）
- `src/engine/roundtable/extract_json.ts`（LLM 输出 JSON 提取，复用 vision_assist 逻辑抽通用）
- `server/routes/roundtable.ts`
- `src/components/panels/RoundtableView.tsx`（讨论分块渲染 + 结论高亮）
- `tests/engine/roundtable.test.ts`、`tests/server/roundtable.test.ts`

**修改**
- `src/components/forms/BirthInputForm.tsx`（四柱录入按钮 + BaziReverseBirthDialog 复用）
- `src/components/panels/AIChatPanel.tsx`（模式切换 + 圆桌 UI 挂载）
- `src/engine/ai_chat_engine.ts`（可选：ChatContext 增加 roundtable 字段或独立调用）
- `server.ts`（挂载 roundtable 路由 + 限流）
- `src/components/panels/name/BaziReverseBirthDialog.tsx`（从 name/ 移至公共 forms/ 或保留原位直接引用——看 import 路径成本）

## 实施步骤
- [ ] Step 1: 需求 1——BirthInputForm 四柱录入按钮 + 对话框复用 + 回填分析
- [ ] Step 2: 需求 1 验证（tsc + 反推测试 + 实机录入→反推→分析）
- [ ] Step 3: roundtable/types.ts + extract_json.ts（LLM JSON 提取通用化）
- [ ] Step 4: expert_registry.ts（9 体系 + 派别专家提示词）+ host_prompt.ts
- [ ] Step 5: orchestrator.ts（编排）+ server/routes/roundtable.ts + server.ts 挂载 + 测试
- [ ] Step 6: RoundtableView.tsx（讨论分块 + 结论高亮）
- [ ] Step 7: AIChatPanel 模式切换 + 圆桌 UI 集成 + 事件注入
- [ ] Step 8: 全量验证——tsc + vitest（--maxWorkers=4）+ build + 实机（快速/深度两档、事件对质、结论高亮）+ 真实 LLM 调用

## 验证
- 单测：expert_registry（≥9 专家+派别完整性）、orchestrator（mock LLM：开场/分析/质询/裁决序列）、extract_json、四柱反推接入
- 服务端：roundtable 路由 mock LLM 端到端（事件注入→结论）
- 实机：手工录入四柱→反推→分析；AI 对话切圆桌→快速/深度→完整讨论记录+高亮结论
