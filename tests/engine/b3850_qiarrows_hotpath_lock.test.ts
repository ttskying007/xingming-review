/**
 * B3850 — `buildQiArrowField`（103ms，B3849c 之后的第一大头）
 *
 * 两处热路径：
 * ①`veinNearest` 对 **每个网格格**扫 121 个主脉点（≈1.2M 次 hypot）；
 * ②每格调 **3 次** `latlngToScene`（每次都 `Math.cos(中心纬度)` + 双线性采样 + 2×projectElevationY + Vector3），
 *   而其中 `pDown` 的 **Y 从没被用过**（只取 dx/dz）。
 *
 * 判据：①桶索引只在 `RVein` 内找最近点（调用方只用 `d<RVein` 与 `1-d/RVein`，域外返回 Infinity 等价）；
 * ②X/Z 用与 `geoToScene` **相同表达式**（同乘法顺序）预计算，Y 只采样一次；`compose` 不保留引用 ⇒ 免 clone。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { geoToScene } from '../../src/engine/fengshui/yin/yin_terrain_3d_engine';

const SRC = fs.readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf8');

describe('B3850 qiArrows 热路径', () => {
  it('锁1：主脉最近点走桶索引，且域外返回 Infinity（与调用方语义一致）', () => {
    expect(SRC).toContain('const veinBuckets = new Map<string, number[]>();');
    expect(SRC).toContain('const bucketSize = Math.max(1e-6, RVein);');
    expect(SRC).toContain('for (let ox = -1; ox <= 1; ox++) {');
    expect(SRC).toContain('veinCandidatesChecked += 1;');
    // 原实现（每格遍历全部脉点）不得残留
    expect(SRC).not.toContain('for (let i = 0; i < veinPts.length; i++) {\n        const dd = Math.hypot');
  });

  it('锁2：X/Z 预计算与 geoToScene 同表达式（同乘法顺序，保证数值一致）', () => {
    expect(SRC).toContain("const xOfCol = (c: number) => (lngAt(c) - bbox[0]) * METERS_PER_DEG_LNG * cosCenterLat * this.config.terrainScale;");
    expect(SRC).toContain("const zOfRow = (r: number) => (bbox[3] - latAt(r)) * METERS_PER_DEG_LAT * this.config.terrainScale;");
    // liftScene 常量只算一次，Y 走单次采样
    expect(SRC).toContain('const qiLiftScene = projectElevationY(0.25, 0, Math.max(1, this.elevMax - this.elevMin), this.config.exaggeration, this.terrainWidth);');
    expect(SRC).toContain('const sceneYAt = (r: number, c: number): number => {');
  });

  it('锁3：主循环里不再逐格调用 latlngToScene，也不再 clone 进 compose', () => {
    const i = SRC.indexOf('for (let gr = 0; gr < rows; gr++) {');
    const j = SRC.indexOf('// ── B1201 后半', i);
    const loop = SRC.slice(i, j);
    expect(loop).not.toContain('this.latlngToScene(');
    expect(loop).not.toContain('.compose(pos.clone(), quat.clone(), scaleV.clone())');
    expect(loop).toContain('sceneYAt(r, c) - qiLiftScene + 1.5'); // B3850c：Y 也不再走 sceneToGeo
  });

  it('锁4（等价性）：xOfCol/zOfRow 的公式与 geoToScene 对同一经纬度给出同一结果', () => {
    const bbox: [number, number, number, number] = [109.2, 34.3, 109.4, 34.5];
    const scale = 0.37;
    const width = 176, height = 176;
    const lngAt = (c: number) => bbox[0] + ((c + 0.5) / width) * (bbox[2] - bbox[0]);
    const latAt = (r: number) => bbox[3] - ((r + 0.5) / height) * (bbox[3] - bbox[1]);
    const cosCenterLat = Math.cos(((bbox[1] + bbox[3]) / 2) * Math.PI / 180);
    const METERS_PER_DEG_LAT = 110540;
    const METERS_PER_DEG_LNG = 111320;
    for (const [c, r] of [[0, 0], [87, 12], [175, 175], [40, 120]]) {
      const fast = {
        x: (lngAt(c) - bbox[0]) * METERS_PER_DEG_LNG * cosCenterLat * scale,
        z: (bbox[3] - latAt(r)) * METERS_PER_DEG_LAT * scale,
      };
      const ref = geoToScene(latAt(r), lngAt(c), bbox, scale);
      expect(fast.x).toBe(ref.x); // 位相等（同乘法顺序）
      expect(fast.z).toBe(ref.z);
    }
  });
});

describe('B3850b 箭头场内部四段计时（103→83ms 说明主脉最近点不是大头）', () => {
  it('锁5：四段打点齐全，且候选点数透出自证面', () => {
    for (const part of ['flatScan', 'mainLoop', 'backfill', 'instancing']) {
      expect(SRC).toContain(`this.subMark('qiArrows', '${part}',`);
    }
    expect(SRC).toContain('this.layerCounters.qiArrowVeinCandidates = veinCandidatesChecked;');
  });
});

describe('B3850c 平坦度缓存 + 落位 Y 走同公式快路径', () => {
  it('锁6：平坦度扫描按 DEM 内容键缓存（纯函数，不重复扫）', () => {
    expect(SRC).toContain('const demKeyForFlat = demContentKey(dem);');
    expect(SRC).toContain('this.flatRatioCache = { key: demKeyForFlat, stepEff };');
    expect(SRC).toContain('private flatRatioCache: { key: string; stepEff: number } | null = null;');
  });

  it('锁7：落位 Y 不再逐箭头走 sceneToGeo（与 projectElevationY 同公式换算）', () => {
    const i = SRC.indexOf('for (let gr = 0; gr < rows; gr++) {');
    const j = SRC.indexOf('// ── B1201 后半', i);
    const loop = SRC.slice(i, j);
    expect(loop).not.toContain('this.sampleTerrainY(');
    expect(loop).toContain('sceneYAt(r, c) - qiLiftScene + 1.5');
  });
});
