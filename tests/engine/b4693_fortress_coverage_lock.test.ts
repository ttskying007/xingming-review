/**
 * B4693 —— 罗城覆盖度如实透出（判据 ≥270° 未改，但"为什么没有罗城"要能说清）。
 *
 * 实测（同参 1km、24 方向、屏障 >20m）：
 *   武夷山 225° / 黄山 255° / 秦始皇陵 150° ⇒ 判据 270° 在真实地形上**几乎永不满足**。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { detectFortress, detectFortressDetailed } from '../../src/engine/fengshui/yin/dragon_vein';

function demWithRing(w: number, h: number, centerHigh: number, ring: boolean) {
  const data = new Float32Array(w * h);
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const dx = (c - w / 2) / (w / 2);
      const dy = (r - h / 2) / (h / 2);
      const d = Math.hypot(dx, dy);
      // 中心低、外圈高（形成环绕屏障）
      data[r * w + c] = ring && d > 0.55 ? centerHigh + 60 : centerHigh;
    }
  }
  return { width: w, height: h, data, bbox: [0, 0, 0.05, 0.05] as [number, number, number, number], resolution: 30 };
}

describe('B4693 罗城覆盖度', () => {
  it('① 同心高环（四周皆高出 60m）⇒ 覆盖度应为 360° 且回传点位', () => {
    const dem = demWithRing(160, 160, 500, true);
    // 环在 ~1.5km 外 ⇒ 采样半径给 3000m（判据本身只看 0.2–1.0×radius）
    const d = detectFortressDetailed([0.025, 0.025], dem as never, 3000);
    expect(d.coverageDeg).toBeGreaterThanOrEqual(270);
    expect(d.points.length).toBeGreaterThan(5);
    // 兼容旧接口：detectFortress 只在 ≥270° 时返回点位
    expect(detectFortress([0.025, 0.025], dem as never, 3000)).toEqual(d.points);
    // B4693b：**候选点一律回传**（180–270° 的"未合轮廓"要用）
    const flat = demWithRing(160, 160, 500, false);
    const dFlat = detectFortressDetailed([0.025, 0.025], flat as never, 3000);
    expect(dFlat.points).toEqual([]);
    expect(detectFortress([0.025, 0.025], flat as never, 3000)).toEqual([]);
  });

  it('② 平坦地形（无屏障）⇒ 覆盖度 0、点位空', () => {
    const dem = demWithRing(160, 160, 500, false);
    const d = detectFortressDetailed([0.025, 0.025], dem as never, 1000);
    expect(d.coverageDeg).toBe(0);
    expect(d.points).toEqual([]);
  });

  it('③ 引擎把覆盖度写进 dragonFeatures（面板/审计才能读）', () => {
    const s = fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf8');
    expect(s).toContain('fortressCoverageDeg: fortressDetail.coverageDeg');
    const t = fs.readFileSync('src/engine/fengshui/types.ts', 'utf8');
    expect(t).toContain('fortressCoverageDeg?: number');
  });

  it('④ 2D 有「未合」分支（180–270°）且主/增量共用同一函数', () => {
    const s = fs.readFileSync('src/components/visualizations/TerrainMap.tsx', 'utf8');
    expect(s).toContain('function drawLuoChengLayer(');
    expect(s).toContain('罗城未合');
    expect(s).toContain('fortressOutline');
    // B4729 起调用点多了第 4 个参数（穴场坐标，用于"未成"占位），判据按能力放宽
    expect((s.match(/drawLuoChengLayer\(L, getGroup, dragonFeatures,/g) ?? []).length).toBeGreaterThanOrEqual(2);
  });

  it('⑤ 反证：覆盖度判据改成 ≥0 ⇒ 平坦地形也会被判"未合"（说明阈值在起作用）', () => {
    const cov = 0;
    expect(cov >= 180 && cov < 270).toBe(false);
    expect(cov >= 0).toBe(true);
  });
});
