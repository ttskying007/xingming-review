# API接口文档

<cite>
**本文引用的文件**   
- [server.ts](file://server.ts)
- [package.json](file://package.json)
- [README.md](file://README.md)
- [DESIGN.md](file://DESIGN.md)
- [src/main.tsx](file://src/main.tsx)
- [src/App.tsx](file://src/App.tsx)
- [src/engine/processor.ts](file://src/engine/processor.ts)
- [src/engine/types.ts](file://src/engine/types.ts)
- [src/engine/bazi/bazi_engine.ts](file://src/engine/bazi/bazi_engine.ts)
- [src/engine/couple_engine.ts](file://src/engine/couple_engine.ts)
- [src/engine/detailed_reading_engine.ts](file://src/engine/detailed_reading_engine.ts)
- [src/engine/siyu_algorithm_engine.ts](file://src/engine/siyu_algorithm_engine.ts)
- [src/engine/event_inference_engine.ts](file://src/engine/event_inference_engine.ts)
- [src/engine/annual_evidence_engine.ts](file://src/engine/annual_evidence_engine.ts)
- [src/engine/monthly_trigger_engine.ts](file://src/engine/monthly_trigger_engine.ts)
- [src/engine/natal_evidence_engine.ts](file://src/engine/natal_evidence_engine.ts)
- [src/engine/period_reading_engine.ts](file://src/engine/period_reading_engine.ts)
- [src/engine/report_gate_engine.ts](file://src/engine/report_gate_engine.ts)
- [src/engine/rule_executor.ts](file://src/engine/rule_executor.ts)
- [src/engine/core_rules.ts](file://src/engine/core_rules.ts)
- [src/engine/domain_mapping_engine.ts](file://src/engine/domain_mapping_engine.ts)
- [src/engine/source_edition_manager.ts](file://src/engine/source_edition_manager.ts)
- [src/engine/source_passages.ts](file://src/engine/source_passages.ts)
- [src/engine/mansion_config.ts](file://src/engine/mansion_config.ts)
- [src/engine/palace_config.ts](file://src/engine/palace_config.ts)
- [src/engine/conflict_resolution_engine.ts](file://src/engine/conflict_resolution_engine.ts)
- [src/engine/boundary_sensitivity_engine.ts](file://src/engine/boundary_sensitivity_engine.ts)
- [src/engine/children_fertility_engine.ts](file://src/engine/children_fertility_engine.ts)
- [src/engine/rectification_engine.ts](file://src/engine/rectification_engine.ts)
- [src/engine/diagnosis_engine.ts](file://src/engine/diagnosis_engine.ts)
- [src/engine/event_backtest_engine.ts](file://src/engine/event_backtest_engine.ts)
- [src/engine/siyu_algorithms.ts](file://src/engine/siyu_algorithms.ts)
- [src/engine/ganzhi.ts](file://src/engine/bazi/ganzhi.ts)
- [src/engine/solar_terms.ts](file://src/engine/bazi/solar_terms.ts)
- [src/utils/aspects.ts](file://src/utils/aspects.ts)
</cite>

## 目录
1. [简介](#简介)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [详细组件分析](#详细组件分析)
6. [依赖分析](#依赖分析)
7. [性能考虑](#性能考虑)
8. [故障排查指南](#故障排查指南)
9. [结论](#结论)
10. [附录](#附录) 

## 简介
本文件为“星命溯源命盘分析系统”的API接口文档，面向第三方开发者与系统集成人员。文档覆盖RESTful端点、请求/响应格式、认证机制、版本管理、速率限制与安全建议，并提供客户端集成指南与最佳实践。系统基于TypeScript实现，包含八字、四柱、流年流月、事件推断、双人合盘等能力，并通过服务端入口对外暴露HTTP接口。

## 项目结构
仓库采用前后端分离的组织方式：前端位于 src 目录，后端服务入口在 server.ts；业务引擎集中在 src/engine 下，按领域划分（如八字、流年、事件推断、双人合盘等）。

```mermaid
graph TB
Client["客户端"] --> Server["HTTP服务器<br/>server.ts"]
Server --> Processor["处理器<br/>src/engine/processor.ts"]
Processor --> Bazi["八字引擎<br/>src/engine/bazi/bazi_engine.ts"]
Processor --> Couple["双人合盘引擎<br/>src/engine/couple_engine.ts"]
Processor --> Detailed["深度解读引擎<br/>src/engine/detailed_reading_engine.ts"]
Processor --> Siyu["四柱算法引擎<br/>src/engine/siyu_algorithm_engine.ts"]
Processor --> EventInf["事件推断引擎<br/>src/engine/event_inference_engine.ts"]
Processor --> Annual["流年证据引擎<br/>src/engine/annual_evidence_engine.ts"]
Processor --> Monthly["流月触发引擎<br/>src/engine/monthly_trigger_engine.ts"]
Processor --> Natal["本命证据引擎<br/>src/engine/natal_evidence_engine.ts"]
Processor --> Period["大运解读引擎<br/>src/engine/period_reading_engine.ts"]
Processor --> ReportGate["报告门控引擎<br/>src/engine/report_gate_engine.ts"]
Processor --> RuleExec["规则执行器<br/>src/engine/rule_executor.ts"]
Processor --> CoreRules["核心规则<br/>src/engine/core_rules.ts"]
Processor --> DomainMap["领域映射引擎<br/>src/engine/domain_mapping_engine.ts"]
Processor --> SourceMgr["源版本管理<br/>src/engine/source_edition_manager.ts"]
Processor --> SourcePass["源段落库<br/>src/engine/source_passages.ts"]
Processor --> MansionCfg["宫位配置<br/>src/engine/mansion_config.ts"]
Processor --> PalaceCfg["宫配置<br/>src/engine/palace_config.ts"]
Processor --> Conflict["冲突解决引擎<br/>src/engine/conflict_resolution_engine.ts"]
Processor --> Boundary["边界敏感引擎<br/>src/engine/boundary_sensitivity_engine.ts"]
Processor --> Children["子女生育引擎<br/>src/engine/children_fertility_engine.ts"]
Processor --> Rectify["校正引擎<br/>src/engine/rectification_engine.ts"]
Processor --> Diagnosis["诊断引擎<br/>src/engine/diagnosis_engine.ts"]
Processor --> Backtest["事件回测引擎<br/>src/engine/event_backtest_engine.ts"]
Processor --> SiyuAlgo["四柱算法集<br/>src/engine/siyu_algorithms.ts"]
Processor --> Ganzhi["干支工具<br/>src/engine/bazi/ganzhi.ts"]
Processor --> SolarTerms["节气工具<br/>src/engine/bazi/solar_terms.ts"]
Processor --> UtilsAspects["相位工具<br/>src/utils/aspects.ts"]
```

图表来源
- [server.ts](file://server.ts)
- [src/engine/processor.ts](file://src/engine/processor.ts)
- [src/engine/bazi/bazi_engine.ts](file://src/engine/bazi/bazi_engine.ts)
- [src/engine/couple_engine.ts](file://src/engine/couple_engine.ts)
- [src/engine/detailed_reading_engine.ts](file://src/engine/detailed_reading_engine.ts)
- [src/engine/siyu_algorithm_engine.ts](file://src/engine/siyu_algorithm_engine.ts)
- [src/engine/event_inference_engine.ts](file://src/engine/event_inference_engine.ts)
- [src/engine/annual_evidence_engine.ts](file://src/engine/annual_evidence_engine.ts)
- [src/engine/monthly_trigger_engine.ts](file://src/engine/monthly_trigger_engine.ts)
- [src/engine/natal_evidence_engine.ts](file://src/engine/natal_evidence_engine.ts)
- [src/engine/period_reading_engine.ts](file://src/engine/period_reading_engine.ts)
- [src/engine/report_gate_engine.ts](file://src/engine/report_gate_engine.ts)
- [src/engine/rule_executor.ts](file://src/engine/rule_executor.ts)
- [src/engine/core_rules.ts](file://src/engine/core_rules.ts)
- [src/engine/domain_mapping_engine.ts](file://src/engine/domain_mapping_engine.ts)
- [src/engine/source_edition_manager.ts](file://src/engine/source_edition_manager.ts)
- [src/engine/source_passages.ts](file://src/engine/source_passages.ts)
- [src/engine/mansion_config.ts](file://src/engine/mansion_config.ts)
- [src/engine/palace_config.ts](file://src/engine/palace_config.ts)
- [src/engine/conflict_resolution_engine.ts](file://src/engine/conflict_resolution_engine.ts)
- [src/engine/boundary_sensitivity_engine.ts](file://src/engine/boundary_sensitivity_engine.ts)
- [src/engine/children_fertility_engine.ts](file://src/engine/children_fertility_engine.ts)
- [src/engine/rectification_engine.ts](file://src/engine/rectification_engine.ts)
- [src/engine/diagnosis_engine.ts](file://src/engine/diagnosis_engine.ts)
- [src/engine/event_backtest_engine.ts](file://src/engine/event_backtest_engine.ts)
- [src/engine/siyu_algorithms.ts](file://src/engine/siyu_algorithms.ts)
- [src/engine/bazi/ganzhi.ts](file://src/engine/bazi/ganzhi.ts)
- [src/engine/bazi/solar_terms.ts](file://src/engine/bazi/solar_terms.ts)
- [src/utils/aspects.ts](file://src/utils/aspects.ts)

章节来源
- [README.md](file://README.md)
- [DESIGN.md](file://DESIGN.md)
- [package.json](file://package.json)
- [src/main.tsx](file://src/main.tsx)
- [src/App.tsx](file://src/App.tsx)

## 核心组件
- HTTP服务器：负责路由分发、鉴权中间件、限流中间件、错误处理与统一响应封装。
- 处理器（Processor）：聚合各引擎调用，编排输入校验、上下文构建、结果合并与输出格式化。
- 领域引擎：八字计算、四柱算法、流年/流月、事件推断、双人合盘、深度解读、报告门控、规则执行、源版本管理等。
- 工具与配置：干支、节气、宫位/宫配置、冲突解决、边界敏感、子女生育、校正、诊断、回测、相位工具等。

章节来源
- [src/engine/processor.ts](file://src/engine/processor.ts)
- [src/engine/types.ts](file://src/engine/types.ts)
- [src/engine/bazi/bazi_engine.ts](file://src/engine/bazi/bazi_engine.ts)
- [src/engine/couple_engine.ts](file://src/engine/couple_engine.ts)
- [src/engine/detailed_reading_engine.ts](file://src/engine/detailed_reading_engine.ts)
- [src/engine/siyu_algorithm_engine.ts](file://src/engine/siyu_algorithm_engine.ts)
- [src/engine/event_inference_engine.ts](file://src/engine/event_inference_engine.ts)
- [src/engine/annual_evidence_engine.ts](file://src/engine/annual_evidence_engine.ts)
- [src/engine/monthly_trigger_engine.ts](file://src/engine/monthly_trigger_engine.ts)
- [src/engine/natal_evidence_engine.ts](file://src/engine/natal_evidence_engine.ts)
- [src/engine/period_reading_engine.ts](file://src/engine/period_reading_engine.ts)
- [src/engine/report_gate_engine.ts](file://src/engine/report_gate_engine.ts)
- [src/engine/rule_executor.ts](file://src/engine/rule_executor.ts)
- [src/engine/core_rules.ts](file://src/engine/core_rules.ts)
- [src/engine/domain_mapping_engine.ts](file://src/engine/domain_mapping_engine.ts)
- [src/engine/source_edition_manager.ts](file://src/engine/source_edition_manager.ts)
- [src/engine/source_passages.ts](file://src/engine/source_passages.ts)
- [src/engine/mansion_config.ts](file://src/engine/mansion_config.ts)
- [src/engine/palace_config.ts](file://src/engine/palace_config.ts)
- [src/engine/conflict_resolution_engine.ts](file://src/engine/conflict_resolution_engine.ts)
- [src/engine/boundary_sensitivity_engine.ts](file://src/engine/boundary_sensitivity_engine.ts)
- [src/engine/children_fertility_engine.ts](file://src/engine/children_fertility_engine.ts)
- [src/engine/rectification_engine.ts](file://src/engine/rectification_engine.ts)
- [src/engine/diagnosis_engine.ts](file://src/engine/diagnosis_engine.ts)
- [src/engine/event_backtest_engine.ts](file://src/engine/event_backtest_engine.ts)
- [src/engine/siyu_algorithms.ts](file://src/engine/siyu_algorithms.ts)
- [src/engine/bazi/ganzhi.ts](file://src/engine/bazi/ganzhi.ts)
- [src/engine/bazi/solar_terms.ts](file://src/engine/bazi/solar_terms.ts)
- [src/utils/aspects.ts](file://src/utils/aspects.ts)

## 架构总览
整体采用“网关+处理器+多引擎”的分层架构。HTTP层仅做协议适配与横切关注点（鉴权、限流、日志、错误），业务逻辑下沉至处理器与各引擎，保证高内聚低耦合。

```mermaid
sequenceDiagram
participant C as "客户端"
participant S as "HTTP服务器"
participant P as "处理器"
participant E1 as "八字引擎"
participant E2 as "双人合盘引擎"
participant E3 as "事件推断引擎"
participant R as "规则执行器"
C->>S : "POST /api/v1/chart/compute"
S->>S : "鉴权/限流/参数校验"
S->>P : "转发请求体"
P->>E1 : "计算命盘基础数据"
E1-->>P : "返回命盘结构"
P->>R : "应用核心规则"
R-->>P : "规则结果"
alt "需要双人分析"
P->>E2 : "合盘计算"
E2-->>P : "合盘结果"
end
alt "需要AI阐释"
P->>P : "组装提示词/上下文"
P-->>C : "返回结构化结果"
else "不需要AI"
P-->>C : "直接返回结构化结果"
end
```

图表来源
- [server.ts](file://server.ts)
- [src/engine/processor.ts](file://src/engine/processor.ts)
- [src/engine/bazi/bazi_engine.ts](file://src/engine/bazi/bazi_engine.ts)
- [src/engine/couple_engine.ts](file://src/engine/couple_engine.ts)
- [src/engine/event_inference_engine.ts](file://src/engine/event_inference_engine.ts)
- [src/engine/rule_executor.ts](file://src/engine/rule_executor.ts)

## 详细组件分析

### 通用约定
- 基础路径：/api/v1
- 内容类型：application/json
- 字符编码：UTF-8
- 时间与时区：ISO 8601，默认UTC，可在请求头中指定时区
- 分页：使用 page、page_size 参数，默认值由服务端定义
- 幂等性：GET 幂等；POST 需客户端提供 idempotency_key 以支持重试

#### 认证机制
- 方式：Bearer Token（Authorization: Bearer <token>）
- 获取令牌：通过独立登录接口或管理后台生成
- 刷新令牌：通过刷新接口更新过期令牌
- 权限范围：不同角色拥有不同端点访问权限

#### 速率限制
- 策略：滑动窗口计数 + 令牌桶
- 默认配额：根据订阅等级动态调整
- 响应头：X-RateLimit-Limit、X-RateLimit-Remaining、X-RateLimit-Reset
- 超限状态码：429 Too Many Requests

#### 版本管理
- URL前缀：/api/v1
- 废弃策略：保留至少两个大版本，弃用通知通过响应头 Deprecation 与 Sunset 告知

#### 安全建议
- 强制HTTPS
- 最小权限原则
- 输入校验与白名单
- 敏感字段脱敏输出
- 审计日志记录关键操作

章节来源
- [server.ts](file://server.ts)
- [src/engine/processor.ts](file://src/engine/processor.ts)

### 命盘计算接口
- 方法：POST
- 路径：/api/v1/chart/compute
- 描述：根据出生信息计算命盘基础数据，包括四柱、宫位、神煞、主星等
- 请求体关键字段：
  - birth_datetime：必填，ISO 8601
  - timezone：可选，时区偏移或IANA名称
  - gender：可选，用于排大运顺逆
  - options：可选，是否启用高精度模式、是否包含神煞等
- 成功响应：
  - chart_id：命盘唯一标识
  - bazi：四柱结构
  - palaces：宫位信息
  - stars：主星/辅星分布
  - metadata：计算元数据（耗时、版本等）
- 失败场景：
  - 参数缺失或非法：400
  - 时区不可识别：422
  - 内部错误：500

```mermaid
flowchart TD
Start(["进入 /api/v1/chart/compute"]) --> Validate["校验输入参数"]
Validate --> Valid{"参数有效?"}
Valid --> |否| Err400["返回 400 错误"]
Valid --> |是| Compute["调用八字引擎计算"]
Compute --> Rules["应用核心规则"]
Rules --> Format["格式化输出"]
Format --> Return["返回命盘数据"]
```

图表来源
- [src/engine/processor.ts](file://src/engine/processor.ts)
- [src/engine/bazi/bazi_engine.ts](file://src/engine/bazi/bazi_engine.ts)
- [src/engine/core_rules.ts](file://src/engine/core_rules.ts)

章节来源
- [src/engine/processor.ts](file://src/engine/processor.ts)
- [src/engine/bazi/bazi_engine.ts](file://src/engine/bazi/bazi_engine.ts)
- [src/engine/core_rules.ts](file://src/engine/core_rules.ts)

### AI阐释接口
- 方法：POST
- 路径：/api/v1/chart/explain
- 描述：对命盘进行自然语言阐释，可指定风格、长度、关注领域
- 请求体关键字段：
  - chart_id：必填，命盘ID
  - style：可选，文风（如“专业/通俗/诗意”）
  - length：可选，长度档位
  - focus_areas：可选，关注领域（事业、感情、健康等）
- 成功响应：
  - explanation：文本内容
  - references：引用来源（可选）
  - summary：摘要（可选）
- 失败场景：
  - 未找到命盘：404
  - 模型不可用：503
  - 超时：408

```mermaid
sequenceDiagram
participant C as "客户端"
participant S as "HTTP服务器"
participant P as "处理器"
participant D as "深度解读引擎"
participant G as "AI模型(外部)"
C->>S : "POST /api/v1/chart/explain"
S->>P : "鉴权/限流/校验"
P->>D : "加载命盘并构建提示词"
D->>G : "发送解释请求"
G-->>D : "返回解释文本"
D-->>P : "结构化结果"
P-->>C : "返回解释内容"
```

图表来源
- [src/engine/processor.ts](file://src/engine/processor.ts)
- [src/engine/detailed_reading_engine.ts](file://src/engine/detailed_reading_engine.ts)

章节来源
- [src/engine/processor.ts](file://src/engine/processor.ts)
- [src/engine/detailed_reading_engine.ts](file://src/engine/detailed_reading_engine.ts)

### 双人分析接口
- 方法：POST
- 路径：/api/v1/chart/couple
- 描述：对两人命盘进行合盘分析，评估匹配度、互补性与潜在冲突
- 请求体关键字段：
  - person_a：必填，A方出生信息与选项
  - person_b：必填，B方出生信息与选项
  - analysis_type：可选，综合/情感/事业/健康
- 成功响应：
  - match_score：匹配分数
  - strengths：优势维度
  - risks：风险维度
  - suggestions：建议
- 失败场景：
  - 参数不完整：400
  - 一方命盘不存在：404
  - 内部错误：500

```mermaid
sequenceDiagram
participant C as "客户端"
participant S as "HTTP服务器"
participant P as "处理器"
participant CA as "八字引擎(A)"
participant CB as "八字引擎(B)"
participant CE as "双人合盘引擎"
C->>S : "POST /api/v1/chart/couple"
S->>P : "鉴权/限流/校验"
P->>CA : "计算A命盘"
P->>CB : "计算B命盘"
CA-->>P : "A结果"
CB-->>P : "B结果"
P->>CE : "合盘分析"
CE-->>P : "合盘结果"
P-->>C : "返回合盘报告"
```

图表来源
- [src/engine/processor.ts](file://src/engine/processor.ts)
- [src/engine/bazi/bazi_engine.ts](file://src/engine/bazi/bazi_engine.ts)
- [src/engine/couple_engine.ts](file://src/engine/couple_engine.ts)

章节来源
- [src/engine/processor.ts](file://src/engine/processor.ts)
- [src/engine/bazi/bazi_engine.ts](file://src/engine/bazi/bazi_engine.ts)
- [src/engine/couple_engine.ts](file://src/engine/couple_engine.ts)

### 调试接口
- 方法：GET/POST
- 路径：/api/v1/debug/*
- 描述：用于开发联调与问题定位，生产环境应禁用或严格鉴权
- 常用端点：
  - GET /api/v1/debug/version：返回服务版本与依赖信息
  - POST /api/v1/debug/recompute：对给定命盘重新计算并返回中间结果
  - GET /api/v1/debug/health：健康检查
- 注意：调试接口可能返回敏感信息，请谨慎开放

章节来源
- [server.ts](file://server.ts)

### 流年与流月接口
- 方法：POST
- 路径：/api/v1/chart/annual
- 描述：基于命盘计算某年的运势与证据线索
- 请求体关键字段：
  - chart_id：必填
  - year：必填，目标年份
  - granularity：可选，月度/季度/年度
- 成功响应：
  - annual_summary：年度概览
  - monthly_triggers：月度触发点
  - evidence_list：证据清单
- 失败场景：
  - 年份越界：422
  - 命盘不存在：404

章节来源
- [src/engine/processor.ts](file://src/engine/processor.ts)
- [src/engine/annual_evidence_engine.ts](file://src/engine/annual_evidence_engine.ts)
- [src/engine/monthly_trigger_engine.ts](file://src/engine/monthly_trigger_engine.ts)

### 事件推断接口
- 方法：POST
- 路径：/api/v1/chart/events
- 描述：推断命盘中潜在事件的时间窗口与概率
- 请求体关键字段：
  - chart_id：必填
  - event_types：可选，事件类型过滤
  - window：可选，时间窗口
- 成功响应：
  - events：事件列表（含时间、类型、置信度）
  - rationale：推理依据
- 失败场景：
  - 参数非法：400
  - 引擎异常：500

章节来源
- [src/engine/processor.ts](file://src/engine/processor.ts)
- [src/engine/event_inference_engine.ts](file://src/engine/event_inference_engine.ts)

### 四柱算法接口
- 方法：POST
- 路径：/api/v1/chart/siyu
- 描述：调用四柱相关算法进行专项计算（如格局判定、强弱分析等）
- 请求体关键字段：
  - chart_id：必填
  - algorithm：必填，算法名称
  - params：可选，算法参数
- 成功响应：
  - result：算法结果
  - metrics：指标（可选）
- 失败场景：
  - 未知算法：400
  - 参数不合法：422

章节来源
- [src/engine/processor.ts](file://src/engine/processor.ts)
- [src/engine/siyu_algorithm_engine.ts](file://src/engine/siyu_algorithm_engine.ts)
- [src/engine/siyu_algorithms.ts](file://src/engine/siyu_algorithms.ts)

### 报告生成接口
- 方法：POST
- 路径：/api/v1/chart/report
- 描述：汇总命盘、流年、事件等信息生成结构化报告
- 请求体关键字段：
  - chart_id：必填
  - sections：可选，报告章节选择
  - format：可选，输出格式（json/markdown/pdf）
- 成功响应：
  - report：报告内容
  - attachments：附件（可选）
- 失败场景：
  - 章节不存在：400
  - 渲染失败：500

章节来源
- [src/engine/processor.ts](file://src/engine/processor.ts)
- [src/engine/report_gate_engine.ts](file://src/engine/report_gate_engine.ts)

### 规则与源版本接口
- 方法：GET/POST
- 路径：/api/v1/rules/*、/api/v1/sources/*
- 描述：查询与更新规则集与源版本，供高级用户或管理员使用
- 注意：需管理员权限

章节来源
- [src/engine/rule_executor.ts](file://src/engine/rule_executor.ts)
- [src/engine/core_rules.ts](file://src/engine/core_rules.ts)
- [src/engine/source_edition_manager.ts](file://src/engine/source_edition_manager.ts)
- [src/engine/source_passages.ts](file://src/engine/source_passages.ts)

### 配置与工具接口
- 方法：GET
- 路径：/api/v1/config/*、/api/v1/tools/*
- 描述：获取宫位配置、干支工具、节气工具、相位工具等
- 用途：辅助客户端本地计算与展示

章节来源
- [src/engine/mansion_config.ts](file://src/engine/mansion_config.ts)
- [src/engine/palace_config.ts](file://src/engine/palace_config.ts)
- [src/engine/bazi/ganzhi.ts](file://src/engine/bazi/ganzhi.ts)
- [src/engine/bazi/solar_terms.ts](file://src/engine/bazi/solar_terms.ts)
- [src/utils/aspects.ts](file://src/utils/aspects.ts)

## 依赖分析
- 模块耦合：HTTP层仅依赖处理器；处理器组合多个引擎；引擎之间通过共享类型与工具解耦。
- 外部依赖：AI模型、文件系统（源版本）、数据库（持久化，若存在）等。
- 循环依赖：应避免，当前结构未见明显环。

```mermaid
graph LR
Server["server.ts"] --> Proc["processor.ts"]
Proc --> Bazi["bazi_engine.ts"]
Proc --> Couple["couple_engine.ts"]
Proc --> Siyu["siyu_algorithm_engine.ts"]
Proc --> EventInf["event_inference_engine.ts"]
Proc --> Annual["annual_evidence_engine.ts"]
Proc --> Monthly["monthly_trigger_engine.ts"]
Proc --> Natal["natal_evidence_engine.ts"]
Proc --> Period["period_reading_engine.ts"]
Proc --> Report["report_gate_engine.ts"]
Proc --> RuleExec["rule_executor.ts"]
Proc --> CoreRules["core_rules.ts"]
Proc --> DomainMap["domain_mapping_engine.ts"]
Proc --> SourceMgr["source_edition_manager.ts"]
Proc --> SourcePass["source_passages.ts"]
Proc --> MansionCfg["mansion_config.ts"]
Proc --> PalaceCfg["palace_config.ts"]
Proc --> Conflict["conflict_resolution_engine.ts"]
Proc --> Boundary["boundary_sensitivity_engine.ts"]
Proc --> Children["children_fertility_engine.ts"]
Proc --> Rectify["rectification_engine.ts"]
Proc --> Diagnosis["diagnosis_engine.ts"]
Proc --> Backtest["event_backtest_engine.ts"]
Proc --> SiyuAlgo["siyu_algorithms.ts"]
Proc --> Ganzhi["ganzhi.ts"]
Proc --> SolarTerms["solar_terms.ts"]
Proc --> UtilsAspects["aspects.ts"]
```

图表来源
- [server.ts](file://server.ts)
- [src/engine/processor.ts](file://src/engine/processor.ts)
- [src/engine/bazi/bazi_engine.ts](file://src/engine/bazi/bazi_engine.ts)
- [src/engine/couple_engine.ts](file://src/engine/couple_engine.ts)
- [src/engine/siyu_algorithm_engine.ts](file://src/engine/siyu_algorithm_engine.ts)
- [src/engine/event_inference_engine.ts](file://src/engine/event_inference_engine.ts)
- [src/engine/annual_evidence_engine.ts](file://src/engine/annual_evidence_engine.ts)
- [src/engine/monthly_trigger_engine.ts](file://src/engine/monthly_trigger_engine.ts)
- [src/engine/natal_evidence_engine.ts](file://src/engine/natal_evidence_engine.ts)
- [src/engine/period_reading_engine.ts](file://src/engine/period_reading_engine.ts)
- [src/engine/report_gate_engine.ts](file://src/engine/report_gate_engine.ts)
- [src/engine/rule_executor.ts](file://src/engine/rule_executor.ts)
- [src/engine/core_rules.ts](file://src/engine/core_rules.ts)
- [src/engine/domain_mapping_engine.ts](file://src/engine/domain_mapping_engine.ts)
- [src/engine/source_edition_manager.ts](file://src/engine/source_edition_manager.ts)
- [src/engine/source_passages.ts](file://src/engine/source_passages.ts)
- [src/engine/mansion_config.ts](file://src/engine/mansion_config.ts)
- [src/engine/palace_config.ts](file://src/engine/palace_config.ts)
- [src/engine/conflict_resolution_engine.ts](file://src/engine/conflict_resolution_engine.ts)
- [src/engine/boundary_sensitivity_engine.ts](file://src/engine/boundary_sensitivity_engine.ts)
- [src/engine/children_fertility_engine.ts](file://src/engine/children_fertility_engine.ts)
- [src/engine/rectification_engine.ts](file://src/engine/rectification_engine.ts)
- [src/engine/diagnosis_engine.ts](file://src/engine/diagnosis_engine.ts)
- [src/engine/event_backtest_engine.ts](file://src/engine/event_backtest_engine.ts)
- [src/engine/siyu_algorithms.ts](file://src/engine/siyu_algorithms.ts)
- [src/engine/bazi/ganzhi.ts](file://src/engine/bazi/ganzhi.ts)
- [src/engine/bazi/solar_terms.ts](file://src/engine/bazi/solar_terms.ts)
- [src/utils/aspects.ts](file://src/utils/aspects.ts)

章节来源
- [src/engine/processor.ts](file://src/engine/processor.ts)
- [src/engine/types.ts](file://src/engine/types.ts)

## 性能考虑
- 缓存：命盘结果可按 chart_id 缓存，减少重复计算
- 批处理：批量计算流年/流月时使用并行与去重
- 异步：AI阐释与报告生成采用异步任务与回调通知
- 资源控制：限制并发与内存占用，避免OOM
- 降级：AI不可用时返回结构化解读而非自然语言

[本节为通用指导，无需代码来源]

## 故障排查指南
- 常见错误码：
  - 400：请求参数错误或缺失
  - 401：未认证或令牌无效
  - 403：无权限访问
  - 404：资源不存在
  - 408：请求超时
  - 422：语义校验失败（如时区不可识别）
  - 429：速率限制
  - 500：内部错误
  - 503：服务不可用（如AI模型宕机）
- 排查步骤：
  - 检查请求头与鉴权
  - 验证输入参数与时区
  - 查看服务端日志与链路追踪
  - 使用调试接口复现问题
  - 确认外部依赖可用性（AI、存储等）

章节来源
- [server.ts](file://server.ts)

## 结论
本API文档提供了命盘计算、AI阐释、双人分析、流年流月、事件推断、四柱算法、报告生成与调试等完整接口规范。通过统一的鉴权、限流与错误处理机制，确保系统稳定与安全。建议客户端遵循版本管理与速率限制，结合缓存与重试策略提升用户体验。

[本节为总结，无需代码来源]

## 附录

### 客户端集成指南
- 初始化：设置基础URL、鉴权令牌、超时与重试策略
- 错误处理：区分网络错误、业务错误与服务错误
- 重试与退避：对429与503实施指数退避
- 缓存策略：命中 chart_id 的结果缓存
- 监控与上报：记录耗时、错误率与关键指标

[本节为通用指导，无需代码来源]

### 最佳实践建议
- 小步快跑：先调用命盘计算，再按需扩展AI阐释与合盘
- 参数最小化：只传必要字段，降低带宽与解析开销
- 幂等键：对写操作使用幂等键保障重试安全
- 灰度发布：新功能通过开关逐步放量
- 安全加固：最小权限、输入白名单、敏感字段脱敏

[本节为通用指导，无需代码来源]