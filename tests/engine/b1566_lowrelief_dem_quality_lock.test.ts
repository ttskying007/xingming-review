import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { assessDemQuality } from '../../src/engine/fengshui/yin/vein_contract';

/**
 * B1566 锁：assessDemQuality 低山信噪（relief P95-P05）维度。
 * 依据：B1565 全量 41 墓基线审计——层②离群墓（沈阳昭陵 16m/福陵 35m/汉义陵 60m）
 * 全为低山缓丘，山地陵（乾陵 170m/昭陵 277m）零离群于低山组；
 * 旧 assessDemQuality 只有覆盖/噪声/分辨率三维，对低山场景给出满格分（假置信）。
 * 阈值：<60m 扣 0.35 降级；60-100m 扣 0.15 提示；≥100m 不扣。
 */

function makeDem(elev: number[], width = 72, height = 72, resolution = 30) {
  return { width, height, resolution, data: Float32Array.from(elev), bbox: null as unknown };
}

/** 合成山地：0..219m 线性坡（relief≈219m） */
function mountainElev(): number[] {
  const out: number[] = [];
  for (let r = 0; r < 72; r++) for (let c = 0; c < 72; c++) out.push(r * 3 + (c % 2) * 0.5);
  return out;
}

/** 合成低山：0..55m 缓丘（relief≈55m） */
function lowHillElev(): number[] {
  const out: number[] = [];
  for (let r = 0; r < 72; r++) for (let c = 0; c < 72; c++) out.push(r * 0.75 + (c % 2) * 0.2);
  return out;
}

/** 合成缓丘：0..88m（relief≈88m） */
function midHillElev(): number[] {
  const out: number[] = [];
  for (let r = 0; r < 72; r++) for (let c = 0; c < 72; c++) out.push(r * 1.22 + (c % 2) * 0.3);
  return out;
}

describe('b1566 低山信噪 demQuality 维度', () => {
  it('锁1：山地场景（relief≥100m）无 relief 扣分、无低山 warning', () => {
    const w: string[] = [];
    const r = assessDemQuality(makeDem(mountainElev()), false, w);
    expect(r.warnings.some((x) => x.includes('低山'))).toBe(false);
    expect(r.warnings.some((x) => x.includes('缓丘'))).toBe(false);
    expect(r.score).toBe(1);
  });

  it('锁2：低山场景（relief<60m）扣 0.35 + 降级 warning 含「置信降级」', () => {
    const w: string[] = [];
    const r = assessDemQuality(makeDem(lowHillElev()), false, w);
    expect(r.warnings.some((x) => x.includes('低山缓丘场景'))).toBe(true);
    expect(r.warnings.some((x) => x.includes('置信降级'))).toBe(true);
    expect(r.score).toBeLessThanOrEqual(0.65);
  });

  it('锁3：缓丘场景（60≤relief<100m）扣 0.15 + 提示 warning 含「交叉验证」', () => {
    const w: string[] = [];
    const r = assessDemQuality(makeDem(midHillElev()), false, w);
    expect(r.warnings.some((x) => x.includes('缓丘场景'))).toBe(true);
    expect(r.warnings.some((x) => x.includes('交叉验证'))).toBe(true);
    expect(r.score).toBe(0.85);
  });

  it('锁4：真实 DEM 快照复验——沈阳昭陵（relief 16m）触发低山降级，昭陵（277m）不触发', () => {
    const load = (id: string) => {
      const j = JSON.parse(fs.readFileSync(path.resolve(`tests/fixtures/dem_snapshots/dem_${id}.json`), 'utf-8'));
      return makeDem(j.elevations as number[], j.width, j.height, j.resolution);
    };
    const sy = assessDemQuality(load('qingzhaoling_shenyang'), false, []);
    expect(sy.warnings.some((x) => x.includes('低山缓丘场景'))).toBe(true);
    expect(sy.score).toBeLessThanOrEqual(0.65);
    const md = assessDemQuality(load('tangzhaoling'), false, []);
    expect(md.warnings.some((x) => x.includes('低山缓丘场景'))).toBe(false);
    expect(md.warnings.some((x) => x.includes('缓丘场景'))).toBe(false);
  });
});
