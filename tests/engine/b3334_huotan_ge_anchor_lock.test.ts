import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectPatterns } from '../../src/engine/ziwei/ziwei_patterns.ts';

/**
 * B3334 — 火贪格换锚（A 线语证装机）
 *
 * 语证：
 *  - 《紫微斗数全书》火星卷一歌曰（wikisource L350-351）：
 *    「若得贪狼会，旺地贵无伦，封侯居上将，勋业着边庭，三方无杀破，中年后始兴」
 *  - 《骨髓赋》zw_gsf_017「贪狼火星居庙旺，名镇诸邦」
 *
 * 既有库内「火贪格」为无锚点旧述（主爆发横财、暴起暴落），且与定贵局「贪火相逢」
 * （庙旺限）未分层；本批换锚为歌曰全段（旺地贵 / 三方无杀破晚成），旧述降为异系附注。
 *
 * 诚实口径：火星庙旺平陷表语料仅存表头（quanshu L5176 列值残缺）→ 庙陷取贪狼亮度代理。
 * 贪狼亮度（BRIGHTNESS_TABLE）：子旺/丑庙/寅平/卯利/辰庙/巳陷/午旺/未庙/申平/酉利/戌庙/亥陷。
 */

const DIZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

function mk(mingZhi: string, opts: { main?: string[]; sha?: string[]; other?: Record<string, string[]> } = {}) {
  const idx = DIZHI.indexOf(mingZhi);
  const palaces = DIZHI.map((d, i) => ({
    index: i, name: i === idx ? '命宫' : `宫${i}`, dizhi: d,
    mainStars: i === idx ? (opts.main ?? ['贪狼']) : (opts.other?.[d] ?? []),
    auxStars: [],
    shaStars: i === idx ? (opts.sha ?? ['火星']) : [],
    miscStars: [], sihua: [], brightness: '庙',
  }));
  // 三方杀破注入（以其他宫 shaStars 形式）
  for (const [d, stars] of Object.entries(opts.other ?? {})) {
    const i = DIZHI.indexOf(d);
    if (i >= 0 && i !== idx) (palaces[i] as { shaStars: string[] }).shaStars = stars;
  }
  return {
    mingGong: idx, shenGong: idx, wuxingJu: 2, nayin: '', mingGanzhi: `甲${mingZhi}`,
    palaces, sihua: { lu: '', quan: '', ke: '', ji: '' }, daxian: [], score: 0,
    mingzhuStar: '', shenzhuStar: '', yearGanzhi: '甲子', gender: 'male',
  } as never;
}

const pick = (c: never) =>
  (detectPatterns(c, 'male') as {
    name: string; level: string; broken: boolean; description: string; interpretation: string; source: string;
  }[]).filter((p) => p.name === '火贪格');

describe('B3334 火贪格换锚（旺地贵 / 三方无杀破晚成）', () => {
  it('锁1：子（贪狼旺）+火星同宫且三方无杀破 → superior，旺地贵无伦+中年后始兴', () => {
    const r = pick(mk('子'));
    expect(r).toHaveLength(1);
    expect(r[0].level).toBe('superior');
    expect(r[0].broken).toBe(false);
    expect(r[0].description).toContain('贪狼居旺');
    expect(r[0].description).toContain('旺地贵无伦');
    expect(r[0].description).toContain('封侯居上将');
    expect(r[0].description).toContain('中年后始兴');
    expect(r[0].source).toContain('火星');
  });

  it('锁2：三方（三合宫）见擎羊 → 不再判「三方无杀破」，改晚成受挠', () => {
    // 命宫子：三合=辰(4)、申(8)；对宫=午(6)
    const r = pick(mk('子', { other: { 辰: ['擎羊'] } }));
    expect(r).toHaveLength(1);
    expect(r[0].description).toContain('三方见擎羊');
    expect(r[0].description).not.toContain('中年后始兴');
  });

  it('锁3：对宫见地劫亦计入三方杀破', () => {
    const r = pick(mk('子', { other: { 午: ['地劫'] } }));
    expect(r[0].description).toContain('地劫');
    expect(r[0].description).not.toContain('中年后始兴');
  });

  it('锁4：平宫（贪狼平）不判 superior、不破格', () => {
    const r = pick(mk('寅'));
    expect(r).toHaveLength(1);
    expect(r[0].level).toBe('middle');
    expect(r[0].broken).toBe(false);
    expect(r[0].description).toContain('贵气待运而发');
  });

  it('锁5：陷宫（贪狼陷）→ middle 且诚实注「不硬判破格」', () => {
    const r = pick(mk('巳'));
    expect(r).toHaveLength(1);
    expect(r[0].level).toBe('middle');
    expect(r[0].broken).toBe(false);
    expect(r[0].description).toContain('陷地贵气减等');
  });

  it('锁6：负例——火星不在命宫 / 贪狼不同宫均不成格', () => {
    expect(pick(mk('子', { sha: [] }))).toHaveLength(0);
    expect(pick(mk('子', { main: ['武曲'], sha: ['火星'] }))).toHaveLength(0);
  });

  it('锁7：语料锚 + 旧述降为附注 + 与贪火相逢分层说明', () => {
    const corpus = readFileSync(join(__dirname, '../../docs/gj/txt/ziwei_quanshu_wikisource.txt'), 'utf-8');
    expect(corpus).toContain('若得贪狼会，旺地贵无伦，封侯居上将，勋业着边庭');
    expect(corpus).toContain('三方无杀破，中年后始兴');
    const r = pick(mk('子'));
    expect(r[0].interpretation).toContain('名镇诸邦');
    expect(r[0].interpretation).toContain('爆发横财');
    expect(r[0].interpretation).toContain('保留为附注不作判据');
    expect(r[0].interpretation).toContain('贪火相逢');
    expect(r[0].interpretation).toContain('代理判据');
  });

  it('锁8：真盘锚——1975-03-28 寅时（h=3）命中火贪格且为旺地贵格', () => {
    const GANS = '甲乙丙丁戊己庚辛壬癸';
    const ZHI = '子丑寅卯辰巳午未申酉戌亥';
    const y = 1975, m = 3, d = 28, hour = 3;
    const ld = solarToLunarAccurate(new Date(y, m - 1, d));
    const chart = calculateZiweiChart({
      lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
      hour, yearGan: GANS[(y - 4) % 10], yearZhi: ZHI[ld.year % 12], gender: 'male',
    }) as ZiweiChart;
    const r = (detectPatterns(chart, 'male') as { name: string; description: string; level: string }[])
      .filter((p) => p.name === '火贪格');
    expect(r.length).toBeGreaterThan(0);
    expect(r[0].description).toContain('命宫贪狼与火星同宫');
    expect(r[0].description).toContain('旺地贵无伦');
    expect(r[0].level).toBe('superior');
  });
});
