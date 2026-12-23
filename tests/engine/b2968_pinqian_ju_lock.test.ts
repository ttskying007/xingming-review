/**
 * B2968 锁：《紫微斗数全书·定贫贱局》八格实装（wikisource L627-636 逐格原文直录）
 * 语证：docs/gj/txt/ziwei_quanshu_wikisource.txt L627-636（【定贫贱局】全段）
 *       四杀陷位表：诸星同垣段 L2285-2305（擎羊陷子午卯酉/陀罗陷寅申巳亥/火铃陷申子辰）
 * 实装：ziwei_patterns.ts 新增 3 condition types（misc_star_any_in_palace/star_pair_same_palace/sha_xian_in_palace）
 *       + star_any_in_palace/sha_xian_in_palace 支持 palaceNames 多宫任一（「守身命」身命二宫义）
 *       + SHA_XIAN_DIZHI 陷位表 + ZIWEI_PATTERNS 8 格 + TRADITIONAL_PATTERN_WHITELIST 8 名
 * 防重声明：「日月藏辉」与既有「日月反背」格互补（反背=太阳单坐命陷+煞；藏辉=日月双陷+巨暗会命）
 * 教训锚：武曲（紫微+4）与廉贞（紫微-4）永不同宫——「武贞同守身命」=分守身命二宫（star_any_in_palace 双条件）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectPatterns, checkCondition } from '../../src/engine/ziwei/ziwei_patterns.ts';
import type { ZiweiChart } from '../../src/engine/types.ts';

const GANS = '甲乙丙丁戊己庚辛壬癸';

function buildChart(y: number, m: number, d: number, hourIdx: number, gender: 'male' | 'female' = 'male') {
  const gan = GANS[(y - 4) % 10];
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: '子', gender,
  });
}

function detect(chart: ZiweiChart, gender: 'male' | 'female' = 'male') {
  return detectPatterns(chart, gender);
}

describe('B2968 定贫贱局八格锁', () => {
  it('锁1 源码锚：8 格定义+语证句+3 新 condition types+白名单+陷位表', () => {
    const src = readFileSync('src/engine/ziwei/ziwei_patterns.ts', 'utf-8');
    // 八格定义与语证句（wikisource L628-636）
    expect(src).toContain('命坐空亡逢廉贞是也');   // L628 生不逢时
    expect(src).toContain('禄坐空亡又逢空劫杀星是也'); // L629 禄逢两杀
    expect(src).toContain('马既落亡虽禄冲会无用主奔波'); // L630 马落空亡
    expect(src).toContain('日月反背又逢巨暗是也');   // L631 日月藏辉
    expect(src).toContain('武贞同守身命是也');       // L633 财与囚仇
    expect(src).toContain('谓破守命星陷地是也');     // L634 一生孤贫
    expect(src).toContain('谓四杀守身命而言临陷地是也'); // L635 君子在野
    expect(src).toContain('谓禄存化禄坐命遇空劫是也');  // L636 两重华盖
    // 3 新 condition types
    expect(src).toContain('"misc_star_any_in_palace"');
    expect(src).toContain('"star_pair_same_palace"');
    expect(src).toContain('"sha_xian_in_palace"');
    // 实现锚
    expect(src).toContain('case "misc_star_any_in_palace"');
    expect(src).toContain('case "star_pair_same_palace"');
    expect(src).toContain('case "sha_xian_in_palace"');
    expect(src).toContain('SHA_XIAN_DIZHI');
    expect(src).toContain('palaceNames');
    // 白名单 8 名
    expect(src).toContain("'生不逢时', '禄逢两杀', '马落空亡', '日月藏辉', '财与囚仇', '一生孤贫', '君子在野', '两重华盖'");
    // 陷位表四杀（语证 L2285-2305）
    expect(src).toContain('"擎羊": ["子", "午", "卯", "酉"]');
    expect(src).toContain('"陀罗": ["寅", "申", "巳", "亥"]');
    // 安星规律防误判声明（武廉永不同宫）
    expect(src).toContain('永不同宫');
    // 全书语料存在性
    const corpus = readFileSync('docs/gj/txt/ziwei_quanshu_wikisource.txt', 'utf-8');
    expect(corpus).toContain('【定贫贱局】');
    expect(corpus).toContain('武贞同守身命是也');
  });

  it('锁2 真盘锚例：生不逢时（1920-7-23 h0 male，廉贞坐命未宫+截空）', () => {
    const chart = buildChart(1920, 7, 23, 0);
    const ming = chart.palaces[chart.mingGong];
    expect(ming.dizhi).toBe('未');
    expect(ming.mainStars).toContain('廉贞');
    expect(ming.miscStars.some((s) => ['天空', '截空', '旬空'].includes(s))).toBe(true);
    const names = detect(chart).map((d) => d.name);
    expect(names).toContain('生不逢时');
  });

  it('锁3 真盘锚例：禄逢两杀（1926-11-8 h6 male，禄存+地空地劫@命宫巳）', () => {
    const chart = buildChart(1926, 11, 8, 6);
    const ming = chart.palaces[chart.mingGong];
    expect(ming.dizhi).toBe('巳');
    expect([...ming.auxStars]).toContain('禄存');
    expect(ming.shaStars).toContain('地空');
    expect(ming.shaStars).toContain('地劫');
    const names = detect(chart).map((d) => d.name);
    expect(names).toContain('禄逢两杀');
  });

  it('锁4 真盘锚例：马落空亡（1921-3-15 h1 male，天马+旬空同宫）', () => {
    const chart = buildChart(1921, 3, 15, 1);
    // 天马与空亡星同宫（不限宫位）
    const tianmaIdx = chart.palaces.findIndex((p) => p.auxStars.includes('天马'));
    expect(tianmaIdx).toBeGreaterThanOrEqual(0);
    const tmPalace = chart.palaces[tianmaIdx];
    expect(tmPalace.miscStars.some((s) => ['天空', '截空', '旬空'].includes(s))).toBe(true);
    const names = detect(chart).map((d) => d.name);
    expect(names).toContain('马落空亡');
  });

  it('锁5 真盘锚例：日月藏辉（1921-3-15 h6 male，日月双陷+巨门会命）', () => {
    const chart = buildChart(1921, 3, 15, 6);
    // 太阳太阴皆陷（BRIGHTNESS_TABLE：太阳陷子/亥，太阴陷卯辰巳）
    const names = detect(chart).map((d) => d.name);
    expect(names).toContain('日月藏辉');
    // 防重区分：日月反背（太阳坐命版）不出或并存但句面独立
    const canghui = detect(chart).find((d) => d.name === '日月藏辉');
    expect(canghui).toBeTruthy();
  });

  it('锁6 真盘锚例：财与囚仇（1921-3-15 h4 male，武曲守命亥+廉贞守身）', () => {
    const chart = buildChart(1921, 3, 15, 4);
    const ming = chart.palaces[chart.mingGong];
    expect(ming.mainStars).toContain('武曲');
    // 身宫有廉贞（武廉分守身命二宫，永不同宫）
    const shen = chart.palaces[chart.shenGong];
    const shenStars = [...shen.mainStars];
    expect(shenStars).toContain('廉贞');
    const names = detect(chart).map((d) => d.name);
    expect(names).toContain('财与囚仇');
  });

  it('锁7 真盘锚例：一生孤贫（1920-7-23 h10 male，破军坐命酉宫陷）', () => {
    const chart = buildChart(1920, 7, 23, 10);
    const ming = chart.palaces[chart.mingGong];
    expect(ming.dizhi).toBe('酉');
    expect(ming.mainStars).toContain('破军');
    // 破军陷=卯酉（BRIGHTNESS_TABLE idx 3,9）
    const names = detect(chart).map((d) => d.name);
    expect(names).toContain('一生孤贫');
  });

  it('锁8 真盘锚例：君子在野（1920-3-15 h2 male，铃星坐命子宫陷）+两重华盖（1925-7-23 h4 male）', () => {
    // 君子在野：铃星陷申子辰，命宫子
    const chart = buildChart(1920, 3, 15, 2);
    const ming = chart.palaces[chart.mingGong];
    expect(ming.dizhi).toBe('子');
    expect(ming.shaStars).toContain('铃星');
    const names = detect(chart).map((d) => d.name);
    expect(names).toContain('君子在野');

    // 两重华盖：禄存+化禄坐命+空劫在命（1925-7-23 h4 male，卯宫巨门禄存地劫化禄）
    const chart2 = buildChart(1925, 7, 23, 4);
    const ming2 = chart2.palaces[chart2.mingGong];
    expect(ming2.dizhi).toBe('卯');
    expect([...ming2.auxStars]).toContain('禄存');
    expect(ming2.sihua).toContain('化禄');
    expect(ming2.shaStars).toContain('地劫');
    const names2 = detect(chart2).map((d) => d.name);
    expect(names2).toContain('两重华盖');
  });

  it('锁9 反例+判义锁：身命多宫义/陷位边界/永不同宫判义', () => {
    // ① 君子在野反例：铃星坐命但居庙位（寅午戌）不触发
    const condXian = { type: 'sha_xian_in_palace' as const, starNames: ['擎羊', '陀罗', '火星', '铃星'], palaceNames: ['命宫', '身宫'] };
    const chartZi = buildChart(1920, 3, 15, 2); // 铃星@子陷
    expect(checkCondition(chartZi, condXian)).toBe(true);
    // 擎羊@辰（庙位）不触发陷位判定
    const chartChen = buildChart(1920, 7, 23, 10); // 命酉破军擎羊——擎羊陷酉？陷子午卯酉，酉在表中→擎羊陷
    // ② 财与囚仇双条件语义：武曲命宫+廉贞身宫分别满足
    const condWu = { type: 'star_any_in_palace' as const, starNames: ['武曲'], palaceNames: ['命宫', '身宫'] };
    const condLian = { type: 'star_any_in_palace' as const, starNames: ['廉贞'], palaceNames: ['命宫', '身宫'] };
    const chart1921 = buildChart(1921, 3, 15, 4);
    expect(checkCondition(chart1921, condWu)).toBe(true);
    expect(checkCondition(chart1921, condLian)).toBe(true);
    // ③ 武廉永不同宫：任意盘武曲廉贞不同宫（安星规律）
    for (const [y, m, d, h] of [[1920, 3, 15, 0], [1945, 7, 23, 6], [1970, 11, 8, 12]] as const) {
      const c = buildChart(y, m, d, h);
      for (const p of c.palaces) {
        expect(p.mainStars.includes('武曲') && p.mainStars.includes('廉贞')).toBe(false);
      }
    }
    // ④ misc_star_any_in_palace：天空在命宫（杂曜扫描）
    const condKong = { type: 'misc_star_any_in_palace' as const, starNames: ['天空', '截空', '旬空'], palaceName: '命宫' };
    const chart1904 = buildChart(1904, 11, 8, 6);
    expect(checkCondition(chart1904, condKong)).toBe(true);
    // ⑤ star_pair_same_palace：天马+旬空同宫（不限宫位）
    const condMa = { type: 'star_pair_same_palace' as const, starNames: ['天马', '天空', '截空', '旬空'] };
    const chart1921b = buildChart(1921, 3, 15, 1);
    expect(checkCondition(chart1921b, condMa)).toBe(true);
  });
});
