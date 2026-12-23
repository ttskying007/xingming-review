---
kind: build_system
name: Vite + Express 全栈构建与开发环境
category: build_system
scope:
    - '**'
source_files:
    - package.json
    - vite.config.ts
    - tsconfig.json
    - server.ts
    - create_rules.DEV_DISABLED.cjs
---

该项目采用基于 **Node.js** 的全栈架构，前端使用 **React** 配合 **Vite** 进行构建，后端使用 **Express** 提供 API 服务。构建系统高度集成在 `package.json` 的脚本中，利用 `esbuild` 和 `vite` 实现前后端的分别打包。

### 1. 核心构建工具链
- **前端构建**: 使用 `vite build` 编译 React 应用（TypeScript + JSX），输出静态资源至 `dist/` 目录。
- **后端构建**: 使用 `esbuild` 将 `server.ts` 打包为 CommonJS 格式的单文件 `dist/server.cjs`，并标记外部依赖（`--packages=external`）以减小体积。
- **开发服务器**: 通过 `tsx server.ts` 启动。`server.ts` 内部集成了 Vite 中间件，支持开发环境下的热模块替换（HMR）；生产环境则直接托管 `dist/` 静态文件。
- **类型检查**: 使用 `tsc --noEmit` 进行静态类型校验，不生成 JS 文件（由 Vite/esbuild 负责转译）。

### 2. 关键配置文件
- **`vite.config.ts`**: 配置了 React 插件、Tailwind CSS 插件以及路径别名 `@`。特别针对 AI Studio 环境禁用了文件监听（`watch: null`）以防止代理编辑时的闪烁。
- **`tsconfig.json`**: 设定目标为 `ES2022`，模块系统为 `ESNext`，启用 `isolatedModules` 和 `jsx: react-jsx`。`noEmit: true` 表明 TypeScript 仅用于类型检查。
- **`server.ts`**: 作为全栈入口，既包含业务逻辑 API（如 `/api/calculate`, `/api/interpret`），也负责根据 `NODE_ENV` 动态切换开发/生产模式的服务托管。

### 3. 数据生成与规则构建
- **`create_rules.DEV_DISABLED.cjs`**: 这是一个特殊的构建辅助脚本（目前处于禁用状态），用于生成命理推演所需的规则库（`rule_base.ts`）和古籍引文（`source_passages.ts`）。它通过硬编码的逻辑生成大量 JSON 数据并写入 TypeScript 源文件，体现了“代码即数据”的构建策略。

### 4. 开发与部署约定
- **开发流程**: 运行 `npm run dev` 启动全栈服务。前端修改触发 Vite HMR，后端修改需重启 `tsx` 进程（除非使用支持热重载的工具）。
- **生产部署**: 运行 `npm run build` 生成 `dist/` 目录，随后通过 `npm start` 运行打包后的 `dist/server.cjs`。
- **环境变量**: 依赖 `.env` 文件配置 `GEMINI_API_KEY` 等敏感信息，项目中提供了 `.env.example` 作为模板。

### 5. 开发者注意事项
- **路径别名**: 代码中广泛使用 `@/` 指向项目根目录，需确保编辑器支持 `tsconfig.json` 中的 `paths` 配置。
- **构建产物**: 后端打包时使用了 `--packages=external`，因此部署时必须保留 `node_modules` 或确保依赖已安装。
- **规则库更新**: 若需更新命理规则，需手动运行或启用 `create_rules.DEV_DISABLED.cjs` 脚本，重新生成 `src/engine/rule_base.ts`。