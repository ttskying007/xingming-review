import { describe, it, expect } from 'vitest';
import type { FlyingStarChart } from '../../src/engine/fengshui/types';
import {
  checkHeShi,
  checkFuyinFanyin,
  checkSanBanGua,
  analyzeExtendedPatterns,
  collectXuankongFeatures,
} from '../../src/engine/fengshui/yang/xuankong_patterns';

// ═══════════════════════════════════════════
// 辅助：手工构造已知飞星盘
// ═══════════════════════════════════════════

function mkChart(
  periodStars: number[][],
  mountainStars: number[][],
  facingStars: number[][],
): FlyingStarChart {
  return {
    period: 8, sitting: '子', facing: '午',
    periodStars, mountainStars, facingStars,
    isReplacement: false,
  };
}

const P_19 = [[1, 2, 3], [4, 5, 6], [7, 8, 9]];
/** 全部宫位填同一数字 */
const uniform = (n: number) => [[n, n, n], [n, n, n], [n, n, n]];
/** 逐宫 10-n */
const tenMinus = (m: number[][]) => m.map(row => row.map(n => 10 - n));

// ═══════════════════════════════════════════
// 合十检测
// ═══════════════════════════════════════════

describe('checkHeShi 全盘合十', () => {
  it('山向逐宫相加=10：判全盘山向合十，合十宫数=9', () => {
    const chart = mkChart(P_19, P_19, tenMinus(P_19));
    const res = checkHeShi(chart);
    expect(res.shanXiangHeShi).toBe(true);
    expect(res.heShiPalaceCount).toBe(9);
    expect(res.shanYunHeShi).toBe(false);
  });

  it('山运逐宫相加=10：判全盘山运合十', () => {
    const chart = mkChart(P_19, tenMinus(P_19), uniform(1));
    const res = checkHeShi(chart);
    expect(res.shanYunHeShi).toBe(true);
    expect(res.shanXiangHeShi).toBe(false);
  });

  it('仅部分宫合十：不判全盘合十且计数正确', () => {
    const facing = tenMinus(P_19).map(row => row.slice());
    facing[0][0] = 5; // 破坏一宫（1+5=6≠10）
    const res = checkHeShi(mkChart(P_19, P_19, facing));
    expect(res.shanXiangHeShi).toBe(false);
    expect(res.heShiPalaceCount).toBe(8);
  });
});

// ═══════════════════════════════════════════
// 伏吟 / 反吟检测
// ═══════════════════════════════════════════

describe('checkFuyinFanyin 伏吟反吟', () => {
  it('山星盘与运盘逐宫全同：判山星伏吟', () => {
    const res = checkFuyinFanyin(mkChart(P_19, P_19, [[4, 5, 6], [7, 8, 9], [1, 2, 3]]));
    expect(res.mountainFuyin).toBe(true);
    expect(res.facingFuyin).toBe(false);
    expect(res.mountainFanyin).toBe(false);
    expect(res.description).toContain('伏吟');
  });

  it('向星盘与运盘逐宫相加=10：判向星反吟', () => {
    const res = checkFuyinFanyin(mkChart(P_19, [[4, 5, 6], [7, 8, 9], [1, 2, 3]], tenMinus(P_19)));
    expect(res.facingFanyin).toBe(true);
    expect(res.mountainFanyin).toBe(false);
    expect(res.description).toContain('反吟');
  });

  it('普通盘：无伏吟反吟', () => {
    const res = checkFuyinFanyin(mkChart(
      P_19,
      [[4, 5, 6], [7, 8, 9], [1, 2, 3]],
      [[6, 7, 8], [9, 1, 2], [3, 4, 5]],
    ));
    expect(res.mountainFuyin).toBe(false);
    expect(res.facingFuyin).toBe(false);
    expect(res.mountainFanyin).toBe(false);
    expect(res.facingFanyin).toBe(false);
    expect(res.description).toBe('无伏吟反吟');
  });
});

// ═══════════════════════════════════════════
// 三般卦检测
// ═══════════════════════════════════════════

describe('checkSanBanGua 三般卦', () => {
  it('逐宫山向运同属147一组且互异：判父母三般卦', () => {
    const res = checkSanBanGua(mkChart(uniform(1), uniform(4), uniform(7)));
    expect(res.isSanBanGua).toBe(true);
    expect(res.isLianZhu).toBe(false);
  });

  it('逐宫山向运为连续三数（123）：判连珠三般卦', () => {
    const res = checkSanBanGua(mkChart(uniform(1), uniform(2), uniform(3)));
    expect(res.isLianZhu).toBe(true);
    expect(res.isSanBanGua).toBe(false);
  });

  it('回环连珠（912）：亦判连珠三般卦', () => {
    const res = checkSanBanGua(mkChart(uniform(9), uniform(1), uniform(2)));
    expect(res.isLianZhu).toBe(true);
  });

  it('普通盘：无三般卦', () => {
    const res = checkSanBanGua(mkChart(
      P_19,
      [[4, 5, 6], [7, 8, 9], [1, 2, 3]],
      [[6, 7, 8], [9, 1, 2], [3, 4, 5]],
    ));
    expect(res.isSanBanGua).toBe(false);
    expect(res.isLianZhu).toBe(false);
  });
});

// ═══════════════════════════════════════════
// 聚合与特征标记汇集
// ═══════════════════════════════════════════

describe('analyzeExtendedPatterns / collectXuankongFeatures', () => {
  it('合十盘：聚合结果含格局断语', () => {
    const ext = analyzeExtendedPatterns(mkChart(P_19, P_19, tenMinus(P_19)));
    expect(ext.heShi.shanXiangHeShi).toBe(true);
    expect(ext.notes.length).toBeGreaterThan(0);
  });

  it('合十盘：产出 pattern_heshi 标记与逐宫 combo 标记', () => {
    const chart = mkChart(P_19, P_19, tenMinus(P_19));
    const features = collectXuankongFeatures(chart);
    expect(features).toContain('pattern_heshi');
    expect(features).toContain('combo_ms1_xs9'); // 首宫山1向9
    expect(features).toContain('combo_ms5_xs5'); // 中宫山5向5
  });

  it('四大格局标记：旺山旺向映射 pattern_dsddx', () => {
    const chart = mkChart(P_19, [[4, 5, 6], [7, 8, 9], [1, 2, 3]], [[6, 7, 8], [9, 1, 2], [3, 4, 5]]);
    const features = collectXuankongFeatures(chart, {
      wangShanWangXiang: true,
      shangShanXiaShui: false,
      shuangXingDaoZuo: false,
      shuangXingDaoXiang: false,
    });
    expect(features).toContain('pattern_dsddx');
    expect(features).not.toContain('pattern_ssxs');
  });

  it('伏吟盘：产出 pattern_fuyin 标记', () => {
    const chart = mkChart(P_19, P_19, [[4, 5, 6], [7, 8, 9], [1, 2, 3]]);
    expect(collectXuankongFeatures(chart)).toContain('pattern_fuyin');
  });

  it('三般卦盘：产出 pattern_sanban 标记', () => {
    const chart = mkChart(uniform(1), uniform(4), uniform(7));
    expect(collectXuankongFeatures(chart)).toContain('pattern_sanban');
  });
});
