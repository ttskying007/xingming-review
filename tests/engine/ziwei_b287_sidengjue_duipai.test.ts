/**
 * B287 紫微《全书·四等诀》格局章落表对拍测试
 *
 * 语料锚：ziwei_doushu_quanshu.txt @81705 起「四等诀」格局章：
 * 夹贵格者有六（紫府/日月/昌曲/魁钺/左右/科权禄夹命，不贵即当大富）、
 * 夹败格者有三（劫空/火铃/羊陀夹命，兼化忌方为夹败；禄存在命庙旺兼吉反吉）、
 * 日月并明/日照雷门/月朗天门/紫府加会/府相朝垣/仰面朝斗/甲第登庸/
 * 暗禄(禄合鸳鸯)/对面朝斗/科权禄主/左右朝垣/兼文武/文星朝命/石中隐玉/火贵格。
 * 新增条件类型 5 种（star_any_in_palace/hua_any_in_palace/star_any_in_sanfang/
 * hua_any_in_sanfang/ming_gong_dizhi），用于夹格与朝格判定。
 */
import { describe, it, expect } from 'vitest';
import {
  ZIWEI_PATTERNS, checkCondition as check, getPatternByName, detectPatterns,
} from '../../src/engine/ziwei/ziwei_patterns';
import type { ZiweiChart, ZiweiPalace } from '../../src/engine/ziwei/ziwei_engine';

// ---------- 测试盘构建辅助 ----------
function mkPalace(idx: number, dizhi: string, name: string, over: Partial<ZiweiPalace> = {}): ZiweiPalace {
  return {
    index: idx, name, dizhi,
    mainStars: [], auxStars: [], shaStars: [], miscStars: [], sihua: [],
    brightness: '平', ...over,
  };
}
const DIZHI = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];
// 与 ziwei_palace_config.ts PALACE_NAMES 一致；引擎逆布：name=PALACE_NAMES[(P-i+24)%12]，
// 即兄弟=P-1、父母=P+1、迁移=P+6（B229 修正后布法）
const PALACE_NAMES = ['命宫','兄弟','夫妻','子女','财帛','疾厄','迁移','仆役','官禄','田宅','福德','父母'];

/** 基础空盘：命宫在 idx=0（子），身宫同宫，十二宫名逆布（父母=P+1，兄弟=P-1） */
function mkChart(mingIdx: number, overrides: Partial<Record<number, Partial<ZiweiPalace>>> = {}): ZiweiChart {
  const palaces: ZiweiPalace[] = [];
  for (let i = 0; i < 12; i++) {
    const lifePalaceIdx = (mingIdx - i + 12 * 2) % 12;
    const over = overrides[i] ?? {};
    palaces.push(mkPalace(i, DIZHI[i], PALACE_NAMES[lifePalaceIdx], over));
  }
  return {
    mingGong: mingIdx, shenGong: mingIdx, wuxingJu: 2, nayin: '海中金',
    mingGanzhi: '甲子', palaces,
    sihua: { lu: '廉贞', quan: '破军', ke: '武曲', ji: '贪狼' },
    daxian: [], gender: 'male',
  } as unknown as ZiweiChart;
}

describe('B287 新条件类型语义', () => {
  it('star_any_in_palace：任一匹配即真，全无则假', () => {
    const chart = mkChart(0, {
      1: { mainStars: ['天魁'] },           // 父母宫(P+1)
      11: { mainStars: ['紫微'] },          // 兄弟宫(P-1)
    });
    expect(check(chart, { type: 'star_any_in_palace', starNames: ['紫微', '天府'], palaceName: '兄弟' })).toBe(true);
    expect(check(chart, { type: 'star_any_in_palace', starNames: ['天府'], palaceName: '兄弟' })).toBe(false);
    expect(check(chart, { type: 'star_any_in_palace', starNames: ['天魁'], palaceName: '父母' })).toBe(true);
  });

  it('hua_any_in_palace：任一化星匹配即真', () => {
    const chart = mkChart(0, {
      1: { sihua: ['化权'] },
      11: { sihua: ['化禄'] },
    });
    expect(check(chart, { type: 'hua_any_in_palace', huaTypes: ['化科', '化权', '化禄'], palaceName: '兄弟' })).toBe(true);
    expect(check(chart, { type: 'hua_any_in_palace', huaTypes: ['化科'], palaceName: '父母' })).toBe(false);
  });

  it('ming_gong_dizhi：命宫地支匹配 dizhiList', () => {
    const chartZi = mkChart(0);  // 命宫在子
    expect(check(chartZi, { type: 'ming_gong_dizhi', dizhiList: ['子', '午'] })).toBe(true);
    const chartChou = mkChart(1); // 命宫在丑
    expect(check(chartChou, { type: 'ming_gong_dizhi', dizhiList: ['子', '午'] })).toBe(false);
  });

  it('star_any_in_sanfang / hua_any_in_sanfang：三方四正任一匹配', () => {
    // 命宫在 0（子）：三方四正 = 0,4,8,6（子/辰/申/午）
    const chart = mkChart(0, {
      4: { mainStars: ['右弼'], sihua: ['化禄'] },
    });
    expect(check(chart, { type: 'star_any_in_sanfang', starNames: ['左辅', '右弼'] })).toBe(true);
    expect(check(chart, { type: 'star_any_in_sanfang', starNames: ['左辅'] })).toBe(false);
    expect(check(chart, { type: 'hua_any_in_sanfang', huaTypes: ['化禄', '化权'] })).toBe(true);
    expect(check(chart, { type: 'hua_any_in_sanfang', huaTypes: ['化忌'] })).toBe(false);
  });

  it('身宫条件：getTargetPalaceIndices("身宫") 返回 shenGong', () => {
    const chart = mkChart(0);
    // 身宫 = 命宫所在宫（测试盘），放文曲于命宫
    chart.palaces[0].mainStars = ['文曲'];
    expect(check(chart, { type: 'star_any_in_palace', starNames: ['文曲', '武曲'], palaceName: '身宫' })).toBe(true);
  });
});

describe('B287 四等诀 15 新格结构完整性', () => {
  const NEW = ['紫府夹命', '昌曲夹命', '左右夹命', '科权禄夹命', '劫空夹命', '羊陀夹命败格',
    '紫府加会', '仰面朝斗', '甲第登庸', '对面朝斗', '科权禄主格', '左右朝垣格',
    '兼文武格', '文星朝命格', '火贵格'];
  it('15 格全部在表中且为 traditional', () => {
    for (const n of NEW) {
      const p = getPatternByName(n);
      expect(p, `${n} 存在`).toBeTruthy();
      expect(p!.source).toContain('四等诀');
    }
  });
  it('total≥139（124 旧 + 15 新；B2472-78 捷法系列又增 12 格→151，演化下限口径 B2498 登记）', () => {
    expect(ZIWEI_PATTERNS.length).toBeGreaterThanOrEqual(139);
  });
  it('诗诀直录（夹贵诀/夹败诀/仰面朝斗诀）', () => {
    expect(getPatternByName('紫府夹命')!.poem).toContain('夹名有六少人知');
    expect(getPatternByName('劫空夹命')!.poem).toContain('夹败羊陀尚可强');
    expect(getPatternByName('仰面朝斗')!.poem).toContain('紫微帝座是尊星');
    expect(getPatternByName('对面朝斗')!.poem).toContain('禄存对面在迁移');
  });
  it('夹败三格均含化忌要件（兼化忌方为夹败）', () => {
    for (const n of ['劫空夹命', '羊陀夹命败格']) {
      const p = getPatternByName(n)!;
      const hasJi = p.conditions.some((c) => c.type === 'hua_in_palace' && c.huaType === '化忌');
      expect(hasJi, `${n} 须兼化忌`).toBe(true);
    }
    // 火铃夹命（旧条修正）同须化忌
    const hl = getPatternByName('火铃夹命')!;
    expect(hl.conditions.some((c) => c.type === 'hua_in_palace' && c.huaType === '化忌')).toBe(true);
    expect(hl.interpretation).toContain('B287 修正');
  });
  it('羊陀夹命败格破格条件=命坐禄存（原文救应）', () => {
    const p = getPatternByName('羊陀夹命败格')!;
    expect(p.breakConditions.some((c) => c.type === 'star_in_palace' && c.starName === '禄存')).toBe(true);
  });
});

describe('B287 端到端：真实命盘检测', () => {
  it('命宫子紫微独坐+禄存在午迁移 → 对面朝斗成格', () => {
    // 命宫在 0（子）；迁移宫 = 命宫对宫 = 6（午）
    const chart = mkChart(0, {
      0: { mainStars: ['紫微'] },
      6: { auxStars: ['禄存'] },
    });
    const hits = detectPatterns(chart).filter((r) => r.name === '对面朝斗');
    expect(hits.length).toBe(1);
    expect(hits[0].broken).toBe(false);
  });

  it('命宫丑无紫微 → 仰面朝斗不成', () => {
    const chart = mkChart(1, { 0: { mainStars: ['紫微'] } });
    expect(detectPatterns(chart).some((r) => r.name === '仰面朝斗')).toBe(false);
  });

  it('科权禄夹命：兄弟化禄+父母化科 → 成格', () => {
    const chart = mkChart(0, {
      11: { sihua: ['化禄'] },
      1: { sihua: ['化科'] },
    });
    const hits = detectPatterns(chart).filter((r) => r.name === '科权禄夹命');
    expect(hits.length).toBe(1);
    expect(hits[0].broken).toBe(false);
  });
});
