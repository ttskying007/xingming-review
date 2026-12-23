/**
 * B1024 永久测试：阴宅水文分析（流向场 / 洼地汇水 / 径流路径）+ D8 单一来源
 *
 * 背景（本轮用户指令）：寻龙 3D 需要「水流向、下雨汇流、高低洼」等物理可解释要素。
 * 本批先落**引擎层**（可测、确定性），供 3D 渲染消费：
 *   · `computeFlowDirectionField` —— D8 流向场（自 B1024 起为**唯一实现**，
 *     `terrain.computeFlowAccumulation` 改为引用之）；
 *   · `detectDepressions` —— 洼地/汇水盆地 + 溢流高程 + 淤积深度；
 *   · `traceFlowPath` —— 沿流向的径流路径（供 3D 动画）。
 *
 * 关键：重构必须**零行为变更** ⇒ 本测试内**内联旧实现**，在多种合成 DEM 上逐值比对。
 */
import { describe, it, expect } from 'vitest';
import {
  computeFlowDirectionField, detectDepressions, traceFlowPath,
  D8_DC, D8_DR, D8_BEARING, D8_NAMES,
} from '../../src/engine/fengshui/yin/hydrology_flow.ts';
import { computeFlowAccumulation, getElevation, type DEMGrid } from '../../src/engine/fengshui/yin/terrain.ts';

/** 构造 DEM（elev 回调；返回 null 表示无效值 NaN） */
function makeDem(
  width: number,
  height: number,
  elev: (c: number, r: number) => number,
  resolution = 30,
): DEMGrid {
  const data = new Float32Array(width * height);
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) data[r * width + c] = elev(c, r);
  }
  return { width, height, data, bbox: [114, 29, 115, 30], resolution };
}

/** 旧实现（重构前 terrain.computeFlowAccumulation 的完整逻辑）——等价性基准 */
function legacyFlowAccumulation(dem: DEMGrid): Float32Array {
  const { width, height, resolution } = dem;
  const acc = new Float32Array(width * height);
  const flowDir = new Int8Array(width * height);
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      const idx = r * width + c;
      const elev = getElevation(dem, c, r);
      let maxDrop = 0;
      let dir = -1;
      let tieCount = 0;
      for (let d = 0; d < 8; d++) {
        const nc = c + D8_DC[d];
        const nr = r + D8_DR[d];
        const ne = getElevation(dem, nc, nr);
        if (isNaN(ne)) continue;
        const dist = d % 2 === 0 ? resolution : resolution * Math.SQRT2;
        const drop = (elev - ne) / dist;
        if (drop > maxDrop) {
          maxDrop = drop;
          dir = d;
          tieCount = 1;
        } else if (drop === maxDrop && drop > 0) {
          tieCount++;
          const hash = ((c * 2654435761 + r * 40503) & 0xffff) / 0xffff;
          if (hash < 1 / tieCount) dir = d;
        }
      }
      flowDir[idx] = dir;
      acc[idx] = 1;
    }
  }
  const indices = Array.from({ length: width * height }, (_, i) => i);
  indices.sort((a, b) => dem.data[b] - dem.data[a]);
  for (const idx of indices) {
    const dir = flowDir[idx];
    if (dir < 0) continue;
    const c = idx % width;
    const r = Math.floor(idx / width);
    const nc = c + D8_DC[dir];
    const nr = r + D8_DR[dir];
    if (nc < 0 || nc >= width || nr < 0 || nr >= height) continue;
    acc[nr * width + nc] += acc[idx];
  }
  return acc;
}

describe('B1024 阴宅水文分析', () => {
  it('D8 常量自洽：方向增量与方位角/名称一一对应', () => {
    expect(D8_DC).toHaveLength(8);
    expect(D8_DR).toHaveLength(8);
    expect(D8_BEARING).toHaveLength(8);
    expect(D8_NAMES).toHaveLength(8);
    // 东=90°、南=180°、西=270°、北=0°
    expect(D8_BEARING[0]).toBe(90);
    expect(D8_BEARING[2]).toBe(180);
    expect(D8_BEARING[4]).toBe(270);
    expect(D8_BEARING[6]).toBe(0);
    expect(D8_NAMES[0]).toBe('东');
  });

  it('等价性：computeFlowAccumulation ≡ 旧实现（5 类合成 DEM 逐值比对）', () => {
    const dems: Array<[string, DEMGrid]> = [
      ['东倾斜面', makeDem(12, 12, (c) => 1000 - c * 10)],
      ['南倾斜面', makeDem(12, 12, (_c, r) => 1000 - r * 10)],
      ['碗状洼地', makeDem(15, 15, (c, r) => 1000 + Math.hypot(c - 7, r - 7) * 5)],
      ['含 NaN 噪声', makeDem(14, 14, (c, r) => ((c * 7 + r * 13) % 11 === 0 ? NaN : 900 + ((c * 31 + r * 17) % 23)))],
      ['完全平坦', makeDem(8, 8, () => 500)],
    ];
    for (const [name, dem] of dems) {
      const got = computeFlowAccumulation(dem);
      const want = legacyFlowAccumulation(dem);
      expect(got.length, name).toBe(want.length);
      let diff = 0;
      for (let i = 0; i < got.length; i++) if (got[i] !== want[i]) diff++;
      expect(diff, `${name} 应有 0 处差异，实为 ${diff}`).toBe(0);
      // 总量守恒（含 NaN 时允许截断，仅在有值格上校验）
      if (name !== '含 NaN 噪声') {
        const total = Array.from(got).reduce((a, b) => a + b, 0);
        expect(total, name).toBeGreaterThanOrEqual(dem.width * dem.height);
      }
    }
  });

  it('流向场：斜面方向正确；碗心为无出流（-1）', () => {
    const slope = makeDem(9, 9, (c) => 1000 - c * 10); // 向东降低 ⇒ 流向 0（东）
    const f = computeFlowDirectionField(slope);
    for (let r = 1; r < 8; r++) {
      for (let c = 1; c < 7; c++) {
        expect(f.dir[r * 9 + c], `(${c},${r}) 应向东流`).toBe(0);
      }
    }
    const bowl = makeDem(11, 11, (c, r) => 1000 + Math.hypot(c - 5, r - 5) * 4);
    const fb = computeFlowDirectionField(bowl);
    expect(fb.dir[5 * 11 + 5], '碗心无出流').toBe(-1);
    expect(fb.drop[5 * 11 + 5]).toBe(0);
  });

  it('洼地检测：碗状 → 1 个盆地且深度符合几何预期；斜面 → 0 个', () => {
    // 斜面（单向外流）应无洼地
    const slope = makeDem(12, 12, (c) => 1000 - c * 8);
    const ds = detectDepressions(slope, { minDepth: 0.1 });
    expect(ds.basins).toHaveLength(0);
    expect(ds.totalAreaKm2).toBe(0);

    // 碗状：边缘 1000，中心低 ⇒ 溢流≈边缘值，深度≈边缘-中心
    const bowl = makeDem(13, 13, (c, r) => 1000 + Math.hypot(c - 6, r - 6) * 6);
    const db = detectDepressions(bowl, { minDepth: 0.1 });
    expect(db.basins.length).toBe(1);
    const b = db.basins[0];
    expect(b.sink.elev).toBeCloseTo(1000, 1);
    expect(b.maxDepth).toBeGreaterThan(20); // 半径≈6 格 × 6m/格 ≈ 36m
    expect(b.spillElev).toBeGreaterThan(b.sink.elev);
    // 所有深度 > 0 且不超过 maxDepth
    for (const cell of b.cells) expect(db.fillDepth[cell]).toBeGreaterThanOrEqual(0);
    // 洼心格深度最大
    const sinkIdx = b.sink.row * 13 + b.sink.col;
    expect(db.fillDepth[sinkIdx]).toBeCloseTo(b.maxDepth, 0);
  });

  it('洼地过滤：minDepth 阈值生效（噪声微洼地被滤除）', () => {
    // 单向斜坡上挖一个 0.3m 深的单格微坑（四邻皆高于它）→ 深度≈0.3m
    // 平坦台地（1000m）中央一格外扩 0.3m 深坑 ⇒ 该格四邻皆高于它（真洼心）
    const pitted = makeDem(9, 9, (c, r) => (c === 4 && r === 4 ? 999.7 : 1000));
    expect(detectDepressions(pitted, { minDepth: 0.1 }).basins.length, '阈值 0.1 应检出').toBe(1);
    expect(detectDepressions(pitted, { minDepth: 0.5 }).basins, '阈值 0.5 应滤除').toHaveLength(0);
  });

  it('径流路径：自坡面格追踪抵边（出流成功）；自洼心追踪即止', () => {
    const slope = makeDem(12, 12, (c) => 1000 - c * 9);
    const t = traceFlowPath(slope, [2, 6]);
    expect(t.cells.length).toBeGreaterThan(3);
    expect(t.reachedEdge).toBe(true);
    expect(t.lengthM).toBeGreaterThan(0);
    expect(t.dropM).toBeGreaterThan(0);
    expect(t.coords).toHaveLength(t.cells.length);
    // 起点高程 ≈ 1000 - 2*9
    expect(t.startElev).toBeCloseTo(982, 0);

    const bowl = makeDem(11, 11, (c, r) => 1000 + Math.hypot(c - 5, r - 5) * 4);
    const tb = traceFlowPath(bowl, [5, 5]);
    expect(tb.cells).toHaveLength(1); // 洼心自身即终点
    expect(tb.reachedEdge).toBe(false);

    // 步数上限：由**内部**格起算、限 2 步 ⇒ 截断标志生效
    const t2 = traceFlowPath(slope, [2, 6], 2);
    expect(t2.truncated).toBe(true);
    expect(t2.reachedEdge).toBe(false);
  });
});
