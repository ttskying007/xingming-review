/**
 * B503 紫白飞星 zibai_overlay 接入 G53 真算法守门
 * 修复：旧「简化公式」年入中元内递减（1985 应八白给成六白）、月入中 yearStar*3 魔数、
 * 运数硬编码 1984-2043（2044 后错误停在九运）。语证锚点：流年紫白甲子起例
 * （上元甲子1864一白入中，元内逐年顺飞）、月紫白「子午卯酉八白宫，辰戌丑未五黄中，
 * 寅申巳亥二黑起，逐月逆数」。
 */
import { describe, it, expect } from 'vitest';
import { calculateZibaiOverlay } from '../../src/engine/fengshui/yang/zibai_overlay';
import { annualCenterStar, monthCenterStar, currentYunStar } from '../../src/engine/fengshui/sanyuan_jiuyun';

describe('B503 zibai_overlay 紫白真算法接入', () => {
  it('① 年入中锚点：1984七/1985六/2024三/2025二/2026一（逐年逆行，B560 正锚）', () => {
    // B560 反正 B503 顺飞误判：《协纪辨方书》引《考原》明文「甲子年中宫起一白，
    // 乙丑年中宫起九紫」「以次逆数」；通书实证 2025 二黑入中。
    expect(annualCenterStar(1984)).toBe(7);
    expect(annualCenterStar(1985)).toBe(6);   // 下元乙丑六白（协纪明文逆行）
    expect(annualCenterStar(2024)).toBe(3);
    expect(annualCenterStar(2025)).toBe(2);
    expect(annualCenterStar(2026)).toBe(1);
  });

  it('② 月入中锚点：2024甲辰正月五黄、二月四绿（年支定起逐月逆数）', () => {
    expect(monthCenterStar(2024, 1)).toBe(5);
    expect(monthCenterStar(2024, 2)).toBe(4);
    expect(monthCenterStar(2023, 1)).toBe(8); // 癸卯四旺年正月八白
  });

  it('③ 运数回卷：2045 回新周期一运（旧硬编码给九运）', () => {
    expect(currentYunStar(2045).yun).toBe(1);
  });

  it('④ zibai_overlay 中宫年星/月星与真算法一致（2026 丙午，一白入中）', () => {
    const r = calculateZibaiOverlay('子', 2026, 1);
    const c = r.palaces.find(p => p.palaceId === 5)!;
    expect(c.yearStar).toBe(annualCenterStar(2026));   // 1
    expect(c.monthStar).toBe(monthCenterStar(2026, 1)); // 8（四旺年正月八白）
  });

  it('⑤ 全宫年星等于入中星洛书飞泊（2026 一白入中抽验乾兑宫）', () => {
    const r = calculateZibaiOverlay('子', 2026, 1);
    const center = annualCenterStar(2026); // 1
    const qian = r.palaces.find(p => p.palaceId === 6)!;
    const dui = r.palaces.find(p => p.palaceId === 7)!;
    expect(qian.yearStar).toBe((center % 9) + 1);      // 乾宫=入中+1 → 二黑
    expect(dui.yearStar).toBe((((center + 1) % 9)) + 1); // 兑宫=入中+2 → 三碧
  });
});
