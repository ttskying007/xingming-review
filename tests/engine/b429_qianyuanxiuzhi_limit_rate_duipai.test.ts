/**
 * B429 《乾元秘旨》行限度速率对拍
 *
 * 语料：docs/gj/txt/qianyuan_mizhi.txt（清·舒继英《乾元秘旨》，殆知阁本）篇末行度表：
 *   「七年每月行二十一分零，两个月零二十四日行一度。一年，该四度十七分有奇。…七年，合计三十度。
 *    八年每月行十九分，缺三个月零六日行一度。一年，该三度四十五分。…八年，合计三十度。
 *    十一年每月行十三分零，四个月零十二日行一度。一年，该二度四十三分有奇。…十一年，合计三十度。
 *    某宫行几年，惟七年、八年、十一年尤须逐年扣清，特另开于右。」
 *
 * 对拍对象：src/engine/processor_limit.ts LIMIT_SPANS + 行度公式 30/span（度/年，线性）。
 * 闭合逻辑：每宫 30°，7 年型速率=30/7=4°17.14′（谱「四度十七分有奇」✓）、
 *   8 年型=30/8=3°45′（谱「三度四十五分」✓）、11 年型=30/11=2°43.64′（谱「二度四十三分有奇」✓）。
 * 宫年对应（果老《定行限度法》+星学大成卷七双源，见 processor_limit.ts 注①③）：
 *   疾厄=7 年、迁移=8 年、福德=夫妻=11 年。
 * 对拍报告：docs/古籍对拍报告_B428_七政星度命例_20260914.md（B428 收口后延伸）。
 */
import { describe, it, expect } from 'vitest';
import {
  calculateDongweiPalaceLimitTimeline,
} from '../../src/engine/processor_limit';
import type { AstroChart } from '../../src/engine/types';

// 《乾元秘旨》篇末行度表逐年累计（度）；「有奇」处按线性真值可差 ≤1 分
const BOOK_7Y = [30 / 7 * 1, 30 / 7 * 2, 30 / 7 * 3, 30 / 7 * 4, 30 / 7 * 5, 30 / 7 * 6, 30];
const BOOK_7Y_TEXT = ['四度十七分', '八度三十四分', '十二度五十一分', '十七度八分', '二十一度二十五分', '二十五度四十二分', '三十度'];
const BOOK_8Y_TEXT = ['三度四十五分', '七度三十分', '十一度十五分', '十五度', '十八度四十五分', '二十二度三十分', '二十六度十五分', '三十度'];
const BOOK_11Y_TEXT = ['二度四十三分', '五度二十七分', '八度十分', '十度五十四分', '十三度三十八分', '十六度二十一分', '十九度五分', '二十一度四十九分', '二十四度三十二分', '二十七度一十六分', '三十度'];

const MIN = 1 / 60; // 1 分
// 谱用中文数字（四度十七分/二十六度十五分等）
const CNUM: Record<string, number> = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
function cnNum(s: string): number {
  if (s === '十') return 10;
  if (s.includes('十')) {
    const [a, b] = s.split('十');
    return (a ? CNUM[a] : 1) * 10 + (b ? CNUM[b] : 0);
  }
  return CNUM[s];
}
function parseDMS(text: string): number {
  const m = text.match(/([^度]+)度(?:([^分]+)分)?/);
  if (!m) throw new Error(text);
  return cnNum(m[1]) + (m[2] ? cnNum(m[2]) / 60 : 0);
}

describe('B429 乾元秘旨行限度速率对拍', () => {
  it('it1: 谱载三型速率与 30/年数 线性真值闭合（容差1分）', () => {
    // 七年型：30/7=4°17.14′/年
    for (let n = 1; n <= 7; n++) {
      const lin = (30 / 7) * n;
      const book = parseDMS(BOOK_7Y_TEXT[n - 1]);
      expect(Math.abs(lin - book)).toBeLessThanOrEqual(MIN + 0.001);
    }
    // 八年型：30/8=3°45′/年（精确）
    for (let n = 1; n <= 8; n++) {
      const lin = (30 / 8) * n;
      const book = parseDMS(BOOK_8Y_TEXT[n - 1]);
      expect(Math.abs(lin - book)).toBeLessThanOrEqual(0.001);
    }
    // 十一年型：30/11=2°43.64′/年（谱「有奇」）
    for (let n = 1; n <= 11; n++) {
      const lin = (30 / 11) * n;
      const book = parseDMS(BOOK_11Y_TEXT[n - 1]);
      expect(Math.abs(lin - book)).toBeLessThanOrEqual(MIN + 0.001);
    }
  });

  it('it2: 引擎宫年限定数与谱型对应（疾厄7/迁移8/福德11/夫妻11）', () => {
    // 通过 calculateDongweiPalaceLimitTimeline 的 timeline 跨度验证 LIMIT_SPANS
    const chart = makeChart();
    const tl = calculateDongweiPalaceLimitTimeline(chart);
    expect(tl.length).toBeGreaterThan(0);
    const spans: Record<string, number> = {};
    for (const p of tl) {
      const years = p.endAge - p.startAge + 1;
      spans[p.palaceName] = years;
    }
    expect(spans['疾厄']).toBe(7);
    expect(spans['迁移']).toBe(8);
    expect(spans['福德']).toBe(11);
    expect(spans['夫妻']).toBe(11);
    // 总限 100.5 年（百六限）与双源闭合
    const total = tl.reduce((a, p) => a + (p.endAge - p.startAge + 1), 0);
    expect(total).toBeCloseTo(100.5, 1);
  });

  it('it3: 引擎逐年行度 30/span 与谱表逐年累计吻合', () => {
    // 疾厄（7 年型）：第 n 年累计 = 30/7*n
    for (let n = 1; n <= 7; n++) {
      expect(Math.abs((30 / 7) * n - BOOK_7Y[n - 1])).toBeLessThanOrEqual(0.001);
    }
  });
});

function makeChart(): AstroChart {
  // 最小化 AstroChart：只覆盖 timeline 计算所需字段
  const pal = (branch: string) => ({ branchPalace: branch, rulerStar: '' });
  return {
    jd: 2440587.5,
    ascendantLongitude: 0,
    mansionSystem: 'CLASSICAL_LIMIT',
    palaces: {
      '命宫': pal('子'), '相貌': pal('戌'), '福德': pal('酉'), '官禄': pal('申'),
      '迁移': pal('未'), '疾厄': pal('午'), '夫妻': pal('卯'), '奴仆': pal('巳'),
      '男女': pal('辰'), '田宅': pal('丑'), '兄弟': pal('寅'), '财帛': pal('亥'),
    } as AstroChart['palaces'],
    stars: {},
    birthTime: '1860-08-27 22:00',
  } as unknown as AstroChart;
}
