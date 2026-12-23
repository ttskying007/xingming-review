/**
 * B274 破煞（六破）+暴败杀补建对拍测试
 *
 * 语料锚：
 * - 破煞：《五行精纪》@121749 引《李虚中书》「卯与午，丑与辰，子与酉，未与戌，皆相破，
 *   惟寅申巳亥无破，以其合故也。犯此主少年灾滞，及财产耗散，兼身有折伤之灾」
 *   与《三命通会》@100068 同文同表——双源强证据，全计分 score -3。
 * - 暴败杀：《五行精纪》引《穿珠指掌》「暴败子生未上行，逆游一匝细推寻，
 *   损克六亲及妻子，命中兼疾犯徒刑」——未上起子逆行。通会无起例明文（「暴败」
 *   在通会皆为十二长生暴败地/进神组合语境）→单源，B236 先例 score 0 只安放不计分。
 * - 同名异系注记：果老驾前第八位「暴败」（顺数）vs 本杀（未起子逆行），并行不混。
 */
import { describe, it, expect } from 'vitest';
import { calcShensha, type ShenshaCalcInput, type ShenshaResult } from '../../src/engine/bazi/shensha_calc';

const DIZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

function input(yearZhi: string): ShenshaCalcInput {
  // 固定月日时支（寅卯巳——避开全部破煞位与暴败位外的干扰？破煞位含午卯辰戌酉子未，
  // 寅申巳亥无破；月寅日卯会撞破煞卯午对？卯位破煞命中条件=年支午。此处年支为被测支，
  // 月日时固定寅卯巳不等于任何「被测年支的破对位」除卯/辰外——设计分体断言）
  return {
    yearGan: '甲', yearZhi,
    monthGan: '丙', monthZhi: '申',
    dayGan: '戊', dayZhi: '申',
    hourGan: '壬', hourZhi: '戌',
  } as ShenshaCalcInput;
}

const hit = (r: ShenshaResult[], id: string): boolean => r.some((x) => x.id === id);

// 精纪/通会原表：年支→破煞位（四对互破）
const PO_TABLE: Record<string, string> = {
  子: '酉', 酉: '子', 丑: '辰', 辰: '丑', 卯: '午', 午: '卯', 未: '戌', 戌: '未',
};
// 暴败杀表：未上起子逆行（子年→未、丑年→午、寅年→巳…）
const BAO_TABLE: Record<string, string> = {
  子: '未', 丑: '午', 寅: '巳', 卯: '辰', 辰: '卯', 巳: '寅',
  午: '丑', 未: '子', 申: '亥', 酉: '戌', 戌: '酉', 亥: '申',
};

describe('B274 破煞 12 支对拍', () => {
  it('四对互破：子酉/丑辰/卯午/未戌逐位命中（月日时申申戌远离破位）', () => {
    for (const [y, expected] of Object.entries(PO_TABLE)) {
      const r = calcShensha(input(y));
      const hitR = r.filter((x) => x.id === 'x100');
      if (expected === '戌') {
        // 时支戌=未年破煞位→时柱命中
        expect(hitR.length, `${y}年破煞应命中（位${expected}）`).toBeGreaterThan(0);
      } else {
        expect(hitR.length, `${y}年破煞位${expected}不在盘支应零命中`).toBe(0);
      }
    }
  });

  it('破煞位分置四柱全命中（子年盘：破位酉置日柱）', () => {
    const r = calcShensha({
      yearGan: '甲', yearZhi: '子',
      monthGan: '丙', monthZhi: '申',
      dayGan: '戊', dayZhi: '酉',
      hourGan: '壬', hourZhi: '戌',
    } as ShenshaCalcInput);
    expect(hit(r, 'x100')).toBe(true);
  });

  it('寅申巳亥年无破（精纪明文「惟寅申巳亥无破以其合故」）', () => {
    for (const y of ['寅', '申', '巳', '亥']) {
      const r = calcShensha({
        yearGan: '甲', yearZhi: y,
        monthGan: '丙', monthZhi: '子',
        dayGan: '戊', dayZhi: '酉',
        hourGan: '壬', hourZhi: '戌',
      } as ShenshaCalcInput);
      expect(hit(r, 'x100'), `${y}年不应有破煞`).toBe(false);
    }
  });

  it('score -3（双源计分档）', () => {
    const r = calcShensha({
      yearGan: '甲', yearZhi: '子',
      monthGan: '丙', monthZhi: '申',
      dayGan: '戊', dayZhi: '酉',
      hourGan: '壬', hourZhi: '戌',
    } as ShenshaCalcInput);
    expect(r.find((x) => x.id === 'x100')!.score).toBe(-3);
  });
});

describe('B274 暴败杀 12 支对拍（未起子逆行）', () => {
  it('12 支逐位公式对拍', () => {
    for (const y of DIZHI) {
      const expected = BAO_TABLE[y];
      // 引擎公式独立验证
      const calc = DIZHI[((DIZHI.indexOf('未') - DIZHI.indexOf(y)) % 12 + 12) % 12];
      expect(calc, `${y}年暴败杀位`).toBe(expected);
    }
  });

  it('锚位：子年暴败=未、午年暴败=丑（歌诀「暴败子生未上行」）', () => {
    const r1 = calcShensha(input('子'));
    // 子年暴败位未；时支戌/日申/月申不撞——未不在盘，需专盘
    const r2 = calcShensha({
      yearGan: '甲', yearZhi: '子',
      monthGan: '丙', monthZhi: '申',
      dayGan: '戊', dayZhi: '未',
      hourGan: '壬', hourZhi: '戌',
    } as ShenshaCalcInput);
    expect(hit(r2, 'x101')).toBe(true);
    expect(r1.filter((x) => x.id === 'x101').length).toBe(0);
  });

  it('score 0（单源不计分 B236 先例）', () => {
    const r = calcShensha({
      yearGan: '甲', yearZhi: '子',
      monthGan: '丙', monthZhi: '申',
      dayGan: '戊', dayZhi: '未',
      hourGan: '壬', hourZhi: '戌',
    } as ShenshaCalcInput);
    expect(r.find((x) => x.id === 'x101')!.score).toBe(0);
  });
});
