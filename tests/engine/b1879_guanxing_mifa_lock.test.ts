// B1879 锁：张果星宗·观星要诀二十四秘法（本命盘八线注记引擎）
// 语料：zhangguo_xingzong.txt【观星要诀、二十四秘法】72830-76371。
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { assessGuanxingMifa } from '../../src/engine/qizheng/qizheng_guanxing_mifa';
import type { AstroChart, StarPosition } from '../../src/engine/types';

function mkStar(name: string, palace: string, opts?: Partial<StarPosition>): StarPosition {
  return {
    name,
    longitude: 0,
    speed: 1,
    isRetrograde: false,
    palaceIndex: 0,
    palaceName: palace,
    mansionName: '角',
    mansionDegree: 0,
    mansionDegreeIn宿: 0,
    brightness: '明',
    ...opts,
  } as StarPosition;
}

function mkChart(stars: StarPosition[], extra?: Partial<AstroChart>): AstroChart {
  return {
    birthTime: '1984-12-05T00:00',
    solarTime: '1984-12-05T00:00',
    jd: 2446039.5,
    latitude: 116.4,
    longitude: 39.9,
    isDaytime: true,
    twilightStatus: '',
    stars: Object.fromEntries(stars.map((s) => [s.name, s])),
    palaces: {},
    ascendantLongitude: 0,
    moonIndex: 0,
    mingGongName: '子',
    mingDuName: '虚',
    shenGongName: '子',
    shenDuName: '虚',
    mingDuRuler: '土星',
    shenDuRuler: '土星',
    mingGongRuler: '土星',
    shenGongRuler: '土星',
    bazi: { year: { gan: "甲", zhi: "子" }, month: { gan: "丙", zhi: "子" }, day: { gan: "甲", zhi: "子" }, hour: { gan: "甲", zhi: "子" } } as any,
    ...extra,
  } as unknown as AstroChart;
}

describe('B1879 观星要诀二十四秘法', () => {
  it('1.1 分昼夜：昼生日木土居阳宫阳度→福禄崇高', () => {
    const chart = mkChart([
      mkStar('太阳', '子'), mkStar('木星', '寅'), mkStar('土星', '辰'),
    ]);
    const notes = assessGuanxingMifa(chart);
    const r = notes.find((n) => n.rule === '分昼夜' && n.verdict.includes('福禄崇高'));
    expect(r).toBeTruthy();
  });

  it('1.2 分昼夜：夜生太阳落阴宫→反背减福', () => {
    const chart = mkChart([mkStar('太阳', '午')], { isDaytime: false });
    const notes = assessGuanxingMifa(chart);
    const r = notes.find((n) => n.rule === '分昼夜');
    expect(r?.verdict).toContain('减福气');
  });

  it('2.1 辨阴阳：初一戌时→日月俱晦', () => {
    const chart = mkChart([mkStar('太阳', '子')]);
    const notes = assessGuanxingMifa(chart, 1);
    const r = notes.find((n) => n.rule === '辨阴阳');
    expect(r?.verdict).toContain('日月俱晦');
  });

  it('2.2 无农历日→辨阴阳线诚实跳过', () => {
    const chart = mkChart([mkStar('太阳', '子')]);
    const notes = assessGuanxingMifa(chart);
    expect(notes.find((n) => n.rule === '辨阴阳')).toBeUndefined();
  });

  it('3.1 推迟留：金星对照太阳→逆', () => {
    const sun = mkStar('太阳', '子', { longitude: 0 });
    const venus = mkStar('金星', '午', { longitude: 180 });
    const chart = mkChart([sun, venus]);
    const notes = assessGuanxingMifa(chart);
    const r = notes.find((n) => n.rule === '推迟留');
    expect(r?.verdict).toContain('金星');
  });

  it('4.1 忌断躔：火星躔申→忌躔注记', () => {
    const chart = mkChart([mkStar('火星', '申')]);
    const notes = assessGuanxingMifa(chart);
    const r = notes.find((n) => n.rule === '忌断躔');
    expect(r?.verdict).toContain('火星躔申');
  });

  it('5.1 四刑忌：金星居寅→金骑人马', () => {
    const chart = mkChart([mkStar('金星', '寅')]);
    const notes = assessGuanxingMifa(chart);
    const r = notes.find((n) => n.rule === '四刑忌');
    expect(r?.verdict).toContain('金骑人马');
  });

  it('6.1 怒失令：冬生火躔命宫→失令注记', () => {
    const chart = mkChart([mkStar('火星', '子')]);
    const notes = assessGuanxingMifa(chart);
    const r = notes.find((n) => n.rule === '怒失令');
    expect(r?.verdict).toContain('冬季火星');
  });

  it('7.1 看三主：三主皆明不落忌躔→得局富贵', () => {
    const chart = mkChart([
      mkStar('土星', '子'), mkStar('太阴', '子'),
    ]);
    const notes = assessGuanxingMifa(chart);
    const r = notes.find((n) => n.rule === '看三主');
    expect(r?.verdict).toContain('得局');
  });

  it('8.1 明禄贵：甲年禄寅，宫度身主居寅→富贵福寿', () => {
    const chart = mkChart([mkStar('土星', '寅'), mkStar('太阴', '寅')], {
      bazi: { year: { gan: "甲", zhi: "子" }, month: { gan: "丙", zhi: "子" }, day: { gan: "甲", zhi: "子" }, hour: { gan: "甲", zhi: "子" } } as any,
    });
    const notes = assessGuanxingMifa(chart);
    const r = notes.find((n) => n.rule === '明禄贵');
    expect(r?.verdict).toContain('禄贵马乡');
  });

  it('9.1 语料锚点在场', () => {
    const corpus = readFileSync(join(process.cwd(), 'docs/gj/txt/zhangguo_xingzong.txt'), 'utf-8');
    expect(corpus).toContain('观星要诀');
    expect(corpus).toContain('木凋天秤与金牛');
    expect(corpus).toContain('金骑人马');
  });
});
