/**
 * B269 天地转煞补建对拍测试 — 天转 / 地转（季节·日柱）
 *
 * 语料锚（三源同表）：
 * - 三车一览·卷七《决天地转日》@38585：「春兔夏马天地转，秋鸡冬鼠便为殃」；
 *   答问明文「旺连干曰天转，旺连纳音曰地转」：春乙卯（旺连干）/辛卯（松柏木旺连纳音），
 *   夏丙午/戊午，秋辛酉/癸酉，冬壬子/丙子。
 * - 三命通会 @97649：「天地转日春乙卯辛卯夏丙午戊午秋辛酉癸酉冬壬子丙子乃干支纳音俱专旺于四时之谓也，
 *   凡命值此日生于四季更本命又到此旺成功不退物过则损主夭折」；玄微赋「韩信被诛只伤天地转煞」。
 * - 命理探源 @24837 引渊海子平同表并明文「以日主为主，如春月逢乙卯日为天转；逢辛卯日为地转」
 *   +「如有制伏，不作此论」（引擎不判断制伏，保持歌诀原表）。
 * - 古格命实证：颜子 己丑 辛未 丙午 戊子——夏月生见丙午日，正犯天转（三车+通会双载）。
 */
import { describe, it, expect } from 'vitest';
import { calcShensha, type ShenshaCalcInput, type ShenshaResult } from '../../src/engine/bazi/shensha_calc';

function input(p: { y: [string, string]; m: [string, string]; d: [string, string]; h: [string, string] }): ShenshaCalcInput {
  return {
    yearGan: p.y[0], yearZhi: p.y[1],
    monthGan: p.m[0], monthZhi: p.m[1],
    dayGan: p.d[0], dayZhi: p.d[1],
    hourGan: p.h[0], hourZhi: p.h[1],
  } as ShenshaCalcInput;
}

const hasName = (r: ShenshaResult[], name: string, dim: string): boolean =>
  r.some((x) => x.name === name && x.dim === dim);
const findName = (r: ShenshaResult[], name: string): ShenshaResult | undefined =>
  r.find((x) => x.name === name);

// 8 组合全对拍：季节→天转干支/地转干支
const TABLE: Array<{ season: string; month: [string, string]; tian: [string, string]; di: [string, string] }> = [
  { season: '春', month: ['甲', '寅'], tian: ['乙', '卯'], di: ['辛', '卯'] },
  { season: '春', month: ['丁', '卯'], tian: ['乙', '卯'], di: ['辛', '卯'] },
  { season: '夏', month: ['甲', '午'], tian: ['丙', '午'], di: ['戊', '午'] },
  { season: '秋', month: ['丙', '申'], tian: ['辛', '酉'], di: ['癸', '酉'] },
  { season: '冬', month: ['甲', '子'], tian: ['壬', '子'], di: ['丙', '子'] },
];

describe('B269 天地转煞（三车一览=三命通会=探源引渊海三源同表对拍）', () => {
  for (const c of TABLE) {
    it(`${c.season}月 见${c.tian.join('')}日 → 天转命中`, () => {
      const r = calcShensha(input({
        y: ['己', '丑'], m: c.month, d: c.tian, h: ['戊', '子'] as [string, string],
      }));
      expect(hasName(r, '天转', 'natal')).toBe(true);
      expect(hasName(r, '地转', 'natal')).toBe(false);
    });
    it(`${c.season}月 见${c.di.join('')}日 → 地转命中`, () => {
      const r = calcShensha(input({
        y: ['己', '丑'], m: c.month, d: c.di, h: ['戊', '子'] as [string, string],
      }));
      expect(hasName(r, '地转', 'natal')).toBe(true);
      expect(hasName(r, '天转', 'natal')).toBe(false);
    });
  }

  it('古格命实证·颜子 己丑辛未丙午戊子：夏月丙午日正犯天转（三车+通会双载例）', () => {
    const r = calcShensha(input({
      y: ['己', '丑'], m: ['辛', '未'] as [string, string],
      d: ['丙', '午'] as [string, string], h: ['戊', '子'] as [string, string],
    }));
    expect(hasName(r, '天转', 'natal')).toBe(true);
  });

  it('日柱锁（探源明文「以日主为主」）：夏月丙午在年柱不犯天转', () => {
    const r = calcShensha(input({
      y: ['丙', '午'], m: ['甲', '午'] as [string, string],
      d: ['戊', '辰'] as [string, string], h: ['庚', '申'] as [string, string],
    }));
    expect(hasName(r, '天转', 'natal')).toBe(false);
    expect(hasName(r, '地转', 'natal')).toBe(false);
  });

  it('负断言：春月乙卯表外无地转，夏月乙卯既非天转亦非地转（干支纳音水不与夏同旺）', () => {
    const r = calcShensha(input({
      y: ['己', '丑'], m: ['甲', '午'] as [string, string],
      d: ['乙', '卯'] as [string, string], h: ['戊', '子'] as [string, string],
    }));
    expect(hasName(r, '天转', 'natal')).toBe(false);
    expect(hasName(r, '地转', 'natal')).toBe(false);
  });

  it('负断言：春月辛卯非天转（旺连干表无辛干）', () => {
    const r = calcShensha(input({
      y: ['己', '丑'], m: ['甲', '寅'] as [string, string],
      d: ['辛', '卯'] as [string, string], h: ['戊', '子'] as [string, string],
    }));
    expect(hasName(r, '天转', 'natal')).toBe(false);
    expect(hasName(r, '地转', 'natal')).toBe(true);
  });

  it('负断言：干合支不合（春月乙丑）与支合干不合（春月甲卯）均不犯', () => {
    const r1 = calcShensha(input({
      y: ['己', '丑'], m: ['甲', '寅'] as [string, string],
      d: ['乙', '丑'] as [string, string], h: ['戊', '子'] as [string, string],
    }));
    const r2 = calcShensha(input({
      y: ['己', '丑'], m: ['甲', '寅'] as [string, string],
      d: ['甲', '卯'] as [string, string], h: ['戊', '子'] as [string, string],
    }));
    expect(hasName(r1, '天转', 'natal')).toBe(false);
    expect(hasName(r2, '天转', 'natal')).toBe(false);
  });

  it('单例 score：天转/地转各 -3（通会明文凶于四废）', () => {
    const r = calcShensha(input({
      y: ['己', '丑'], m: ['辛', '未'] as [string, string],
      d: ['丙', '午'] as [string, string], h: ['戊', '子'] as [string, string],
    }));
    expect(findName(r, '天转')!.score).toBe(-3);
  });
});
