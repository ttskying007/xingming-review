/**
 * B3754 — 阴宅分析"为什么慢"必须可归因
 *
 * 起因：OSM 修通后 `POST /api/fengshui/yin` 从 13.99s 变成 22.15s，但**没人知道钱花在谁身上**。
 * 加计时以后暴露了三件事（都是"看着有字段、其实没值"的坑）：
 *  ① 第一版把"龙脉提取 + 候选点生成"也算进 osmMs（osmMs 17.6s，而 OSM 扇出墙钟只有 7.4s）——**打点必须落在真正的阶段边界**；
 *  ② `details.osmTimings` 用 spread 快照 → 末尾才赋值的 `analysisMs/totalMs` 永远报 0；
 *  ③ 早期水系查询（建水膜）半径少了 `max(2000,…)`，与后续查询半径不同 → `OSM_CACHE` 必然 miss，
 *     同一次分析把水体查两遍（实测早期 10.0s + 后续 2.1s）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SRC = path.join(ROOT, 'src', 'engine', 'fengshui', 'yin', 'index.ts');

describe('B3754 阴宅阶段计时', () => {
  it('锁1（行为）：合成 DEM 快路径也带完整计时，且 totalMs 不为 0', async () => {
    const { analyzeYinHouse } = await import('../../src/engine/fengshui/yin/index.ts');
    const report = await analyzeYinHouse(
      { latitude: 34.38, longitude: 109.27, radiusKm: 5, schools: ['xingshi'] } as never,
      undefined,
    );
    const t = (report.results[0].details as { osmTimings?: Record<string, number | string> }).osmTimings;
    expect(t).toBeTruthy();
    for (const k of ['demMs', 'terrainMs', 'osmMs', 'analysisMs', 'totalMs', 'earlyWaterMs']) {
      expect(typeof t![k]).toBe('number');
    }
    /**
     * B4043 之后 `demSource` 是**六态**诚实标记：
     * `fetch | client | fetch-degraded | client-degraded | fetch-synthetic | client-synthetic`
     * （"尝试了 fetch 但最终合成"不再谎称 fetch）。
     */
    const ALLOWED = ['fetch', 'client', 'cache', 'synthetic',
      'fetch-degraded', 'client-degraded', 'fetch-synthetic', 'client-synthetic'];
    expect(ALLOWED).toContain(t!.demSource as string);
    // 自洽：带 synthetic 后缀 ⇔ demSynthetic=true
    expect(String(t!.demSource).includes('synthetic')).toBe(!!t!.demSynthetic);
    expect(t!.totalMs as number).toBeGreaterThan(0);
  }, 120000);

  it('锁2（源码）：details 放的是同一个可变对象引用，不是 spread 快照（否则 analysisMs/totalMs 恒 0）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    expect(s).toContain('osmTimings: phaseTimings,');
    expect(s).not.toMatch(/osmTimings: \{ \.\.\./);
  });

  it('锁3（源码）：早期水系查询半径与后续查询一致（max(2000, min(3000, …))）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    // B4371（锁迁移）：B4320/B4321 把半径收敛到 `resolveOsmRadius(halfExtentM)`（单一真源，含 15km 上限）。
    // 判据本意"早期水系查询与主链同口径"仍然成立 ⇒ 断两者同源。
    expect(s).toContain('const earlyRadius = resolveOsmRadius(halfExtentM);');
    // 主链用的是 `resolveOsmRadius(halfExtent)`（不带 M），早期用 `halfExtentM` —— 两者同源即可
    const resolves = s.match(/resolveOsmRadius\(halfExtent(M)?\)/g) ?? [];
    expect(resolves.length).toBeGreaterThanOrEqual(2);
    expect(s).not.toMatch(/earlyRadius = Math\.max\(2000/);
    // 后续查询：max(2000, osmRadius)，osmRadius = min(3000, halfExtent + 500)
    expect(s).toContain('Math.max(2000, osmRadius)');
  });
});
