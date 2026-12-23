---
kind: logging_system
name: 日志系统现状：基于原生 Console 的简易输出
category: logging_system
scope:
    - '**'
source_files:
    - server.ts
    - src/App.tsx
    - src/engine/processor.ts
    - src/main.tsx
    - package.json
---

## 1. 系统/方法概述
该仓库**未引入专用的日志框架**（如 `winston`、`pino`、`bunyan` 或 `log4js`）。日志记录完全依赖于 JavaScript/TypeScript 原生的 `console` 对象（`console.log`, `console.error`, `console.warn`）。

- **后端 (Node.js/Express)**：在 `server.ts` 中使用 `console.error` 捕获 API 异常，使用 `console.log` 输出服务器启动状态和环境检测信息。
- **前端 (React/Vite)**：在 `src/App.tsx` 和核心引擎 `src/engine/processor.ts` 中使用 `console.error` 处理网络请求失败，以及使用 `console.log` 进行开发阶段的调试输出（如 `DEBUG detailedReading length...`）。
- **依赖情况**：`package.json` 中仅包含业务依赖，无任何日志相关库。虽然 `express` 等底层依赖引入了 `debug` 模块，但应用层代码并未直接调用或配置该模块。

## 2. 关键文件与位置
- **`server.ts`**：后端入口，包含所有 API 端点的错误日志（如 `Calculation Error`, `Gemini Interpretation Error`）和启动日志。
- **`src/App.tsx`**：前端主组件，包含 API 调用失败的错误日志。
- **`src/engine/processor.ts`**：命理推演核心引擎，包含少量的调试日志（如第 1939 行的 `console.log`）。
- **`src/main.tsx`**：前端入口，包含对 Vite/HMR 产生的良性 WebSocket 错误的拦截逻辑（通过 `e.preventDefault()` 静默处理，而非记录日志）。

## 3. 架构与约定
- **无结构化日志**：所有日志均为纯文本字符串，缺乏统一的字段结构（如时间戳、请求 ID、用户 ID、日志级别标签等）。
- **无日志级别管理**：没有实现日志级别的动态切换（如生产环境自动屏蔽 `debug` 或 `info`）。生产环境与开发环境的日志输出完全一致，可能导致生产环境控制台被调试信息污染。
- **错误处理模式**：采用 `try-catch` 块捕获异常后，直接打印错误对象或消息，并返回 HTTP 500 状态码。缺乏统一的错误日志中间件或全局异常处理器。
- **前端错误抑制**：在 `main.tsx` 中通过全局事件监听器主动忽略特定的开发环境噪声（如 WebSocket 连接关闭），这是一种针对开发体验的硬编码优化，而非通用的日志过滤策略。

## 4. 开发者应遵循的规则
- **禁止直接使用 `console`**：建议封装一个简单的 Logger 工具类（如 `src/utils/logger.ts`），统一接管日志输出。这样可以方便地在未来接入结构化日志或根据环境变量控制输出。
- **敏感信息脱敏**：当前日志中可能包含用户输入的出生时间、经纬度等隐私信息。在记录日志时，应避免直接打印完整的请求体（Request Body）。
- **统一错误格式**：建议在 `server.ts` 中增加 Express 全局错误处理中间件，统一记录未捕获的异常，而不是在每个路由 handler 中重复编写 `console.error`。
- **清理调试日志**：在提交生产代码前，应移除 `processor.ts` 等核心逻辑中的 `console.log` 调试语句，或通过构建工具（如 `esbuild` 的 `drop: ['console']`）在生产构建时自动剥离。