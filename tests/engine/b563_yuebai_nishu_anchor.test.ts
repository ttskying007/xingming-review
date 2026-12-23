/**
 * B563 守门：月紫白逐月逆数锚定锁（三实现收敛）。
 *
 * 权威（《玉匣记》三元月白歌「子午卯酉八白宫，辰戌丑未五黄中，寅申巳亥居何位，
 * 逆寻二黑是真宗」+ 显式例证「未年正月五黄入中，二月则用四绿入中」；
 * 《协纪辨方书》裁月九星「仍用三年一週」即年支三组）。
 * 锁定三处月白实现的收敛一致性：
 * ① sanyuan_jiuyun.monthCenterStar（zibai_overlay 用，B503 已正锚）
 * ② yuefeixing.getMonthFlyingStar（阳宅月杀引擎）
 * ③ date_selection/zibai.getMonthZiBai（择日评分，经 zibaiMethod.score 间接）
 * 旧 yuefeixing/zibai 递增实现（二月九紫）已废弃——方向反转 P1。
 */
import { describe, it, expect } from "vitest";
import { monthCenterStar } from "../../src/engine/fengshui/sanyuan_jiuyun";
import { getMonthFlyingStar } from "../../src/engine/fengshui/yang/yuefeixing";
import { zibaiMethod } from "../../src/engine/date_selection/zibai";

describe("B563 月紫白逐月逆数三实现收敛锁", () => {
  it("① yuefeixing：子年正月八白→二月七赤→…逆数回卷", () => {
    expect(getMonthFlyingStar('子', 1)).toBe(8);
    expect(getMonthFlyingStar('子', 2)).toBe(7);   // 旧误值 9
    expect(getMonthFlyingStar('子', 9)).toBe(9);   // 8−8 回卷
    expect(getMonthFlyingStar('子', 12)).toBe(6);
  });

  it("② yuefeixing 三组起星：未年正月五黄二月四绿（例证锚）；寅年正月二黑", () => {
    expect(getMonthFlyingStar('未', 1)).toBe(5);
    expect(getMonthFlyingStar('未', 2)).toBe(4);
    expect(getMonthFlyingStar('寅', 1)).toBe(2);
    expect(getMonthFlyingStar('寅', 2)).toBe(1);
  });

  it("③ 与 sanyuan_jiuyun.monthCenterStar 三组×多月份全等", () => {
    const branchOf = (y: number) => ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'][(y - 4) % 12];
    for (const y of [2020, 2024, 2028]) { // 子(8白)/辰(5黄)/申(2黑) 三组
      for (const m of [1, 2, 6, 12]) {
        expect(getMonthFlyingStar(branchOf(y), m)).toBe(monthCenterStar(y, m));
      }
    }
  });

  it("④ zibaiMethod 择日月紫白逆数（未年正月五黄→二月四绿透过 overallAnalysis 验证）", () => {
    // 2003 癸未：正月月紫白五黄（忌文案）、二月四绿（吉文案）
    const ctx = { purpose: '动土' } as never;
    const jan = zibaiMethod.score(ctx, 2003, 1, 15);
    expect(jan.overallAnalysis).toContain('月五黄入中');
    const feb = zibaiMethod.score(ctx, 2003, 2, 15);
    expect(feb.overallAnalysis).toContain('月四绿入中');
  });
});
