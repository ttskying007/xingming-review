import { describe, it, expect } from 'vitest';
import { roadsToLocationContext } from '../../src/engine/fengshui/road_sha_analysis.ts';

/**
 * B3530 — 上游数组里的空元素不得让整盘阴宅分析崩掉
 *
 * 实据（`server/data/client_errors-2026-10-21.jsonl`，3 条）：
 *   「阴宅分析失败: Cannot read properties of undefined (reading 'coordinates')」
 * 该文案是**服务端错误被透传到前端**；最可能的成因是某个要素数组里存在 `undefined`
 * （如 `rl.coordinates` 直接取值）。当时无栈可定位（B3498 之前没有错误留痕）。
 *
 * 处置（只做「畸形数据不致命」的防御，不猜具体上游分支）：
 *   · `roadsToLocationContext` 先 `filter(Boolean)` 过滤 roads 与 railways；
 *   · `fetchRiverData` 过滤 geometry 缺失的 mock 要素。
 * 同时：**将来同类错误会自动带栈落进 server_errors**（B3498/B3500），不必再靠猜。
 */
describe('B3530 空元素防御', () => {
  it('锁1：roads 里混入 undefined/空值时不抛错，正常要素仍被分析', () => {
    const roads = [
      { id: 'r1', name: '测试路', highway: 'primary', coordinates: [[116.4, 39.9], [116.401, 39.9]] },
      undefined,
      null,
    ] as unknown as Parameters<typeof roadsToLocationContext>[0];
    const out = roadsToLocationContext(roads, [116.4005, 39.9], 90);
    expect(out).toBeTruthy();
    expect(Array.isArray(out.roads)).toBe(true);
  });

  it('锁2：railways 里混入 undefined 时不抛错', () => {
    const roads = [{ id: 'r1', name: 'x', highway: 'primary', coordinates: [[116.4, 39.9], [116.401, 39.9]] }] as unknown as Parameters<typeof roadsToLocationContext>[0];
    const railways = [undefined, { id: 'rail1', name: '京沪线', coordinates: [[116.4, 39.9], [116.402, 39.9]], distance: 50 }] as unknown as Parameters<typeof roadsToLocationContext>[4];
    expect(() => roadsToLocationContext(roads, [116.4005, 39.9], 90, undefined, railways)).not.toThrow();
  });

  it('锁3：源码保留防御且注明实据（防回退）', async () => {
    const { readFileSync } = await import('node:fs');
    const src = readFileSync('src/engine/fengshui/road_sha_analysis.ts', 'utf8');
    expect(src).toContain('filter(Boolean)');
    expect(src).toContain('B3530');
    const dem = readFileSync('src/engine/fengshui/dem_client.ts', 'utf8');
    expect(dem).toContain('if (!f?.geometry) return false;');
  });
});
