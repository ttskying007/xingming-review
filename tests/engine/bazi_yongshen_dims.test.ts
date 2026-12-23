import { describe, it, expect } from 'vitest';
import { calculateBazi, getTenGod } from '../../src/engine/bazi/bazi_engine';
import { calculateBaziScoring, getXiJiElements } from '../../src/engine/bazi/bazi_scoring';
import { getElement } from '../../src/engine/bazi/bazi_wuxing_utils';
import { getQiongtongYongShen } from '../../src/engine/bazi/bazi_qiongtong';
import {
  analyzeYongShenDims,
  analyzeYongShenYearly,
  type YongShenDimKey,
} from '../../src/engine/bazi/bazi_yongshen';

// ═══════════════════════════════════════════
// g3-5 喜用忌深入：多维度用神（调候/格局/通关/扶抑）分列 + 大运流年逐年演算
// 命例 1972-08-08 08:00 女（中和格 旺衰53.1，伤官格）
//   四柱 壬子 戊申 辛未 壬辰 | 日主辛金 | 月令申 | 穷通宝鉴：辛申→壬(水)/戊(土)
//   大运 0丁未 10丙午 20乙巳 30甲辰 40癸卯 50壬寅 60辛丑 70庚子
// 命例 1995-08-01 08:00 男（身强 旺衰69.4，甲日主）
// 命例 1990-06-15 12:00 男（身弱 旺衰13.3，辛日主）
// ═══════════════════════════════════════════

const BEIJING_LNG = 116.4;
const BEIJING_LAT = 39.9;
const TZ = 'Asia/Shanghai';

const chart = calculateBazi('1972-08-08 08:00:00', BEIJING_LNG, BEIJING_LAT, TZ, '女', false);
const scoring = calculateBaziScoring(chart);
const birthYear = chart.majorLucks[0].startYear - chart.majorLucks[0].age;

const DIM_KEYS: YongShenDimKey[] = ['tiaohou', 'geju', 'tongguan', 'bingyao', 'fuyi']; // B2735 扩病药第五维

describe('analyzeYongShenDims 五维用神分列（B2735 扩病药维）', () => {
  it('返回固定五维 key 顺序与结构完整', () => {
    const dims = analyzeYongShenDims(chart, scoring);
    expect(dims.map((d) => d.key)).toEqual(DIM_KEYS);
    for (const d of dims) {
      expect(d.name.length).toBeGreaterThan(0);
      expect(Array.isArray(d.yongShen)).toBe(true);
      expect(Array.isArray(d.jiShen)).toBe(true);
      expect(d.desc.length).toBeGreaterThan(0);
      expect(d.weight).toBeGreaterThan(0);
      expect(d.weight).toBeLessThanOrEqual(1);
    }
  });

  it('调候维度：与穷通宝鉴主用神五行一致', () => {
    const dims = analyzeYongShenDims(chart, scoring);
    const tiaohou = dims.find((d) => d.key === 'tiaohou')!;
    const qt = getQiongtongYongShen(chart.day.gan, chart.month.zhi)!;
    expect(qt).toBeDefined();
    expect(tiaohou.yongShen).toContain(getElement(qt.primaryYongShen));
    expect(tiaohou.desc).toContain('穷通宝鉴');
  });

  it('格局维度：伤官格取我生者五行（水），desc 含格名', () => {
    const dims = analyzeYongShenDims(chart, scoring);
    const geju = dims.find((d) => d.key === 'geju')!;
    expect(geju.yongShen.length).toBeGreaterThan(0);
    expect(geju.yongShen).toContain('水'); // 伤官五行 = 辛金我生者 = 水
    expect(geju.desc).toContain('伤官');
  });

  it('扶抑维度：中和命局取日主五行（流通论）', () => {
    const dims = analyzeYongShenDims(chart, scoring);
    const fuyi = dims.find((d) => d.key === 'fuyi')!;
    expect(scoring.wangshuaiScore).toBeGreaterThan(40);
    expect(scoring.wangshuaiScore).toBeLessThan(60);
    expect(fuyi.yongShen).toEqual(['金']); // 日主辛 = 金，中和以流通为用
  });

  it('扶抑维度：身强命例与 getXiJiElements 硬喜忌一致', () => {
    const c = calculateBazi('1995-08-01 08:00:00', BEIJING_LNG, BEIJING_LAT, TZ, '男', false);
    const s = calculateBaziScoring(c);
    expect(s.wangshuaiScore).toBeGreaterThanOrEqual(60);
    const fuyi = analyzeYongShenDims(c, s).find((d) => d.key === 'fuyi')!;
    const xj = getXiJiElements(getElement(c.day.gan), s.wangshuaiScore);
    expect(fuyi.yongShen).toEqual(xj.xi); // [官杀, 财, 食伤]
    expect(fuyi.jiShen).toEqual(xj.ji);   // [比劫, 印]
  });

  it('扶抑维度：身弱命例取生扶', () => {
    const c = calculateBazi('1990-06-15 12:00:00', BEIJING_LNG, BEIJING_LAT, TZ, '男', false);
    const s = calculateBaziScoring(c);
    expect(s.wangshuaiScore).toBeLessThanOrEqual(40);
    const fuyi = analyzeYongShenDims(c, s).find((d) => d.key === 'fuyi')!;
    const xj = getXiJiElements(getElement(c.day.gan), s.wangshuaiScore);
    expect(fuyi.yongShen).toEqual(xj.xi); // [比劫, 印]
  });

  it('通关维度：1972 命局两行对峙适用，用神非空且说明含对峙', () => {
    const dims = analyzeYongShenDims(chart, scoring);
    const tg = dims.find((d) => d.key === 'tongguan')!;
    expect(tg.yongShen.length).toBeGreaterThan(0);
    expect(tg.desc).toMatch(/对峙|通关/);
  });
});

describe('analyzeYongShenYearly 大运流年逐年演算', () => {
  it('2012 年（40 岁癸卯大运）结构完整且干支推算正确', () => {
    const ev = analyzeYongShenYearly(chart, scoring, 2012)!;
    expect(ev).not.toBeNull();
    expect(ev.year).toBe(2012);
    expect(ev.age).toBe(40);
    expect(ev.dayunGanzhi).toBe('癸卯');   // 40岁行癸卯大运
    expect(ev.liunianGanzhi).toBe('壬辰'); // 2012 流年壬辰
    expect(ev.dims.length).toBe(5); // B2735: 四维+bingyao=五维
    for (const d of ev.dims) {
      expect(['喜', '忌', '闲']).toContain(d.dayunMatch);
      expect(['喜', '忌', '闲']).toContain(d.liunianMatch);
      expect(d.chain.length).toBeGreaterThanOrEqual(2);
      expect(d.chain.join('')).toContain(ev.dayunGanzhi);
      expect(d.chain.join('')).toContain(ev.liunianGanzhi);
    }
    expect(['吉', '平', '凶']).toContain(ev.overall);
    expect(ev.overallDesc.length).toBeGreaterThan(0);
  });

  it('各年逐年演算可连续调用且喜忌判定稳定', () => {
    const years = [1982, 1992, 2002, 2012, 2022, 2032];
    for (const y of years) {
      const ev = analyzeYongShenYearly(chart, scoring, y)!;
      expect(ev).not.toBeNull();
      expect(ev.age).toBe(y - birthYear);
      expect(ev.dims.length).toBe(5); // B2735: 四维+bingyao=五维
      const fuyi = ev.dims.find((d) => d.key === 'fuyi')!;
      // 中和命局扶抑维度 yongShen=[金]：壬水/癸水/申金/子水 均非金 → 大运癸卯(水木)应为闲
      expect(['喜', '忌', '闲']).toContain(fuyi.dayunMatch);
    }
  });

  it('年龄越界返回 null（出生前 / 超 120 岁）', () => {
    expect(analyzeYongShenYearly(chart, scoring, birthYear)).toBeNull();
    expect(analyzeYongShenYearly(chart, scoring, birthYear + 121)).toBeNull();
  });

  it('逐年演算纳入十神传导：大运十神 + 流年十神与 getTenGod 一致', () => {
    const ev = analyzeYongShenYearly(chart, scoring, 2012)!;
    expect(ev.tenGod).toBeDefined();
    expect(ev.tenGod.dayunTenGod.length).toBeGreaterThan(0);
    expect(ev.tenGod.liunianTenGod).toBe(getTenGod(chart.day.gan, ev.liunianGanzhi[0]));
    expect(ev.tenGod.dayunHalf).toMatch(/shang|xia/);
  });

  it('逐年演算纳入流年神煞：shenshaActive 结构完整', () => {
    const ev = analyzeYongShenYearly(chart, scoring, 2012)!;
    expect(Array.isArray(ev.shenshaActive)).toBe(true);
    // 神煞名称全部来自 301 库
    for (const s of ev.shenshaActive) {
      expect(s.length).toBeGreaterThan(0);
    }
  });

  it('长年份覆盖：60 岁后 / 末步大运逐年仍含十神与神煞', () => {
    // 1972 命例大运 8 步至 79 岁（末步 70 庚子 → 2051 年），验证全周期逐年仍含十神/神煞
    for (const y of [2040, 2050]) {
      const ev = analyzeYongShenYearly(chart, scoring, y)!;
      expect(ev).not.toBeNull();
      expect(ev.age).toBe(y - birthYear);
      expect(ev.tenGod).toBeDefined();
      expect(ev.tenGod.liunianTenGod.length).toBeGreaterThan(0);
      expect(Array.isArray(ev.shenshaActive)).toBe(true);
    }
  });
});
