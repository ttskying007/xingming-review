import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { evaluateExistingXue } from '../../src/engine/fengshui/yin/xue_evaluation.ts';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain.ts';

/**
 * B3309 — 评估结论「粗 DEM 置信限制」锁
 *
 * 背景（用户主题「无高精度 DEM/GIS 如何保证准确」，承 B3280/B3281 方法论）：
 * 20km 寻龙档 → 40km bbox / 200 网格 → 实际约 200-230m 分辨率；实机秦始皇陵在该档
 * 给出「不合用 30 分 / 距脉 2442m」。该精度下山脊窄谷不可分辨，**不得把低精度结论
 * 当作单方面否定依据**——故粗分辨率（>60m = 精细档 30m 的 2 倍）时必须显式标注置信限制。
 *
 * 红线：纯标注，不改任何评分/结论分级；阈值可锁、文案含分辨率实数。
 */

const kLng = 111320 * Math.cos(40 * Math.PI / 180);

function makeDem(res: number): DEMGrid {
  const W = 120, H = 120;
  const bbox: [number, number, number, number] = [
    116 - (W / 2) * res / kLng, 40 - (H / 2) * res / 110540,
    116 + (W / 2) * res / kLng, 40 + (H / 2) * res / 110540,
  ];
  const data = new Float32Array(W * H);
  for (let r = 0; r < H; r++) {
    for (let c = 0; c < W; c++) data[r * W + c] = 100 + Math.abs(c - W / 2) * 1.2;
  }
  return { width: W, height: H, data, bbox, resolution: res };
}

describe('B3309 评估粗 DEM 置信限制', () => {
  it('锁1：精细 DEM（10m）→ 非粗、无 caveat', () => {
    const e = evaluateExistingXue({ dem: makeDem(10), coord: [40, 116], facing: 180 });
    expect(e.dataQuality.demResolutionM).toBe(10);
    expect(e.dataQuality.coarse).toBe(false);
    expect(e.dataQuality.caveat).toBeUndefined();
  });

  it('锁2：阈值边界 60m 仍精细 / 61m 转粗', () => {
    expect(evaluateExistingXue({ dem: makeDem(60), coord: [40, 116], facing: 180 }).dataQuality.coarse).toBe(false);
    expect(evaluateExistingXue({ dem: makeDem(61), coord: [40, 116], facing: 180 }).dataQuality.coarse).toBe(true);
  });

  it('锁3：227m（实机寻龙档实测）→ caveat 含实数分辨率与「不宜据此单方面否定」', () => {
    const e = evaluateExistingXue({ dem: makeDem(227), coord: [40, 116], facing: 180 });
    expect(e.dataQuality.coarse).toBe(true);
    expect(e.dataQuality.demResolutionM).toBe(227);
    expect(e.dataQuality.caveat).toContain('227m');
    expect(e.dataQuality.caveat).toContain('精细档 30m');
    expect(e.dataQuality.caveat).toContain('不宜据此单方面否定');
    expect(e.dataQuality.caveat).toContain('缩小寻龙范围');
    expect(e.dataQuality.caveat).toContain('复评');
  });

  it('锁4：纯标注——结论分级/评分计算不读 dataQuality（源码锚）', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/fengshui/yin/xue_evaluation.ts'), 'utf-8');
    expect(src).toContain('const coarseDem = demResolutionM > 60;');
    // dataQuality 只在返回值与 caveat 拼装处出现，不出现在 level/totalScore 计算式
    expect(src).not.toContain('dataQuality.coarse ?');
    expect(src).not.toContain('score +=');
  });

  it('锁5：前端显示出口（评估卡 / 类型同步）', () => {
    const panel = readFileSync(join(__dirname, '../../src/components/panels/yin/YinResultsPanel.tsx'), 'utf-8');
    expect(panel).toContain('existingXueEvaluation.dataQuality?.coarse');
    expect(panel).toContain('existingXueEvaluation.dataQuality.caveat');
    const derived = readFileSync(join(__dirname, '../../src/components/panels/yin/useYinDerived.ts'), 'utf-8');
    expect(derived).toContain('dataQuality?: { demResolutionM: number; coarse: boolean; caveat?: string }');
  });
});
