/**
 * B3825 — 内存峰值采样：让巡检阈值**按真实峰值标定**，而不是"看数字觉得安全"
 *
 * 背景：`PATROL_RSS_MB`(1800) 等阈值是拍的；而实测同一进程跑 6 个完整分析 RSS 可到 1.2GB。
 * 现在服务端每 30s 采样一次峰值（`HEALTH_PEAK_SAMPLE_MS` 可调、`unref` 不阻退出），
 * `/api/health.memory.peakRssMb / peakHeapUsedMb` 暴露；巡检先报"当前 / 峰值 / 占阈值百分比"。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import {
  memoryHealth, installMemoryPeakSampler, memoryPeaksForTest, resetMemoryPeaksForTest,
} from '../../server/health_extra';

describe('B3825 内存峰值', () => {
  it('锁1（行为）：采样后峰值 ≥ 当前值，且 reset 后能从 0 涨回来', () => {
    resetMemoryPeaksForTest();
    // 注意：`memoryPeaksForTest()` 自身会采样一次（否则读不到真实值），所以这里不能断言"仍为 0"，
    // 只能断言"重置后峰值 ≈ 当前值"（重置即刻被下一次采样填平）与"峰值 ≥ 当前值"。
    installMemoryPeakSampler();          // 幂等挂接，会立刻采一次
    const h = memoryHealth();
    expect(h).not.toBeNull();
    expect(h!.peakRssMb).toBeGreaterThan(0);
    expect(h!.peakRssMb).toBeGreaterThanOrEqual(h!.rssMb - 1);   // 峰值不可能低于当前
    expect(h!.peakHeapUsedMb).toBeGreaterThan(0);
  });

  it('锁2：health 字段名固定（巡检/看门狗按名字读）', () => {
    const h = memoryHealth()!;
    for (const k of ['rssMb', 'heapUsedMb', 'peakRssMb', 'peakHeapUsedMb', 'totalMemMb', 'maxHeapMb']) {
      expect(typeof (h as unknown as Record<string, unknown>)[k], `缺字段 ${k}`).toBe('number');
    }
  });

  it('锁3：采样器挂在 server.ts 启动早期，且可 env 调周期', () => {
    const src = fs.readFileSync('server.ts', 'utf8');
    expect(src).toContain('installMemoryPeakSampler();');
    const iTs = src.indexOf('installLogTimestamps();');
    const iPeak = src.indexOf('installMemoryPeakSampler();');
    expect(iPeak).toBeGreaterThan(iTs);
    const extra = fs.readFileSync('server/health_extra.ts', 'utf8');
    expect(extra).toContain("process.env.HEALTH_PEAK_SAMPLE_MS ?? 30_000");
    expect(extra).toContain('unref?.()');   // 不许阻止进程退出
  });

  it('锁4：巡检把"当前/峰值/占阈值"打出来（阈值合理性可现场判断）', () => {
    const patrol = fs.readFileSync('scripts/health_patrol.mjs', 'utf8');
    // 方括号是运行时拼的（`[${r.code}]`），源码里只认 code 本身
    expect(patrol).toContain("add('ok', 'memory_peak',");
    expect(patrol).toContain('启动以来峰值');
    expect(patrol).toContain('占阈值');
  });
});
