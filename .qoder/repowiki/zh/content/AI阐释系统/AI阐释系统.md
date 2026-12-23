# AI阐释系统

<cite>
**本文引用的文件**   
- [src/engine/processor.ts](file://src/engine/processor.ts)
- [src/engine/rule_base.ts](file://src/engine/rule_base.ts)
- [src/engine/rule_executor.ts](file://src/engine/rule_executor.ts)
- [src/engine/core_rules.ts](file://src/engine/core_rules.ts)
- [src/engine/detailed_reading_engine.ts](file://src/engine/detailed_reading_engine.ts)
- [src/engine/report_gate_engine.ts](file://src/engine/report_gate_engine.ts)
- [src/engine/types.ts](file://src/engine/types.ts)
- [src/engine/bazi/bazi_engine.ts](file://src/engine/bazi/bazi_engine.ts)
- [src/engine/siyu_algorithm_engine.ts](file://src/engine/siyu_algorithm_engine.ts)
- [src/engine/source_passages.ts](file://src/engine/source_passages.ts)
- [src/engine/source_edition_manager.ts](file://src/engine/source_edition_manager.ts)
- [server.ts](file://server.ts)
- [package.json](file://package.json)
</cite>

## 目录
1. [引言](#引言)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [详细组件分析](#详细组件分析)
6. [依赖关系分析](#依赖关系分析)
7. [性能与成本优化](#性能与成本优化)
8. [故障排查指南](#故障排查指南)
9. [结论](#结论)
10. [附录](#附录)

## 引言
本文件面向AI开发者与命理专家，系统性阐述“星命溯源命盘分析系统”的AI阐释子系统设计与实现方案。目标包括：
- 将传统命理知识与现代大模型能力结合，构建可解释、可验证的智能解读链路
- 设计基于Google Gemini的提示词工程、上下文管理与输出质量控制机制
- 明确与传统规则引擎的协作方式与结果融合策略
- 提供调优指南、监控方法与成本控制策略

## 项目结构
本项目采用“规则引擎 + 可选AI阐释”的分层架构。规则引擎负责结构化推导与证据抽取；AI阐释在需要时进行语义增强、可读性提升与跨领域映射。关键目录与职责如下：
- src/engine：核心推理与报告生成模块（规则、执行器、类型定义、专题引擎等）
- src/engine/bazi：八字相关算法与工具
- server.ts：服务端入口，承载HTTP接口与外部集成点
- package.json：依赖声明与脚本配置

```mermaid
graph TB
subgraph "服务层"
S["server.ts"]
end
subgraph "规则与执行层"
P["processor.ts"]
RB["rule_base.ts"]
RE["rule_executor.ts"]
CR["core_rules.ts"]
DR["detailed_reading_engine.ts"]
RG["report_gate_engine.ts"]
T["types.ts"]
end
subgraph "领域引擎"
BZ["bazi_engine.ts"]
SY["siyu_algorithm_engine.ts"]
SP["source_passages.ts"]
SE["source_edition_manager.ts"]
end
S --> P
P --> RB
P --> RE
P --> CR
P --> DR
P --> RG
P --> T
P --> BZ
P --> SY
P --> SP
P --> SE
```

图表来源
- [server.ts](file://server.ts)
- [src/engine/processor.ts](file://src/engine/processor.ts)
- [src/engine/rule_base.ts](file://src/engine/rule_base.ts)
- [src/engine/rule_executor.ts](file://src/engine/rule_executor.ts)
- [src/engine/core_rules.ts](file://src/engine/core_rules.ts)
- [src/engine/detailed_reading_engine.ts](file://src/engine/detailed_reading_engine.ts)
- [src/engine/report_gate_engine.ts](file://src/engine/report_gate_engine.ts)
- [src/engine/types.ts](file://src/engine/types.ts)
- [src/engine/bazi/bazi_engine.ts](file://src/engine/bazi/bazi_engine.ts)
- [src/engine/siyu_algorithm_engine.ts](file://src/engine/siyu_algorithm_engine.ts)
- [src/engine/source_passages.ts](file://src/engine/source_passages.ts)
- [src/engine/source_edition_manager.ts](file://src/engine/source_edition_manager.ts)

章节来源
- [server.ts](file://server.ts)
- [src/engine/processor.ts](file://src/engine/processor.ts)
- [src/engine/rule_base.ts](file://src/engine/rule_base.ts)
- [src/engine/rule_executor.ts](file://src/engine/rule_executor.ts)
- [src/engine/core_rules.ts](file://src/engine/core_rules.ts)
- [src/engine/detailed_reading_engine.ts](file://src/engine/detailed_reading_engine.ts)
- [src/engine/report_gate_engine.ts](file://src/engine/report_gate_engine.ts)
- [src/engine/types.ts](file://src/engine/types.ts)
- [src/engine/bazi/bazi_engine.ts](file://src/engine/bazi/bazi_engine.ts)
- [src/engine/siyu_algorithm_engine.ts](file://src/engine/siyu_algorithm_engine.ts)
- [src/engine/source_passages.ts](file://src/engine/source_passages.ts)
- [src/engine/source_edition_manager.ts](file://src/engine/source_edition_manager.ts)

## 核心组件
本节聚焦现有规则与执行体系，为后续AI阐释接入提供数据与流程基础。

- 处理器与编排
  - processor.ts：统一编排输入校验、规则加载、执行、报告门控与输出组装
  - types.ts：贯穿系统的核心类型定义，确保结构化数据一致性
- 规则基座与执行器
  - rule_base.ts：规则抽象、元数据、匹配与优先级
  - rule_executor.ts：规则调度、并发控制、错误隔离与重试
- 核心规则与专题引擎
  - core_rules.ts：通用规则集合
  - detailed_reading_engine.ts：深度解读引擎，聚合多源证据
  - report_gate_engine.ts：报告门控，决定何时进入AI阐释阶段
- 领域引擎
  - bazi_engine.ts：八字排盘与基础推演
  - siyu_algorithm_engine.ts：四柱算法支撑
- 知识源管理
  - source_passages.ts：经典文献片段索引
  - source_edition_manager.ts：版本化知识源管理

章节来源
- [src/engine/processor.ts](file://src/engine/processor.ts)
- [src/engine/types.ts](file://src/engine/types.ts)
- [src/engine/rule_base.ts](file://src/engine/rule_base.ts)
- [src/engine/rule_executor.ts](file://src/engine/rule_executor.ts)
- [src/engine/core_rules.ts](file://src/engine/core_rules.ts)
- [src/engine/detailed_reading_engine.ts](file://src/engine/detailed_reading_engine.ts)
- [src/engine/report_gate_engine.ts](file://src/engine/report_gate_engine.ts)
- [src/engine/bazi/bazi_engine.ts](file://src/engine/bazi/bazi_engine.ts)
- [src/engine/siyu_algorithm_engine.ts](file://src/engine/siyu_algorithm_engine.ts)
- [src/engine/source_passages.ts](file://src/engine/source_passages.ts)
- [src/engine/source_edition_manager.ts](file://src/engine/source_edition_manager.ts)

## 架构总览
整体流程遵循“结构化证据优先，AI语义增强在后”的原则。规则引擎产出标准化证据与结论；当满足门控条件时，触发AI阐释以生成可读性强、符合专业语境的解读文本。

```mermaid
sequenceDiagram
participant U as "调用方"
participant S as "server.ts"
participant P as "processor.ts"
participant RE as "rule_executor.ts"
participant DRE as "detailed_reading_engine.ts"
participant RG as "report_gate_engine.ts"
participant AI as "AI阐释(待实现)"
participant DB as "知识源(source_passages.ts)"
U->>S : "提交命盘参数"
S->>P : "启动处理流程"
P->>RE : "加载并执行规则"
RE-->>P : "结构化证据与初步结论"
P->>DRE : "聚合证据，形成解读素材"
DRE-->>P : "标准化解读素材"
P->>RG : "评估是否进入AI阐释"
alt "需要AI阐释"
RG-->>P : "触发AI"
P->>AI : "携带上下文与约束"
AI-->>P : "返回AI解读文本"
P->>DB : "引用知识源片段(可选)"
DB-->>P : "返回片段索引"
else "无需AI阐释"
RG-->>P : "直接输出规则结果"
end
P-->>S : "组装最终报告"
S-->>U : "返回结果"
```

图表来源
- [server.ts](file://server.ts)
- [src/engine/processor.ts](file://src/engine/processor.ts)
- [src/engine/rule_executor.ts](file://src/engine/rule_executor.ts)
- [src/engine/detailed_reading_engine.ts](file://src/engine/detailed_reading_engine.ts)
- [src/engine/report_gate_engine.ts](file://src/engine/report_gate_engine.ts)
- [src/engine/source_passages.ts](file://src/engine/source_passages.ts)

## 详细组件分析

### 组件A：规则与执行层（Rule Base & Executor）
- 设计要点
  - 规则抽象：统一的匹配、权重、副作用与可观测性
  - 执行器：顺序/并行执行、短路、熔断与重试
  - 错误隔离：单条规则失败不影响整体流程
- 建议扩展
  - 在rule_executor.ts中增加“AI任务队列”，用于异步触发AI阐释
  - 在rule_base.ts中新增“AI触发条件”字段，供report_gate_engine.ts消费

```mermaid
classDiagram
class RuleBase {
+id
+name
+priority
+match(context) bool
+execute(context) Result
+metadata
}
class RuleExecutor {
+loadRules()
+run(rules, context) Results
+retryOnError()
+circuitBreaker()
}
class CoreRules {
+genericRules
}
class DetailedReadingEngine {
+aggregateEvidence()
+buildContextForAI()
}
RuleExecutor --> RuleBase : "调度"
CoreRules --|> RuleBase : "实现"
DetailedReadingEngine --> RuleExecutor : "使用"
```

图表来源
- [src/engine/rule_base.ts](file://src/engine/rule_base.ts)
- [src/engine/rule_executor.ts](file://src/engine/rule_executor.ts)
- [src/engine/core_rules.ts](file://src/engine/core_rules.ts)
- [src/engine/detailed_reading_engine.ts](file://src/engine/detailed_reading_engine.ts)

章节来源
- [src/engine/rule_base.ts](file://src/engine/rule_base.ts)
- [src/engine/rule_executor.ts](file://src/engine/rule_executor.ts)
- [src/engine/core_rules.ts](file://src/engine/core_rules.ts)
- [src/engine/detailed_reading_engine.ts](file://src/engine/detailed_reading_engine.ts)

### 组件B：报告门控与AI触发（Report Gate）
- 决策逻辑
  - 依据证据完备度、置信度阈值、用户偏好与合规策略决定是否启用AI
  - 支持灰度开关与A/B测试
- 输出融合
  - 将AI文本与结构化结论拼接，保留证据锚点与引用来源
  - 对AI输出进行二次校验（长度、格式、敏感词过滤）

```mermaid
flowchart TD
Start(["开始"]) --> CheckEvidence["检查证据完备度"]
CheckEvidence --> EvidenceOK{"证据充分?"}
EvidenceOK --> |否| UseRules["仅输出规则结果"]
EvidenceOK --> |是| CheckPolicy["检查策略与阈值"]
CheckPolicy --> PolicyOK{"允许AI?"}
PolicyOK --> |否| UseRules
PolicyOK --> |是| BuildCtx["构建AI上下文"]
BuildCtx --> CallAI["调用AI阐释"]
CallAI --> Validate["质量校验与过滤"]
Validate --> Merge["融合结构化结论"]
Merge --> End(["结束"])
UseRules --> End
```

图表来源
- [src/engine/report_gate_engine.ts](file://src/engine/report_gate_engine.ts)
- [src/engine/detailed_reading_engine.ts](file://src/engine/detailed_reading_engine.ts)

章节来源
- [src/engine/report_gate_engine.ts](file://src/engine/report_gate_engine.ts)
- [src/engine/detailed_reading_engine.ts](file://src/engine/detailed_reading_engine.ts)

### 组件C：领域引擎（八字与四柱）
- 职责边界
  - bazi_engine.ts：排盘、十神、宫位、大运流年等基础计算
  - siyu_algorithm_engine.ts：四柱算法支撑，提供标准化中间表示
- 与AI协作
  - 向AI提供标准化命盘结构与关键指标，避免自由文本噪声
  - 由AI负责自然语言润色、类比与跨领域映射

```mermaid
classDiagram
class BaziEngine {
+calculateChart(input) Chart
+deriveIndicators(chart) Indicators
}
class SiyuAlgorithmEngine {
+computeSiyu(bazi) SiyuState
+mapToPalaces(state) PalaceMap
}
class DetailedReadingEngine {
+consumeBazi()
+consumeSiyu()
+prepareAIInput()
}
DetailedReadingEngine --> BaziEngine : "读取"
DetailedReadingEngine --> SiyuAlgorithmEngine : "读取"
```

图表来源
- [src/engine/bazi/bazi_engine.ts](file://src/engine/bazi/bazi_engine.ts)
- [src/engine/siyu_algorithm_engine.ts](file://src/engine/siyu_algorithm_engine.ts)
- [src/engine/detailed_reading_engine.ts](file://src/engine/detailed_reading_engine.ts)

章节来源
- [src/engine/bazi/bazi_engine.ts](file://src/engine/bazi/bazi_engine.ts)
- [src/engine/siyu_algorithm_engine.ts](file://src/engine/siyu_algorithm_engine.ts)
- [src/engine/detailed_reading_engine.ts](file://src/engine/detailed_reading_engine.ts)

### 组件D：知识源与版本管理
- source_passages.ts：经典文献片段索引，便于AI引用与溯源
- source_edition_manager.ts：版本化知识源管理，确保可复现性与审计追踪

```mermaid
classDiagram
class SourcePassages {
+getById(id) Passage
+search(query) Passages
}
class EditionManager {
+listEditions()
+useEdition(name)
+auditLog()
}
class ReportGateEngine {
+requestCitation()
}
ReportGateEngine --> SourcePassages : "引用"
SourcePassages --> EditionManager : "版本选择"
```

图表来源
- [src/engine/source_passages.ts](file://src/engine/source_passages.ts)
- [src/engine/source_edition_manager.ts](file://src/engine/source_edition_manager.ts)
- [src/engine/report_gate_engine.ts](file://src/engine/report_gate_engine.ts)

章节来源
- [src/engine/source_passages.ts](file://src/engine/source_passages.ts)
- [src/engine/source_edition_manager.ts](file://src/engine/source_edition_manager.ts)
- [src/engine/report_gate_engine.ts](file://src/engine/report_gate_engine.ts)

## 依赖关系分析
- 内部依赖
  - processor.ts 作为编排中心，依赖 rule_base.ts、rule_executor.ts、core_rules.ts、detailed_reading_engine.ts、report_gate_engine.ts、types.ts
  - 领域引擎（bazi、siyu）被 detailed_reading_engine.ts 消费
  - 知识源（source_passages、source_edition_manager）在报告门控或AI阶段按需引用
- 外部依赖
  - Google Gemini SDK（待引入）
  - 日志与监控库（建议）
  - 缓存与限流组件（建议）

```mermaid
graph LR
P["processor.ts"] --> RB["rule_base.ts"]
P --> RE["rule_executor.ts"]
P --> CR["core_rules.ts"]
P --> DRE["detailed_reading_engine.ts"]
P --> RG["report_gate_engine.ts"]
P --> T["types.ts"]
DRE --> BZ["bazi_engine.ts"]
DRE --> SY["siyu_algorithm_engine.ts"]
RG --> SP["source_passages.ts"]
SP --> SEM["source_edition_manager.ts"]
```

图表来源
- [src/engine/processor.ts](file://src/engine/processor.ts)
- [src/engine/rule_base.ts](file://src/engine/rule_base.ts)
- [src/engine/rule_executor.ts](file://src/engine/rule_executor.ts)
- [src/engine/core_rules.ts](file://src/engine/core_rules.ts)
- [src/engine/detailed_reading_engine.ts](file://src/engine/detailed_reading_engine.ts)
- [src/engine/report_gate_engine.ts](file://src/engine/report_gate_engine.ts)
- [src/engine/types.ts](file://src/engine/types.ts)
- [src/engine/bazi/bazi_engine.ts](file://src/engine/bazi/bazi_engine.ts)
- [src/engine/siyu_algorithm_engine.ts](file://src/engine/siyu_algorithm_engine.ts)
- [src/engine/source_passages.ts](file://src/engine/source_passages.ts)
- [src/engine/source_edition_manager.ts](file://src/engine/source_edition_manager.ts)

章节来源
- [src/engine/processor.ts](file://src/engine/processor.ts)
- [src/engine/rule_base.ts](file://src/engine/rule_base.ts)
- [src/engine/rule_executor.ts](file://src/engine/rule_executor.ts)
- [src/engine/core_rules.ts](file://src/engine/core_rules.ts)
- [src/engine/detailed_reading_engine.ts](file://src/engine/detailed_reading_engine.ts)
- [src/engine/report_gate_engine.ts](file://src/engine/report_gate_engine.ts)
- [src/engine/types.ts](file://src/engine/types.ts)
- [src/engine/bazi/bazi_engine.ts](file://src/engine/bazi/bazi_engine.ts)
- [src/engine/siyu_algorithm_engine.ts](file://src/engine/siyu_algorithm_engine.ts)
- [src/engine/source_passages.ts](file://src/engine/source_passages.ts)
- [src/engine/source_edition_manager.ts](file://src/engine/source_edition_manager.ts)

## 性能与成本优化
- 提示词工程
  - 结构化输入：将命盘与证据以JSON/表格形式传入，减少歧义
  - 分块生成：按主题（事业、感情、健康等）分段请求，降低单次Token消耗
  - 少样本示例：在提示词中嵌入少量高质量示例，稳定风格与口径
- 上下文管理
  - 只携带必要上下文，避免历史对话膨胀
  - 使用摘要压缩技术，保留关键指标与结论
- 安全过滤
  - 输入侧：去隐私、去敏感信息、白名单术语
  - 输出侧：正则/词典过滤、事实核查、免责声明注入
- 结果验证
  - 规则-AI一致性校验：对比结构化结论与AI文本的关键断言
  - 引用溯源：强制要求AI标注知识源ID，便于审计
- 监控与可观测性
  - 记录每次AI请求的输入摘要、输出长度、耗时、费用估算
  - 设置延迟与错误率告警，自动降级回退到纯规则模式
- 成本控制
  - 动态温度与Top-p调节，平衡创造性与稳定性
  - 批量合并请求与缓存热点结果
  - 配额与预算上限，超限自动降级

[本节为通用指导，不直接分析具体文件]

## 故障排查指南
- 常见问题定位
  - 规则执行异常：查看rule_executor.ts的错误隔离与重试日志
  - AI超时/限流：在report_gate_engine.ts中检查降级策略与重试次数
  - 输出不一致：比对结构化结论与AI文本的关键断言差异
- 调试建议
  - 开启详细日志，记录上下文快照与AI响应摘要
  - 使用最小可复现用例，逐步缩小问题范围
  - 对提示词进行A/B测试，观察稳定性变化

章节来源
- [src/engine/rule_executor.ts](file://src/engine/rule_executor.ts)
- [src/engine/report_gate_engine.ts](file://src/engine/report_gate_engine.ts)

## 结论
通过将结构化规则引擎与AI阐释有机结合，可在保证严谨性的同时提升可读性与用户体验。建议在现有processor与report_gate基础上，渐进式引入Gemini能力，并以严格的上下文管理、安全过滤与结果验证保障质量与可控性。

[本节为总结性内容，不直接分析具体文件]

## 附录

### A. 与Google Gemini集成的参考路径
- 在服务层server.ts中新增AI客户端初始化与路由
- 在processor.ts中增加AI调用编排与错误处理
- 在report_gate_engine.ts中完善触发条件与降级策略
- 在detailed_reading_engine.ts中构建AI输入上下文模板

章节来源
- [server.ts](file://server.ts)
- [src/engine/processor.ts](file://src/engine/processor.ts)
- [src/engine/report_gate_engine.ts](file://src/engine/report_gate_engine.ts)
- [src/engine/detailed_reading_engine.ts](file://src/engine/detailed_reading_engine.ts)

### B. 依赖与脚本
- 通过package.json管理依赖与脚本，便于安装与运行

章节来源
- [package.json](file://package.json)