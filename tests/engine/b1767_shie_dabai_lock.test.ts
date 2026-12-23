/**
 * B1767 十恶大败锁：《三命通会》论十恶大败段——日禄入旬空十日柱（乙丑原文异文采己丑）；
 * 程序自洽校验（GAN_MAP.lu 数组 ∈ 旬空）；豁免域（吉神相扶为吉论）登记不实装；
 * 接线锁 + B1763 建禄缓解勘误回归锚（GAN_MAP.lu 为数组，includes 判禄）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { assessShieDabai, SHIE_DABAI_DAYS } from '../../src/engine/bazi/bazi_shie_dabai.ts';

describe('B1767 十恶大败', () => {
  it('十日柱全中且程序校验通过（禄∈旬空）', () => {
    for (const d of SHIE_DABAI_DAYS) {
      const r = assessShieDabai(d);
      expect(r.hit, d).toBe(true);
      expect(r.verified, d).toBe(true);
      expect(r.detail).toContain('程序校验通过');
    }
  });

  it('负例：乙丑（原文异文，禄卯不在甲子旬空戌亥）不入表；甲子非十日不中', () => {
    expect(SHIE_DABAI_DAYS.has('乙丑')).toBe(false);
    expect(assessShieDabai('甲子').hit).toBe(false);
  });

  it('登记锁：豁免域（吉神相扶）句在 detail；元白经异系不混植', () => {
    const r = assessShieDabai('甲辰');
    expect(r.detail).toContain('吉神相扶');
    expect(r.detail).toContain('异文');
    const src = readFileSync('src/engine/bazi/bazi_shie_dabai.ts', 'utf-8');
    // 元白经年日冲异系不混植：表恰好 10 日柱、无年支条件分支
    expect(SHIE_DABAI_DAYS.size).toBe(10);
    expect(src).not.toMatch(/yearZhi|年支/);
  });

  it('接线锁 + B1763 建禄缓解勘误回归锚（lu 数组 includes 判禄）', () => {
    const rep = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(rep).toContain('assessShieDabai(chart.day.gan + chart.day.zhi)');
    const anjin = readFileSync('src/engine/bazi/bazi_anjin_sha.ts', 'utf-8');
    expect(anjin).toContain('lu[yGan]?.includes(t.zhi)');
    expect(anjin).not.toContain('lu[yGan] === t.zhi');
  });
});
