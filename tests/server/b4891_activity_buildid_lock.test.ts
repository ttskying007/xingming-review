import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { buildIdCached, currentBuildId, resetBuildIdCacheForTest } from '../../server/build_id';

/**
 * B4891 —— 活动日志**没有 buildId** ⇒ 跨构建的"回归"判断可能全错
 *
 * 由来（B4890）：7 天日志 `overpass-proxy p50=25026ms` 看起来像回归，**实测当前 15s**
 * （25s 是旧构建）。而 `user_activity` 里**没有 buildId**，只能靠"改动时间"推断
 * ⇒ 不区分构建时，任何跨天/跨发布的回归判断都不可靠（B3838 同族：证据被覆盖）。
 *
 * 处置：抽 `server/build_id.ts` 单一真源（两个入口按频率选）+ 活动日志每行带 `buildId`。
 *
 * **端到端实测**（2026-11-22 23:3x）：
 * `GET /api/history` ⇒ 日志末行 `{"path":"GET /api/history","buildId":"1c8d9008d","probe":true}`。
 * 注：`/api/health` **故意不记**（`server.ts:298`「探活不入行为统计」）。
 */

describe('B4891 活动日志带 buildId', () => {
  it('① `server/build_id.ts` 提供三件套（两个缓存策略 + 测试重置）', () => {
    const src = fs.readFileSync('server/build_id.ts', 'utf8');
    for (const fn of ['export function currentBuildId', 'export function buildIdCached', 'export function resetBuildIdCacheForTest']) {
      expect(src, `缺 ${fn}`).toContain(fn);
    }
    // 反证：缓存版必须**按 mtime** 判，不能无脑缓存（B3504：重建后仍报 old id）
    expect(src).toMatch(/st\.mtimeMs !== lastBuildMtimeMs/);
  });

  it('② **行为**：`buildIdCached()` 返回非空且稳定（连续两次相同）', () => {
    resetBuildIdCacheForTest();
    const a = buildIdCached();
    const b = buildIdCached();
    expect(a).toBeTruthy();
    expect(a).toBe(b);
    expect(a === 'unknown' || /^[0-9a-z-]{7,}$/i.test(a)).toBe(true);
  });

  it('③ `activityLog` 的 request 行带 `buildId`（且用 cached 版，每请求不读 10KB）', () => {
    const src = fs.readFileSync('server/middleware/activityLog.ts', 'utf8');
    expect(src).toContain('buildId: buildIdCached()');
    expect(src).toContain("from '../build_id.ts'");
    // 反证：不许在每请求路径上调不缓存版
    expect(src).not.toContain('buildId: currentBuildId()');
  });

  it('④ `UserActivityRecord` 的 `buildId` 可选（旧行要能缺省）', () => {
    const src = fs.readFileSync('server/data_store.ts', 'utf8');
    expect(src).toMatch(/buildId\?: string/);
  });

  it('⑤ `server.ts` 改用 lib（两份缓存策略同处对照）', () => {
    const src = fs.readFileSync('server.ts', 'utf8');
    expect(src).toContain("from './server/build_id.ts'");
    expect(src).toContain('buildIdCached as currentBuildIdCheap');
    // 反证：不许再内联 `function currentBuildId`
    expect(src).not.toMatch(/^function currentBuildId\(\)/m);
  });

  it('⑥ 探活**故意不记**（`server.ts` 的注释与顺序）', () => {
    const src = fs.readFileSync('server.ts', 'utf8');
    const i = src.indexOf('探活不入行为统计');
    expect(i).toBeGreaterThan(-1);
    // 该注释在 activityLog 挂载之前（顺序语义）
    const j = src.indexOf('app.use(activityLogMiddleware');
    expect(j).toBeGreaterThan(-1);
    expect(i).toBeLessThan(j);
  });
});
