/**
 * B3744 — 折线按 DEM 网格加密（龙脉/水系"贴合差"的第二个根因：一公里只采一次高程）
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { densifyLatLngPath, densifyPathForDem, demCellSpan } from '../../src/engine/fengshui/yin/path_densify.ts';

const BBOX: [number, number, number, number] = [109.06, 34.20, 109.50, 34.56];
const W = 176;
const H = 176;

describe('B3744 折线加密', () => {
  it('锁1：两点长段按网格加密，端点不变、步长不超限', () => {
    const p: Array<[number, number]> = [[34.20, 109.06], [34.56, 109.50]];
    const out = densifyPathForDem(p, BBOX, W, H);
    expect(out.length).toBeGreaterThan(50);
    expect(out[0]).toEqual(p[0]);
    expect(out[out.length - 1][0]).toBeCloseTo(p[1][0], 12);
    const cell = demCellSpan(BBOX, W, H);
    const stepLimit = Math.min(cell.lat, cell.lng) * 0.5;
    for (let i = 1; i < out.length; i += 1) {
      const d = Math.max(Math.abs(out[i][0] - out[i - 1][0]), Math.abs(out[i][1] - out[i - 1][1]));
      expect(d).toBeLessThanOrEqual(stepLimit + 1e-12);
    }
  });

  it('锁2：短段不虚增点（已够密的折线保持原样）', () => {
    const p: Array<[number, number]> = [[34.3, 109.1], [34.3001, 109.1001]];
    expect(densifyPathForDem(p, BBOX, W, H).length).toBe(2);
  });

  it('锁3：拐点必须保留（否则龙脉会抄近道）', () => {
    const p: Array<[number, number]> = [[34.2, 109.06], [34.4, 109.06], [34.4, 109.4]];
    const out = densifyPathForDem(p, BBOX, W, H);
    const hasCorner = out.some(([lat, lng]) => Math.abs(lat - 34.4) < 1e-9 && Math.abs(lng - 109.06) < 1e-6);
    expect(hasCorner).toBe(true);
  });

  it('锁4：点数上限生效（极端输入不许把几何撑爆）', () => {
    const p: Array<[number, number]> = [[34.2, 109.06], [34.5599, 109.4999]];
    const out = densifyLatLngPath(p, 1e-6, 500);
    // B5657：旧实现会因为"预算重复扣"多出 1 个点（501）；现在上限就是 500
    expect(out.length).toBeLessThanOrEqual(500);
    expect(out[out.length - 1]).toEqual(p[1]);
  });

  it('锁5：引擎里龙脉与水系必须真的走加密（不只新增了个工具函数没人用）', () => {
    const s = fs.readFileSync(path.join(process.cwd(), 'src', 'engine', 'fengshui', 'yin', 'yin_terrain_3d_engine.ts'), 'utf8');
    expect(s).toContain('densifyPathForDem');
    // 至少两处消费：龙脉管 + 水系缎带
    expect((s.match(/densifyPathForDem\(/g) ?? []).length).toBeGreaterThanOrEqual(2);
  });
});
