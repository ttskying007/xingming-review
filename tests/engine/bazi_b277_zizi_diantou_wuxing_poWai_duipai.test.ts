/**
 * B277 自缢杀+点头杀+无形鬼+破外杀补建对拍测试
 *
 * 语料锚：
 * - 自缢杀（双源）：精纪 @122191「戌人巳巳人戌辰人亥亥人辰寅人未未人寅卯人申申人卯
 *   午人丑丑人午子人酉酉人子，是五行反击处，大忌相克天元是墓，更有天中官符大耗者，
 *   自缢之人也」+通会 @98700 同表互证（「戌人己」两源同为戌人巳形讹，合校得十二对）
 *   ——双源全计分 score -4。
 * - 点头杀（精纪单源 @124586）：「戊寅戊申庚寅庚申辛巳辛亥以上日时犯更带元辰者，
 *   君子主血疾小人徒配妇人主血危日上损妻时上损子」→score 0。
 * - 无形鬼（精纪单源 @124586）：「甲午丁酉己巳庚子辛亥壬申壬寅癸卯以上重迭犯者，
 *   如甲午见甲午是也，主横发横死」→score 0。
 * - 破外杀（精纪单源 @124586）：「各第二位相对处是：寅卯辰人酉巳午未人子申酉戌人卯
 *   亥子丑人午，以上日时胎犯之主外家破散人财」（胎位缺→日时二柱注记）→score 0。
 * - 甄别：流血神（命宫依赖 defer）、离乡杀（三合旺位=将星同位不入 B271 蓦越先例）。
 */
import { describe, it, expect } from 'vitest';
import { calcShensha, type ShenshaCalcInput, type ShenshaResult } from '../../src/engine/bazi/shensha_calc';

function mk(y: [string, string], m: [string, string], d: [string, string], h: [string, string]): ShenshaCalcInput {
  return {
    yearGan: y[0], yearZhi: y[1], monthGan: m[0], monthZhi: m[1],
    dayGan: d[0], dayZhi: d[1], hourGan: h[0], hourZhi: h[1],
  } as ShenshaCalcInput;
}

const hit = (r: ShenshaResult[], id: string): boolean => r.some((x) => x.id === id);

describe('B277 自缢杀（五行反击处十二对）', () => {
  const PAIRS: Record<string, string> = {
    戌: '巳', 巳: '戌', 辰: '亥', 亥: '辰', 寅: '未', 未: '寅',
    卯: '申', 申: '卯', 午: '丑', 丑: '午', 子: '酉', 酉: '子',
  };

  for (const [yz, target] of Object.entries(PAIRS)) {
    it(`${yz}人见${target}命中（位置日柱）`, () => {
      // 月支避开全部反击对支集（用戌/巳/亥外支有难度——用月支=巳会误命中辰人盘？
      // 保守：月支取戌巳亥辰未寅申卯丑午酉子中最少干扰者。此处直接构造月支=与被测对无关的对子中点集外支）
      const busy = new Set(Object.values(PAIRS));
      const mz = yz === '寅' ? '戌' : '寅'; // 月支避开反击对支集
      const r = calcShensha(mk(['甲', yz], ['丙', mz], ['戊', target], ['壬', yz === '酉' ? '戌' : '酉']));
      expect(hit(r, 'x107'), `${yz}人${target}位应命中自缢杀`).toBe(true);
      void busy;
    });
  }

  it('反击位不在盘支零命中', () => {
    const r = calcShensha(mk(['甲', '子'], ['丙', '寅'], ['戊', '午'], ['壬', '戌']));
    // 子人反击位=酉；盘支寅午戌均非酉→零命中
    expect(hit(r, 'x107')).toBe(false);
  });

  it('score -4（双源计分档）', () => {
    const r = calcShensha(mk(['甲', '子'], ['丙', '寅'], ['戊', '酉'], ['壬', '戌']));
    expect(r.find((x) => x.id === 'x107')!.score).toBe(-4);
  });
});

describe('B277 点头杀（六组日时干支，单源不计分）', () => {
  const CASES: Array<[string, string]> = [
    ['戊', '寅'], ['戊', '申'], ['庚', '寅'], ['庚', '申'], ['辛', '巳'], ['辛', '亥'],
  ];

  for (const [gan, zhi] of CASES) {
    it(`${gan}${zhi}日命中`, () => {
      const r = calcShensha(mk(['甲', '子'], ['丙', '寅'], [gan, zhi], ['壬', '戌']));
      expect(hit(r, 'x108')).toBe(true);
    });
  }

  it('年/月柱不触发（仅日时柱）', () => {
    const r = calcShensha(mk(['戊', '寅'], ['戊', '申'], ['甲', '子'], ['壬', '戌']));
    expect(hit(r, 'x108')).toBe(false);
  });

  it('score 0（单源不计分）', () => {
    const r = calcShensha(mk(['甲', '子'], ['丙', '寅'], ['戊', '寅'], ['壬', '戌']));
    expect(r.find((x) => x.id === 'x108')!.score).toBe(0);
  });
});

describe('B277 无形鬼（八组干支重迭，单源不计分）', () => {
  it('甲午见甲午重迭命中', () => {
    const r = calcShensha(mk(['甲', '午'], ['丙', '寅'], ['甲', '午'], ['壬', '戌']));
    expect(hit(r, 'x109')).toBe(true);
  });

  it('单现不命中（重迭条件）', () => {
    const r = calcShensha(mk(['甲', '午'], ['丙', '寅'], ['戊', '子'], ['壬', '戌']));
    expect(hit(r, 'x109')).toBe(false);
  });

  it('非八组干支重迭不命中', () => {
    const r = calcShensha(mk(['甲', '子'], ['甲', '子'], ['戊', '寅'], ['壬', '戌']));
    expect(hit(r, 'x109')).toBe(false);
  });

  it('score 0', () => {
    const r = calcShensha(mk(['甲', '午'], ['丙', '寅'], ['甲', '午'], ['壬', '戌']));
    expect(r.find((x) => x.id === 'x109')!.score).toBe(0);
  });
});

describe('B277 破外杀（三会方冲位查日时柱，单源不计分）', () => {
  const TABLE: Array<[string, string]> = [
    ['寅', '酉'], ['卯', '酉'], ['辰', '酉'],
    ['巳', '子'], ['午', '子'], ['未', '子'],
    ['申', '卯'], ['酉', '卯'], ['戌', '卯'],
    ['亥', '午'], ['子', '午'], ['丑', '午'],
  ];

  for (const [yz, target] of TABLE) {
    it(`${yz}人破外位${target}（时柱）命中`, () => {
      const r = calcShensha(mk(['甲', yz], ['丙', '寅'], ['戊', '午'], ['壬', target]));
      expect(hit(r, 'x110'), `${yz}人见${target}应命中破外杀`).toBe(true);
    });
  }

  it('年/月柱不触发', () => {
    const r = calcShensha(mk(['甲', '寅'], ['丙', '酉'], ['戊', '午'], ['壬', '戌']));
    expect(hit(r, 'x110')).toBe(false);
  });

  it('score 0', () => {
    const r = calcShensha(mk(['甲', '寅'], ['丙', '寅'], ['戊', '午'], ['壬', '酉']));
    expect(r.find((x) => x.id === 'x110')!.score).toBe(0);
  });
});
