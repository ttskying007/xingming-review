/**
 * B598 守门：时辰反推器紫微盘「公历冒充农历」修复（P1，真 bug 第 9 例）
 *
 * 真 bug（B589 同族）：RectificationInput 的 y/m/d 为**公历**（唯一生产调用方
 * VerificationBar 传 inputData.birthDateTime 公历字段），runAllEnginesForHour 却将其
 * 直接充作 lunarMonth/lunarDay 传 calculateZiweiChart——紫微定盘/时辰反推全链
 * 闰月/月大小/年界失真。修复：solarToLunar 精确表单源（含 isLeap，B597 口径）。
 *
 * 判别锚：公历 2020-06-15 = 农历庚子年闰四月廿四。午时（shichen=6）：
 *  - 修复后 split 归五月：月宫午(6) − 时idx6 = 命宫子(0)；
 *  - 旧公历冒充（六月）：月宫未(7) − 6 = 命宫丑(1)。
 */
import { describe, it, expect } from "vitest";
import { rectifyBirthTime } from "../../src/engine/ai_verification/time_rectification.ts";
import { calculateRenmingShu } from "../../src/engine/shaozi/shaozi_engine.ts";

describe("B598 时辰反推紫微盘农历单源", () => {
  it("公历 2020-06-15（闰四月廿四）午时候选：紫微命宫=子(0)（split 归五月），非丑(1)（公历冒充六月）", () => {
    const candidates = rectifyBirthTime({
      birthYear: 2020,
      birthMonth: 6,
      birthDay: 15,
      gender: "male",
      knownEvents: [],
    });
    const wuHour = candidates.find((c) => c.hour === 6);
    expect(wuHour).toBeTruthy();
    expect(wuHour!.ziweiChart).toBeTruthy();
    expect(wuHour!.ziweiChart!.mingGong).toBe(0);
    // 邵子人命数：农历月日透传后不再回退「正月初一」——
    // calculateRenmingShu(4,24,午时idx6,true) 闰四=复卦行；回退值应为正月初一(丰卦)组合
    expect(wuHour!.sanMingShu).toBeTruthy();
    expect(wuHour!.sanMingShu!.renmingShu).toBe(calculateRenmingShu(4, 24, 6, true));
  }, 180_000);
});
