import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  // 镜像 vite.config.ts 的 @ 别名（components 下组件依赖 @/src/lib/utils 等）
  resolve: {
    alias: [{ find: '@', replacement: path.resolve(__dirname, '.') }],
  },
  test: {
    globals: true,
    environment: 'node',
    include: ['src/**/*.test.ts', 'tests/**/*.test.ts', 'tests/**/*.test.tsx'],
    // B166（2026-09-03）：默认 5s 在全量并发（4 worker CPU/IO 争用）下对重用例偶发超时，
    // 失败文件每轮随机（stash 实验实锤基线同败）：history 101连发PUT / license 401 /
    // event_strength_model 3x80年推演。单跑均 3 连全过 → 提默认 testTimeout 30s 消除；
    // 各文件显式 timeout（60s/30s）与显式断言不受影响，真回归仍会败（超阈 30s 的必然是
    // 性能级劣化，拉长超时只降噪不掩盖）
    // B3491：全仓四片并行（`--shard`）时单进程负载高于分域跑，30s 对「重计算型」用例仍会假红
    // （实测：b944 3600 次神煞对拍、b982 全 src 扫描、b2684/grave_relocation DEM 推算、b1323 多命例——
    //   单跑 3–20s，并行下顶穿 30s）。按 AGENTS 13.4 统一提默认到 60s，避免逐文件打补丁；
    // 明确需要更长预算的文件仍在文件内 `vi.setConfig({ testTimeout })` 或 `it(..., timeout)` 单独声明。
    testTimeout: 60_000,
    // B3556：开工前清理测试遗留临时目录（否则 %TEMP% 累积到写满 C: → 整套 ENOSPC 假崩溃）
    globalSetup: ['tests/global_setup_tmp_cleanup.ts'],
    // B3707：把 `listen(0)` 的端口从 Fetch 禁区里挪开（`bad port` 假红已连续两次整片）
    setupFiles: ['tests/global_setup_safe_ports.ts'],
    hookTimeout: 60_000,
    // B718：yin_performance_benchmark 性能基准（绝对毫秒阈值）在全量并发重负载下
    // 中位数可超额（7813ms/6000ms，retries:2 仍不足）——单跑稳定过。
    // 主跑排除；B1412：vitest v4 下 exclude 先于 CLI filter 生效致原专项命令失效，
    // 改用专项配置：`npx vitest run --config vitest.perf.config.ts tests/engine/yin_performance_benchmark.test.ts`
    exclude: ['tests/engine/yin_performance_benchmark.test.ts'],
    // B1076：全量门首跑偶现资源性 flake（B1075 重型星历用例入池后内存压力
    // 上升，worker fork 崩/2 例随机败、复跑全绿）。8C/24G 主机默认并发上限
    // 8 fork 过高——钳制 maxForks 5 降内存峰值（总时长换取稳定性）。
    pool: 'forks',
    // B5647：**Vitest 4 已移除 `poolOptions`**（读入后静默忽略，提示 DEPRECATED）——
    // 旧写法 `poolOptions.forks.maxForks = 5` 实际从未生效。v4 的等价顶层开关是 `maxWorkers`。
    maxWorkers: 5,
    coverage: {
      provider: 'v8',
      include: ['src/engine/**/*.ts'],
    },
  },
});
