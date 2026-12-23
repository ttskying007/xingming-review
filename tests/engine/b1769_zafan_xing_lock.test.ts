/**
 * B1769 字形杂犯锁：《三命通会》论干支诸字杂犯神煞段——平头/悬针/阙字曲脚/杖刑锋刃/破字
 * ≥3 重为犯；断语句域敏感（僧道/尅妻/眼疾/徒配等）不输出；接线锁。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { assessZafanXing, ZAFAN_GROUPS } from '../../src/engine/bazi/bazi_zafan_xing.ts';

describe('B1769 字形杂犯', () => {
  it('锚例：四甲柱平头 4 重命中；甲辛卯午申重列悬针', () => {
    const r = assessZafanXing([
      { gan: '甲', zhi: '子' }, { gan: '甲', zhi: '戌' }, { gan: '甲', zhi: '申' }, { gan: '甲', zhi: '午' },
    ]);
    expect(r.hit).toBe(true);
    expect(r.counts['平头']).toBe(4);
    expect(r.counts['悬针']).toBeGreaterThanOrEqual(3);
  });

  it('负例：无组达 3 重不中', () => {
    const r = assessZafanXing([
      { gan: '甲', zhi: '子' }, { gan: '丙', zhi: '寅' }, { gan: '戊', zhi: '午' }, { gan: '癸', zhi: '亥' },
    ]);
    expect(r.hit).toBe(false); // 平头甲丙=2、悬针甲午=2、破字癸=1，均<3
  });

  it('红线锁：detail 不含敏感断语句；含登记注记', () => {
    const r = assessZafanXing([
      { gan: '甲', zhi: '戌' }, { gan: '庚', zhi: '戌' }, { gan: '辛', zhi: '卯' }, { gan: '癸', zhi: '未' },
    ]);
    expect(r.detail).not.toMatch(/僧道|尅妻|尅夫|眼疾|阙唇|徒配|刺面|体不全/);
    expect(r.detail).toContain('字形取义');
    expect(r.detail).toContain('敏感不展开');
  });

  it('归类表原文取字锁 + 接线锁', () => {
    expect(ZAFAN_GROUPS['平头']).toContain('辰');
    expect(ZAFAN_GROUPS['阙字曲脚']).toEqual(['乙', '己', '丑', '巳']);
    expect(ZAFAN_GROUPS['破字']).toContain('酉');
    const rep = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(rep).toContain('assessZafanXing(maPillars)');
  });
});
