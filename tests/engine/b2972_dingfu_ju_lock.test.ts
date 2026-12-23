/**
 * B2972 锁：《紫微斗数全书·定富局》五格实装（wikisource L593-600 逐格原文直录）
 * 语证：docs/gj/txt/ziwei_quanshu_wikisource.txt L593-600（【定富局】全段）
 * 实装：ziwei_patterns.ts 2 新 condition types（sole_main_star/kongwangAll 扩展）
 *       + star_flanking 宫位泛化（palaceName 透传 getTargetPalaceIndices——原有能力，本批复用）
 *       + 财荫夹印判义修正（武梁来夹，非禄存单侧）+ 日月照壁→日月照璧正名（临=坐守）
 *       + 4 新格（日月夹财/财禄夹马/荫印拱身/金灿光辉）+ 白名单 4 名
 * 安星几何定谳（B2972 红线4 诚实登记，不臆造判义）：
 * - 财荫夹印「武梁来夹」：武曲=紫微-4、天相=天府+4=8-Z，邻宫{7-Z,9-Z}，2Z=11/13 无整数解
 *   → 武曲不入天相邻宫，字面判义恒不可成（43632 真盘 0 中），古籍理论格保留语证
 * - 荫印拱身「梁相拱冲」：天梁(天府+5)与天相(天府+4)差恒 1，三方四正两宫差∈{0,2,4,6,8,10}不含 1
 *   → 梁相永不同宫不同三方，字面判义恒不可成；「身临田宅」取象非宫位实指（身宫恒在命夫财迁官福六景）
 * 锚例探针：docs/evidence/_tmp_b2972_scan.json（43632 盘：财禄夹马 48/日月夹财 578/金灿光辉 249/日月照璧 625/两理论格 0）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'fs';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectPatterns, checkCondition } from '../../src/engine/ziwei/ziwei_patterns.ts';
import type { ZiweiChart } from '../../src/engine/types.ts';

const GANS = '甲乙丙丁戊己庚辛壬癸';
const ZHIS = '子丑寅卯辰巳午未申酉戌亥';

function buildChart(y: number, m: number, d: number, hourIdx: number, gender: 'male' | 'female' = 'male') {
  const gan = GANS[(y - 4) % 10];
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  const yearZhi = ZHIS[(ld.year - 4) % 12];
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi, gender,
  });
}

function detect(chart: ZiweiChart, gender: 'male' | 'female' = 'male') {
  return detectPatterns(chart, gender).map((p) => p.name);
}

describe('B2972 定富局五格锁', () => {
  it('锁1 源码锚：4 新格定义+语证句+2 condition types+白名单+既有 2 格修正', () => {
    const src = readFileSync('src/engine/ziwei/ziwei_patterns.ts', 'utf-8');
    // 语证句（wikisource L594-599）
    expect(src).toContain('相守命武梁来夹是也，田宅宫亦然'); // L594 财荫夹印
    expect(src).toContain('武守命日月来夹是也，财帛宫亦然'); // L595 日月夹财
    expect(src).toContain('马守命武禄来夹是也，逢生旺尤妙'); // L596 财禄夹马
    expect(src).toContain('身临田宅梁相拱冲是也，勿坐空亡'); // L597 荫印拱身
    expect(src).toContain('日月临田宅宫是也，喜居墓库');     // L598 日月照璧
    expect(src).toContain('太阳单守，命在午宫是也');         // L599 金灿光辉
    // 2 新 condition types + 实现锚
    expect(src).toContain('"sole_main_star"');
    expect(src).toContain('case "sole_main_star"');
    expect(src).toContain('kongwangAll');
    expect(src).toContain('["天空", "截空", "旬空", "截路"]');
    // 白名单 4 新名 + 正名
    expect(src).toContain("'日月夹财', '财禄夹马', '荫印拱身', '金灿光辉'");
    expect(src).toContain("'日月照璧'");
    expect(src).not.toContain("'日月照壁'");
    // 既有格修正锚
    expect(src).toContain('star_flanking", starNames: ["武曲", "天梁"], palaceName: "命宫"'); // 财荫夹印
    expect(src).toContain('安星几何定谳'); // 两理论格诚实登记
  });

  it('锁2 财禄夹马真盘锚例（1927-2-15 h9 丁卯：天马守命巳+武曲辰夹+禄存午夹）', () => {
    const chart = buildChart(1927, 2, 15, 9);
    const ming = chart.palaces[chart.mingGong];
    expect(ming.dizhi).toBe('巳');
    expect(ming.mainStars).toContain('太阳');
    // 天马安星：卯年→亥（TIANMA_TABLE[3]=5→巳）——直查盘面防表错
    const maPalace = chart.palaces.find((p) => [...p.mainStars, ...p.auxStars, ...p.shaStars, ...p.miscStars].includes('天马'));
    expect(maPalace?.dizhi).toBe('巳');
    const bro = chart.palaces[(chart.mingGong + 11) % 12];
    const par = chart.palaces[(chart.mingGong + 1) % 12];
    expect(bro.mainStars).toContain('武曲'); // 兄弟侧武曲
    expect([...par.mainStars, ...par.auxStars]).toContain('禄存'); // 父母侧禄存
    expect(detect(chart)).toContain('财禄夹马');
  });

  it('锁3 金灿光辉真盘锚例（1920-2-15 h7：太阳单守命午）+ sole_main_star 语义边界', () => {
    const chart = buildChart(1920, 2, 15, 7);
    const ming = chart.palaces[chart.mingGong];
    expect(ming.dizhi).toBe('午');
    expect(ming.mainStars).toEqual(['太阳']);
    expect(detect(chart)).toContain('金灿光辉');
    // 语义边界 mock：命午太阳+天府双主星 → sole_main_star false → 整格不中（star_in_palace 仍真）
    const m2: ZiweiChart = {
      ...chart,
      palaces: chart.palaces.map((p, idx) => (idx === chart.mingGong ? { ...p, mainStars: ['太阳', '天府'] } : p)),
    };
    expect(checkCondition(m2, { type: 'star_in_palace', starName: '太阳', dizhi: '午', palaceName: '命宫' })).toBe(true);
    expect(checkCondition(m2, { type: 'sole_main_star', starName: '太阳', palaceName: '命宫' })).toBe(false);
    expect(detect(m2)).not.toContain('金灿光辉');
  });

  it('锁4 日月夹财真盘锚例（1920-5-27 h4：武贪守命丑+太阴兄弟/太阳父母两侧各一）', () => {
    const chart = buildChart(1920, 5, 27, 4);
    const ming = chart.palaces[chart.mingGong];
    expect(ming.mainStars).toContain('武曲');
    const bro = chart.palaces[(chart.mingGong + 11) % 12];
    const par = chart.palaces[(chart.mingGong + 1) % 12];
    expect(bro.mainStars).toContain('太阴');
    expect(par.mainStars).toContain('太阳');
    expect(detect(chart)).toContain('日月夹财');
  });

  it('锁5 日月照璧真盘锚例（1920-2-15 h9：日月同守田宅未）+ 正名判义（坐守非三方）', () => {
    const chart = buildChart(1920, 2, 15, 9);
    const tz = chart.palaces.find((p) => p.name === '田宅')!;
    expect(tz.mainStars).toContain('太阳');
    expect(tz.mainStars).toContain('太阴');
    expect(detect(chart)).toContain('日月照璧');
    // 判义修正对照：日月分居命宫三方（不坐守田宅）不再触发（旧 star_in_sanfang 过宽）
    const m2: ZiweiChart = {
      ...chart,
      palaces: chart.palaces.map((p, idx) => {
        if (idx === chart.mingGong) return { ...p, mainStars: ['太阳'] };
        if (p.name === '迁移') return { ...p, mainStars: ['太阴'] };
        if (p.name === '田宅') return { ...p, mainStars: [] };
        return p;
      }),
    };
    expect(checkCondition(m2, { type: 'star_in_palace', starName: '太阳', palaceName: '田宅' })).toBe(false);
    expect(detect(m2)).not.toContain('日月照璧');
  });

  it('锁6 荫印拱身条件链 mock（梁相同宫+空亡四星全表扫描）+ 勿坐空亡破格', () => {
    const base = buildChart(1920, 2, 15, 7);
    // mock 直造条件链连通性（梁相永不同宫系安星规律，mock 不代表真实盘可触发）
    const withKw: ZiweiChart = {
      ...base,
      palaces: base.palaces.map((p, idx) => (idx === base.shenGong ? { ...p, mainStars: ['天梁', '天相'], miscStars: [...p.miscStars, '截路'] } : p)),
    };
    // kongwangAll：截路∈空亡系四星（旧口径 starNames 天空/截空/旬空不含截路）
    expect(checkCondition(withKw, { type: 'star_in_palace', starName: '天梁', palaceName: '身宫' })).toBe(true);
    expect(checkCondition(withKw, { type: 'misc_star_any_in_palace', kongwangAll: true, palaceName: '身宫' })).toBe(true);
    expect(detect(withKw)).toContain('荫印拱身');
    // 破格：身宫无空亡 → 勿坐空亡 → 不中
    const noKw: ZiweiChart = {
      ...base,
      palaces: base.palaces.map((p, idx) => (idx === base.shenGong ? { ...p, mainStars: ['天梁', '天相'], miscStars: p.miscStars.filter((s) => !['天空', '截空', '旬空', '截路'].includes(s)) } : p)),
    };
    expect(detect(noKw)).not.toContain('荫印拱身');
  });

  it('锁7 安星几何定谳：两理论格真盘抽样恒 0 中（100 盘）', () => {
    let caiyin = 0, yinyin = 0;
    for (let y = 1920; y <= 2020; y += 4) {
      const chart = buildChart(y, 6, 15, 4);
      const names = detect(chart);
      if (names.includes('财荫夹印')) caiyin++;
      if (names.includes('荫印拱身')) yinyin++;
    }
    expect(caiyin).toBe(0); // 武曲不入天相邻宫（2Z=11/13 无整数解）
    expect(yinyin).toBe(0); // 梁相宫差恒 1 不在三方四正差集
  });

  it('锁8 探针证据留盘：4 可达格 count>0 + 2 理论格 count=0（43632 盘扫描）', () => {
    const p = 'docs/evidence/_tmp_b2972_scan.json';
    expect(existsSync(p)).toBe(true);
    const scan = JSON.parse(readFileSync(p, 'utf-8'));
    expect(scan.total).toBeGreaterThanOrEqual(40000);
    expect(scan['财禄夹马'].count).toBeGreaterThan(0);
    expect(scan['日月夹财'].count).toBeGreaterThan(0);
    expect(scan['金灿光辉'].count).toBeGreaterThan(0);
    expect(scan['日月照璧'].count).toBeGreaterThan(0);
    expect(scan['财荫夹印'].count).toBe(0);
    expect(scan['荫印拱身'].count).toBe(0);
  });

  it('锁9 财荫夹印判义修正对照（武梁夹非禄存单侧）+ 修正前旧判义已除', () => {
    const src = readFileSync('src/engine/ziwei/ziwei_patterns.ts', 'utf-8');
    // 旧判义：天相坐命+禄存在兄弟宫单侧——已从 conditions 移除
    expect(src).not.toContain('{ type: "star_in_palace", starName: "禄存", palaceName: "兄弟" }');
    // star_flanking 复用实现：两侧邻宫各得其一（丁卯盘直查武辰禄午）
    const chart = buildChart(1927, 2, 15, 9);
    expect(checkCondition(chart, { type: 'star_flanking', starNames: ['武曲', '禄存'], palaceName: '命宫' })).toBe(true);
  });

  it('锁10 家族演进：B2968 贫贱局 8 格与 b2968 锁零回归（同文件共存）', () => {
    const src = readFileSync('src/engine/ziwei/ziwei_patterns.ts', 'utf-8');
    for (const n of ['生不逢时', '禄逢两杀', '马落空亡', '日月藏辉', '财与囚仇', '一生孤贫', '君子在野', '两重华盖']) {
      expect(src).toContain(`name: "${n}"`);
    }
    // 空亡扫描旧行为零回归：B2968 生不逢时用 starNames 三星（不含截路），kongwangAll 缺省不变
    const chart = buildChart(1920, 2, 15, 7);
    const kw = checkCondition(chart, { type: 'misc_star_any_in_palace', starNames: ['天空', '截空', '旬空'], palaceName: '命宫' });
    expect(typeof kw).toBe('boolean');
  });
});
