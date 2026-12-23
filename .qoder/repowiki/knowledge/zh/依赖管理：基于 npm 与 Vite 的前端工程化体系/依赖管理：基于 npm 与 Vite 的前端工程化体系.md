---
kind: dependency_management
name: 依赖管理：基于 npm 与 Vite 的前端工程化体系
category: dependency_management
scope:
    - '**'
source_files:
    - package.json
    - package-lock.json
    - tsconfig.json
    - vite.config.ts
---

## 1. 依赖管理系统
本项目采用 **npm** 作为包管理器，配合 **Vite** 构建工具进行前端资源的开发与打包。依赖声明集中在根目录的 `package.json` 中，并通过 `package-lock.json` (lockfileVersion 3) 锁定依赖树，确保环境一致性。

### 核心工具链
- **包管理器**: npm
- **构建工具**: Vite v6
- **编译器**: TypeScript (~5.8.2) 与 esbuild
- **运行时**: Node.js (通过 `tsx` 运行服务端代码)

## 2. 关键依赖分类
项目依赖分为生产依赖 (`dependencies`) 和开发依赖 (`devDependencies`)：

### 生产依赖 (Production)
- **核心框架**: `react`, `react-dom` (v19)
- **UI 与样式**: `lucide-react` (图标), `motion` (动画), `@tailwindcss/vite` (Tailwind CSS 集成)
- **后端服务**: `express` (Web 服务器), `dotenv` (环境变量加载)
- **领域引擎**: `ephemeris` (高精度天文历算，用于七政四余排盘)
- **AI 集成**: `@google/genai` (Google Generative AI SDK)
- **构建插件**: `@vitejs/plugin-react`

### 开发依赖 (Development)
- **类型定义**: `@types/express`, `@types/node`
- **构建增强**: `esbuild` (快速打包), `tsx` (TypeScript 执行器), `autoprefixer`
- **语言支持**: `typescript`

## 3. 架构与约定
### 路径别名
在 `tsconfig.json` 和 `vite.config.ts` 中配置了路径别名 `@/*` 指向根目录，简化模块导入：
```typescript
// tsconfig.json
"paths": {
  "@/*": ["./*"]
}
```

### 构建流程
- **开发模式**: 使用 `tsx server.ts` 启动包含 Express 后端的开发服务器。
- **生产构建**: 
  1. `vite build`: 打包前端静态资源到 `dist/`。
  2. `esbuild`: 将 `server.ts` 打包为 CommonJS 格式的 `dist/server.cjs`，并标记外部包 (`packages=external`) 以减小体积。

### 模块规范
- 项目采用 ES Module (`"type": "module"`)。
- TypeScript 配置启用了 `skipLibCheck` 和 `isolatedModules` 以提升编译速度并适配 Vite 的预打包机制。

## 4. 开发者须知
- **安装依赖**: 运行 `npm install` 初始化 `node_modules`。
- **版本锁定**: 严禁手动修改 `package-lock.json`，应通过 `npm install <pkg>` 更新依赖。
- **环境配置**: 敏感配置（如 API Key）应通过 `.env` 文件管理，参考 `.env.example`。
- **私有库**: 目前未发现私有 Registry 配置或 Vendor 策略，所有依赖均从公共 npm Registry (`registry.npmjs.org`) 获取。