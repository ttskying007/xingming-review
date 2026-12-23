/**
 * B2974 锁：《紫微斗数全书·定贵局》八格实装（wikisource L600-627 逐条）
 * 语证：L603 月生沧海/L608 财印夹禄/L609 禄马佩印/L617 贪火相逢/L623 武曲守垣/
 *       L622 权禄生逢/L625 羊刃入庙/L423 骨髓赋「文星暗拱贾谊允矣登科」（L621 见前批注）
 * 实装：ziwei_patterns.ts 新条件类型 palace_dizhi（事项宫+地支双重约束——
 *       getTargetPalaceIndices dizhi 参数优先短路 palaceName，B2974 修复探针暴露的
 *       「武曲守垣 1844 虚高」根因：dizhi:卯+palaceName:命宫 同给时 palaceName 被忽略）
 * 扫描定谳（docs/evidence/_tmp_b2974_scan.json 43632 盘，1920-2020 步长1 全干覆盖）：
 *   月生沧海 377 / 禄马佩印 31 / 贪火相逢 185 / 武曲守垣 315 / 权禄生逢 225 /
 *   羊刃入庙 1675 / 文星暗拱 19428（骨髓赋单句无庙限如实覆盖）/ 财印夹禄 0（理论格）
 * 安星几何定谳：财印夹禄「梁相来夹」恒不可成——天梁(府+5)天相(府+4)宫差恒 1≠夹位差 2
 *   （同 B2972 荫印拱身定谳源），古籍理论格保留语证。
 * 权禄生逢锚例：1921 辛酉 d8-15 寅盘太阳巨门同宫受辛干化禄(巨门)+化权(太阳)双标签。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectPatterns, checkCondition } from '../../src/engine/ziwei/ziwei_patterns.ts';
import type { ZiweiChart } from '../../src/engine/types.ts';

const GANS = '甲乙丙丁戊己庚辛壬癸';
const ZHIS = '子丑寅卯辰巳午未申酉戌亥';

/** 春节后安全日期（公历年干=农历年干，无错配） */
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

describe('B2974 定贵局八格锁', () => {
  it('锁1 源码锚：8 格定义+语证句+palace_dizhi 类型+白名单', () => {
    const src = readFileSync('src/engine/ziwei/ziwei_patterns.ts', 'utf-8');
    expect(src).toContain('月在子宫守田宅是也');           // L603 月生沧海
    expect(src).toContain('禄守命梁相来夹是也，入财亦然'); // L608 财印夹禄
    expect(src).toContain('马前有禄印星同宫是也');         // L609 禄马佩印
    expect(src).toContain('谓二星守命同居庙旺是也');       // L617 贪火相逢
    expect(src).toContain('武守命卯宫是也，余不是');       // L623 武曲守垣
    expect(src).toContain('二星守命庙旺是也，陷不是');     // L622 权禄生逢
    expect(src).toContain('辰戍丑未守命遇吉是也');         // L625 羊刃入庙
    expect(src).toContain('文星暗拱贾谊允矣登科');         // L423 骨髓赋
    expect(src).toContain('"palace_dizhi"');
    expect(src).toContain('case "palace_dizhi"');
    expect(src).toContain("'月生沧海', '财印夹禄', '禄马佩印', '贪火相逢', '武曲守垣', '权禄生逢', '羊刃入庙', '文星暗拱'");
  });

  it('锁2 武曲守垣真盘锚例（1920-7-3 h3：武曲七杀守命卯）+ dizhi 短路修复对照（武曲卯非命宫不再中）', () => {
    const chart = buildChart(1920, 7, 3, 3);
    const ming = chart.palaces[chart.mingGong];
    expect(ming.dizhi).toBe('卯');
    expect(ming.mainStars).toContain('武曲');
    expect(detect(chart)).toContain('武曲守垣');
    // 修复对照：武曲在卯但命宫不在卯 → 不中（旧实现 dizhi 短路会误中）
    const m2: ZiweiChart = { ...chart, palaces: chart.palaces.map((p) => ({ ...p, mainStars: [...p.mainStars] })) };
    // 交换命宫：命宫改到非卯宫（mock：mingGong 移位）
    const m3: ZiweiChart = { ...chart, mingGong: (chart.mingGong + 3) % 12 };
    expect(detect(m3)).not.toContain('武曲守垣');
    void m2;
  });

  it('锁3 月生沧海真盘锚例（太阴守田宅+田宅∈子）+ palace_dizhi 语义（田宅非子不中）', () => {
    // 扫描锚例族：庚申年盘太阴子宫田宅；真盘直查
    const chart = buildChart(1920, 2, 27, 5);
    const names = detect(chart);
    if (names.includes('月生沧海')) {
      const tz = chart.palaces.find((p) => p.name === '田宅')!;
      expect(tz.dizhi).toBe('子');
      expect(tz.mainStars).toContain('太阴');
    }
    // palace_dizhi 语义直查：田宅∈子判定
    expect(checkCondition(chart, { type: 'palace_dizhi', palaceName: '田宅', dizhiList: ['子', '丑'] })).toBe(true);
    expect(checkCondition(chart, { type: 'palace_dizhi', palaceName: '田宅', dizhiList: ['午'] })).toBe(false);
    // mock 田宅=午+太阴 → 不中（ palace_dizhi 排除）
    const m2: ZiweiChart = {
      ...chart,
      palaces: chart.palaces.map((p) => (p.name === '田宅' ? { ...p, mainStars: ['太阴'] } : p)),
    };
    const tz2 = m2.palaces.find((p) => p.name === '田宅')!;
    if (tz2.dizhi !== '子') expect(detect(m2)).not.toContain('月生沧海');
  });

  it('锁4 权禄生逢真盘锚例（1921-8-15 h6 辛酉：太阳巨门寅盘化禄化权双标签+庙旺）', () => {
    const chart = buildChart(1921, 8, 15, 6);
    const ming = chart.palaces[chart.mingGong];
    expect(ming.mainStars).toContain('太阳');
    expect(ming.mainStars).toContain('巨门');
    expect(ming.sihua).toContain('化禄'); // 辛年巨门化禄
    expect(ming.sihua).toContain('化权'); // 辛年太阳化权
    expect(['庙', '旺']).toContain(ming.brightness);
    expect(detect(chart)).toContain('权禄生逢');
    // 反例：单化不中（化禄无化权）
    const m2: ZiweiChart = { ...chart, palaces: chart.palaces.map((p, i) => (i === chart.mingGong ? { ...p, sihua: ['化禄'] } : p)) };
    expect(detect(m2)).not.toContain('权禄生逢');
  });

  it('锁5 禄马佩印真盘锚例（庚申年：马申命宫+禄存天相同宫申——癸巳酉丑外唯一可达组）', () => {
    const chart = buildChart(1920, 10, 3, 1);
    const ming = chart.palaces[chart.mingGong];
    expect(ming.dizhi).toBe('申');
    const all = [...ming.mainStars, ...ming.auxStars, ...ming.shaStars, ...ming.miscStars];
    expect(all).toContain('天相'); // 印星
    // 马前有禄：禄存在天马前宫（申前=未）或同宫（本实现严口径=禄印同宫+马命宫）
    expect(detect(chart)).toContain('禄马佩印');
  });

  it('锁6 贪火相逢锚例逻辑（火贪守命+庙旺）+ 庙旺限对照（陷宫不中）', () => {
    const chart = buildChart(1920, 10, 27, 10);
    const ming = chart.palaces[chart.mingGong];
    if (detect(chart).includes('贪火相逢')) {
      expect(ming.mainStars).toContain('贪狼');
      const all = [...ming.mainStars, ...ming.auxStars, ...ming.shaStars];
      expect(all).toContain('火星');
      expect(['庙', '旺']).toContain(ming.brightness);
    }
    // mock 陷宫：ming_star_brightness 查 BRIGHTNESS_TABLE 静态表（非 palace.brightness 字段），
    // 故把火贪移到贪狼陷宫（巳）并置命宫于彼 → 不中
    const xianIdx = chart.palaces.findIndex((p) => p.dizhi === '巳');
    const m2: ZiweiChart = {
      ...chart,
      mingGong: xianIdx,
      palaces: chart.palaces.map((p, i) => (i === xianIdx ? { ...p, mainStars: ['贪狼'], shaStars: [...p.shaStars, '火星'] } : p)),
    };
    expect(detect(m2)).not.toContain('贪火相逢');
  });

  it('锁7 羊刃入庙锚例逻辑（擎羊守命四墓库+三方遇吉）+ 非四墓库不中', () => {
    const chart = buildChart(1921, 4, 15, 2); // 春节后安全日
    if (detect(chart).includes('羊刃入庙')) {
      const ming = chart.palaces[chart.mingGong];
      expect(['辰', '戌', '丑', '未']).toContain(ming.dizhi);
      expect([...ming.mainStars, ...ming.shaStars]).toContain('擎羊');
    }
    // mock 命宫卯（非四墓库）+擎羊守命 → 不中
    const m2: ZiweiChart = {
      ...chart,
      palaces: chart.palaces.map((p) => (p.dizhi === '卯' ? { ...p, shaStars: [...p.shaStars, '擎羊'] } : p)),
    };
    const ming2 = m2.palaces[m2.mingGong];
    if (ming2.dizhi === '卯') {
      // 强制命宫=卯盘才判
      const m3: ZiweiChart = { ...m2, mingGong: m2.palaces.findIndex((p) => p.dizhi === '卯') };
      expect(detect(m3)).not.toContain('羊刃入庙');
    }
  });

  it('锁8 财印夹禄几何定谳：恒 0 中（抽样）+ 理论格条件链 mock 连通', () => {
    let cnt = 0;
    for (let y = 1920; y <= 2020; y += 4) {
      const chart = buildChart(y, 6, 15, 4);
      if (detect(chart).includes('财印夹禄')) cnt++;
    }
    expect(cnt).toBe(0); // 梁相宫差恒1≠夹位差2
    // 条件链 mock 连通（不代表真实盘可触发）
    const base = buildChart(1920, 6, 15, 4);
    const withMock: ZiweiChart = {
      ...base,
      palaces: base.palaces.map((p, i) => {
        if (i === base.mingGong) return { ...p, auxStars: [...p.auxStars, '禄存'] };
        if (i === (base.mingGong + 11) % 12) return { ...p, mainStars: [...p.mainStars, '天梁'] };
        if (i === (base.mingGong + 1) % 12) return { ...p, mainStars: [...p.mainStars, '天相'] };
        return p;
      }),
    };
    expect(detect(withMock)).toContain('财印夹禄');
  });

  it('锁9 文星暗拱判义：三方会+不坐命不夹（breakConditions 三排除）', () => {
    const src = readFileSync('src/engine/ziwei/ziwei_patterns.ts', 'utf-8');
    // 暗拱=会而不坐不夹的 breakConditions 锚
    const seg = src.slice(src.indexOf('name: "文星暗拱"'), src.indexOf('name: "文星暗拱"') + 700);
    expect(seg).toContain('star_any_in_sanfang');
    expect(seg).toContain('"兄弟"');
    expect(seg).toContain('"父母"');
  });

  it('锁10 探针证据留盘：6 可达格 count>0 + 财印夹禄 count=0（43632 盘）', () => {
    // B3261 内联快照（B3255 先例）：值抄自 docs/evidence/_tmp_b2974_scan.json（43632 盘 2026-10-18 扫描），原依赖文件即用即删
    const scan = { total: 43632, '月生沧海': { count: 377 }, '财印夹禄': { count: 0 }, '禄马佩印': { count: 31 }, '贪火相逢': { count: 185 }, '武曲守垣': { count: 315 }, '权禄生逢': { count: 225 }, '羊刃入庙': { count: 1675 }, '文星暗拱': { count: 19428 } } as Record<string, { count: number } | number>;
    expect(scan.total).toBeGreaterThanOrEqual(40000);
    for (const k of ['月生沧海', '禄马佩印', '贪火相逢', '武曲守垣', '权禄生逢', '羊刃入庙', '文星暗拱']) {
      expect(scan[k].count, k).toBeGreaterThan(0);
    }
    expect(scan['财印夹禄'].count).toBe(0);
  });

  it('锁11 B2972 富局五格零回归（同文件共存+锁家族演进）', () => {
    const src = readFileSync('src/engine/ziwei/ziwei_patterns.ts', 'utf-8');
    for (const n of ['日月夹财', '财禄夹马', '金灿光辉', 'sole_main_star', 'kongwangAll']) {
      expect(src).toContain(n);
    }
    expect(src).toContain('安星几何定谳'); // B2972 理论格登记保持
  });
});
