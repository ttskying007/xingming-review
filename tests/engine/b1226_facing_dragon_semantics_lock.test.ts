/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * B1226 锁①：computePointFacing 龙脉向语义（坐/向 180° 颠倒修复）
 *
 * 典据：龙脉自祖山沿脊向穴行进（入首），脉行进方向即穴之向方（面向明堂/去水）；
 * 穴之后方（龙来方/祖山）为坐山。原实现 bearing+180 把指向山体的坐方误作向方
 * 返回（实证：明长陵天寿山脊东西走向，引擎返回朝北 357°，与 Magli 卫星实测
 * 坐 6°/向 186° 差 171°——见问题发现台账 B1226）。
 * 锚定方式：合成 DEM 北山南原 + 中轴南北行支脉，脉沿中轴自北（祖山）向南
 * （明堂）行进 → 期望向方 ≈ 180°（南）。修复前该场景返回 ≈0°（北），错 180°。
 */
import { describe, it, expect } from 'vitest';
import { computePointFacing } from '../../src/engine/fengshui/yin/point_selection.ts';
import { extractDragonVeins } from '../../src/engine/fengshui/yin/dragon_vein.ts';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain.ts';
import type { DragonVein } from '../../src/engine/fengshui/types.ts';

const W = 80;
const H = 80;
const RES = 20; // 米/格
const BBOX: [number, number, number, number] = [116.0, 40.0, 116.0 + (W * RES) / 111320 / Math.cos(40 * Math.PI / 180), 40.0 + (H * RES) / 110540];

/** 北高南低单坡 + 中轴南北向山脊叠加（祖山在北，明堂在南） */
function makeDem(): DEMGrid {
  const data = new Float32Array(W * H);
  for (let r = 0; r < H; r++) {
    for (let c = 0; c < W; c++) {
      const base = 120 - (r / H) * 40; // 北（r=0）高南低
      const ridge = Math.max(0, 45 - Math.abs(c - W / 2) * 2.2 - Math.abs(r - 8) * 0.9); // 中轴脊自北向南衰减
      data[r * W + c] = base + ridge;
    }
  }
  return { width: W, height: H, data, bbox: BBOX, resolution: RES };
}

/** 人工构造一条自北（祖山）向南（穴/明堂）行进的主脉（lat 降序路径） */
function makeSouthwardVein(): DragonVein[] {
  const path: [number, number][] = [];
  for (let i = 0; i <= 20; i++) {
    path.push([40.0 + ((58 - i) * RES) / 110540, 116.0 + ((W / 2) * RES) / 111320 / Math.cos(40 * Math.PI / 180)]);
  }
  return [{ path, level: 'main', strength: 0.9 }];
}

/** 角差取 0-180 */
function angDiff(a: number, b: number): number {
  const d = Math.abs(((a - b) % 360 + 360) % 360);
  return d > 180 ? 360 - d : d;
}

describe('B1226 computePointFacing 龙脉向语义（坐/向颠倒修复）', () => {
  it('人工南北行主脉：穴点向方≈180°（南，面向明堂），修复前错为≈0°（北）', () => {
    const dem = makeDem();
    const xue: [number, number] = [40.0 + (30 * RES) / 110540, 116.0 + ((W / 2) * RES) / 111320 / Math.cos(40 * Math.PI / 180)];
    const facing = computePointFacing(xue, makeSouthwardVein(), dem);
    expect(angDiff(facing, 180), `向方应≈180°实际${facing}`).toBeLessThanOrEqual(25);
    // 红线：不得返回朝北（坐山方向被误作向方）
    expect(angDiff(facing, 0), `不得朝北（坐向颠倒）实际${facing}`).toBeGreaterThanOrEqual(120);
  });

  it('真实寻龙链路：合成北山南原 DEM + 龙脉走向反方向源生效时向方朝南', () => {
    const dem = makeDem();
    const veins = extractDragonVeins(dem);
    expect(veins.length, '合成地形应寻得龙脉').toBeGreaterThan(0);
    // 穴点置于脊线南延中轴上（山脊南侧过渡带）
    const xue: [number, number] = [40.0 + (32 * RES) / 110540, 116.0 + ((W / 2 + 1) * RES) / 111320 / Math.cos(40 * Math.PI / 180)];
    const facing = computePointFacing(xue, veins, dem);
    // 允许朝山/明堂源接管（其语义同为向方口径），但禁止系统性朝北（坐方泄露）
    expect(angDiff(facing, 0), `向方不得朝北（实际${facing}，坐向颠倒未修复）`).toBeGreaterThanOrEqual(90);
  });
});
