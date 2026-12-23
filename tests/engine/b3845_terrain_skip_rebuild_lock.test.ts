/**
 * B3845 — `updateTerrain` 在 **DEM 未变** 时不再重建地形
 *
 * 现场（`probe_b3637_yin3d_phases.mjs`）：一次 3D 打开会 `updateTerrain` 两次——
 * `#1 679ms` →（DEM 水系异步到达触发指纹变化）→ `#2 812ms`。
 * 第二次的 `dem` 是**同一个对象**（组件 state 未变），却把地形网格/贴图/卫星 UV/缺块补丁整块重建。
 *
 * 判据：`dem === lastBuiltDem`（引用）且夸张系数未变 ⇒ 保留 `terrain` 层，只重建要素层；
 * 并记 `terrainSkipCount`（自证：0 说明这条路没被走到）。夸张变化 / DEM 变化必须照旧重建。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { demContentKey } from '../../src/engine/fengshui/yin/yin_terrain_3d_engine';
import type { DEMGrid } from '../../src/engine/fengshui/dem_client';

const SRC = fs.readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf8');

function dem(seed = 1, w = 24, h = 24): DEMGrid {
  const data = new Float32Array(w * h);
  for (let i = 0; i < data.length; i++) data[i] = 400 + ((i * 7 + seed) % 11);
  return { width: w, height: h, data, bbox: [109.2, 34.3, 109.4, 34.5], resolution: 30, source: 'test' } as unknown as DEMGrid;
}

describe('B3845 地形未变不重建', () => {
  it('锁1：判定条件 = （DEM 同引用 **或** 内容键相同）且 夸张未变', () => {
    expect(SRC).toContain('const demKey = demContentKey(dem);');
    expect(SRC).toContain("const demUnchanged = dem === prevDem || (demKey !== '' && demKey === this.lastBuiltDemKey);");
    expect(SRC).toContain('const exaggerationChanged = Math.abs(this.config.exaggeration - prevExaggeration) > 1e-6;');
    expect(SRC).toContain('const skipTerrainRebuild = demUnchanged && !exaggerationChanged;');
  });

  it('锁2：跳过时必须保留 terrain 层与 terrainMesh（不能连旧地形一起 dispose）', () => {
    expect(SRC).toContain("if (skipTerrainRebuild && n === 'terrain') continue;");
    expect(SRC).toContain('if (!skipTerrainRebuild) this.terrainMesh = null;');
    // 跳过分支里不能调用 buildTerrain
    const i = SRC.indexOf('if (skipTerrainRebuild) {');
    const j = SRC.indexOf('} else {', i);
    const branch = SRC.slice(i, j);
    expect(branch).not.toContain('this.buildTerrain()');
    expect(branch).toContain('this.terrainSkipCount += 1;');
  });

  it('锁3：DEM 变化或夸张变化仍走完整重建（防"永远跳过"）', () => {
    // B3846：地形构建仍是裸调用，紧跟一行 mark(...)（既有锁按字面量断言，不能包成闭包）
    const i = SRC.indexOf('} else {', SRC.indexOf('if (skipTerrainRebuild) {'));
    // setExaggeration 走 updateTerrain 且带 exaggeration ⇒ exaggerationChanged 为真
    expect(SRC).toContain('this.updateTerrain(this.config.dem, { exaggeration: clamped });');
  });

  it('锁4：自证面透出 terrainSkips（探针可据此判"跳过路径真的走到过"）', () => {
    expect(SRC).toContain('terrainSkips: this.terrainSkipCount, // B3845');
    expect(SRC).toContain('public terrainSkipCount = 0;');
    expect(SRC).toContain('private lastBuiltDem: DEMGrid | null = null;');
  });
});

describe('B3845b DEM 内容键（引用会变，内容可能不变）', () => {
  it('锁5：同一份内容的新对象 → 同一个键（这正是"引用比较失效"的现场）', () => {
    const a = dem(7);
    const b = dem(7); // 新对象、同内容
    expect(a).not.toBe(b);
    expect(demContentKey(a)).toBe(demContentKey(b));
  });

  it('锁6：内容不同 / 尺寸不同 / bbox 不同 → 键必须不同（防"永远跳过"）', () => {
    const base = dem(1);
    const otherSeed = dem(2);
    expect(demContentKey(base)).not.toBe(demContentKey(otherSeed));
    const bigger = dem(1, 32, 32);
    expect(demContentKey(base)).not.toBe(demContentKey(bigger));
    const moved = { ...dem(1), bbox: [110, 35, 110.2, 35.2] } as unknown as DEMGrid;
    expect(demContentKey(base)).not.toBe(demContentKey(moved));
  });

  it('锁7：null/空数据不炸，返回空串（调用方据此不做跳过）', () => {
    expect(demContentKey(null)).toBe('');
    expect(demContentKey(undefined)).toBe('');
    expect(demContentKey({ width: 0, height: 0, data: [], bbox: [0, 0, 0, 0] } as unknown as DEMGrid)).toContain('0x0');
  });
});

describe('B3846 逐图层耗时分解（先量再优化）', () => {
  it('锁8：重建链每一层都有耗时记录，且暴露 buildMs/buildTotalMs', () => {
    // 为什么要逐层：B3845 让地形跳过之后，一次更新仍有 ~809ms —— 必须能说出花在哪个 build*
    const names = [
      'terrain', 'dragonVeins', 'xuePoints', 'fourSymbols', 'water', 'osmWater', 'roads',
      'osmStructures', 'ridgeValley', 'envFeatures', 'hydrology', 'depressions', 'windField',
      'compass', 'compassClassic', 'qiParticles', 'landmarks', 'qiField', 'xueHeatmap',
      'runoffHeatmap', 'qiArrows',
    ];
    const callOf: Record<string, string> = {
      terrain: 'buildTerrain', dragonVeins: 'buildDragonVeins', xuePoints: 'buildXuePoints',
      fourSymbols: 'buildFourSymbols', water: 'buildWater', osmWater: 'buildOSMWater',
      roads: 'buildRoads', osmStructures: 'buildOsmStructures', ridgeValley: 'buildRidgeValley',
      envFeatures: 'buildEnvFeatures', hydrology: 'buildHydrologyFlow', depressions: 'buildDepressions',
      windField: 'buildWindField', compass: 'buildCompass', compassClassic: 'buildCompassClassic',
      qiParticles: 'buildQiParticles', landmarks: 'buildLandmarks', qiField: 'buildQiField',
      xueHeatmap: 'buildXueHeatmapOverlay', runoffHeatmap: 'buildRunoffHeatmapOverlay', qiArrows: 'buildQiArrowField',
    };
    for (const n of names) {
      expect(SRC).toContain(`this.${callOf[n]}()`);
      expect(SRC).toContain(`mark('${n}', tb);`);
    }
    // 每个 `this.buildX();` 的**下一行**必须是 `mark('...', tb);`（否则这层没被计时）
    const i0 = SRC.indexOf('this.buildMs = {};');
    const j0 = SRC.indexOf('// P2-C3：增量更新', i0);
    const lines2 = SRC.slice(i0, j0).split(String.fromCharCode(10)).map((l) => l.trim());
    const unmeasured: string[] = [];
    for (let k = 0; k < lines2.length; k++) {
      if (!/^this\.build[A-Z][A-Za-z]*\(\);/.test(lines2[k])) continue;
      if (!(lines2[k + 1] ?? '').startsWith('mark(')) unmeasured.push(lines2[k]);
    }
    expect(unmeasured).toEqual([]);
    expect(SRC).toContain('buildMs: this.buildMs, // B3846：逐图层耗时（最近一次更新）');
    expect(SRC).toContain('buildTotalMs: Object.values(this.buildMs).reduce((a, b) => a + b, 0),');
  });

  it('锁9：跳过地形时也要有耗时项（terrain 不进 buildMs，但合计要能对上"没算地形"）', () => {
    const i = SRC.indexOf('if (skipTerrainRebuild) {');
    const j = SRC.indexOf('} else {', i); // 只取 if 分支；else 分支里本来就有 buildTerrain
    const branch = SRC.slice(i, j);
    expect(branch).toContain("perfTrace('Yin3D', `updateTerrain #${this.terrainUpdateCount} 地形未变 → 跳过 terrain 重建`)");
    expect(branch).not.toContain('this.buildTerrain()'); // 跳过分支里绝不能建地形
    const k = SRC.indexOf("mark('dragonVeins', tb);", j);
    expect(SRC.slice(j, k)).toContain('this.buildTerrain();'); // else 分支（mark 在调用之后）
    expect(SRC.slice(j, k)).toContain("mark('terrain', tb);");
  });
});

describe('B3847 按层输入签名跳过重建 —— **已回退**（实测从未命中）', () => {
  it('锁10：机制已移除，但 windStreamlineTarget 单一真源保留（B1569 锁改判依赖它）', () => {
    expect(SRC).not.toContain('skipLayer');
    expect(SRC).not.toContain('layerSkipCounts');
    expect(SRC).not.toContain('lastLayerSig');
    expect(SRC).toContain('private windStreamlineTarget(): number {');
    // 回退理由要能被读到（不然下一个人会再写一遍同样的东西）
    const ledger = fs.readFileSync('docs/问题发现台账.md', 'utf8');
    expect(ledger).toContain('layerSkipCounts');
    expect(ledger).toContain('从未命中');
  });
});
