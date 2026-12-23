/**
 * B4778 —— 卫星指数源健康必须由 **阴宅 worker 自报**（B4233 同族）。
 *
 * 现场：`/api/health.satelliteIndex` 恒 `{available:true, consecutiveFailures:0}`，
 * 而同一时段 `/api/dem/ndwi` 全是 502 —— `satellite_index` 的冷却计数活在**阴宅 worker 的模块实例**里，
 * 主线程 `require` 到的是初始值。「字段存在且为 0」会被读成「源没问题」（B4228 同型）。
 *
 * 判据：① worker 回传字段 ② 客户端形状守卫 ③ 纯选择器三态（worker 有 / worker 无 / 都没有）
 * ④ 反证：不许把主线程读数冒充 worker 自报 ⑤ 重置要清干净。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { pickSatelliteIndexHealth } from '../../server/health_extra';

const snap = (over: Partial<Record<string, unknown>> = {}) => ({
  available: false, cooldownUntil: 1_700_000_000_000, resumeInSec: 1_800,
  consecutiveFailures: 2, threshold: 2, skipped: 7, lastReason: 'fetch failed', cooldownMs: 1_800_000,
  ...over,
});

describe('B4778 卫星指数源健康·worker 自报', () => {
  it('① 引擎 worker 的阴宅分支回传 sat（不再只有 json/ms）', () => {
    const s = fs.readFileSync('server/engine_worker.ts', 'utf8');
    const i = s.indexOf("const report = await analyzeYinHouse(");
    expect(i).toBeGreaterThan(0);
    const around = s.slice(i, i + 1200);
    expect(around).toContain("await import('../src/engine/fengshui/yin/satellite_index.ts')");
    expect(around).toContain('getSatelliteSourceHealth()');
    expect(around).toContain('sat: getSatelliteSourceHealth()');
  });

  it('② 客户端：形状守卫（脏消息不覆盖上一份）+ 导出读取 + 重置清空', () => {
    const s = fs.readFileSync('server/yin_worker_client.ts', 'utf8');
    expect(s).toContain('if (m.sat && typeof m.sat === \'object\' && typeof m.sat.available === \'boolean\') stats.lastSat = m.sat;');
    expect(s).toContain('export function yinWorkerSatelliteHealth()');
    expect(s).toContain('stats.lastSat = null;');
    // 反证：不许把任意对象直接塞进去（如 `stats.lastSat = m.sat as never`）
    expect(s).not.toContain('stats.lastSat = m.sat as never');
  });

  it('③ 纯选择器三态：worker 有 ⇒ 用它；worker 无 ⇒ 退回主线程；都没有 ⇒ null', () => {
    expect(pickSatelliteIndexHealth(snap() as never, snap({ consecutiveFailures: 0 }) as never)).toEqual({ ...snap(), reported: true });
    // 主线程那份恒初始值（全是 0）—— 有 worker 时必须被覆盖
    expect(pickSatelliteIndexHealth(snap() as never, { available: true, consecutiveFailures: 0 } as never))
      .toMatchObject({ available: false, consecutiveFailures: 2, skipped: 7 });
    // 退回主线程时必须标 `reported:false`（否则「还没跑过」会被读成「源正常」）
    expect(pickSatelliteIndexHealth(null, snap({ skipped: 1 }) as never)).toMatchObject({ skipped: 1, reported: false });
    expect(pickSatelliteIndexHealth(undefined, null)).toBeNull();
    expect(pickSatelliteIndexHealth(null, undefined)).toBeNull();
  });

  it('④ 反证：形状不全的「worker 快照」不得被当成自报（退回主线程）', () => {
    const main = snap({ skipped: 99 }) as never;
    // 退回主线程时统一标 `reported:false`（B4779）
    expect(pickSatelliteIndexHealth({} as never, main)).toEqual({ ...main, reported: false });              // 缺 available
    expect(pickSatelliteIndexHealth({ skipped: 1 } as never, main)).toEqual({ ...main, reported: false });  // 有字段但缺 available
  });

  it('⑥ B4779：快照带 downSinceMs（首次失败起算，恢复清零），巡检说「已持续 N 分钟」', () => {
    const src = fs.readFileSync('src/engine/fengshui/yin/satellite_index.ts', 'utf8');
    expect(src).toContain('let satFirstFailureAt = 0;');
    expect(src).toContain('if (satFirstFailureAt === 0) satFirstFailureAt = Date.now();');
    expect(src).toContain('satFirstFailureAt = 0;        // B4779：恢复即重置「已死多久」');
    // 快照：只有"当前不可用"才给时长（可用时必须是 0，不能留上一轮的旧值）
    expect(src).toContain('downSinceMs: satCooldownUntil > now && satFirstFailureAt > 0 ? Math.max(0, now - satFirstFailureAt) : 0,');
    // 重置要清干净（否则测试间互相污染，B4171 同族）
    expect(src).toMatch(/resetSatelliteSourceHealthForTest[\s\S]{0,260}satFirstFailureAt = 0;/);

    const patrol = fs.readFileSync('scripts/health_patrol.mjs', 'utf8');
    expect(patrol).toContain('已持续 ${sat.downSinceMs < 60000');
    expect(patrol).toContain('Math.max(1, Math.round(sat.downSinceMs / 1000))} 秒');
    // 反证：旧构建没有该字段时不得显示「undefined 分钟」
    expect(patrol).toContain('Number.isFinite(sat.downSinceMs) && sat.downSinceMs > 0');
    // B4779b：worker 未自报 ⇒ NA（不是 ok，也不是 down-warn）
    expect(patrol).toContain("if (sat.reported === false) {");
    expect(patrol).toContain("add('na', 'satellite_index_unreported'");
  });

  it('⑤ health 接线：/api/health 用 preferred（不是主线程直读）', () => {
    const s = fs.readFileSync('server.ts', 'utf8');
    expect(s).toContain('satelliteIndex: satelliteIndexHealthPreferred()');
    expect(s).not.toContain('satelliteIndex: satelliteIndexHealth()');
    const h = fs.readFileSync('server/health_extra.ts', 'utf8');
    expect(h).toContain('export function satelliteIndexHealthPreferred()');
    expect(h).toContain('return pickSatelliteIndexHealth(yinWorkerSatelliteHealth(), satelliteIndexHealth());');
  });
});
