import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectPatterns } from '../../src/engine/ziwei/ziwei_patterns.ts';

/**
 * B3333 — 贪铃格换锚（A 线语证装机）
 *
 * 语证（《紫微斗数全书》铃星卷一歌曰，docs/gj/txt/ziwei_quanshu_wikisource.txt L357）：
 *  「若与贪狼会，指日立边庭，庙地财官贵，陷地主孤贫，
 *    羊陀若凑合，其刑大不清，孤单并弃祖，残伤带疾人」
 *
 * 既有库内「贪铃格」为无锚点表述（暗中有成/偏财可得/防感情纠纷）且无庙陷分级；
 * 本批换锚为原歌三面（庙地/陷地/羊陀凑合），旧表述降为附注不作判据。
 *
 * 诚实口径：铃星庙旺平陷表语料仅存表头（quanshu L5213 列值残缺），
 * 本格庙陷取**贪狼亮度**为代理判据（贪狼亮度表 authoritative：
 * 子旺/丑庙/寅平/卯利/辰庙/巳陷/午旺/未庙/申平/酉利/戌庙/亥陷）。
 */

const DIZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

function mk(mingZhi: string, opts: { main?: string[]; sha?: string[]; aux?: string[] } = {}) {
  const idx = DIZHI.indexOf(mingZhi);
  const palaces = DIZHI.map((d, i) => ({
    index: i, name: i === idx ? '命宫' : `宫${i}`, dizhi: d,
    mainStars: i === idx ? (opts.main ?? ['贪狼']) : [],
    auxStars: i === idx ? (opts.aux ?? []) : [],
    shaStars: i === idx ? (opts.sha ?? ['铃星']) : [],
    miscStars: [], sihua: [], brightness: '庙',
  }));
  return {
    mingGong: idx, shenGong: idx, wuxingJu: 2, nayin: '', mingGanzhi: `甲${mingZhi}`,
    palaces, sihua: { lu: '', quan: '', ke: '', ji: '' }, daxian: [], score: 0,
    mingzhuStar: '', shenzhuStar: '', yearGanzhi: '甲子', gender: 'male',
  } as never;
}

const pick = (c: never) =>
  (detectPatterns(c, 'male') as {
    name: string; level: string; broken: boolean; description: string;
    interpretation: string; breakReason?: string; source: string;
  }[]).filter((p) => p.name === '贪铃格');

describe('B3333 贪铃格换锚（庙地/陷地/羊陀凑合）', () => {
  it('锁1：子（贪狼旺）+铃星同宫 → superior，庙地财官贵指日立边庭', () => {
    const r = pick(mk('子'));
    expect(r).toHaveLength(1);
    expect(r[0].level).toBe('superior');
    expect(r[0].broken).toBe(false);
    expect(r[0].description).toContain('贪狼居旺');
    expect(r[0].description).toContain('指日立边庭');
    expect(r[0].source).toContain('铃星');
  });

  it('锁2：巳（贪狼陷）+铃星同宫 → middle 且 broken，陷地主孤贫', () => {
    const r = pick(mk('巳'));
    expect(r).toHaveLength(1);
    expect(r[0].level).toBe('middle');
    expect(r[0].broken).toBe(true);
    expect(r[0].description).toContain('陷地主孤贫');
    expect(r[0].breakReason ?? '').toContain('陷地');
  });

  it('锁3：寅（贪狼平）+铃星 → middle 未破格（平得之地）', () => {
    const r = pick(mk('寅'));
    expect(r).toHaveLength(1);
    expect(r[0].level).toBe('middle');
    expect(r[0].broken).toBe(false);
    expect(r[0].description).toContain('平得之地');
  });

  it('锁4：擎羊凑合 → 追加「其刑大不清，孤单并弃祖、残伤带疾」', () => {
    const r = pick(mk('子', { sha: ['铃星', '擎羊'] }));
    expect(r).toHaveLength(1);
    expect(r[0].description).toContain('擎羊');
    expect(r[0].description).toContain('其刑大不清');
    expect(r[0].description).toContain('孤单并弃祖');
  });

  it('锁5：负例——铃星不在命宫 / 天狼不同宫均不成格', () => {
    expect(pick(mk('子', { sha: [] }))).toHaveLength(0);
    expect(pick(mk('子', { main: ['武曲'], sha: ['铃星'] }))).toHaveLength(0);
  });

  it('锁6：语料锚——歌曰五句在位且旧无锚表述已降为附注', () => {
    const corpus = readFileSync(join(__dirname, '../../docs/gj/txt/ziwei_quanshu_wikisource.txt'), 'utf-8');
    expect(corpus).toContain('若与贪狼会，指日立边庭，庙地财官贵，陷地主孤贫');
    expect(corpus).toContain('羊陀若凑合，其刑大不清');
    expect(corpus).toContain('孤单并弃祖，残伤带疾人');
    const r = pick(mk('子'));
    expect(r[0].interpretation).toContain('暗中有成');
    expect(r[0].interpretation).toContain('无逐字锚点');
    expect(r[0].interpretation).toContain('代理判据');
  });

  it('锁7：真盘锚——1950-08-01 辰时（8）命宫贪狼居陷+铃星同宫 → broken', () => {
    const GANS = '甲乙丙丁戊己庚辛壬癸';
    const ZHI = '子丑寅卯辰巳午未申酉戌亥';
    const y = 1950, m = 8, d = 1, hour = 8;
    const ld = solarToLunarAccurate(new Date(y, m - 1, d));
    const chart = calculateZiweiChart({
      lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
      hour, yearGan: GANS[(y - 4) % 10], yearZhi: ZHI[ld.year % 12], gender: 'male',
    }) as ZiweiChart;
    const r = (detectPatterns(chart, 'male') as { name: string; broken: boolean; description: string }[])
      .filter((p) => p.name === '贪铃格');
    expect(r).toHaveLength(1);
    expect(r[0].broken).toBe(true);
    expect(r[0].description).toContain('陷地主孤贫');
  });
});
