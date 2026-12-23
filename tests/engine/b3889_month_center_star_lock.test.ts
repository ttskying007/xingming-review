/**
 * B3889 — 流月紫白入中星：年份非法时不许默认「八白」
 *
 * `MONTH_BASE_STAR[yearBranchIndex(NaN)] ?? 8` ⇒ 落成"八白入中"（子午卯酉档），
 * 顺着排出一整套流月飞星盘 —— 与 B3880–B3888 同族（缺数据落成具体结论）。
 * 现：非法年份返回 **0**（不是有效入中星）= 无法判定，`buildSanYuanPan` 相应给空盘。
 */
import { describe, it, expect } from 'vitest';
import { monthCenterStar, buildSanYuanPan } from '../../src/engine/fengshui/sanyuan_jiuyun';

describe('B3889 流月入中星', () => {
  it('锁1：合法年/月仍按四旺四生四墓起星（2024 辰年正月＝五黄）', () => {
    expect(monthCenterStar(2024, 1)).toBe(5);
    expect(monthCenterStar(2023, 1)).toBe(8); // 卯年（四旺）正月八白
  });

  it('锁2（事故回归）：非法年份 ⇒ 0（无法判定），不再默认 8', () => {
    expect(monthCenterStar(Number.NaN, 1)).toBe(0);
    expect(monthCenterStar(Number.POSITIVE_INFINITY, 6)).toBe(0);
  });

  it('锁3：无法判定时流月盘为空盘（不排一张假的八白盘）', () => {
    const pan = buildSanYuanPan(Number.NaN, 3);
    expect(pan.monthStar).toBe(0);
    expect(pan.monthPan).toEqual([[0, 0, 0], [0, 0, 0], [0, 0, 0]]);
    // 合法输入仍排满 3×3（防"顺手关掉"）
    const ok = buildSanYuanPan(2024, 3);
    expect(ok.monthStar).toBeGreaterThan(0);
    expect(ok.monthPan.flat().every((v) => v >= 1 && v <= 9)).toBe(true);
  });
});
