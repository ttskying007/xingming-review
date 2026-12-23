// B1412 — 性能基准专项配置（修复 B718 专项通道回归）
//
// 背景：vitest.config.ts 将 tests/engine/yin_performance_benchmark.test.ts 排除出主跑
// （B718：全量并发重负载下绝对毫秒阈值中位数超额，单跑稳定过）。文档化专项命令
// `npx vitest run tests/engine/yin_performance_benchmark.test.ts` 在 vitest v4 下失效：
// exclude 在 config 层先于 CLI filter 生效，专项跑报「No test files found」。
//
// 本配置 = 主配置等价展开 + exclude 置空，专项命令改为：
//   npx vitest run --config vitest.perf.config.ts tests/engine/yin_performance_benchmark.test.ts
import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  // 镜像 vitest.config.ts 的 @ 别名（项目根）
  resolve: {
    alias: [{ find: '@', replacement: path.resolve(__dirname, '.') }],
  },
  test: {
    globals: true,
    environment: 'node',
    include: ['src/**/*.test.ts', 'tests/**/*.test.ts', 'tests/**/*.test.tsx'],
    // B1412：与主配置唯一差异——不排除性能基准文件（专项跑入口）
    exclude: [],
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
