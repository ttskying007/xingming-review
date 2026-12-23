// B1885 锁：《张果星宗·诸煞秘要赋》注记引擎
// 语料：zhangguo_xingzong.txt【诸煞秘要赋】179471~181476。
// 诚实登记：限运类（三杀限/四马宫老不寿/空限官禄）不实装（限运数据模型缺失）。
import { describe, it, expect } from 'vitest';
import { assessZhushaMiyao, ZHUSHA_PALACES, RENDU_DETAILS } from '../../src/engine/qizheng/qizheng_zhusha_miyao';
import type { AstroChart, StarPosition } from '../../src/engine/types';

function mkStar(name: string, palace: string, mansion: string): StarPosition {
  return {
    name, palaceName: palace, mansionName: mansion, mansionDeg: 1,
    absoluteDegree: 0, sign: palace, signRuler: '', isDaytime: true,
  } as unknown as StarPosition;
}

function mkChart(opts: {
  mingGong?: string;
  stars?: StarPosition[];
  yearGan?: string;
  yearZhi?: string;
}): AstroChart {
  const stars: Record<string, StarPosition> = {};
  for (const s of opts.stars ?? []) stars[s.name] = s;
  return {
    stars,
    isDaytime: true,
    mingGongName: opts.mingGong ?? '辰',
    mingDuName: '氐',
    shenGongName: opts.mingGong ?? '辰',
    shenDuName: '氐',
    bazi: { year: { gan: opts.yearGan ?? '甲', zhi: opts.yearZhi ?? '子' } },
  } as unknown as AstroChart;
}

describe('B1885 诸煞秘要赋', () => {
  it('1.1 四煞地支宫表锁（阳刃子午卯酉/劫亡寅申巳亥/三杀辰戌丑未/的煞巳酉丑）', () => {
    expect(ZHUSHA_PALACES['阳刃']).toEqual(['子', '午', '卯', '酉']);
    expect(ZHUSHA_PALACES['劫煞']).toEqual(['寅', '申', '巳', '亥']);
    expect(ZHUSHA_PALACES['三杀']).toEqual(['辰', '戌', '丑', '未']);
    expect(ZHUSHA_PALACES['的煞']).toEqual(['巳', '酉', '丑']);
  });

  it('1.2 阳刃灾期细目表锁（甲卯尾2氐1/乙辰氐0轸10/丙戊午张14柳4/庚酉毕5胃3）', () => {
    expect(RENDU_DETAILS).toHaveLength(5);
    const jia = RENDU_DETAILS.find((d) => d.gan === '甲');
    expect(jia?.palace).toBe('卯');
    expect(jia?.enterMansion).toBe('尾');
    expect(jia?.exitMansion).toBe('氐');
    const geng = RENDU_DETAILS.find((d) => d.gan === '庚');
    expect(geng?.enterMansion).toBe('毕');
    expect(geng?.enterDeg).toBe(5);
  });

  it('1.3 命坐煞宫注记（命坐酉=阳刃+的煞，只注一宫）', () => {
    const c = mkChart({ mingGong: '酉' });
    const notes = assessZhushaMiyao(c);
    const mingSha = notes.find((n) => n.rule === '命坐煞宫');
    expect(mingSha).toBeTruthy();
    expect(mingSha!.verdict).toContain('酉');
  });

  it('1.4 阳刃灾期注记（甲年生人→卯刃尾氐灾期）', () => {
    const c = mkChart({ yearGan: '甲' });
    const notes = assessZhushaMiyao(c);
    const rd = notes.find((n) => n.rule === '阳刃灾期');
    expect(rd).toBeTruthy();
    expect(rd!.verdict).toContain('甲生人卯');
    expect(rd!.verdict).toContain('尾2');
  });

  it('1.5 别夫离妇（月孛坐阳刃宫午）', () => {
    const c = mkChart({ stars: [mkStar('月孛', '午', '星')] });
    const notes = assessZhushaMiyao(c);
    const hit = notes.find((n) => n.rule === '别夫离妇');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('生离死别');
  });

  it('1.6 卯刃带金（金星在卯）', () => {
    const c = mkChart({ stars: [mkStar('金星', '卯', '氐')] });
    const notes = assessZhushaMiyao(c);
    const hit = notes.find((n) => n.rule === '卯刃带金');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('痨');
  });

  it('1.7 金孛插花（金孛同宫申）', () => {
    const c = mkChart({ stars: [mkStar('金星', '申', '参'), mkStar('月孛', '申', '井')] });
    const notes = assessZhushaMiyao(c);
    const hit = notes.find((n) => n.rule === '金孛插花');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('色欲');
  });

  it('1.8 土罗持刃（罗睺坐午阳刃宫）', () => {
    const c = mkChart({ stars: [mkStar('罗睺', '午', '星')] });
    const notes = assessZhushaMiyao(c);
    const hit = notes.find((n) => n.rule === '土罗持刃');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('凶顽');
  });

  it('1.9 孛坐咸池（子年咸池在酉+孛坐酉）', () => {
    const c = mkChart({ yearZhi: '子', stars: [mkStar('月孛', '酉', '胃')] });
    const notes = assessZhushaMiyao(c);
    const hit = notes.find((n) => n.rule === '孛坐咸池');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('咸池');
  });

  it('1.10 劫杀虎咬（金星在寅）', () => {
    const c = mkChart({ stars: [mkStar('金星', '寅', '斗')] });
    const notes = assessZhushaMiyao(c);
    const hit = notes.find((n) => n.rule === '劫杀虎咬');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('虎咬');
  });

  it('1.11 亡神蛇伤（土星在巳）', () => {
    const c = mkChart({ stars: [mkStar('土星', '巳', '轸')] });
    const notes = assessZhushaMiyao(c);
    const hit = notes.find((n) => n.rule === '亡神蛇伤');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('蛇伤');
  });

  it('1.12 干净盘无注记（无煞无刃）', () => {
    const c = mkChart({ mingGong: '辰', stars: [mkStar('太阳', '亥', '壁')] });
    const notes = assessZhushaMiyao(c);
    // 甲年仍有「阳刃灾期」线（年干轴恒出），但组合判语应无
    expect(notes.find((n) => n.rule === '别夫离妇')).toBeUndefined();
    expect(notes.find((n) => n.rule === '金孛插花')).toBeUndefined();
  });

  it('1.13 语证引文锁（每条注记带古籍原文）', () => {
    const c = mkChart({ stars: [mkStar('月孛', '午', '星')] });
    for (const n of assessZhushaMiyao(c)) {
      expect(n.quote.length).toBeGreaterThan(8);
      expect(n.rule.length).toBeGreaterThan(1);
    }
  });
});
