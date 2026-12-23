# AI模型集成

<cite>
**本文引用的文件**   
- [server.ts](file://server.ts)
- [package.json](file://package.json)
- [tsconfig.json](file://tsconfig.json)
- [vite.config.ts](file://vite.config.ts)
- [README.md](file://README.md)
- [DESIGN.md](file://DESIGN.md)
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
本文件为“星命溯源命盘分析系统”的AI模型集成文档，聚焦于Google Gemini大模型的接入方案。内容涵盖API调用配置、认证机制、错误处理策略、模型选择与参数调优、连接池管理、请求重试与超时控制、成本监控与预算限制等。面向开发者提供从初始化客户端到发送请求、处理响应、监控与排障的完整指南。

## 项目结构
当前仓库包含前端应用与一个服务端入口文件。AI模型集成通常建议在后端进行，以集中管理密钥、限流、缓存与日志。本项目中，服务端入口位于 server.ts，构建与运行配置在 package.json、tsconfig.json、vite.config.ts 中，工程说明见 README.md 与 DESIGN.md。

```mermaid
graph TB
Client["浏览器/客户端"] --> Server["Node.js 服务<br/>server.ts"]
Server --> Config["环境变量与配置<br/>package.json/tsconfig.json/vite.config.ts"]
Server --> Gemini["Google Gemini API"]
Server --> Log["日志与指标"]
```

图表来源
- [server.ts](file://server.ts)
- [package.json](file://package.json)
- [tsconfig.json](file://tsconfig.json)
- [vite.config.ts](file://vite.config.ts)

章节来源
- [server.ts](file://server.ts)
- [package.json](file://package.json)
- [tsconfig.json](file://tsconfig.json)
- [vite.config.ts](file://vite.config.ts)
- [README.md](file://README.md)
- [DESIGN.md](file://DESIGN.md)

## 核心组件
本节给出Gemini集成的关键模块与职责划分（概念性设计，便于后续落地实现）：
- 配置与认证中心：统一加载API密钥、区域、版本、并发与超时等配置；负责安全注入与校验。
- HTTP客户端与连接池：封装HTTP层，复用连接、设置超时、支持重试与退避。
- 模型路由与选择：根据任务类型、输入长度、质量要求选择模型与参数。
- 提示工程与模板：将命理数据组织为结构化Prompt，保证一致性与可观测性。
- 响应解析与校验：对返回结果做格式校验、字段抽取与降级策略。
- 监控与成本控制：统计token用量、延迟、错误率，并实施预算上限与告警。
- 错误处理与降级：网络异常、鉴权失败、配额耗尽、模型不可用等场景的处理与回退。

[本节为概念性说明，不直接分析具体文件]

## 架构总览
下图展示后端服务与Gemini API交互的整体流程，包括认证、请求构造、重试与超时、响应解析与监控。

```mermaid
sequenceDiagram
participant C as "客户端"
participant S as "Node.js 服务(server.ts)"
participant P as "配置与认证"
participant H as "HTTP客户端(连接池)"
participant G as "Google Gemini API"
participant M as "监控与成本"
C->>S : "发起分析请求"
S->>P : "读取密钥与模型配置"
S->>H : "构造请求(含鉴权头)"
H->>G : "POST /generateContent"
G-->>H : "返回JSON响应"
H-->>S : "透传响应或错误"
S->>M : "记录token/延迟/错误"
S-->>C : "返回解析后的结果"
```

图表来源
- [server.ts](file://server.ts)
- [package.json](file://package.json)

## 详细组件分析

### 配置与认证
- 环境变量
  - GOOGLE_API_KEY：Gemini API密钥，必须通过环境变量注入，禁止硬编码。
  - REGION：可选，指定API访问区域。
  - MODEL_NAME：默认模型名称，如 gemini-pro 或 gemini-1.5-pro。
  - MAX_TOKENS：最大输出token数。
  - TEMPERATURE：采样温度，控制创造性。
  - TOP_P：核采样概率阈值。
  - TOP_K：Top-K采样。
  - TIMEOUT_MS：单次请求超时毫秒数。
  - RETRY_MAX：最大重试次数。
  - RETRY_BASE_DELAY_MS：重试基础退避时间。
  - CONCURRENCY：并发连接上限。
  - COST_LIMIT_PER_DAY：每日token预算上限。
- 配置加载顺序
  - 优先使用运行时环境变量。
  - 其次使用配置文件中的默认值（若存在）。
- 安全建议
  - 在服务启动时校验必要变量是否存在。
  - 避免在日志中打印密钥与敏感信息。
  - 使用最小权限原则，仅授予必要的API配额。

章节来源
- [server.ts](file://server.ts)
- [package.json](file://package.json)

### HTTP客户端与连接池
- 连接池
  - 复用TCP连接，减少握手开销。
  - 设置最大空闲连接数与存活时间，防止资源泄漏。
- 超时
  - 连接超时、读超时、写超时分别配置。
  - 整体请求超时需小于网关/代理超时。
- 重试与退避
  - 针对瞬态错误（如5xx、429、网络抖动）进行指数退避重试。
  - 幂等性判断：仅对GET或明确幂等的生成请求重试。
- 熔断与降级
  - 连续失败超过阈值后进入半开状态，逐步探测恢复。
  - 降级策略：切换较小模型或返回缓存/模板化结果。

章节来源
- [server.ts](file://server.ts)

### 模型选择与参数调优
- 模型选择策略
  - 简单问答/短文本：轻量模型，低延迟低成本。
  - 复杂推理/长上下文：高能力模型，提高top_p与temperature适度提升多样性。
  - 严格结构化输出：关闭随机性（temperature=0），强制JSON模式。
- 参数调优建议
  - temperature：0~0.7之间微调，平衡准确性与创造性。
  - top_p：0.8~0.95，控制词汇分布。
  - top_k：小范围搜索，稳定输出。
  - max_tokens：按任务预估上限，避免截断。
- 提示工程
  - 固定角色与任务描述，明确输出格式。
  - 分步推理：先列要点再总结，降低幻觉。
  - 约束条件：禁止无关内容，限定术语。

章节来源
- [server.ts](file://server.ts)

### 请求与响应处理
- 请求构造
  - 消息体包含system prompt、用户输入、历史上下文（可选）。
  - 附加参数：model、max_tokens、temperature、top_p、top_k、response_format。
- 响应解析
  - 校验返回结构与关键字段。
  - 提取文本、引用来源、元数据。
  - 对非JSON或非法结构进行容错解析。
- 错误分类
  - 鉴权错误：401/403，检查密钥与权限。
  - 配额错误：429/配额耗尽，触发冷却与降级。
  - 服务端错误：5xx，重试或熔断。
  - 业务错误：输入不合法、超出长度，返回友好提示。

章节来源
- [server.ts](file://server.ts)

### 监控与成本控制
- Token使用监控
  - 记录每次请求的prompt与completion token计数。
  - 聚合日/周/月维度用量，绘制趋势图。
- 预算限制
  - 设定每日预算上限，达到阈值后拒绝新请求或切换到更便宜模型。
  - 告警：当接近预算80%时通知管理员。
- 性能指标
  - 延迟分位（P50/P95/P99）、成功率、错误码分布。
  - 连接池利用率、重试率、熔断触发次数。

章节来源
- [server.ts](file://server.ts)

### 示例：初始化AI客户端与发送请求
以下为步骤化示例路径，供开发者参考实现：
- 初始化客户端
  - 从环境变量加载GOOGLE_API_KEY、MODEL_NAME、TIMEOUT_MS、RETRY_MAX等。
  - 创建HTTP客户端实例，启用连接池与超时。
  - 绑定鉴权中间件，自动注入Authorization头。
- 发送请求
  - 组装消息体与参数，调用生成接口。
  - 捕获网络与业务异常，执行重试与降级。
- 处理响应
  - 解析JSON，校验关键字段。
  - 记录token用量与耗时，更新监控面板。
- 返回结果
  - 将结构化结果返回给上层业务逻辑。

章节来源
- [server.ts](file://server.ts)

## 依赖分析
- 运行时依赖
  - Node.js环境与服务框架（由server.ts决定）。
  - HTTP客户端库（用于连接池、重试、超时）。
  - Google Gemini SDK或REST客户端（可选）。
- 构建与开发
  - TypeScript编译配置（tsconfig.json）。
  - Vite构建配置（vite.config.ts）。
  - 包管理与脚本（package.json）。

```mermaid
graph LR
A["server.ts"] --> B["HTTP客户端库"]
A --> C["Google Gemini REST/SDK"]
A --> D["日志与监控库"]
E["package.json"] --> A
F["tsconfig.json"] --> A
G["vite.config.ts"] --> A
```

图表来源
- [server.ts](file://server.ts)
- [package.json](file://package.json)
- [tsconfig.json](file://tsconfig.json)
- [vite.config.ts](file://vite.config.ts)

章节来源
- [server.ts](file://server.ts)
- [package.json](file://package.json)
- [tsconfig.json](file://tsconfig.json)
- [vite.config.ts](file://vite.config.ts)

## 性能考虑
- 连接复用与并发控制
  - 合理设置并发上限，避免压垮下游服务。
  - 调整连接池大小与空闲回收策略。
- 超时与重试
  - 分层超时：连接、读写、整体。
  - 指数退避+抖动，避免雪崩。
- 缓存与预取
  - 对重复查询结果进行短期缓存。
  - 热点Prompt模板预编译。
- 批处理与流式
  - 批量合并请求以降低开销。
  - 流式响应提升首字节延迟体验。
- 资源隔离
  - 不同任务使用独立连接池与线程池。
  - 关键路径与非关键路径分离。

[本节为通用指导，不直接分析具体文件]

## 故障排查指南
- 常见问题
  - 鉴权失败：检查GOOGLE_API_KEY是否正确、是否过期、是否有相应权限。
  - 配额耗尽：查看控制台配额与账单，申请扩容或降级模型。
  - 超时频繁：增大TIMEOUT_MS或优化Prompt长度，检查网络质量。
  - 429限流：增加RETRY_BASE_DELAY_MS与RETRY_MAX，实施退避。
  - 输出不稳定：降低temperature/top_p，增加约束与示例。
- 诊断步骤
  - 开启详细日志，记录请求ID、入参摘要、出参摘要与错误堆栈。
  - 使用链路追踪关联前后端请求。
  - 对比不同模型与参数的A/B测试结果。
- 快速修复
  - 临时切换备用模型或返回模板化答案。
  - 重启服务释放僵死连接。
  - 清理本地缓存与DNS解析。

章节来源
- [server.ts](file://server.ts)

## 结论
通过将Gemini集成至后端服务，可实现统一的认证、连接池、重试与监控，从而提升稳定性与可控性。结合合理的模型选择与参数调优，可在质量、延迟与成本之间取得平衡。完善的错误处理与降级策略确保系统在异常情况下仍能提供可用服务。

[本节为总结性内容，不直接分析具体文件]

## 附录
- 环境变量清单
  - GOOGLE_API_KEY：必需
  - REGION：可选
  - MODEL_NAME：可选，默认gemini-pro
  - MAX_TOKENS：可选
  - TEMPERATURE：可选
  - TOP_P：可选
  - TOP_K：可选
  - TIMEOUT_MS：可选
  - RETRY_MAX：可选
  - RETRY_BASE_DELAY_MS：可选
  - CONCURRENCY：可选
  - COST_LIMIT_PER_DAY：可选
- 推荐实践
  - 所有密钥通过环境变量注入。
  - 生产环境启用审计日志与告警。
  - 定期评估模型性价比与效果。
  - 建立灰度发布与回滚机制。

[本节为补充信息，不直接分析具体文件]