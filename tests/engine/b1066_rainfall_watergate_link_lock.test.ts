/**
 * B1066 永久测试：雨季水情 × 水口对偶联动（B1025 降雨汇流 → B1063 水口）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { linkRainfallToWatergate } from '../../src/engine/fengshui/yin/rainfall_watergate_link.ts';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain.ts';
import type { WaterFeature } from '../../src/engine/fengshui/types.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf-8');

const dem: DEMGrid = {
  width: 4, height: 4, resolution: 30,
  data: new Float32Array(16).fill(100),
  bbox: [110.0, 30.0, 110.004, 30.004], // [minLng, minLat, maxLng, maxLat]
};
// 水系 [lat,lng]，中点 (30.0025, 110.0025)（格内，避开格线浮点边界）：
//   c=floor(0.0025/0.004*4)=2, r=floor((30.004-30.0025)/0.004*4)=1 → idx=1*4+2=6
const water: WaterFeature = {
  type: 'river',
  path: [[30.0, 110.0], [30.0025, 110.0025], [30.005, 110.005]] as Array<[number, number]>,
};

describe('B1066 雨季水情联动', () => {
  it('主河道级（≥4）⇒ 附「割脚水/缠护水」雨季复核提示', () => {
    const fc = new Uint8Array(16); fc[6] = 5;
    const q = new Float32Array(16); q[6] = 12.34;
    const r = linkRainfallToWatergate([water], fc, q, dem)!;
    expect(r.flowClassAtMouth).toBe(5);
    expect(r.peakFlowM3sAtMouth).toBe(12.3);
    expect(r.caveat).toContain('割脚水');
    expect(r.caveat).toContain('非实测');
  });

  it('低汇流级 ⇒ caveat=null；缺输入 ⇒ null；确定性', () => {
    const fc = new Uint8Array(16); fc[6] = 2;
    const q = new Float32Array(16); q[6] = 1.0;
    expect(linkRainfallToWatergate([water], fc, q, dem)!.caveat).toBeNull();
    expect(linkRainfallToWatergate(undefined, fc, q, dem)).toBeNull();
    expect(linkRainfallToWatergate([water], undefined, q, dem)).toBeNull();
    // 水系中点在 DEM 外
    const far: WaterFeature = { type: 'river', path: [[31.0, 111.0], [31.1, 111.1], [31.2, 111.2]] as Array<[number, number]> };
    expect(linkRainfallToWatergate([far], fc, q, dem)).toBeNull();
    const a = JSON.stringify(linkRainfallToWatergate([water], fc, q, dem));
    expect(a).toBe(JSON.stringify(linkRainfallToWatergate([water], fc, q, dem)));
  });

  it('红线锁：advisory-only、无评分/随机、简化模型诚实标注', () => {
    const src = read('src/engine/fengshui/yin/rainfall_watergate_link.ts');
    expect(src).not.toMatch(/\bscore\b|\bweights\b|Math\.random|Date\.now/);
    expect(src).toContain('非实测');
    expect(src).toContain('advisory-only');
  });
});
