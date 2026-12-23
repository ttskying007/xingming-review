/**
 * liunian_shensha_extended 流年六十四卦/飞星/贵人扩展测试
 */

import { describe, it, expect } from 'vitest';
import {
  calculateLinFamilyHexagramShensha,
  calculateYanFlyingStar,
  calculateEnhancedGuiRen,
  analyzeExtendedLiunianShensha,
  analyzeExtendedLiunianShenshaByYear,
} from '../../src/engine/fengshui/yang/liunian_shensha_extended';
import { analyzeLiunianShenshaByYear } from '../../src/engine/fengshui/yang/liunian_shensha';
import { getGanZhiForYear, calcYearFlyingStar } from '../../src/engine/fengshui/yang/liunian_data';

describe('calculateLinFamilyHexagramShensha', () => {
  it('坐午向子 → 离坎成卦，二十四山全排', () => {
    const chart = calculateLinFamilyHexagramShensha('午', '子', 9);
    expect(chart.school).toBe('lin');
    expect(chart.sittingGua).toBe('离');
    expect(chart.sittingHexagram).toBe('离坎'); // 上离下坎组合卦
    expect(chart.entries).toHaveLength(24);
    // 离宫诸山（丙午丁）下卦=离 → 纯卦离为火
    const wuEntry = chart.entries.find(e => e.mountain === '午')!;
    expect(wuEntry.hexagramName).toBe('离为火');
    // 卦运 1-9 且吉凶三态齐备约束
    for (const e of chart.entries) {
      expect(e.period).toBeGreaterThanOrEqual(1);
      expect(e.period).toBeLessThanOrEqual(9);
      expect(['ji', 'ping', 'xiong']).toContain(e.jixiong);
    }
  });

  it('当运卦标记为吉（离坎=1运卦 vs 1运）', () => {
    const chart = calculateLinFamilyHexagramShensha('午', '子', 1);
    // 坎宫山（壬子癸）：上离(9)下坎(1) → (9+1)%9=1 运卦，当运=ji
    const ziEntry = chart.entries.find(e => e.mountain === '子')!;
    expect(ziEntry.period).toBe(1);
    expect(ziEntry.jixiong).toBe('ji');
  });
});

describe('calculateYanFlyingStar', () => {
  it('2026 年盘与基础引擎五黄方位一致', () => {
    const decade = calculateYanFlyingStar(2026, '午', 9);
    expect(decade.centerYearStar).toBe(calcYearFlyingStar(2026));
    expect(decade.palaces).toHaveLength(9);
    // 与 liunian_shensha 的五黄计算交叉验证
    const base = analyzeLiunianShenshaByYear(2026, '午', '子');
    expect(decade.wuhuangDirection).toBe(base.wuhuang.direction);
  });

  it('五黄所临宫位标记为凶', () => {
    const decade = calculateYanFlyingStar(2026, '午', 9);
    const wuhuangPalace = decade.palaces.find(p => p.yearStar === 5)!;
    expect(wuhuangPalace.jixiong).toContain('凶');
    expect(wuhuangPalace.direction).toBe(decade.wuhuangDirection);
  });

  it('流年当运星到宫（B560 正锚：2026 一白入中，九紫落巽=当运大吉；五黄落离=凶判）', () => {
    const decade = calculateYanFlyingStar(2026, '午', 9);
    const dangyun = decade.palaces.find(p => p.yearStar === 9);
    expect(dangyun?.palace).toBe(4);   // 一白入中顺飞：九紫到巽
    expect(dangyun?.jixiong).toContain('大吉'); // 年星=运数 → 当运吉
    const wh = decade.palaces.find(p => p.yearStar === 5)!;
    expect(wh.palace).toBe(9);         // 五黄到离
    expect(wh.jixiong).toContain('五黄煞临');
  });

  it('流年星九宫唯一性不变量', () => {
    const decade = calculateYanFlyingStar(2026, '午', 9);
    const stars = decade.palaces.map(p => p.yearStar).sort((a, b) => a - b);
    expect(stars).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });
});

describe('calculateEnhancedGuiRen', () => {
  it('丙午年：贵人亥酉、禄在巳、马在申，无禄马交汇', () => {
    const g = calculateEnhancedGuiRen('午', '丙午');
    expect(g.tianyiGuiren).toEqual(['亥', '酉']);
    expect(g.luwei).toBe('巳');
    expect(g.yima).toBe('申');
    expect(g.luMaJiaoHui).toBe(false);
  });

  it('甲申年：禄在寅、马在寅 → 禄马交汇', () => {
    const g = calculateEnhancedGuiRen('子', '甲申');
    expect(g.luwei).toBe('寅');
    expect(g.yima).toBe('寅');
    expect(g.luMaJiaoHui).toBe(true);
    expect(g.description).toContain('禄马交汇');
  });
});

describe('analyzeExtendedLiunianShensha', () => {
  it('2026 丙午年完整扩展结果（太岁在午 + 双流派齐全）', () => {
    const { ganzhi } = getGanZhiForYear(2026);
    expect(ganzhi).toBe('丙午');
    const r = analyzeExtendedLiunianShenshaByYear(2026, '午', '子');
    // 基础神煞保留
    expect(r.taisui.mountain).toBe('午');
    expect(r.suipo.mountain).toBe('子');
    // 扩展齐全（默认 both）
    expect(r.hexagramChart?.entries).toHaveLength(24);
    expect(r.flyingStarDecade?.palaces).toHaveLength(9);
    expect(r.enhancedGuiRen?.luwei).toBe('巳');
  });

  it('school=lin 时只出六十四卦，school=yan 时只出飞星', () => {
    const lin = analyzeExtendedLiunianShensha('丙午', '午', '子', { school: 'lin', year: 2026 });
    expect(lin.hexagramChart).toBeDefined();
    expect(lin.flyingStarDecade).toBeUndefined();

    const yan = analyzeExtendedLiunianShensha('丙午', '午', '子', { school: 'yan', year: 2026 });
    expect(yan.hexagramChart).toBeUndefined();
    expect(yan.flyingStarDecade).toBeDefined();
  });
});
