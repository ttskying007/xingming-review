/**
 * B5420 —— 面板「扩展砂」只显示名字，方位/距穴/吉凶/依据全缺
 *
 * 真报告 sand = { name:'插耳', direction:'亥', distance:147, tone:'auspicious', description:'穴星右侧134m..' }
 * 导出 B5392 已有完整砂法表；面板只显示「1 个（插耳）」。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

describe('B5420 阴宅面板扩展砂明细', () => {
  it('① 面板显示 direction/distance/tone/description', () => {
    const src = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');
    expect(src).toContain("s.direction ? `·${s.direction}`");
    expect(src).toContain("typeof s.distance === 'number'");
    expect(src).toContain("s.tone === 'auspicious'");
    expect(src).toContain('extendedSandsData.sands[0]?.description');
  });

  it('② 类型包含 kind/direction/distance/tone/description', () => {
    const src = fs.readFileSync('src/components/panels/yin/useYinDerived.ts', 'utf8');
    expect(src).toContain('kind?: string');
    expect(src).toContain('direction?: string');
    expect(src).toContain('distance?: number');
    expect(src).toContain('tone?: string');
    expect(src).toContain('description?: string');
  });
});
