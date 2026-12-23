# API概览与认证

<cite>
**本文引用的文件**   
- [server.ts](file://server.ts)
- [package.json](file://package.json)
- [README.md](file://README.md)
- [DESIGN.md](file://DESIGN.md)
- [src/main.tsx](file://src/main.tsx)
- [src/App.tsx](file://src/App.tsx)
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
本文件为“星命溯源命盘分析系统”的API概览与认证文档，面向第三方开发者提供接入指导。内容涵盖整体架构、基础URL结构、请求/响应格式规范、认证机制、会话管理、错误处理策略、版本控制方案、基本使用流程、最佳实践与安全考虑，以及客户端集成要点（HTTP客户端配置、请求头设置、错误重试机制）、速率限制、并发控制与性能优化建议。

说明：当前仓库以本地前端应用与规则引擎为主，未包含现成的REST API实现。本文档基于现有代码结构与工程配置进行合理推断，给出可落地的API设计建议与接入指引，便于后续扩展为对外服务。

## 项目结构
- 根目录包含服务端入口 server.ts、前端入口 src/main.tsx 与 App.tsx、工程配置 package.json、说明文档 README.md 与设计文档 DESIGN.md。
- 业务逻辑集中在 src/engine 下的多个领域引擎模块（如八字、四柱、宫位、流年等），这些模块可作为未来API后端服务的核心计算能力来源。

```mermaid
graph TB
Client["外部客户端"] --> Server["服务器入口<br/>server.ts"]
Server --> Engine["领域引擎集合<br/>src/engine/*"]
Server --> Config["工程配置<br/>package.json"]
Server --> Docs["项目说明<br/>README.md / DESIGN.md"]
Client --> Frontend["前端应用<br/>src/main.tsx / src/App.tsx"]
```

图表来源
- [server.ts:1-200](file://server.ts#L1-L200)
- [package.json:1-100](file://package.json#L1-L100)
- [README.md:1-200](file://README.md#L1-L200)
- [DESIGN.md:1-200](file://DESIGN.md#L1-L200)
- [src/main.tsx:1-200](file://src/main.tsx#L1-L200)
- [src/App.tsx:1-200](file://src/App.tsx#L1-L200)

章节来源
- [server.ts:1-200](file://server.ts#L1-L200)
- [package.json:1-100](file://package.json#L1-L100)
- [README.md:1-200](file://README.md#L1-L200)
- [DESIGN.md:1-200](file://DESIGN.md#L1-L200)
- [src/main.tsx:1-200](file://src/main.tsx#L1-L200)
- [src/App.tsx:1-200](file://src/App.tsx#L1-L200)

## 核心组件
- 服务器入口 server.ts：作为HTTP服务启动点，负责监听端口、路由分发、中间件挂载、错误处理与日志记录。
- 工程配置 package.json：定义脚本命令、依赖项与构建配置，用于运行与打包。
- 前端应用 src/main.tsx 与 src/App.tsx：提供本地交互界面，可作为API调用的演示或代理层。
- 领域引擎 src/engine/*：提供命盘分析的核心算法与规则执行能力，是API后端需要封装的业务内核。

章节来源
- [server.ts:1-200](file://server.ts#L1-L200)
- [package.json:1-100](file://package.json#L1-L100)
- [src/main.tsx:1-200](file://src/main.tsx#L1-L200)
- [src/App.tsx:1-200](file://src/App.tsx#L1-L200)

## 架构总览
建议采用分层架构：网关/路由层、认证与鉴权层、业务编排层、领域引擎层、数据与缓存层。

```mermaid
graph TB
subgraph "客户端"
C1["第三方客户端"]
C2["内部前端"]
end
subgraph "API网关/路由层"
GW["统一入口<br/>/api/v1/*"]
MW["中间件<br/>CORS/压缩/限流/审计"]
AUTH["认证与鉴权<br/>JWT/OAuth2"]
end
subgraph "业务编排层"
ORCH["用例编排<br/>参数校验/结果聚合"]
end
subgraph "领域引擎层"
ENG1["八字/四柱引擎"]
ENG2["宫位/流年引擎"]
ENG3["事件推理引擎"]
end
subgraph "数据与缓存层"
DB[(数据库)]
CACHE[(缓存)]
end
C1 --> GW
C2 --> GW
GW --> MW --> AUTH --> ORCH
ORCH --> ENG1
ORCH --> ENG2
ORCH --> ENG3
ORCH --> DB
ORCH --> CACHE
```

图表来源
- [server.ts:1-200](file://server.ts#L1-L200)
- [src/engine/types.ts:1-200](file://src/engine/types.ts#L1-L200)

## 详细组件分析

### 服务器与路由组件
- 职责：接收HTTP请求、解析路径与方法、调用认证中间件、转发至具体处理器、返回统一响应体。
- 建议路由前缀：/api/v1
- 建议中间件：CORS、请求体解析、压缩、限流、审计日志、错误捕获。
- 建议错误模型：包含 code、message、details、traceId 字段，便于客户端定位问题。

章节来源
- [server.ts:1-200](file://server.ts#L1-L200)

### 认证与鉴权组件
- 推荐方案：JWT访问令牌 + 可选OAuth2授权码模式；支持刷新令牌轮换。
- 关键端点：
  - POST /api/v1/auth/login：凭据登录，返回 access_token 与 refresh_token。
  - POST /api/v1/auth/refresh：刷新令牌。
  - POST /api/v1/auth/logout：注销并吊销令牌。
- 安全建议：
  - 强制HTTPS、短生命周期access_token、长生命周期refresh_token配合轮换。
  - 敏感信息不落盘，最小权限原则，IP白名单与设备指纹辅助风控。

章节来源
- [server.ts:1-200](file://server.ts#L1-L200)

### 会话管理组件
- 无状态优先：服务端不持久化会话，仅验证JWT签名与有效期。
- 黑名单/吊销：对logout场景维护短期令牌黑名单（内存或Redis）。
- 多端登录：按用户维度控制并发会话数，超限踢出旧会话。

章节来源
- [server.ts:1-200](file://server.ts#L1-L200)

### 错误处理策略
- 统一错误响应体：code、message、details、traceId、timestamp。
- HTTP状态码映射：
  - 400 参数错误
  - 401 未认证
  - 403 权限不足
  - 404 资源不存在
  - 429 速率限制
  - 500 内部错误
- 调试开关：开发环境输出堆栈，生产环境仅返回摘要。

章节来源
- [server.ts:1-200](file://server.ts#L1-L200)

### 版本控制方案
- URL路径版本：/api/v1、/api/v2...
- 兼容性策略：向后兼容新增字段，废弃字段保留至少两个大版本。
- 变更公告：通过HEAD /api/v1/version 或 /api/v1/changelog 获取版本信息。

章节来源
- [server.ts:1-200](file://server.ts#L1-L200)

### 基础URL结构与请求/响应格式
- 基础URL：https://{host}/api/v1
- 通用请求头：
  - Authorization: Bearer {access_token}
  - Content-Type: application/json
  - X-Trace-Id: 客户端生成，便于链路追踪
- 通用响应体：
  - data：业务数据
  - meta：分页、耗时、traceId等元信息
  - error：错误对象（仅在失败时出现）

章节来源
- [server.ts:1-200](file://server.ts#L1-L200)

### 典型API工作流（序列图）
```mermaid
sequenceDiagram
participant Client as "客户端"
participant Gateway as "API网关"
participant Auth as "认证服务"
participant Orchestrator as "业务编排"
participant Engine as "领域引擎"
participant Cache as "缓存"
participant DB as "数据库"
Client->>Gateway : "POST /api/v1/auth/login"
Gateway->>Auth : "校验凭据"
Auth-->>Gateway : "返回 access_token, refresh_token"
Gateway-->>Client : "成功响应"
Client->>Gateway : "GET /api/v1/chart/read?token=..."
Gateway->>Auth : "验证JWT"
Auth-->>Gateway : "认证成功"
Gateway->>Orchestrator : "参数校验/编排"
Orchestrator->>Engine : "调用命盘分析引擎"
Engine->>Cache : "读取缓存(命中则返回)"
Cache-->>Engine : "命中结果"
Engine-->>Orchestrator : "返回结果"
Orchestrator->>DB : "写入审计日志"
Orchestrator-->>Gateway : "统一响应体"
Gateway-->>Client : "data/meta/error"
```

图表来源
- [server.ts:1-200](file://server.ts#L1-L200)
- [src/engine/types.ts:1-200](file://src/engine/types.ts#L1-L200)

### 复杂逻辑流程图（示例：命盘分析请求）
```mermaid
flowchart TD
Start(["进入处理器"]) --> Parse["解析请求参数"]
Parse --> Validate{"参数合法?"}
Validate --> |否| Err400["返回400参数错误"]
Validate --> |是| CheckAuth["校验JWT"]
CheckAuth --> AuthOK{"认证通过?"}
AuthOK --> |否| Err401["返回401未认证"]
AuthOK --> |是| BuildCtx["构建上下文/加载配置"]
BuildCtx --> CacheHit{"缓存命中?"}
CacheHit --> |是| ReturnCache["返回缓存结果"]
CacheHit --> |否| RunEngine["执行领域引擎"]
RunEngine --> Persist["写入审计/指标"]
Persist --> ReturnResult["返回统一响应体"]
Err400 --> End(["结束"])
Err401 --> End
ReturnCache --> End
ReturnResult --> End
```

图表来源
- [server.ts:1-200](file://server.ts#L1-L200)
- [src/engine/types.ts:1-200](file://src/engine/types.ts#L1-L200)

## 依赖分析
- 运行时依赖：Node.js、Express/Fastify/Koa（根据实际选择）、JSON解析、日志、限流、缓存SDK。
- 构建与脚本：package.json中定义dev/build/start命令，便于本地开发与部署。
- 前端依赖：React生态，用于本地演示与调试。

```mermaid
graph LR
Pkg["package.json"] --> Node["Node.js 运行时"]
Pkg --> DevDeps["开发依赖"]
Pkg --> RuntimeDeps["运行依赖"]
Server["server.ts"] --> RuntimeDeps
Front["src/main.tsx / src/App.tsx"] --> DevDeps
```

图表来源
- [package.json:1-100](file://package.json#L1-L100)
- [server.ts:1-200](file://server.ts#L1-L200)
- [src/main.tsx:1-200](file://src/main.tsx#L1-L200)
- [src/App.tsx:1-200](file://src/App.tsx#L1-L200)

章节来源
- [package.json:1-100](file://package.json#L1-L100)
- [server.ts:1-200](file://server.ts#L1-L200)
- [src/main.tsx:1-200](file://src/main.tsx#L1-L200)
- [src/App.tsx:1-200](file://src/App.tsx#L1-L200)

## 性能考虑
- 缓存策略：命盘分析结果可按输入指纹（出生时间、地点、性别等）做短期缓存，降低重复计算。
- 异步与批处理：批量查询合并计算，减少I/O与CPU抖动。
- 连接池与超时：数据库与缓存连接复用，设置合理的读写超时与重试上限。
- 限流与熔断：按用户/IP/接口维度限流，异常比例高时熔断降级。
- 监控与观测：埋点QPS、P95/P99延迟、错误率、缓存命中率。

[本节为通用性能建议，无需特定文件引用]

## 故障排查指南
- 常见问题：
  - 401未认证：检查Authorization头与token有效性。
  - 400参数错误：核对必填字段与格式。
  - 429速率限制：降低请求频率或申请配额提升。
  - 500内部错误：查看traceId与服务端日志。
- 诊断步骤：
  - 携带X-Trace-Id复现问题。
  - 开启调试日志（仅开发环境）。
  - 检查上游依赖（数据库、缓存）健康状态。

章节来源
- [server.ts:1-200](file://server.ts#L1-L200)

## 结论
本文提供了星命溯源命盘分析系统的API概览与认证设计方案，包括架构分层、认证与会话、错误与版本控制、请求/响应规范、客户端集成要点、速率限制与性能优化建议。建议在现有前端与引擎基础上，逐步实现统一的API网关与认证鉴权层，将领域引擎封装为稳定可靠的对外服务。

[本节为总结性内容，无需特定文件引用]

## 附录

### 客户端集成指南
- HTTP客户端配置
  - 基础URL：https://{host}/api/v1
  - 默认请求头：Content-Type: application/json；Authorization: Bearer {token}
  - 超时与重试：设置连接/读超时；对幂等请求启用指数退避重试（最多3次）
- 错误重试机制
  - 仅对5xx与网络错误重试，避免对4xx重试
  - 指数退避+抖动，最大重试次数与间隔可配置
- 并发控制
  - 单用户并发请求上限（如5-10）
  - 队列化非关键请求，避免雪崩
- 安全考虑
  - 强制HTTPS，禁用明文传输
  - Token最小权限与最短有效期
  - 敏感参数脱敏与审计

[本节为通用集成建议，无需特定文件引用]