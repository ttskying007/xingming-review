// B1881 锁：元妙经解四十二详论（本命盘十一线注记）
// 语料：docs/gj/txt/zhangguo_xingzong.txt 元妙经解段。
// 诚实差距：限运类（避蛇履虎/值雪加冰/体用屈伸/背对迎关/钓起飞来/横冲直撞/
// 前后凶宁/母子侧向/互换轻重/参差星性部分流年线等）不实装——限运数据模型缺失；
// 躔泄居嗔怒宫形讹词（木打宝瓶泉枯牛壑等）照录不实装（修辞非结构化条件）。
import { describe, it, expect } from 'vitest';
import { assessYuanmiao42, YUANMIAO_ZHENGMIAO } from '../../src/engine/qizheng/qizheng_yuanmiao_42';
import type { AstroChart, StarPosition } from '../../src/engine/types';

function sp(over: Partial<StarPosition> & { name: string }): StarPosition {
  return {
    longitude: 0, speed: 1, isRetrograde: false, palaceIndex: 0,
    palaceName: '子', mansionName: '虚', mansionDegree: 5, mansionDegreeIn宿: 5,
    brightness: '明', ...over,
  } as StarPosition;
}

function chart(over: Record<string, unknown>): AstroChart {
  return {
    birthTime: '1984-12-05T00:00:00+08:00', solarTime: '1984-12-05T00:00:00+08:00',
    jd: 2446039.5, latitude: 34.27, longitude: 108.9,
    isDaytime: false, twilightStatus: '夜', stars: {}, palaces: {},
    ascendantLongitude: 0, moonIndex: 0,
    mingGongName: '子', mingDuName: '虚', shenGongName: '午', shenDuName: '星',
    mingDuRuler: '土', shenDuRuler: '火', mingGongRuler: '土', shenGongRuler: '火',
    ...over,
  } as unknown as AstroChart;
}

const BAZI_1984 = {
  year: { gan: '甲', zhi: '子', ganzhi: '甲子', nayin: '海中金' },
  month: { gan: '丙', zhi: '子', ganzhi: '丙子', nayin: '涧下水' },
  day: { gan: '癸', zhi: '酉', ganzhi: '癸酉', nayin: '剑锋金' },
  hour: { gan: '壬', zhi: '子', ganzhi: '壬子', nayin: '桑柘木' },
};

describe('B1881 元妙经解四十二详论', () => {
  it('1.1 登殿入庙：日躔奎8-13度命中度级正庙', () => {
    const c = chart({
      stars: {
        '太阳': sp({ name: '太阳', mansionName: '奎', mansionDegree: 10, palaceName: '亥' }),
      },
      bazi: BAZI_1984,
    });
    const notes = assessYuanmiao42(c);
    const hit = notes.find((n) => n.rule === '登殿入庙');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('太阳正庙奎8-13度');
  });

  it('1.2 登殿入庙：度域外不命中（奎5度）', () => {
    const c = chart({
      stars: { '太阳': sp({ name: '太阳', mansionName: '奎', mansionDegree: 5 }) },
      bazi: BAZI_1984,
    });
    expect(assessYuanmiao42(c).find((n) => n.rule === '登殿入庙')).toBeUndefined();
  });

  it('1.3 躔泄居嗔：土金同宫命中', () => {
    const c = chart({
      stars: {
        '土星': sp({ name: '土星', palaceName: '丑' }),
        '金星': sp({ name: '金星', palaceName: '丑' }),
      },
      bazi: BAZI_1984,
    });
    const hit = assessYuanmiao42(c).find((n) => n.rule === '躔泄居嗔');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('土星躔金星同宫');
  });

  it('1.4 失时得令：春土失时（月支寅）', () => {
    const c = chart({
      stars: { '土星': sp({ name: '土星', palaceName: '丑' }) },
      bazi: { ...BAZI_1984, month: { ...BAZI_1984.month, zhi: '寅' } },
    });
    const hit = assessYuanmiao42(c).find((n) => n.rule === '失时得令');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('春见土星为失时');
  });

  it('1.5 失时得令：春木得令', () => {
    const c = chart({
      stars: { '木星': sp({ name: '木星', palaceName: '亥' }) },
      bazi: { ...BAZI_1984, month: { ...BAZI_1984.month, zhi: '卯' } },
    });
    const hit = assessYuanmiao42(c).find((n) => n.rule === '失时得令');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('春见木星为得令');
  });

  it('1.6 分出奴党：计都与命主共宫', () => {
    const c = chart({
      stars: {
        '计都': sp({ name: '计都', palaceName: '子' }),
        '土星': sp({ name: '土星', palaceName: '子' }), // 命宫主土
      },
      bazi: BAZI_1984,
    });
    const hit = assessYuanmiao42(c).find((n) => n.rule === '分出奴党');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('计都与主星土共躔子宫');
  });

  it('1.7 七政并旺：日午月未三星以上聚合', () => {
    const c = chart({
      stars: {
        '太阳': sp({ name: '太阳', palaceName: '午', palaceIndex: 6 }),
        '太阴': sp({ name: '太阴', palaceName: '未', palaceIndex: 7 }),
        '水星': sp({ name: '水星', palaceName: '巳', palaceIndex: 5 }),
      },
      bazi: BAZI_1984,
    });
    const hit = assessYuanmiao42(c).find((n) => n.rule === '七政并旺');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('太阳居午');
  });

  it('1.8 四主咸屯：命主与罗睺同宫且暗', () => {
    const c = chart({
      stars: {
        '罗睺': sp({ name: '罗睺', palaceName: '丑' }),
        '土星': sp({ name: '土星', palaceName: '丑', brightness: '暗' }), // 命宫主土
        '太阴': sp({ name: '太阴', palaceName: '午' }),
      },
      bazi: BAZI_1984,
    });
    const hit = assessYuanmiao42(c).find((n) => n.rule === '四主咸屯');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('命主土');
  });

  it('1.9 不一元辰：甲生人火是禄又是刃', () => {
    const c = chart({ stars: {}, bazi: BAZI_1984 });
    const hit = assessYuanmiao42(c).find((n) => n.rule === '不一元辰');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('甲生人：火是禄又是刃');
  });

  it('1.10 不一元辰：癸生人罗本凶亦为禄用', () => {
    const c = chart({
      stars: {},
      bazi: { ...BAZI_1984, year: { ...BAZI_1984.year, gan: '癸', ganzhi: '癸亥' } },
    });
    const hit = assessYuanmiao42(c).find((n) => n.rule === '不一元辰');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('癸生人：罗本凶亦为禄用');
  });

  it('1.11 住明匪贱：命坐戌（武库）', () => {
    const c = chart({
      mingGongName: '戌', mingGongRuler: '火',
      stars: { '火星': sp({ name: '火星', palaceName: '戌', palaceIndex: 10 }) },
      bazi: BAZI_1984,
    });
    const hit = assessYuanmiao42(c).find((n) => n.rule === '住明匪贱');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('武库');
  });

  it('1.12 身空害卸：癸酉日旬空戌亥、太阴坐戌', () => {
    // 癸酉：甲子旬（癸酉在甲子旬），空亡戌亥
    const c = chart({
      stars: { '太阴': sp({ name: '太阴', palaceName: '戌' }) },
      bazi: BAZI_1984,
    });
    const hit = assessYuanmiao42(c).find((n) => n.rule === '身空害卸');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('太阴坐戌宫六甲空');
  });

  it('1.13 身空害卸：太阴不坐空不命中', () => {
    const c = chart({
      stars: { '太阴': sp({ name: '太阴', palaceName: '子' }) },
      bazi: BAZI_1984,
    });
    expect(assessYuanmiao42(c).find((n) => n.rule === '身空害卸')).toBeUndefined();
  });

  it('1.14 日月着明：夜生从月、月在命宫', () => {
    const c = chart({
      isDaytime: false, mingGongName: '未',
      stars: {
        '太阳': sp({ name: '太阳', palaceName: '午' }),
        '太阴': sp({ name: '太阴', palaceName: '未' }),
      },
      bazi: BAZI_1984,
    });
    const hit = assessYuanmiao42(c).find((n) => n.rule === '日月着明');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('夜生从月');
  });

  it('1.15 度级正庙表 11 星全列（防回退锚）', () => {
    expect(YUANMIAO_ZHENGMIAO.length).toBe(11);
    const stars = new Set(YUANMIAO_ZHENGMIAO.map((e) => e.star));
    expect(stars.size).toBe(10); // 火星两条（心2-3/房4）
  });

  it('1.16 注记级红线：无评分字段（结构锁）', () => {
    // 引擎只输出 rule/verdict/quote，无 canScore/score
    const c = chart({ stars: {}, bazi: BAZI_1984 });
    const notes = assessYuanmiao42(c);
    for (const n of notes) {
      expect(Object.keys(n).sort()).toEqual(['quote', 'rule', 'verdict']);
    }
  });

  it('1.17 空盘不炸（健壮性）', () => {
    const c = chart({ stars: {}, bazi: undefined });
    expect(assessYuanmiao42(c)).toEqual([]);
  });
});
