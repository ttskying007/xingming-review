/**
 * B2011 锁：明通赋·格局十五篇批——5 判据实装（化格真假/贪合忘官/四偏格/拱贵拱禄/官印暗合）
 * 判据教训：①化格合字须独一且邻干（月/时）——众不能胜乃污合不化、隔位不合；②拱禄判用注例命例（癸卯庚申戊辰戊午拱巳禄）；③填实破（辛丑辛丑甲寅甲子柱有丑）正确不触发。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessMingTongGeJu15 } from '../../src/engine/bazi/bazi_mingtong_geju15.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2011 明通赋格局十五篇批锁', () => {
  it('0.1 语证：格局十五篇引语逐字在语料', () => {
    expect(corpus).toContain('化之真者名公巨卿化之假者孤儿异姓');
    expect(corpus).toContain('如丁日见二三壬字丁独壬众一人不能胜众');
    expect(corpus).toContain('甲曲直丙炎上官高尅妻而不富戊从革庚润下职重嗣少而自贫');
    expect(corpus).toContain('拱贵拱禄为将相忌刑冲填实之凶');
    expect(corpus).toContain('官印暗合天地其贵可知');
  });
  it('0.2 台账 B2011 条目已登记', () => {
    expect(ledger).toContain('B2011（五百六十六');
  });
  it('1.1 化格真假：甲己合+土库→真 / 丙辛合+卯败地→假', () => {
    const rTrue = assessMingTongGeJu15(
      [
        { gan: '甲', zhi: '戌' },
        { gan: '己', zhi: '未' },
        { gan: '甲', zhi: '戌' },
        { gan: '甲', zhi: '戌' },
      ],
      '甲', '戌',
    );
    expect(rTrue.hits.find((h) => h.rank === '化格真')).toBeDefined();
    const rFalse = assessMingTongGeJu15(
      [
        { gan: '丙', zhi: '寅' },
        { gan: '辛', zhi: '卯' },
        { gan: '丙', zhi: '寅' },
        { gan: '丙', zhi: '寅' },
      ],
      '丙', '寅',
    );
    expect(rFalse.hits.find((h) => h.rank === '化格假')).toBeDefined();
  });
  it('1.2 贪合忘官：丁日壬≥2（污合不化——不得同时判化格）', () => {
    const r = assessMingTongGeJu15(
      [
        { gan: '壬', zhi: '子' },
        { gan: '壬', zhi: '寅' },
        { gan: '丁', zhi: '丑' },
        { gan: '庚', zhi: '子' },
      ],
      '丁', '寅',
    );
    expect(r.hits.find((h) => h.rank === '贪合忘官')).toBeDefined();
    expect(r.hits.find((h) => h.rank === '化格真' || h.rank === '化格假')).toBeUndefined();
  });
  it('1.3 四偏格：庚日申子辰全→润下', () => {
    const r = assessMingTongGeJu15(
      [
        { gan: '戊', zhi: '申' },
        { gan: '甲', zhi: '子' },
        { gan: '庚', zhi: '辰' },
        { gan: '戊', zhi: '寅' },
      ],
      '庚', '子',
    );
    expect(r.hits.find((h) => h.rank === '四偏格·润下')).toBeDefined();
  });
  it('1.4 拱禄：注例戊辰戊午夹巳+填实破对照', () => {
    // 注例命例：癸卯庚申戊辰戊午拱巳禄（戊禄在巳，辰午夹巳，柱无巳）
    const r = assessMingTongGeJu15(
      [
        { gan: '癸', zhi: '卯' },
        { gan: '庚', zhi: '申' },
        { gan: '戊', zhi: '辰' },
        { gan: '戊', zhi: '午' },
      ],
      '戊', '午',
    );
    expect(r.hits.find((h) => h.rank === '拱禄')).toBeDefined();
    // 填实破：辛丑辛丑甲寅甲子——日寅时子夹丑，丑在柱（填实）→不触发
    const r2 = assessMingTongGeJu15(
      [
        { gan: '辛', zhi: '丑' },
        { gan: '辛', zhi: '丑' },
        { gan: '甲', zhi: '寅' },
        { gan: '甲', zhi: '子' },
      ],
      '甲', '子',
    );
    expect(r2.hits.find((h) => h.rank === '拱禄' || h.rank === '拱贵')).toBeUndefined();
  });
  it('1.5 官印暗合：甲日辛丙透→护官', () => {
    const r = assessMingTongGeJu15(
      [
        { gan: '丙', zhi: '寅' },
        { gan: '辛', zhi: '未' },
        { gan: '甲', zhi: '戌' },
        { gan: '甲', zhi: '戌' },
      ],
      '甲', '戌',
    );
    expect(r.hits.find((h) => h.rank === '官印暗合·护官')).toBeDefined();
  });
  it('1.6 summary 5 条+接线', () => {
    const r = assessMingTongGeJu15(
      [
        { gan: '甲', zhi: '戌' },
        { gan: '己', zhi: '未' },
        { gan: '甲', zhi: '戌' },
        { gan: '甲', zhi: '戌' },
      ],
      '甲', '戌',
    );
    expect(r.summary!.split('/').length).toBe(5);
    expect(reportSrc).toContain('assessMingTongGeJu15');
    expect(reportSrc).toContain('【三命通会·明通赋·格局十五篇·');
  });
});
