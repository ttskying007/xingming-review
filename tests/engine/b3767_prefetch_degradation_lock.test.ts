/**
 * B3767 — 降级状态没跟着数据一起复用 → 同一份报告两段自相矛盾
 *
 * 实测（2026-10-26 晚 Overpass 不可达，浏览器两段式分析）：
 *   Pass 1：`osmDegraded:true`，water 0 / roads 0（如实）
 *   Pass 2：走 prefetch 复用同一批空数组，`osmFetchFailed` 被重置 false → `osmDegraded:false`
 * 也就是说"没拿到"被第二段读成了"本地就没有"。诚实化原则在这里被复用逻辑打穿。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const YIN = fs.readFileSync(path.join(process.cwd(), 'src/engine/fengshui/yin/index.ts'), 'utf8');
const CLIENT = fs.readFileSync(path.join(process.cwd(), 'src/components/panels/yin/useYinAnalysis.ts'), 'utf8');

describe('B3767 prefetch 继承降级状态', () => {
  it('锁1：PrefetchedSnapshot 带 osmFetchFailed/osmFailDetail', () => {
    expect(YIN).toContain('osmFetchFailed?: boolean;');
    expect(YIN).toContain('osmFailDetail?: string;');
  });

  it('锁2：prefetch 分支不再硬写 false，而是继承', () => {
    expect(YIN).toContain('osmFetchFailed = prefetched.osmFetchFailed === true;');
    expect(YIN).toContain("osmFailDetail = prefetched.osmFailDetail ?? '';");
    // 反证：旧写法（复用即认为没失败）必须消失
    expect(YIN).not.toMatch(/satelliteCtx = normalizeSatelliteCtx\(prefetched\.satelliteCtx\);\n\s*osmFetchFailed = false;/);
  });

  it('锁2b：9.0 补拉成功不许擦掉降级标记（标记是"粘"的）', () => {
    // 反证：旧写法 `osmFetchFailed = failedParts.length > 0;` 会因为一次"成功但空"的补拉
    // 把上一段的真实失败抹掉
    // 判据（不用正则，避免转义/换行踩坑）：覆盖式赋值**只允许出现在 6.5 首次判定**这一处；
    // 9.0 补拉处必须是 `osmFetchFailed || …`（否则一次"成功但空"的补拉会把真实失败抹掉）。
    const legacyAssign = 'osmFetchFailed = failedParts.length > 0;';
    const occurrences = YIN.split(legacyAssign).length - 1;
    expect(occurrences, '覆盖式赋值只剩 6.5 首次判定一处').toBe(1);
    expect(YIN.indexOf('osmFetchFailed = osmFetchFailed || failedParts.length > 0;'))
      .toBeGreaterThan(YIN.indexOf(legacyAssign));
    expect(YIN).toContain('osmFetchFailed = osmFetchFailed || failedParts.length > 0;');
  });

  it('锁3：客户端把 Pass 1 的降级结论塞进 prefetch', () => {
    expect(CLIENT).toContain('osmFetchFailed: details1.osmDegraded === true');
    expect(CLIENT).toContain('osmFailDetail: (details1.osmDegradedDetail as string | undefined) ?? undefined');
  });
});

describe('B3767 行为：复用时降级结论必须继承（离线断言，不依赖 Overpass 是否可用）', () => {
  it('锁4：prefetched 带 osmFetchFailed:true 时，报告仍须如实标 osmDegraded', async () => {
    const { analyzeYinHouse } = await import('../../src/engine/fengshui/yin/index.ts');
    const report = await analyzeYinHouse(
      { latitude: 34.38, longitude: 109.27, radiusKm: 2, schools: ['xingshi'] } as never,
      undefined,
      undefined,
      // 复用的正是「上一段拉取失败」的空结果
      { osmWaterBodies: [], osmRoads: [], osmBridges: [], osmTowers: [], osmRailways: [], satelliteCtx: null, osmFetchFailed: true, osmFailDetail: '水体/道路' },
    );
    const details = report.results[0].details as { osmDegraded?: boolean; osmDegradedDetail?: string };
    expect(details.osmDegraded).toBe(true);
    expect(details.osmDegradedDetail).toBe('水体/道路');
  }, 180000);
});
