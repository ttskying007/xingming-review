import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { detectPatterns } from '../../src/engine/ziwei/ziwei_patterns.ts';

/**
 * B3329 — 紫微四格装机（A 线语证）
 *
 * 语证（《紫微斗数全书》）：
 *  - L4950「巨日同宫格，就是巨门太阳在寅宫和在申宫……巨日在寅宫，因太阳即将升起，可以直接食禄，
 *    后有名气；而巨日在申宫太阳在升起之前要做很多准备，同样做事当以先取声名，后食禄。」
 *  - L4273「天梁太阳文昌禄存，阳梁昌禄格，利于学业，但并非都是学习好。」
 *  - L4276「天梁天马，是梁马飘荡格，多走动，并不是凶格，甚至可吉，现代交通便利。」
 *  - L507「日月同宫格，三方要有吉星或四化，格局很高；日月同宫不能十全十美，始终有一星落陷，
 *    同时受煞星影响较大。」L5536「日月同宫会命身，男儿受职至公卿。」
 */

const DIZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

function mk(zhi: string, stars: string[], extra: { sha?: string[]; sihua?: string[] } = {}) {
  const idx = DIZHI.indexOf(zhi);
  const palaces = DIZHI.map((d, i) => ({
    index: i, name: i === idx ? '命宫' : `宫${i}`, dizhi: d,
    mainStars: i === idx ? stars : [],
    auxStars: [], shaStars: i === idx ? (extra.sha ?? []) : [], miscStars: [],
    sihua: i === idx ? (extra.sihua ?? []) : [], brightness: '庙',
  }));
  return {
    mingGong: idx, shenGong: idx, wuxingJu: 2, nayin: '', mingGanzhi: `甲${zhi}`,
    palaces, sihua: { lu: '', quan: '', ke: '', ji: '' }, daxian: [], score: 0,
    mingzhuStar: '', shenzhuStar: '', yearGanzhi: '甲子', gender: 'male',
  } as never;
}

const pick = (c: never, keys: string[]) =>
  (detectPatterns(c, 'male') as { name: string; level: string; broken: boolean; description: string; interpretation: string; breakReason?: string }[])
    .filter((p) => keys.some((k) => p.name.includes(k)));

describe('B3329 紫微四格', () => {
  it('锁1：巨日同宫——寅「先食禄后名」、申「先声名后食禄」', () => {
    const yin = pick(mk('寅', ['巨门', '太阳']), ['巨日']);
    expect(yin).toHaveLength(1);
    expect(yin[0].level).toBe('superior');
    expect(yin[0].description).toContain('先食禄后驰名');

    const shen = pick(mk('申', ['巨门', '太阳']), ['巨日']);
    expect(shen[0].description).toContain('先取声名后食禄');
    // 非寅申不产出
    expect(pick(mk('子', ['巨门', '太阳']), ['巨日'])).toHaveLength(0);
  });

  it('锁2：阳梁昌禄——四星会命成格，并保留「并非都是学习好」的诚实注记', () => {
    const r = pick(mk('子', ['天梁', '太阳', '文昌', '禄存']), ['阳梁']);
    expect(r).toHaveLength(1);
    expect(r[0].level).toBe('superior');
    expect(r[0].interpretation).toContain('并非都是学习好');
    // 缺一星不成格
    expect(pick(mk('子', ['天梁', '太阳', '文昌']), ['阳梁'])).toHaveLength(0);
  });

  it('锁3：梁马飘荡——多走动且明确「并非凶格」', () => {
    const r = pick(mk('子', ['天梁', '天马']), ['梁马']);
    expect(r).toHaveLength(1);
    expect(r[0].level).toBe('middle');
    expect(r[0].description).toContain('并非凶格');
    expect(r[0].broken).toBe(false);
  });

  it('锁4：日月同宫——三方吉星/四化则格局高；否则「不能十全十美」；见煞且无吉则破格', () => {
    const plain = pick(mk('丑', ['太阳', '太阴']), ['日月同宫']);
    expect(plain[0].level).toBe('middle');
    expect(plain[0].description).toContain('不能十全十美');

    const boosted = pick(mk('未', ['太阳', '太阴', '左辅']), ['日月同宫']);
    expect(boosted[0].level).toBe('superior');
    expect(boosted[0].description).toContain('格局很高');

    const bad = pick(mk('丑', ['太阳', '太阴'], { sha: ['擎羊'] }), ['日月同宫']);
    expect(bad[0].broken).toBe(true);
    expect(bad[0].breakReason).toContain('受煞星影响较大');
  });

  it('锁5：语料锚——四句原文在位', () => {
    const corpus = readFileSync(join(__dirname, '../../docs/gj/txt/ziwei_doushu_quanshu.txt'), 'utf-8');
    expect(corpus).toContain('巨日在寅宫，因太阳即将升起，可以直接食禄');
    expect(corpus).toContain('天梁太阳文昌禄存，阳梁昌禄格，利于学业，但并非都是学习好');
    expect(corpus).toContain('天梁天马，是梁马飘荡格，多走动，并不是凶格');
    expect(corpus).toContain('日月同宫不能十全十美，始终有一星落陷');
  });
});
