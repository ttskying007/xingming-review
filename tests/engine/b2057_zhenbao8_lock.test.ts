/**
 * B2057 锁：真宝赋批八——5 判据实装（煞刃长生/刼带印资官/财生煞助印/煞刃两露/正官归禄）
 * 判据教训：①SHA_CHANGSHENG 键=煞干自身长生（庚→巳/辛→子——原文甲用庚煞柱有巳、乙用辛煞柱有子），首版误把键写成日干已修正；②煞刃长生与煞刃两露可共振（刃支+煞长生支+财透共存合法）；③正官归禄例须支见官干禄位（辛官→酉）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessZhenbao8 } from '../../src/engine/bazi/bazi_zhenbao_8.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2057 真宝赋批八锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('三公之任在乎煞刃司权各遇长生更得财资极贵');
    expect(corpus).toContain('司要枢总戎政因刼带印以资官');
    expect(corpus).toContain('伸枉抑理寃愆为财生煞而助印');
    expect(corpus).toContain('进直言趋金阙因煞刃两露于天干');
    expect(corpus).toContain('居翰苑而掌丝纶为正官归禄于四柱');
  });
  it('0.2 台账 B2057 条目已登记', () => {
    expect(ledger).toContain('B2057（六百一十二');
  });
  it('1.1 煞刃长生（煞透+煞干长生支+刃支+财透）', () => {
    const r1b = assessZhenbao8(
      [
        { gan: '庚', zhi: '子' },
        { gan: '戊', zhi: '巳' },
        { gan: '甲', zhi: '戌' },
        { gan: '丁', zhi: '卯' },
      ],
      '甲', '巳',
    );
    expect(r1b.hits.find((h) => h.rank === '煞刃长生')).toBeDefined();
    // 反例：无煞长生支（支无巳）→ 只两露不长生
    const r1 = assessZhenbao8(
      [
        { gan: '庚', zhi: '子' },
        { gan: '丁', zhi: '卯' },
        { gan: '甲', zhi: '戌' },
        { gan: '戊', zhi: '辰' },
      ],
      '甲', '卯',
    );
    expect(r1.hits.find((h) => h.rank === '煞刃长生')).toBeUndefined();
  });
  it('1.2 刼带印资官（正官透+劫财干或刃支）', () => {
    const r2 = assessZhenbao8(
      [
        { gan: '辛', zhi: '子' },
        { gan: '乙', zhi: '丑' },
        { gan: '甲', zhi: '辰' },
        { gan: '丁', zhi: '卯' },
      ],
      '甲', '丑',
    );
    expect(r2.hits.find((h) => h.rank === '刼带印资官')).toBeDefined();
  });
  it('1.3 财生煞助印（煞≥2+财透+印透）', () => {
    const r3 = assessZhenbao8(
      [
        { gan: '庚', zhi: '申' },
        { gan: '戊', zhi: '辰' },
        { gan: '甲', zhi: '戌' },
        { gan: '壬', zhi: '酉' },
      ],
      '甲', '辰',
    );
    expect(r3.hits.find((h) => h.rank === '财生煞助印')).toBeDefined();
  });
  it('1.4 煞刃两露（煞透+刃支岁月时）', () => {
    const r4 = assessZhenbao8(
      [
        { gan: '庚', zhi: '子' },
        { gan: '丁', zhi: '卯' },
        { gan: '甲', zhi: '戌' },
        { gan: '己', zhi: '巳' },
      ],
      '甲', '卯',
    );
    expect(r4.hits.find((h) => h.rank === '煞刃两露')).toBeDefined();
  });
  it('1.5 正官归禄（官透+官干禄支现）', () => {
    const r5 = assessZhenbao8(
      [
        { gan: '辛', zhi: '子' },
        { gan: '丁', zhi: '丑' },
        { gan: '甲', zhi: '酉' },
        { gan: '戊', zhi: '辰' },
      ],
      '甲', '丑',
    );
    expect(r5.hits.find((h) => h.rank === '正官归禄')).toBeDefined();
    const r5b = assessZhenbao8(
      [
        { gan: '辛', zhi: '子' },
        { gan: '丁', zhi: '丑' },
        { gan: '甲', zhi: '辰' },
        { gan: '戊', zhi: '辰' },
      ],
      '甲', '丑',
    );
    expect(r5b.hits.find((h) => h.rank === '正官归禄')).toBeUndefined();
  });
  it('1.6 summary 措辞+接线（真宝赋前缀续用）', () => {
    const r = assessZhenbao8(
      [
        { gan: '辛', zhi: '子' },
        { gan: '丁', zhi: '丑' },
        { gan: '甲', zhi: '酉' },
        { gan: '戊', zhi: '辰' },
      ],
      '甲', '丑',
    );
    expect(r.summary).toContain('真宝赋批八');
    expect(reportSrc).toContain('assessZhenbao8');
    expect(reportSrc).toContain('B2057 真宝赋批八');
  });
});
