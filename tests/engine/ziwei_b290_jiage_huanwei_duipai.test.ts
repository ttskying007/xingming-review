/**
 * B290 紫微夹格方位互换修正对拍测试
 *
 * 语料锚：ziwei_doushu_quanshu.txt @81705 起「四等诀」夹贵/夹败诀（B287 已录）：
 *   「夹名有六少人知，紫府科权昌曲宜。夹月夹日谁能遇，魁钺左右主贵奇。」
 *   「夹败羊陀尚可强，空劫铃星火又伤。凶殺更兼逢化忌，孤寒刑克受灾殃。」
 * 原典「X Y 夹命」仅言两星分列命宫两侧，未限定何星居何侧（何侧居何星随年干安星
 * 顺逆与生辰而变），B287 遗留：5 个旧夹格（日月/魁钺/火铃/羊陀夹忌/羊陀夹命败格）
 * 旧版以 star_in_palace 硬编码「A 在兄弟、B 在父母」，反向真盘（A 在父母、B 在兄弟）漏判。
 * B290 新增条件类型 star_flanking / hua_flanking（目标宫两侧邻宫各含集合任一成员，
 * 方位互换合法），5 旧格改写为方位无关判定。
 */
import { describe, it, expect } from 'vitest';
import {
  ZIWEI_PATTERNS, checkCondition as check, getPatternByName, detectPatterns,
} from '../../src/engine/ziwei/ziwei_patterns';
import type { ZiweiChart, ZiweiPalace } from '../../src/engine/ziwei/ziwei_engine';

// ---------- 测试盘构建辅助（同 B287 测试基建） ----------
function mkPalace(idx: number, dizhi: string, name: string, over: Partial<ZiweiPalace> = {}): ZiweiPalace {
  return {
    index: idx, name, dizhi,
    mainStars: [], auxStars: [], shaStars: [], miscStars: [], sihua: [],
    brightness: '平', ...over,
  };
}
const DIZHI = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];
// 引擎逆布：name=PALACE_NAMES[(P-i+24)%12]，兄弟=P-1、父母=P+1（B229 修正后布法）
const PALACE_NAMES = ['命宫','兄弟','夫妻','子女','财帛','疾厄','迁移','仆役','官禄','田宅','福德','父母'];

function mkChart(mingIdx: number, overrides: Partial<Record<number, Partial<ZiweiPalace>>> = {}): ZiweiChart {
  const palaces: ZiweiPalace[] = [];
  for (let i = 0; i < 12; i++) {
    const lifePalaceIdx = (mingIdx - i + 12 * 2) % 12;
    const over = overrides[i] ?? {};
    palaces.push(mkPalace(i, DIZHI[i], PALACE_NAMES[lifePalaceIdx], over));
  }
  return {
    mingGong: mingIdx, shenGong: mingIdx, wuxingJu: 2, nayin: '海中金',
    mingGanzhi: '甲子', palaces,
    sihua: { lu: '廉贞', quan: '破军', ke: '武曲', ji: '贪狼' },
    daxian: [], gender: 'male',
  } as unknown as ZiweiChart;
}

describe('B290 新条件类型 star_flanking / hua_flanking 语义', () => {
  it('star_flanking：正排（太阳兄弟+太阴父母）→ true', () => {
    const chart = mkChart(0, {
      11: { mainStars: ['太阳'] },   // 兄弟宫(P-1)
      1: { mainStars: ['太阴'] },    // 父母宫(P+1)
    });
    expect(check(chart, { type: 'star_flanking', starNames: ['太阳', '太阴'], palaceName: '命宫' })).toBe(true);
  });

  it('star_flanking：反排（太阴兄弟+太阳父母）→ true（旧版漏判核心修正点）', () => {
    const chart = mkChart(0, {
      11: { mainStars: ['太阴'] },   // 兄弟宫
      1: { mainStars: ['太阳'] },    // 父母宫
    });
    expect(check(chart, { type: 'star_flanking', starNames: ['太阳', '太阴'], palaceName: '命宫' })).toBe(true);
  });

  it('star_flanking：仅一侧有星 → false', () => {
    const chartOnly = mkChart(0, { 11: { mainStars: ['太阳'] } });
    expect(check(chartOnly, { type: 'star_flanking', starNames: ['太阳', '太阴'], palaceName: '命宫' })).toBe(false);
  });

  it('star_flanking：两星同侧 → false（夹须两侧各得其一）', () => {
    const chartSame = mkChart(0, {
      11: { mainStars: ['太阳', '太阴'] },   // 同在兄弟宫，父母宫空
    });
    expect(check(chartSame, { type: 'star_flanking', starNames: ['太阳', '太阴'], palaceName: '命宫' })).toBe(false);
  });

  it('star_flanking：星在三方非邻宫 → false（夹≠拱）', () => {
    const chartFar = mkChart(0, {
      4: { mainStars: ['太阳'] },   // 三方（辰），非邻宫
      8: { mainStars: ['太阴'] },   // 三方（申），非邻宫
    });
    expect(check(chartFar, { type: 'star_flanking', starNames: ['太阳', '太阴'], palaceName: '命宫' })).toBe(false);
  });

  it('hua_flanking：两侧任一吉化各得其一 → true；含化忌成员外化星 → false；同侧双化 → false', () => {
    const chartOk = mkChart(0, {
      11: { sihua: ['化禄'] },
      1: { sihua: ['化科'] },
    });
    expect(check(chartOk, { type: 'hua_flanking', huaTypes: ['化科', '化权', '化禄'], palaceName: '命宫' })).toBe(true);
    // 反排（化科在兄弟、化禄在父母）同真
    const chartSwap = mkChart(0, {
      11: { sihua: ['化科'] },
      1: { sihua: ['化禄'] },
    });
    expect(check(chartSwap, { type: 'hua_flanking', huaTypes: ['化科', '化权', '化禄'], palaceName: '命宫' })).toBe(true);
    // 一侧化忌（不在吉化集合）+ 一侧化禄 → false
    const chartJi = mkChart(0, {
      11: { sihua: ['化忌'] },
      1: { sihua: ['化禄'] },
    });
    expect(check(chartJi, { type: 'hua_flanking', huaTypes: ['化科', '化权', '化禄'], palaceName: '命宫' })).toBe(false);
    // 同侧双化（兄弟宫化禄+化科，父母宫无）→ false
    const chartSame = mkChart(0, {
      11: { sihua: ['化禄', '化科'] },
    });
    expect(check(chartSame, { type: 'hua_flanking', huaTypes: ['化科', '化权', '化禄'], palaceName: '命宫' })).toBe(false);
  });
});

describe('B290 五旧夹格改写结构', () => {
  const FLANKING = ['日月夹命', '魁钺夹命', '火铃夹命', '羊陀夹忌', '羊陀夹命败格'];
  it('五格 conditions 均改用 star_flanking（方位无关）', () => {
    for (const n of FLANKING) {
      const p = getPatternByName(n)!;
      expect(p, `${n} 存在`).toBeTruthy();
      expect(p.conditions.some((c) => c.type === 'star_flanking'), `${n} 用 star_flanking`).toBe(true);
      expect(p.conditions.some((c) => c.type === 'star_in_palace' && c.palaceName !== '命宫'), `${n} 不再硬编码邻宫方位`).toBe(false);
    }
  });
  it('总数 ≥139（改写不增条目原则；B2472-78 捷法系列增 12 格→151，B2498 演化下限登记）', () => {
    expect(ZIWEI_PATTERNS.length).toBeGreaterThanOrEqual(139);
  });
  it('夹败要件与破格条件保留（B287 断言不回归）', () => {
    for (const n of ['火铃夹命', '羊陀夹忌', '羊陀夹命败格', '劫空夹命']) {
      const p = getPatternByName(n)!;
      expect(p.conditions.some((c) => c.type === 'hua_in_palace' && c.huaType === '化忌'), `${n} 须兼化忌`).toBe(true);
    }
    const p = getPatternByName('羊陀夹命败格')!;
    expect(p.breakConditions.some((c) => c.type === 'star_in_palace' && c.starName === '禄存')).toBe(true);
  });
  it('B287 新格（star_any_in_palace 系）不受影响', () => {
    for (const n of ['紫府夹命', '昌曲夹命', '左右夹命']) {
      const p = getPatternByName(n)!;
      expect(p.conditions.every((c) => c.type === 'star_any_in_palace')).toBe(true);
    }
    expect(getPatternByName('科权禄夹命')!.conditions.every((c) => c.type === 'hua_any_in_palace')).toBe(true);
  });
});

describe('B290 端到端：detectPatterns 方位互换', () => {
  it('日月夹命正排（太阳兄弟+太阴父母）→ 成格', () => {
    const chart = mkChart(0, {
      11: { mainStars: ['太阳'] },
      1: { mainStars: ['太阴'] },
    });
    const hits = detectPatterns(chart).filter((r) => r.name === '日月夹命');
    expect(hits.length).toBe(1);
    expect(hits[0].broken).toBe(false);
  });

  it('日月夹命反排（太阴兄弟+太阳父母）→ 成格（旧版漏判）', () => {
    const chart = mkChart(0, {
      11: { mainStars: ['太阴'] },
      1: { mainStars: ['太阳'] },
    });
    const hits = detectPatterns(chart).filter((r) => r.name === '日月夹命');
    expect(hits.length).toBe(1);
    expect(hits[0].broken).toBe(false);
  });

  it('魁钺夹命反排（天钺兄弟+天魁父母）→ 成格', () => {
    const chart = mkChart(0, {
      11: { auxStars: ['天钺'] },
      1: { auxStars: ['天魁'] },
    });
    const hits = detectPatterns(chart).filter((r) => r.name === '魁钺夹命');
    expect(hits.length).toBe(1);
    expect(hits[0].broken).toBe(false);
  });

  it('火铃夹命反排+化忌 → 成格；无化忌 → 不成（夹败要件）', () => {
    const chartJi = mkChart(0, {
      11: { shaStars: ['铃星'] },
      1: { shaStars: ['火星'] },
      0: { sihua: ['化忌'] },
    });
    const hits = detectPatterns(chartJi).filter((r) => r.name === '火铃夹命');
    expect(hits.length).toBe(1);
    expect(hits[0].broken).toBe(false);
    // 反排无化忌 → 不成格
    const chartNoJi = mkChart(0, {
      11: { shaStars: ['铃星'] },
      1: { shaStars: ['火星'] },
    });
    expect(detectPatterns(chartNoJi).some((r) => r.name === '火铃夹命')).toBe(false);
  });

  it('羊陀夹命败格反排+化忌 → 成格；命坐禄存 → broken（破格）', () => {
    const chart = mkChart(0, {
      11: { shaStars: ['陀罗'] },
      1: { shaStars: ['擎羊'] },
      0: { sihua: ['化忌'] },
    });
    const hits = detectPatterns(chart).filter((r) => r.name === '羊陀夹命败格');
    expect(hits.length).toBe(1);
    expect(hits[0].broken).toBe(false);
    // 破格：命坐禄存（安星法禄存永被羊陀夹，原文救应）
    const chartLu = mkChart(0, {
      11: { shaStars: ['陀罗'] },
      1: { shaStars: ['擎羊'] },
      0: { sihua: ['化忌'], auxStars: ['禄存'] },
    });
    const hitsLu = detectPatterns(chartLu).filter((r) => r.name === '羊陀夹命败格');
    expect(hitsLu.length).toBe(1);
    expect(hitsLu[0].broken).toBe(true);
  });
});
