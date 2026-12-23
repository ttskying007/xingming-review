/**
 * 批次55 回归：胎元/命宫/身宫起法（《三命通会·命宫》@58564 取证修正）
 * - 命宫：通式 (5-月支序-时支序) mod 12（子=0）
 *   原文实例：甲子年三月生人戌时——命坐卯宫，甲年五虎遁=丁卯宫
 *   自洽例：寅月子时（正月+子时）→ 卯（卯起正月）
 * - 身宫：《紫微斗数全书》通行法 (月支序+时支序) mod 12（developer_note：
 *   子平无独立身宫安法，定义唯一来源为斗数文献）
 * - 胎元：月干进一、月支进三（通行口诀，未改动）
 */
import { describe, it, expect } from 'vitest';
import { calculateTaiGong } from '../../src/engine/bazi/bazi_taigong';
import type { BaziChart } from '../../src/engine/bazi/bazi_engine';

function mkChart(yearGan: string, yearZhi: string, monthGan: string, monthZhi: string, dayGan: string, dayZhi: string, hourGan: string, hourZhi: string): BaziChart {
  return {
    year: { gan: yearGan, zhi: yearZhi, ganzhi: yearGan + yearZhi, elementGan: '', elementZhi: '', nayin: '' },
    month: { gan: monthGan, zhi: monthZhi, ganzhi: monthGan + monthZhi, elementGan: '', elementZhi: '', nayin: '' },
    day: { gan: dayGan, zhi: dayZhi, ganzhi: dayGan + dayZhi, elementGan: '', elementZhi: '', nayin: '' },
    hour: { gan: hourGan, zhi: hourZhi, ganzhi: hourGan + hourZhi, elementGan: '', elementZhi: '', nayin: '' },
    majorLucks: [],
    shenSha: [],
  } as unknown as BaziChart;
}

describe('胎元命宫身宫起法（批次55，《三命通会·命宫》修正）', () => {
  it('命宫：原文实例 甲子年三月（辰月）戌时 → 命坐卯宫、丁卯', () => {
    // 甲年三月：五虎遁丙作首→丙辰月；日时干支取合法组合
    const r = calculateTaiGong(mkChart('甲', '子', '丙', '辰', '戊', '子', '壬', '戌'));
    expect(r.minggong.dizhi).toBe('卯');
    expect(r.minggong.ganzhi).toBe('丁卯');
  });

  it('命宫：自洽例 甲年寅月子时 → 卯宫丁卯（卯起正月）', () => {
    const r = calculateTaiGong(mkChart('甲', '子', '丙', '寅', '戊', '子', '甲', '子'));
    expect(r.minggong.dizhi).toBe('卯');
    expect(r.minggong.ganzhi).toBe('丁卯');
  });

  it('身宫：斗数通行法 (月+时)——寅月子时身宫在寅、丙寅', () => {
    const r = calculateTaiGong(mkChart('甲', '子', '丙', '寅', '戊', '子', '甲', '子'));
    expect(r.shengong.dizhi).toBe('寅');
    expect(r.shengong.ganzhi).toBe('丙寅');
  });

  it('身宫与紫微体系公式一致：子时身命同宫条件', () => {
    // 寅月子时：命宫卯 vs 身宫寅——不同（身=命 仅当 月+时=5-月-时，即时支=卯对应情形）
    // 此处仅锁身宫公式 (月+时)：辰月戌时 → (4+10)%12=2=寅
    const r = calculateTaiGong(mkChart('甲', '子', '丙', '辰', '戊', '子', '壬', '戌'));
    expect(r.shengong.dizhi).toBe('寅');
  });

  it('胎元：月干进一月支进三——丙寅月→丁巳', () => {
    const r = calculateTaiGong(mkChart('甲', '子', '丙', '寅', '戊', '子', '甲', '子'));
    expect(r.taiyuan.ganzhi).toBe('丁巳');
  });
});
