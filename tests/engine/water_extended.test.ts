import { describe, it, expect } from 'vitest';
import {
  classifyWaterCity,
  detectJiuquWater,
} from '../../src/engine/fengshui/yin/water_extended';
import type { WaterFeature } from '../../src/engine/fengshui/types';

// ═══════════════════════════════════════════
// 辅助：合成水路（[lat, lng]，尺度 ~0.001° ≈ 百米级）
// ═══════════════════════════════════════════

const BASE: [number, number] = [39.0, 116.0];

/** 相对基准点偏移生成路径点（单位 0.001°） */
function pts(offsets: [number, number][]): [number, number][] {
  return offsets.map(([dlat, dlng]) => [BASE[0] + dlat * 0.001, BASE[1] + dlng * 0.001]);
}

// ═══════════════════════════════════════════
// 五形水城分类
// ═══════════════════════════════════════════

describe('classifyWaterCity 五形水城', () => {
  it('路径过短（<5点）：土城兜底且置信度 0.3', () => {
    const res = classifyWaterCity(pts([[0, 0], [1, 0], [2, 0]]), BASE);
    expect(res.form).toBe('土城');
    expect(res.confidence).toBe(0.3);
    expect(res.bendCount).toBe(0);
  });

  it('直硬无弯的直线水：判为木城（凶）', () => {
    // 正北直流，穴位位于侧方约 4km 处（距离剖面趋平，不构成环抱/直冲）
    const path = pts([[0, 0], [2, 0], [4, 0], [6, 0], [8, 0], [10, 0], [12, 0]]);
    const xue: [number, number] = [39.006, 116.04];
    const res = classifyWaterCity(path, xue);
    expect(res.form).toBe('木城');
    expect(res.tone).toBe('inauspicious');
    expect(res.bendCount).toBe(0);
  });

  it('屈曲多弯（≥2折、折角中等）：判为水城（吉）', () => {
    // 摆动前行：cos(39°) 校正后每次转向约 36.6°（>30° 计折，<60° 不触发火城）
    const path = pts([
      [0, 0], [2, 0.85], [4, 0], [6, 0.85], [8, 0], [10, 0.85], [12, 0],
    ]);
    const xue: [number, number] = [39.006, 116.04];
    const res = classifyWaterCity(path, xue);
    expect(res.form).toBe('水城');
    expect(res.tone).toBe('auspicious');
    expect(res.bendCount).toBeGreaterThanOrEqual(2);
  });
});

// ═══════════════════════════════════════════
// 九曲水检测
// ═══════════════════════════════════════════

describe('detectJiuquWater 九曲水', () => {
  function makeWater(path: [number, number][] | undefined): WaterFeature {
    return { direction: '北', distance: 200, flowType: '来水', path };
  }

  it('无路径或路径过短（<7点）：不判九曲', () => {
    expect(detectJiuquWater(makeWater(undefined)).isJiuqu).toBe(false);
    const short = pts([[0, 0], [1, 1], [2, 0], [3, 1], [4, 0]]);
    const res = detectJiuquWater(makeWater(short));
    expect(res.isJiuqu).toBe(false);
    expect(res.bendCount).toBe(0);
  });

  it('曲折≥3次的之玄水路：判为九曲入堂', () => {
    // 90° 锯齿摆动，间隔满足去噪条件，可计 3+ 折
    const path = pts([
      [0, 0], [1, 1], [2, 0], [3, 1], [4, 0], [5, 1], [6, 0], [7, 1],
    ]);
    const res = detectJiuquWater(makeWater(path));
    expect(res.bendCount).toBeGreaterThanOrEqual(3);
    expect(res.isJiuqu).toBe(true);
    expect(res.description).toContain('九曲');
  });

  it('近直线来水：曲折不足不成九曲之格', () => {
    const path = pts([
      [0, 0], [1, 0.02], [2, 0], [3, 0.02], [4, 0], [5, 0.02], [6, 0], [7, 0.02],
    ]);
    const res = detectJiuquWater(makeWater(path));
    expect(res.isJiuqu).toBe(false);
  });
});
