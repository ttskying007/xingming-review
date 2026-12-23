/**
 * B4707 —— 过峡回退判据：局部极小（与 2D detectGorges 同构），主判据仍是双降。
 * 依据：B4706 实测"降到 5m 门槛双降仍 0 处"⇒ 需要一条能被真实地形满足的判据，并记录来源。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { detectLocalMinimaGorges, detectMultipleGorges } from '../../src/engine/fengshui/yin/dragon_vein';

function vDem(w = 120, h = 120, dip = 0) {
  // 沿经度方向做窄 V（列 22–24 低洼），路径沿经度取点 ⇒ 中间那个点成为严格局部极小
  const data = new Float32Array(w * h);
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
    data[r * w + c] = (c >= 22 && c <= 24 && dip > 0) ? 600 - dip : 600;
  }
  return { width: w, height: h, data, bbox: [0, 0, 0.05, 0.05] as [number, number, number, number], resolution: 30 };
}

describe('B4707 局部极小过峡', () => {
  // 沿经度取点（lng 0.008 起，每步 0.001 ⇒ 约 2.4 列/步）
  const path: [number, number][] = Array.from({ length: 12 }, (_, i) => [0.025, 0.008 + i * 0.001]);

  it('① 8m 低谷 ⇒ 局部极小能检出，而双降判据为 0（说明回退必要）', () => {
    const dem = vDem(120, 120, 8) as never;
    const local = detectLocalMinimaGorges(path, dem, 5);
    expect(local.length).toBeGreaterThan(0);
    expect(detectMultipleGorges(path, dem, 5)).toEqual([]);
  });

  it('② 平台地形 ⇒ 局部极小也为空（不无中生有）', () => {
    expect(detectLocalMinimaGorges(path, vDem(120, 120, 0) as never, 5)).toEqual([]);
  });

  it('③ 引擎：双降优先、局部极小回退，并记录 gorgeSource', () => {
    const s = fs.readFileSync('src/engine/fengshui/yin/dragon_vein.ts', 'utf8');
    expect(s).toContain("vein.gorgeSource = 'double-drop'");
    expect(s).toContain("vein.gorgeSource = localMin.length > 0 ? 'local-minima' : undefined");
    const t = fs.readFileSync('src/engine/fengshui/types.ts', 'utf8');
    expect(t).toContain("gorgeSource?: 'double-drop' | 'local-minima'");
  });
});
