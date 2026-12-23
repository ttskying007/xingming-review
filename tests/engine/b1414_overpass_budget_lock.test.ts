/**
 * B1414 — Overpass 扩半径失败链墙钟总预算锁（/api/fengshui/yin 尾部归因续）
 *
 * 背景：B1412 消除网络快照重复获取后，max 154.7s 尾部的剩余主构成为 Overpass 失败链：
 * 3 半径级 × postOverpassQuery 内部重试 2 次 × 20s abort = 最坏 120s（单要素查询）。
 * B1414 在水体/道路查询加 30s 墙钟总预算：预算到期即停后续半径级，最坏 ~40s。
 *
 * 语义不变（诚实登记）：失败仍返回 null（B1246 语义）、快速失败场景出站次数 6 次不变
 * （b1246 锁覆盖）；预算只封顶真实慢失败（镜像悬挂/超时）的耗时，不改调用结构。
 */
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { fetchOSMWaterBodies, setOverpassFetchBudgetForTest, resetOsmFailureCooldownForTest, clearOsmInflightForTest } from '../../src/engine/fengshui/dem_client';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/** **B5195** —— 取"真 fetch"之前必须先 `vi.unstubAllGlobals()`。
 *  全仓 39 个文件会 `vi.stubGlobal('fetch', …)`；同一 worker 里先跑的文件若没恢复全局，
 *  这里抓到的就是**别人的 stub**（B5193 在 `b4359` 定位到的根因）。
 *  注意：原先只有 `afterEach` 里的 `vi.unstubAllGlobals()` —— 那对"加载时取全局"**无效**。 */
vi.unstubAllGlobals();
const realFetch = globalThis.fetch;
// B3766：通道冷却/在飞表是模块级状态——用例间必须清（否则前一个失败用例会让后一个零出站）
beforeEach(() => {
  resetOsmFailureCooldownForTest();
  clearOsmInflightForTest();
});
afterEach(() => {
  globalThis.fetch = realFetch;
  vi.unstubAllGlobals();
  setOverpassFetchBudgetForTest(30_000); // 恢复默认预算
});

describe('B1414 Overpass 扩半径失败链墙钟预算', () => {
  it('锁1：慢失败（单次出站挂 80ms，预算 10ms）→ 第二半径级被预算截停（出站 2 次非 6 次）', async () => {
    setOverpassFetchBudgetForTest(10);
    let calls = 0;
    vi.stubGlobal('fetch', vi.fn(async () => {
      calls++;
      await new Promise((r) => setTimeout(r, 80)); // 模拟镜像悬挂（未到 20s abort，先被预算截停）
      return { ok: false, status: 502, json: async () => ({ error: 'slow mirror' }) } as unknown as Response;
    }));
    const result = await fetchOSMWaterBodies(31.3001, 104.3001, 2000);
    expect(result).toBeNull(); // 失败语义不变
    expect(calls).toBe(2); // 第 1 半径级（首次+内部重试）后，第 2 级被预算截停
  });

  it('锁2：快速失败（无挂起）→ 出站次数不变（b1246 语义：3 级 × 2 重试 = 6 次）', async () => {
    let calls = 0;
    vi.stubGlobal('fetch', vi.fn(async () => {
      calls++;
      return { ok: false, status: 502, json: async () => ({ error: 'fast fail' }) } as unknown as Response;
    }));
    const result = await fetchOSMWaterBodies(31.3101, 104.3101, 2000);
    expect(result).toBeNull();
    expect(calls).toBe(6);
  });

  it('锁3：源码锁——预算常量 30s + 水体/道路双环预算检查在位', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/fengshui/dem_client.ts'), 'utf-8');
    expect(src).toContain('let OVERPASS_FETCH_BUDGET_MS = 30_000');
    expect(src).toContain('setOverpassFetchBudgetForTest');
    // 两处半径环（水体+道路）都有预算截停
    expect(src.split('OVERPASS_FETCH_BUDGET_MS) {').length - 1).toBeGreaterThanOrEqual(2);
    // 道路环与水体环均插在 i>0 判定
    expect(src.split('if (i > 0 && Date.now() - budgetStart > OVERPASS_FETCH_BUDGET_MS)').length - 1).toBe(2);
  });
});
