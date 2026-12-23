// B1889 锁：《张果星宗·诸煞倒限》十忌+诸煞歌断
// 语料：zhangguo_xingzong.txt 181476~182700。
// 六线：身命临煞/三煞日月同宫吉断/的煞巳·酉·丑三组合/阳刃相貌宫/煞落空亡凶减。
// 诚实登记：飞廉宫位表缺/限段判定/生旺休囚四季昼夜分论/天盘加盘不实装。
import { describe, it, expect } from 'vitest';
import { assessZhushaDaoxian, ZHUSHI } from '../../src/engine/qizheng/qizheng_zhusha_daoxian';
import type { AstroChart, StarPosition } from '../../src/engine/types';

function mkStar(name: string, palace: string): StarPosition {
  return {
    name, palaceName: palace, mansionName: '氐', mansionDeg: 1,
    absoluteDegree: 0, sign: palace, signRuler: '', isDaytime: true,
  } as unknown as StarPosition;
}

function mkChart(opts: {
  stars?: StarPosition[];
  mingGong?: string;
  shenGong?: string;
  yearGan?: string;
  yearZhi?: string;
}): AstroChart {
  const map: Record<string, StarPosition> = {};
  for (const s of opts.stars ?? []) map[s.name] = s;
  return {
    stars: map, isDaytime: true, mingGongName: opts.mingGong ?? '辰',
    mingDuName: '氐', shenGongName: opts.shenGong ?? opts.mingGong ?? '辰', shenDuName: '氐',
    bazi: { year: { gan: opts.yearGan ?? '甲', zhi: opts.yearZhi ?? '子' } },
  } as unknown as AstroChart;
}

describe('B1889 诸煞倒限', () => {
  it('1.1 十忌清单锁（十条全序）', () => {
    expect(ZHUSHI).toHaveLength(10);
    expect(ZHUSHI[0]).toContain('飞星破禄');
    expect(ZHUSHI[1]).toContain('马落空亡');
    expect(ZHUSHI[2]).toContain('太岁当头');
    expect(ZHUSHI[9]).toContain('母星克令');
  });

  it('1.2 命宫临煞（命坐午=阳刃，主破刑）', () => {
    const notes = assessZhushaDaoxian(mkChart({ mingGong: '午' }));
    const hit = notes.find((n) => n.rule === '命宫临煞');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('阳刃');
    expect(hit!.verdict).toContain('破刑');
  });

  it('1.3 身宫临煞独立注记（命辰身戌=三杀）', () => {
    const notes = assessZhushaDaoxian(mkChart({ mingGong: '辰', shenGong: '戌' }));
    const hit = notes.find((n) => n.rule === '身宫临煞');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('身宫');
  });

  it('1.4 三煞日月同宫吉断（日月同在丑）', () => {
    const notes = assessZhushaDaoxian(mkChart({ stars: [mkStar('太阳', '丑'), mkStar('太阴', '丑')] }));
    const hit = notes.find((n) => n.rule === '三煞日月同宫');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('福愈隆');
  });

  it('1.5 的煞巳劫煞同宫忌（罗睺在巳）', () => {
    const notes = assessZhushaDaoxian(mkChart({ stars: [mkStar('罗睺', '巳')] }));
    const hit = notes.find((n) => n.rule === '的煞巳劫煞同宫');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('黄泉');
  });

  it('1.6 的煞酉阳刃煞曜忌（计都在酉）', () => {
    const notes = assessZhushaDaoxian(mkChart({ stars: [mkStar('计都', '酉')] }));
    const hit = notes.find((n) => n.rule === '的煞酉阳刃');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('恶死');
  });

  it('1.7 的煞丑归库不为凶（命坐丑）', () => {
    const notes = assessZhushaDaoxian(mkChart({ mingGong: '丑' }));
    const hit = notes.find((n) => n.rule === '的煞丑归库');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('归库');
  });

  it('1.8 阳刃相貌宫破相毁形（命辰→相貌寅非刃；命子→相貌戌非刃；命申→相貌午=刃）', () => {
    const notes = assessZhushaDaoxian(mkChart({ mingGong: '申' }));
    const hit = notes.find((n) => n.rule === '阳刃相貌宫');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('破相毁形');
  });

  it('1.9 煞落空亡凶减（甲子年旬空戌亥——辰戌丑未三杀宫中戌落空）', () => {
    const notes = assessZhushaDaoxian(mkChart({ yearGan: '甲', yearZhi: '子' }));
    const hit = notes.find((n) => n.rule === '煞落空亡');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('空亡');
    expect(hit!.verdict).toContain('凶减');
  });

  it('1.10 四煞表覆盖全 12 支——未亦三杀宫；命未身申双注', () => {
    const notes = assessZhushaDaoxian(mkChart({ mingGong: '未', shenGong: '申' }));
    const ming = notes.find((n) => n.rule === '命宫临煞');
    const shen = notes.find((n) => n.rule === '身宫临煞');
    expect(ming!.verdict).toContain('三杀');
    expect(shen!.verdict).toContain('劫煞');
  });

  it('1.10b 命身同煞宫只注命宫线（命身同坐午）', () => {
    const notes = assessZhushaDaoxian(mkChart({ mingGong: '午', shenGong: '午' }));
    expect(notes.find((n) => n.rule === '命宫临煞')).toBeTruthy();
    expect(notes.find((n) => n.rule === '身宫临煞')).toBeUndefined();
  });

  it('1.11 语证结构锁（每条带古籍引文）', () => {
    const notes = assessZhushaDaoxian(mkChart({ mingGong: '午', yearGan: '甲', yearZhi: '子' }));
    for (const n of notes) {
      expect(n.quote.length).toBeGreaterThan(10);
      expect(n.rule.length).toBeGreaterThan(1);
    }
  });
});
