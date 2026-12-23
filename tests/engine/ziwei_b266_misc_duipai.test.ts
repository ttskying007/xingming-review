/**
 * B266 紫微杂曜五表取证审计对拍
 *
 * 取证结论（docs/问题发现台账.md B266 行）：
 * - 天医：协纪/星历考原·总要历「天医者正月起戌顺行十二辰」（曹震圭：三合后辰=月建墓库支，
 *   正月寅→戌=月建+8）。八字 DSL 层同律已锚（bazi_fude_deadcode_duipai「正月起戌」）。
 *   旧「正月起丑」表废置。
 * - 禄勋：张果星宗·地支吉凶星例「禄勋：主勋禄，寅卯巳午巳午申酉亥子」=年干十干禄位
 *   （甲寅乙卯丙戊巳丁己午庚申辛酉壬亥癸子），与同表天厨行（B263 勘误表）全互证。
 *   旧年支三合墓库（mod4）表废置。
 * - 金匮：协纪·选择宗镜「打头火即三合旺方又为金匮将星」明文（寅午戌在午/巳酉丑在酉/
 *   申子辰在子/亥卯未在卯）=三合旺方；数值与旧「三合帝旺」表全等，仅换锚注记，安放不变。
 * - 月空：协纪天宝历「正五九月壬二六十月庚三七十一月丙四八十二月甲」系月干日神（需日柱
 *   承载），紫微宫位层不可诚实表达→移除（B249/B263/B265 na 化先例）。
 * - 天财/天耗：张果「天财」=月躔箕宿化名（月宿系）、「天耗」=十干化曜第四曜，均非宫位安星；
 *   紫微本系已有天才与博士十二神天耗（禄存起）→T4 年干顺行表移除。
 * - 天赦：季节→支表（春寅夏午秋申冬子）系八字日柱干支组合「春戊寅夏甲午秋戊申冬甲子」
 *   丢干存支混植；紫微宫位层无法承载干支组合→整块 defer 注记（B260 擎天/游奕先例）。
 */
import { describe, it, expect } from 'vitest';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { MISC_STAR_PROPERTIES, MISC_STAR_SCORES } from '../../src/engine/ziwei/ziwei_misc_stars.ts';

const DIZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'] as const;
const GAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'] as const;

function palaceWith(chart: ReturnType<typeof calculateZiweiChart>, star: string): number {
  const i = chart.palaces.findIndex(p => p.miscStars?.includes(star));
  return i;
}

/** 构造指定年干/农历月的盘（日/时固定），返回杂曜所在宫索引 */
function miscPos(yearGan: string, yearZhi: string, lunarYear: number, lunarMonth: number) {
  const chart = calculateZiweiChart({
    lunarYear, lunarMonth, lunarDay: 15, hour: 6,
    yearGan, yearZhi, gender: 'male',
  } as any);
  return chart;
}

describe('B266 天医=协纪正月起戌顺行（月建+8）', () => {
  const months = [
    [1, 10], [2, 11], [3, 0], [4, 1], [5, 2], [6, 3],
    [7, 4], [8, 5], [9, 6], [10, 7], [11, 8], [12, 9],
  ] as const;
  for (const [m, expectIdx] of months) {
    it(`农历${m}月天医在${DIZHI[expectIdx]}宫`, () => {
      const chart = miscPos('庚', '午', 1990, m);
      const i = palaceWith(chart, '天医');
      expect(i, `农历${m}月天医应在${DIZHI[expectIdx]}宫`).toBe(expectIdx);
    });
  }
  it('负断言：旧表正月丑位（1）不应再有天医', () => {
    const chart = miscPos('庚', '午', 1990, 1);
    expect(chart.palaces[1].miscStars).not.toContain('天医');
  });
});

describe('B266 禄勋=年干十干禄（张果地支吉凶星例）', () => {
  const luxun = [2, 3, 5, 6, 5, 6, 8, 9, 11, 0] as const; // 甲寅乙卯丙巳丁午戊巳己午庚申辛酉壬亥癸子
  for (let g = 0; g < 10; g++) {
    it(`${GAN[g]}年禄勋在${DIZHI[luxun[g]]}宫`, () => {
      const chart = miscPos(GAN[g], '子', 1984 + g, 6);
      const i = palaceWith(chart, '禄勋');
      expect(i, `${GAN[g]}年禄勋应在${DIZHI[luxun[g]]}宫`).toBe(luxun[g]);
    });
  }
  it('负断言：旧三合墓库表（庚年→辰4）不再命中', () => {
    const chart = miscPos('庚', '子', 1992, 6);
    expect(chart.palaces[4].miscStars).not.toContain('禄勋');
  });
});

describe('B266 金匮=三合旺方（协纪打头火/金匮将星明文）', () => {
  const cases = [
    ['子', 0, 0], ['丑', 9, 1], ['午', 6, 6], ['卯', 3, 3],
  ] as const; // [年支, 期望宫, lunarYear 对应支]
  for (const [zhi, expectIdx] of cases) {
    it(`${zhi}年金匮在${DIZHI[expectIdx]}宫（旺方）`, () => {
      const y = 1984 + ((DIZHI as readonly string[]).indexOf(zhi));
      const chart = miscPos('甲', zhi, y, 6);
      const i = palaceWith(chart, '金匮');
      expect(i, `${zhi}年金匮应在${DIZHI[expectIdx]}宫`).toBe(expectIdx);
    });
  }
});

describe('B266 移除组（月空/天财/T4 天耗）不再安放', () => {
  it('全 12 月无月空、全年干无天财', () => {
    for (let m = 1; m <= 12; m++) {
      const chart = miscPos('庚', '午', 1990, m);
      expect(palaceWith(chart, '月空'), `${m}月不应有月空`).toBe(-1);
      expect(palaceWith(chart, '天财'), `${m}月不应有天财`).toBe(-1);
    }
    for (let g = 0; g < 10; g++) {
      const chart = miscPos(GAN[g], '子', 1984 + g, 6);
      expect(palaceWith(chart, '天财')).toBe(-1);
    }
  });
  it('T4 天耗移除后不再于旧年干顺行位（甲年午宫）安放', () => {
    const chart = miscPos('甲', '子', 1984, 6);
    expect(chart.palaces[6].miscStars, '旧 T4 甲年午宫天耗不再安放').not.toContain('天耗');
  });
});

describe('B266 天赦 defer 移除（季节→支表废置）', () => {
  it('引擎不再按月份安放天赦（旧季节位无天赦）', () => {
    for (let m = 1; m <= 12; m++) {
      const chart = miscPos('庚', '午', 1990, m);
      // 季节位：春(1-3月)寅2、夏(4-6)午6、秋(7-9)申8、冬(10-12)子0 不应命中
      const seasonPalace = m <= 3 ? 2 : m <= 6 ? 6 : m <= 9 ? 8 : 0;
      expect(chart.palaces[seasonPalace].miscStars, `${m}月旧季节位不应有天赦`).not.toContain('天赦');
    }
  });
});

describe('B266 属性/评分表一致性', () => {
  it('月空/天财从属性与评分表移除；天赦/天耗属性保留', () => {
    const names = MISC_STAR_PROPERTIES.map(p => p.name);
    expect(names).not.toContain('月空');
    expect(names).not.toContain('天财');
    expect(names).not.toContain('天赦'); // defer 移除（B243/B260 先例）
    expect(names).toContain('天耗'); // 博士系本体保留
    expect(MISC_STAR_SCORES['月空']).toBeUndefined();
    expect(MISC_STAR_SCORES['天财']).toBeUndefined();
    expect(MISC_STAR_SCORES['天赦']).toBeUndefined();
  });
});
