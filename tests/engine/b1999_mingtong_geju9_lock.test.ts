/**
 * B1999 锁：明通赋·格局九篇批——4 判据实装（背禄喜财/食神怕枭/戊午转印/丙丑转财）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessMingTongGeJu9 } from '../../src/engine/bazi/bazi_mingtong_geju9.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B1999 明通赋格局九篇批锁', () => {
  it('0.1 语证：格局九篇引语逐字在语料', () => {
    expect(corpus).toContain('十干背禄喜见财丰败逢比肩逐马官煞俱有犹如去煞留官印助身强必定收功拜职');
    expect(corpus).toContain('五行食神许乘马盛祸生正印枭神官煞一来误致反贤败德枭神印旺立见破败伤身');
    expect(corpus).toContain('戊日午月勿作刃看时岁火多转为印绶');
    expect(corpus).toContain('丙日丑时非为背禄支干金旺反作赀财');
  });
  it('0.2 台账 B1999 条目已登记', () => {
    expect(ledger).toContain('B1999（五百五十四');
  });
  it('1.1 背禄喜财：甲日午月伤官+戊财透+无比肩（戊辰 庚午 甲子 丁卯）', () => {
    const r = assessMingTongGeJu9(
      [
        { gan: '戊', zhi: '辰' },
        { gan: '庚', zhi: '午' },
        { gan: '甲', zhi: '子' },
        { gan: '丁', zhi: '卯' },
      ],
      '甲', '午',
    );
    expect(r.hits.find((h) => h.rank === '背禄喜财')).toBeDefined();
  });
  it('1.2 食神怕枭：甲日巳月食神+戊财+壬枭（壬申 戊巳 甲子 庚午）', () => {
    const r = assessMingTongGeJu9(
      [
        { gan: '壬', zhi: '申' },
        { gan: '戊', zhi: '巳' },
        { gan: '甲', zhi: '子' },
        { gan: '庚', zhi: '午' },
      ],
      '甲', '巳',
    );
    expect(r.hits.find((h) => h.rank === '食神怕枭')).toBeDefined();
  });
  it('1.3 戊午转印：注列命例（癸亥 戊午 戊午 戊午）', () => {
    const r = assessMingTongGeJu9(
      [
        { gan: '癸', zhi: '亥' },
        { gan: '戊', zhi: '午' },
        { gan: '戊', zhi: '午' },
        { gan: '戊', zhi: '午' },
      ],
      '戊', '午',
    );
    expect(r.hits.find((h) => h.rank === '戊午转印')).toBeDefined();
  });
  it('1.4 丙丑转财：丙日丑月+辛透（辛卯 己丑 丙子 丁酉）', () => {
    const r = assessMingTongGeJu9(
      [
        { gan: '辛', zhi: '卯' },
        { gan: '己', zhi: '丑' },
        { gan: '丙', zhi: '子' },
        { gan: '丁', zhi: '酉' },
      ],
      '丙', '丑',
    );
    expect(r.hits.find((h) => h.rank === '丙丑转财')).toBeDefined();
  });
  it('1.5 summary 4 条+接线', () => {
    const r = assessMingTongGeJu9(
      [
        { gan: '辛', zhi: '卯' },
        { gan: '己', zhi: '丑' },
        { gan: '丙', zhi: '子' },
        { gan: '丁', zhi: '酉' },
      ],
      '丙', '丑',
    );
    expect(r.summary!.split('/').length).toBe(4);
    expect(reportSrc).toContain('assessMingTongGeJu9');
    expect(reportSrc).toContain('【三命通会·明通赋·格局九篇·');
  });
});
