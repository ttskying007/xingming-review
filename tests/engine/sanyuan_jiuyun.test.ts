/**
 * G53 三元九运真算法 — 纯函数单测（node 环境）
 *
 * 覆盖：年星元界重置与元内顺飞、当运星 20 年一运、流月星年支定正月逐月逆数、
 * 洛书顺飞分布、三层飞星盘整体。
 */

import { describe, expect, it } from 'vitest';
import {
  annualCenterStar,
  currentYunStar,
  monthCenterStar,
  yearBranchIndex,
  flyStar,
  buildStarPan,
  buildSanYuanPan,
  CYCLE_START_YEAR,
} from '../../src/engine/fengshui/sanyuan_jiuyun';

describe('annualCenterStar 流年紫白入中星（真算法）', () => {
  it('三元年甲子入中星：上元一白／中元四绿／下元七赤', () => {
    expect(annualCenterStar(1864)).toBe(1); // 上元甲子
    expect(annualCenterStar(1924)).toBe(4); // 中元甲子
    expect(annualCenterStar(1984)).toBe(7); // 下元甲子
    expect(annualCenterStar(2044)).toBe(1); // 新大周期上元甲子（1864+180）
  });

  it('元内逐年逆行（−1 循环，协纪辨方书引《考原》明文：乙丑九紫）', () => {
    expect(annualCenterStar(1865)).toBe(9); // 乙丑九紫（协纪明文）
    expect(annualCenterStar(1866)).toBe(8); // 丙寅八白
    expect(annualCenterStar(1925)).toBe(3); // 中元乙丑
    expect(annualCenterStar(1985)).toBe(6); // 下元乙丑
    expect(annualCenterStar(2024)).toBe(3); // 下元甲辰三碧
    expect(annualCenterStar(2025)).toBe(2); // 乙巳二黑（通书实证）
    expect(annualCenterStar(2000)).toBe(9); // 庚辰九紫
    expect(annualCenterStar(2017)).toBe(1); // 丁酉一白
  });

  it('大周期边界无缝衔接（1863/2043 同为癸亥下元末，星相同）', () => {
    expect(annualCenterStar(1863)).toBe(2); // 癸亥（下元末，七赤逆行 59 步 → 二黑）
    expect(annualCenterStar(2043)).toBe(2);
    expect(annualCenterStar(2044)).toBe(1); // 新上元甲子
  });

  it('起算年常量 1864', () => {
    expect(CYCLE_START_YEAR).toBe(1864);
  });
});

describe('currentYunStar 当运星（20 年一运）', () => {
  it('2024-2043 下元九运', () => {
    const s = currentYunStar(2024);
    expect(s.yun).toBe(9);
    expect(s.name).toBe('九紫');
    expect(currentYunStar(2043).yun).toBe(9);
  });

  it('2004-2023 八运、2044 起新周期一运', () => {
    expect(currentYunStar(2004).yun).toBe(8);
    expect(currentYunStar(2023).yun).toBe(8);
    expect(currentYunStar(2044).yun).toBe(1);
    expect(currentYunStar(2045).yun).toBe(1);
  });

  it('1864 起一运，1844-1863 为上一周期九运', () => {
    expect(currentYunStar(1864).yun).toBe(1);
    expect(currentYunStar(1863).yun).toBe(9);
    expect(currentYunStar(1844).yun).toBe(9);
  });
});

describe('monthCenterStar 流月紫白入中星', () => {
  it('年支定正月：子午卯酉八白／寅申巳亥二黑／辰戌丑未五黄', () => {
    expect(monthCenterStar(2023, 1)).toBe(8); // 癸卯（卯）
    expect(monthCenterStar(2024, 1)).toBe(5); // 甲辰（辰）
    expect(monthCenterStar(2025, 1)).toBe(2); // 乙巳（巳）
    expect(monthCenterStar(2026, 1)).toBe(8); // 丙午（午）
    expect(monthCenterStar(2027, 1)).toBe(5); // 丁未（未）
  });

  it('逐月逆数（递减，1 后回卷 9）', () => {
    expect(monthCenterStar(2024, 2)).toBe(4);
    expect(monthCenterStar(2024, 3)).toBe(3);
    expect(monthCenterStar(2024, 5)).toBe(1);
    expect(monthCenterStar(2024, 6)).toBe(9); // 五月一白 → 六月九紫
    expect(monthCenterStar(2024, 12)).toBe(3);
    expect(monthCenterStar(2023, 2)).toBe(7);
    expect(monthCenterStar(2023, 12)).toBe(6); // (8-1-11)%9+1 = 6
  });

  it('年支 index 基准正确', () => {
    expect(yearBranchIndex(2024)).toBe(4); // 辰
    expect(yearBranchIndex(2023)).toBe(3); // 卯
    expect(yearBranchIndex(2025)).toBe(5); // 巳
    expect(yearBranchIndex(2000)).toBe(4); // 庚辰
  });

  it('跨年（年支 12 循环）', () => {
    expect(monthCenterStar(2029, 1)).toBe(8); // 己酉（酉）
    expect(monthCenterStar(2030, 1)).toBe(5); // 庚戌（戌）
    expect(monthCenterStar(2031, 1)).toBe(2); // 辛亥（亥）
  });
});

describe('flyStar / buildStarPan 洛书顺飞', () => {
  it('2024 二黑入中：乾三碧兑四绿艮五黄离六白坎七赤坤八白震九紫巽一白', () => {
    expect(flyStar(5, 2)).toBe(2); // 中宫
    expect(flyStar(6, 2)).toBe(3); // 乾
    expect(flyStar(7, 2)).toBe(4); // 兑
    expect(flyStar(8, 2)).toBe(5); // 艮
    expect(flyStar(9, 2)).toBe(6); // 离
    expect(flyStar(1, 2)).toBe(7); // 坎
    expect(flyStar(2, 2)).toBe(8); // 坤
    expect(flyStar(3, 2)).toBe(9); // 震
    expect(flyStar(4, 2)).toBe(1); // 巽
  });

  it('buildStarPan 行主序与洛书对应', () => {
    const pan = buildStarPan(2);
    expect(pan).toEqual([
      [1, 6, 8], // 巽一白 离六白 坤八白
      [9, 2, 4], // 震九紫 中二黑 兑四绿
      [5, 7, 3], // 艮五黄 坎七赤 乾三碧
    ]);
  });
});

describe('buildSanYuanPan 三层飞星盘', () => {
  it('2024 甲辰年正月：运九紫／年三碧（B560 正锚）／月五黄', () => {
    const pan = buildSanYuanPan(2024, 1);
    expect(pan.yunStar).toBe(9);
    expect(pan.yearStar).toBe(3);
    expect(pan.monthStar).toBe(5);
    expect(pan.yearPan[1][1]).toBe(3); // 中宫
    expect(pan.monthPan[1][1]).toBe(5);
    expect(pan.yunPan[1][1]).toBe(9);
  });

  it('三层盘中宫与入中星一致、九宫互不相同', () => {
    const pan = buildSanYuanPan(2024, 6);
    expect(pan.yunPan[1][1]).toBe(9); // 九运入中
    expect(pan.yearPan[1][1]).toBe(3); // 三碧入中（B560 正锚）
    expect(pan.monthPan[1][1]).toBe(9); // 六月九紫入中（五黄逆数：5→4→3→2→1→9）
    for (const p of [pan.yunPan, pan.yearPan, pan.monthPan]) {
      const flat = p.flat();
      expect(new Set(flat).size).toBe(9);
      expect(Math.min(...flat)).toBe(1);
      expect(Math.max(...flat)).toBe(9);
    }
    expect(pan.monthStar).toBe(9);
  });
});
