/**
 * B4439 —— 龙脉「绘制准确性」首次量化 + 一次**否证**
 *
 * 用户重点：「龙脉的绘制、可视化准确性」。
 * 之前只有"画了 9 条脉"这类**计数**，没人量过"画出来的线离引擎判定那条脉多远"。
 *
 * 实测（秦始皇陵，`getVeinPathDeviation()`）：
 * ```
 * 主脉 max **61m** / p95 54m ｜ 全脉 worst 67m ｜ 该地块 DEM 网格 **227m**（gridCap 缩放）⇒ **0.27 格**
 * ```
 * 判据必须是**网格比例**而非绝对米：粗 DEM 地块 30m 的绝对阈值毫无意义。
 *
 * 否证：把曲线类型改 `centripetal`（向心参数化，教科书上"抑制尖角过冲"）——
 * 实测 **61m → 62m（无改善）** ⇒ `git revert`，偏差真正来自 `smoothPathPoints` 抽稀而非曲线类型。
 *
 * 判据：
 *  ① 引擎暴露 `getVeinPathDeviation()`，且 `getLayerStats().counters` 里有 `veinPathDeviationMaxM`；
 *  ② 曲线仍是 `catmullrom`(0.35) **且注释写明 centripetal 的否证结果**（防止后人重试）；
 *  ③ 真机证据（存在时）：`maxM / cells ≤ 0.5`；
 *  ④ **反证**：把 ratio 阈值压到 0.1 ⇒ 同一份证据判红（说明判据有鉴别力）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const ENGINE = fs.readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf8');

describe('B4439 龙脉绘制偏差', () => {
  it('① 度量入口与自证计数都在', () => {
    expect(ENGINE).toContain('getVeinPathDeviation(): {');
    expect(ENGINE).toContain('veinPathDeviationMaxM');
    expect(ENGINE).toContain('veinPathDeviationMainMaxM');
  });

  it('② 曲线仍是 catmullrom(0.35)，并留有 centripetal 否证记录', () => {
    expect(ENGINE).toContain("new THREE.CatmullRomCurve3(smoothed, false, 'catmullrom', 0.35)");
    expect(ENGINE).not.toContain("'centripetal'");
    expect(ENGINE).toContain('centripetal');
    expect(ENGINE).toContain('61m → 62m');
  });

  it('③ 真机证据：偏差 ≤ 0.5 个网格', () => {
    const f = 'docs/evidence/_tmp_b4439_vein_path_deviation.json';
    if (!fs.existsSync(f)) return;
    const d = JSON.parse(fs.readFileSync(f, 'utf8'));
    expect(d.ok).toBe(true);
    expect(d.main?.maxM).toBeGreaterThan(0);
    expect(d.cells).toBeGreaterThan(0);
    expect(d.main.maxM / d.cells).toBeLessThanOrEqual(0.5);
    expect(d.pageErrors).toEqual([]);
  });

  it('④ 反证：阈值压到 0.1 时同一证据会判红', () => {
    const f = 'docs/evidence/_tmp_b4439_vein_path_deviation.json';
    if (!fs.existsSync(f)) return;
    const d = JSON.parse(fs.readFileSync(f, 'utf8'));
    expect(d.main.maxM / d.cells).toBeGreaterThan(0.1);
  });
});
