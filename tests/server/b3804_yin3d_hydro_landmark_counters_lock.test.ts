/**
 * B3804 — 水文/地标层成对计数 + subEmpty 扩展；以及"新检测器第一次开火是自己有 bug"
 *
 * 新增：
 *  - 水文：`hydrologyCellsWithFlow`（有流量的格子）/ `hydrologyCandidates` / `hydrologySeeds` / `hydrologyRibbons` / `hydrologyDroplets`
 *  - 地标：`landmarksInputs`（祖山链+案/朝/乐/鬼/禽/明堂/水口 有值的个数）/ `landmarksDrawn`（现算对象数）
 * `computeSubEmpty` 增加 `hydrology.paths`（有种子却没画出路径）与 `landmarks`（有输入却没画出对象）。
 *
 * 教训：第一版 `landmarksDrawn` 在 `buildLandmarks()` 之后立刻统计 ⇒ 恒 0（地标层还有后续 builder 往里加），
 * 于是 `subEmpty` **误报 landmarks**。**新检测器也要先用它自己验证一次**。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const ENGINE = fs.readFileSync(path.join(ROOT, 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts'), 'utf8');

describe('B3804 水文/地标成对计数', () => {
  it('锁1：计数接线（水文种子/画出，地标输入/画出）', () => {
    expect(ENGINE).toContain('this.layerCounters.hydrologyCellsWithFlow = nonZero;');
    expect(ENGINE).toContain('this.layerCounters.hydrologySeeds = seeds.length;');
    expect(ENGINE).toContain('this.layerCounters.hydrologyRibbons = this.flowPaths.length;');
    expect(ENGINE).toContain('this.layerCounters.hydrologyDroplets = this.flowDroplets.length;');
    expect(ENGINE).toContain('this.layerCounters.landmarksInputs = chainIn + marksIn;');
  });

  it('锁2：`landmarksDrawn` 必须**取统计时现算**（build 后立刻数会误报）', () => {
    expect(ENGINE).toContain('const landmarksGroup = this.layers.get(\'landmarks\');');
    expect(ENGINE).toContain('landmarksDrawn,');
    // 反证：不许再有"build 完立刻统计"的旧写法
    expect(ENGINE).not.toContain('countLandmarkObjects');
    expect(ENGINE).not.toContain('this.buildLandmarks(); this.countLandmarkObjects();');
  });

  it('锁3（行为·纯函数）：新增两项判据——有种子/输入却 0 产出才报', async () => {
    const { computeSubEmpty } = await import('../../src/engine/fengshui/yin/yin_terrain_3d_engine');
    expect(computeSubEmpty({ hydrologySeeds: 24, hydrologyRibbons: 0 })).toEqual(['hydrology.paths']);
    expect(computeSubEmpty({ hydrologySeeds: 24, hydrologyRibbons: 8 })).toEqual([]);
    expect(computeSubEmpty({ landmarksInputs: 4, landmarksDrawn: 0 })).toEqual(['landmarks']);
    expect(computeSubEmpty({ landmarksInputs: 4, landmarksDrawn: 51 })).toEqual([]);
    // 没有输入（这片地形/这份报告没有水文数据或没有地标）⇒ 不报
    expect(computeSubEmpty({ hydrologySeeds: 0, hydrologyRibbons: 0, landmarksInputs: 0, landmarksDrawn: 0 })).toEqual([]);
    // 顺序固定（新增项排在原有四项之后）
    expect(computeSubEmpty({
      waterOsmBodies: 1, waterOsmBatchMeshes: 0,
      hydrologySeeds: 1, hydrologyRibbons: 0,
      landmarksInputs: 1, landmarksDrawn: 0,
    })).toEqual(['water.osm', 'hydrology.paths', 'landmarks']);
  });

  it('锁4：证据文件里 subEmpty 为空，且新计数自洽（种子≥画出、地标输入>0 时画出>0）', () => {
    const p = path.join(ROOT, 'docs/evidence/_tmp_b3802_layer_stats.json');
    const ev = JSON.parse(fs.readFileSync(p, 'utf8')) as {
      stats: { counters: Record<string, number>; subEmpty: string[] } | null;
    };
    expect(ev.stats).not.toBeNull();
    expect(ev.stats!.subEmpty).toEqual([]);
    const c = ev.stats!.counters;
    for (const k of ['hydrologyCellsWithFlow', 'hydrologyCandidates', 'hydrologySeeds',
      'hydrologyRibbons', 'hydrologyDroplets', 'landmarksInputs', 'landmarksDrawn']) {
      expect(typeof c[k], `counters.${k} 应存在`).toBe('number');
    }
    expect(c.hydrologySeeds).toBeLessThanOrEqual(c.hydrologyCandidates);
    // B3814 之后 `hydrologyRibbons` 统计的是 **flowPaths 总数**（水文路径 + 脉旁之水的路径），
    // 所以它 ≥ 种子数是正常的（实测 24 种子 + 3 条旁水 = 27）；原断言 `ribbons ≤ seeds` 已不成立。
    expect(c.hydrologyRibbons).toBeGreaterThanOrEqual(c.hydrologySeedsDrawn ?? c.hydrologySeeds);
    expect(c.hydrologyRibbons).toBeLessThanOrEqual(c.hydrologySeeds + 12);
    if (c.landmarksInputs > 0) expect(c.landmarksDrawn).toBeGreaterThan(0);
  });
});
