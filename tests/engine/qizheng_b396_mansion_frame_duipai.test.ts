// ════════════════════════════════════════════════════════════════════
// B396 宿度框架锚修复（B82d P0）·双锚闭合对拍
// ════════════════════════════════════════════════════════════════════
// 修复内容：CLASSICAL_LIMIT 等 startArc 为「角宿距星=0°」距星累计弧，消费链
// 原直配标准天文黄经（春分点=0°），整体错位 ≈193°。B396 起所有宿度消费点
// （locatePalaceAndMansion / checkStarState DIAN / getMansionNameAt /
// monthly_trigger_engine）先经 getMansionFrameOffset(jd) 岁差时变移位再查表。
// 双锚证据：①《星学大成》过宫度数歌（@3034，宋代《三辰通载》）12 锚
//   反推 K 散布 188-196（中值 192.9）闭合宋代 Spica 回推 192.6（<0.5°）；
// ② J2000 天文锚：Spica 黄经 203.841（Laskar 1986）= 角宿段起点。
// ════════════════════════════════════════════════════════════════════
import { describe, expect, it } from 'vitest';
import {
  MANSION_CONFIG,
  MANSION_FRAME_ANCHOR_J2000,
  PRECESSION_DEG_PER_YEAR,
  getMansionFrameOffset,
} from '../../src/engine/mansion_config';
import { locatePalaceAndMansion, checkStarState } from '../../src/engine/processor_natal';
import { getMansionNameAt } from '../../src/engine/qizheng/qizheng_miao_table';
import { calculateMonthlyTriggers } from '../../src/engine/monthly_trigger_engine';
import type { AstroChart } from '../../src/engine/types';

const LIST = MANSION_CONFIG.CLASSICAL_LIMIT;
const J2000 = 2451545.0;

describe('B396 宿度框架锚·Spica J2000 天文锚', () => {
  it('getMansionFrameOffset 缺省 = 203.841（Spica J2000）', () => {
    expect(getMansionFrameOffset()).toBe(MANSION_FRAME_ANCHOR_J2000);
    expect(MANSION_FRAME_ANCHOR_J2000).toBe(203.841);
  });

  it('Spica 黄经 203.841 → 角宿段起点（双入口一致）', () => {
    expect(getMansionNameAt(203.841)).toBe('角');
    const loc = locatePalaceAndMansion(203.841, LIST);
    expect(loc.mansionName).toBe('角');
    expect(loc.mansionDegreeIn宿).toBeCloseTo(0, 5);
    // 宫映射不受修复影响：角宿在辰宫（寿星之次，古籍恒真关系）
    expect(loc.palaceName).toBe('辰');
  });

  it('宿表全覆盖连续性：每宿段起点绝对黄经回查同名宿', () => {
    for (const m of LIST) {
      const absStart = ((m.startArc + getMansionFrameOffset()) % 360 + 360) % 360;
      expect(getMansionNameAt(absStart), `宿 ${m.name} 起点绝对黄经 ${absStart.toFixed(3)}`).toBe(m.name);
    }
  });

  it('宿内度数语义：躔 XX 宿 N 度（黄经−K−startArc）', () => {
    // 斗宿段：startArc 75 → 绝对 278.841 起；绝对 285 → 躔斗 6.159 度
    const loc = locatePalaceAndMansion(285, LIST);
    expect(loc.mansionName).toBe('斗');
    expect(loc.mansionDegreeIn宿).toBeCloseTo(285 - (75 + 203.841), 2);
  });
});

describe('B396 过宫度数歌十二锚·宋代历元闭合', () => {
  // 《星学大成》@3034：「氐一过卯尾三寅斗三丑女一度过子危十二亥奎一入戌
  // 胃三酉毕六申井八过未柳三午张十四巳轸九辰」+ 自注「以上度数特其槩耳，
  // 其详具于三辰通载」。每锚反推 K_implied = (宫起点 − startArc − 度) mod 360，
  // 与岁差回推 K_song(1250年)=193.36 的偏差 ≤6°（含歌诀取概 ±1 + 表差 ±2.5 + 歌宽）。
  it('12 锚 K_implied 与 K_song(1250) 全部闭合 ≤6°', () => {
    const segs: Record<string, number> = {
      氐: 21, 尾: 48, 斗: 75, 女: 104, 危: 124, 奎: 166,
      胃: 194, 毕: 220, 井: 247, 柳: 281, 张: 302, 轸: 339,
    };
    const anchors: Array<[string, number, string, number]> = [
      ['氐', 1, '卯', 210], ['尾', 3, '寅', 240], ['斗', 3, '丑', 270], ['女', 1, '子', 300],
      ['危', 12, '亥', 330], ['奎', 1, '戌', 0], ['胃', 3, '酉', 30], ['毕', 6, '申', 60],
      ['井', 8, '未', 90], ['柳', 3, '午', 120], ['张', 14, '巳', 150], ['轸', 9, '辰', 180],
    ];
    const songJd = J2000 + (1250 - 2000) * 365.25;
    const kSong = getMansionFrameOffset(songJd);
    expect(kSong).toBeCloseTo(203.841 - 0.0139694 * 750, 2);
    for (const [name, k, palace, palaceStart] of anchors) {
      const kImplied = ((palaceStart - segs[name] - k) % 360 + 360) % 360;
      expect(
        Math.abs(kImplied - kSong),
        `锚 ${name}${k}过${palace}: K_implied=${kImplied.toFixed(1)} vs K_song=${kSong.toFixed(1)}`
      ).toBeLessThanOrEqual(6);
    }
  });
});

describe('B396 岁差时变移位', () => {
  it('K(t) 线性岁差：1900/2050 端点', () => {
    const jd1900 = J2000 - 100 * 365.25;
    const jd2050 = J2000 + 50 * 365.25;
    expect(getMansionFrameOffset(jd1900)).toBeCloseTo(203.841 - PRECESSION_DEG_PER_YEAR * 100, 4);
    expect(getMansionFrameOffset(jd2050)).toBeCloseTo(203.841 + PRECESSION_DEG_PER_YEAR * 50, 4);
    // 与宋代锚的自洽：K(1250) ≈ 192.6-193.4（歌诀中值 192.9 闭合差 <0.5°）
    const k1250 = getMansionFrameOffset(J2000 - 750 * 365.25);
    expect(k1250).toBeGreaterThan(192);
    expect(k1250).toBeLessThan(194);
  });

  it('历元入参改变宿归属：同一绝对黄经跨岁差 100 年移位一致', () => {
    // 绝对 204.5（J2000）→ 角内 0.66°；1900 年历元 K=203.56 → 角内 0.94°，仍同宿
    // 绝对 216.5（J2000）→ 亢（arc 12.66）；1900 年历元 → 亢（arc 12.94）？(216.5−203.5589)=12.94 → 亢
    const locJ2000 = locatePalaceAndMansion(216.5, LIST, J2000);
    const loc1900 = locatePalaceAndMansion(216.5, LIST, J2000 - 100 * 365.25);
    expect(locJ2000.mansionName).toBe('亢');
    expect(loc1900.mansionName).toBe('亢');
    expect(loc1900.mansionDegreeIn宿).toBeGreaterThan(locJ2000.mansionDegreeIn宿);
  });
});

describe('B396 宫映射不变回归（B82d 只动宿、不动宫）', () => {
  it('0°=戌宫 / 270°=丑宫（冬至） / 90°=未宫框架不变', () => {
    expect(locatePalaceAndMansion(0, LIST).palaceName).toBe('戌');
    expect(locatePalaceAndMansion(270, LIST).palaceName).toBe('丑');
    expect(locatePalaceAndMansion(90, LIST).palaceName).toBe('未');
    expect(locatePalaceAndMansion(120, LIST).palaceName).toBe('午');
  });

  it('升殿真值端到端：水星躔箕（绝对 272°）→ 明（DIAN 殿宿链修复）', () => {
    // 箕宿段 arc 66-75 → 绝对 [269.841, 278.841)；丑宫非水垣（巳申），由殿宿通道判明
    expect(checkStarState('水星', 272, true, '丑', '火星')).toBe('明');
    // 非殿宿对照：绝对 5° → 壁为水殿！改用非水殿宿：绝对 100° → arc 256.16 → 井（非水殿）
    expect(checkStarState('水星', 100, true, '申', '土星')).toBe('明'); // 申=水垣宫通道
    expect(checkStarState('水星', 100, true, '午', '土星')).toBe('半'); // 午非垣+井非殿
  });
});

describe('B396 monthly_trigger_engine 流月宿度接线', () => {
  const minimalChart = {
    mingGongName: '子',
    shenGongName: '午',
    longitude: 116.4,
    latitude: 39.9,
    stars: {},
  } as unknown as AstroChart;

  it('流月太阴宿度 = 经框架移位后的经典宿表（非旧均分口径）', () => {
    const out = calculateMonthlyTriggers(minimalChart, 2030, '子');
    expect(out.months).toHaveLength(12);
    for (const m of out.months) {
      const arc = ((m.transitMoonDeg - getMansionFrameOffset()) % 360 + 360) % 360;
      const expectMansion = LIST.find(
        (x) => arc >= x.startArc && arc < x.startArc + x.spanArc
      );
      expect(expectMansion, `月 ${m.monthNo} 黄经 ${m.transitMoonDeg} 无宿匹配`).toBeDefined();
      expect(m.mansionName).toBe(`${expectMansion!.name}宿`);
    }
  });
});
