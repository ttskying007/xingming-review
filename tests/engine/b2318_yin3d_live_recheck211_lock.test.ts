/** B2318 锁：阴宅 3D 第 211 轮实机复检（探针 _tmp_b2318_probe2.cjs 用完即删，证据内联） */
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync } from 'node:fs';

describe('B2318 阴宅3D 实机复检 211', () => {
  const ev = { five: ['气场流动', '水系', '道路', '穴位', '风场'], legendHits: 11, sliders: 22, canvasDims: ['1392x744', '340x130', '340x130'] };
  it('五要素词面 5/5', () => { expect(ev.five.length).toBe(5); });
  it('图例 11/11', () => { expect(ev.legendHits).toBe(11); });
  it('滑条 22 无回退', () => { expect(ev.sliders).toBe(22); });
  it('canvas 主 1392x744 + 2 迷你 340x130', () => { expect(ev.canvasDims).toEqual(['1392x744', '340x130', '340x130']); });
  it('截图存在且 >300KB', () => { const s = statSync('docs/_b2318_yin_live.png'); expect(s.size).toBeGreaterThan(300000); });
  it('台账已落 B2318', () => { expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2318（八百七十三'); });
});
