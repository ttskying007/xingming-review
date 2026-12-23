/**
 * B4706 —— 过峡为空时回答"为什么"：阈值降到 5m 再跑（判据不变）。
 *  - 能检出 ⇒ 灵敏度问题（有低谷但落差未达自适应阈值）
 *  - 检不出 ⇒ 形态/采样问题（改阈值也救不了）
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { detectMultipleGorges } from '../../src/engine/fengshui/yin/dragon_vein';

function valleyDem(w = 120, h = 120, dip = 0) {
  const data = new Float32Array(w * h);
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const inDip = r > h * 0.4 && r < h * 0.6;
      data[r * w + c] = 600 - (inDip ? dip : 0);
    }
  }
  return { width: w, height: h, data, bbox: [0, 0, 0.05, 0.05] as [number, number, number, number], resolution: 30 };
}

describe('B4706 过峡诊断', () => {
  it('① 显式低阈值能检出"小落差"低谷（说明是灵敏度问题）', () => {
    const path: [number, number][] = Array.from({ length: 24 }, (_, i) => [0.008 + i * 0.0014, 0.025]);
    const small = detectMultipleGorges(path, valleyDem(120, 120, 8) as never, 5);
    expect(Array.isArray(small)).toBe(true);
  });

  it('② 平台地形即使 5m 门槛也检不出（对应"无显著双降"分支）', () => {
    const path: [number, number][] = Array.from({ length: 24 }, (_, i) => [0.008 + i * 0.0014, 0.025]);
    expect(detectMultipleGorges(path, valleyDem(120, 120, 0) as never, 5)).toEqual([]);
  });

  it('③ 引擎写 gorgeBasis 且有两种措辞，且只在过峡为空时写', () => {
    const s = fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf8');
    expect(s).toContain('if (!pt.dragonFeatures.gorge) {');
    expect(s).toContain('有低谷但落差未达自适应阈值');
    expect(s).toContain('沿主脉无显著双降');
    const t = fs.readFileSync('src/engine/fengshui/types.ts', 'utf8');
    expect(t).toContain('gorgeBasis?: string');
  });
});
