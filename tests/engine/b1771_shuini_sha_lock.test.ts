/**
 * B1771 水溺煞锁：丙子/癸未/癸丑 日+咸池或羊刃；死亡断语红线不输出；接线锁。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { assessShuiniSha } from '../../src/engine/bazi/bazi_shuini_sha.ts';

describe('B1771 水溺煞', () => {
  it('锚例：丙子日带咸池（年支申→咸池酉，见酉柱）；癸未日带羊刃（丙刃午，见午柱）', () => {
    const r1 = assessShuiniSha('丙子', [
      { gan: '戊', zhi: '申' }, { gan: '丁', zhi: '酉' }, { gan: '丙', zhi: '子' }, { gan: '甲', zhi: '午' },
    ]);
    expect(r1.hit).toBe(true);
    expect(r1.detail).toContain('咸池');
    const r2 = assessShuiniSha('癸未', [
      { gan: '甲', zhi: '子' }, { gan: '丙', zhi: '寅' }, { gan: '癸', zhi: '未' }, { gan: '丙', zhi: '午' },
    ]);
    expect(r2.hit).toBe(true);
    expect(r2.detail).toContain('羊刃');
  });

  it('负例：非三日柱不中；三日柱无咸池羊刃不中', () => {
    expect(assessShuiniSha('甲子', []).hit).toBe(false);
    expect(assessShuiniSha('癸丑', [
      { gan: '乙', zhi: '亥' }, { gan: '丁', zhi: '卯' }, { gan: '癸', zhi: '丑' }, { gan: '辛', zhi: '巳' },
    ]).hit).toBe(false);
  });

  it('红线锁：死亡断语不输出', () => {
    const r = assessShuiniSha('丙子', [
      { gan: '戊', zhi: '申' }, { gan: '丁', zhi: '酉' }, { gan: '丙', zhi: '子' }, { gan: '甲', zhi: '午' },
    ]);
    expect(r.detail).not.toMatch(/一死|悬梁|溺水|决不可免/);
    expect(r.detail).toContain('红线不输出');
  });

  it('接线锁', () => {
    const rep = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(rep).toContain('assessShuiniSha(chart.day.gan + chart.day.zhi, maPillars)');
  });
});
