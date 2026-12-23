// B1887 锁：《张果星宗·统论限说》限段注记引擎
// 语料：zhangguo_xingzong.txt 180866~181476。
// 五线：X1 限宫/对照/三合分值（10/7/4）·X2 忌星入限（气孛罗计三年福三年灾）·
// X3 空限（本对照三合无星；官禄宫最凶）·X4 三方主不亡（火阴宫/土阳宫）·X5 伏段限（太阳同宫三四分力）。
// 诚实登记：七强五弱宫序/禄星当生位/终末之度定量/行年/顺逆行速度模型不实装。
import { describe, it, expect } from 'vitest';
import { assessXianlun, YANG_GONG, YIN_GONG } from '../../src/engine/qizheng/qizheng_xianlun';
import type { AstroChart, StarPosition } from '../../src/engine/types';

function mkStar(name: string, palace: string): StarPosition {
  return {
    name, palaceName: palace, mansionName: '氐', mansionDeg: 1,
    absoluteDegree: 0, sign: palace, signRuler: '', isDaytime: true,
  } as unknown as StarPosition;
}

function mkChart(stars: StarPosition[], mingGong = '子'): AstroChart {
  const map: Record<string, StarPosition> = {};
  for (const s of stars) map[s.name] = s;
  return {
    stars: map, isDaytime: true, mingGongName: mingGong,
    mingDuName: '氐', shenGongName: mingGong, shenDuName: '氐',
  } as unknown as AstroChart;
}

const P = (a: number, b: number, palace: string) => ({ startAge: a, endAge: b, palaceName: palace });

describe('B1887 统论限说', () => {
  it('1.1 阴阳宫表锁（子寅辰午申戌为阳/丑卯巳未酉亥为阴）', () => {
    expect(YANG_GONG).toEqual(['子', '寅', '辰', '午', '申', '戌']);
    expect(YIN_GONG).toEqual(['丑', '卯', '巳', '未', '酉', '亥']);
  });

  it('1.2 X1 本宫见星灾福十分', () => {
    const notes = assessXianlun(mkChart([mkStar('太阳', '午')]), [P(10, 19, '午')]);
    const hit = notes.find((n) => n.rule === '限宫分值');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('十分');
    expect(hit!.verdict).toContain('10-19');
  });

  it('1.3 X1 对照七分（限宫无星对照有）', () => {
    const notes = assessXianlun(mkChart([mkStar('太阳', '子')]), [P(20, 29, '午')]);
    const hit = notes.find((n) => n.rule === '对照分值');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('七分');
  });

  it('1.4 X1 三合四分（午限三合寅戌见星）', () => {
    const notes = assessXianlun(mkChart([mkStar('太阴', '寅')]), [P(30, 39, '午')]);
    const hit = notes.find((n) => n.rule === '三合分值');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('四分');
  });

  it('1.5 X2 忌星入限（孛在限宫）', () => {
    const notes = assessXianlun(mkChart([mkStar('月孛', '午')]), [P(40, 49, '午')]);
    const hit = notes.find((n) => n.rule === '忌星入限');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('三年内为福');
    expect(hit!.verdict).toContain('三年后反为灾');
  });

  it('1.6 X3 空限（本对照三合全空）', () => {
    const notes = assessXianlun(mkChart([mkStar('太阳', '午')]), [P(50, 59, '亥')]);
    const hit = notes.find((n) => n.rule === '空限');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('空限');
    expect(hit!.verdict).toContain('多灾凶');
  });

  it('1.7 X3 官禄宫空限最凶（命子宫→官禄=申，申空限）', () => {
    const notes = assessXianlun(mkChart([mkStar('太阳', '未')], '子'), [P(46, 55, '申')]);
    const hit = notes.find((n) => n.rule === '官禄空限');
    expect(hit).toBeTruthy();
  });

  it('1.8 X4 火在阴宫有厄不亡', () => {
    const notes = assessXianlun(mkChart([mkStar('火星', '卯')]), [P(10, 19, '卯')]);
    const hit = notes.find((n) => n.rule === '三方主不亡');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('不亡');
  });

  it('1.9 X4 土在阳宫有厄不亡', () => {
    const notes = assessXianlun(mkChart([mkStar('土星', '午')]), [P(10, 19, '午')]);
    const hit = notes.find((n) => n.rule === '三方主不亡');
    expect(hit).toBeTruthy();
  });

  it('1.10 X5 伏段限（星与太阳同宫三四分力）', () => {
    const notes = assessXianlun(mkChart([mkStar('太阳', '午'), mkStar('金星', '午')]), [P(10, 19, '午')]);
    const hit = notes.find((n) => n.rule === '伏段限');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('三四分力');
  });

  it('1.11 语证结构锁（每条带古籍引文）', () => {
    const notes = assessXianlun(mkChart([mkStar('月孛', '午'), mkStar('太阳', '午')]), [P(10, 19, '午')]);
    for (const n of notes) {
      expect(n.quote.length).toBeGreaterThan(10);
      expect(n.ageRange).toMatch(/^\d+-\d+$/);
    }
  });

  it('1.12 多限段批量（三段各产注记）', () => {
    const notes = assessXianlun(
      mkChart([mkStar('太阳', '午')]),
      [P(10, 19, '午'), P(20, 29, '子'), P(30, 39, '辰')],
    );
    expect(notes.length).toBeGreaterThanOrEqual(3);
  });
});
