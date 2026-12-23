/**
 * B2547 黄道黑道十二神独立对拍锁（A 方向·择日引擎）
 *
 * 勘察（诚实登记）：既有 huangdao_jianchu_zodiac.test.ts 26 用例覆盖结构+2 组起位锚+时黄道单锚；
 * 本锁补齐：①六组青龙起位口诀全对拍（子午申/卯酉寅/寅申子/巳亥午/辰戌辰/丑未戌）
 * ②十二神全环逐位顺布（青龙明堂天刑朱雀金匮天德白虎玉堂天牢玄武司命勾陈）
 * ③时黄道 12 时辰逐位（卯日例）④精确节气月建接线（B2545 solarMonthJianOf 复用：
 * 2025-02-03 立春前属丑月→青龙起戌；近似表误按寅月起子——探针实证）。
 * 参考实现独立写在锁内（对拍独立性原则）：十二神序列与六组起位按《协纪辨方书》口诀直写。
 */
import { describe, it, expect } from "vitest";
import { getDayHuangDao, getHuangDaoByDayBranch, getHourHuangDao } from "../../src/engine/date_selection/huangdao";

/** 参考实现：十二神顺布（口诀直写） */
const REF_GODS = ["青龙", "明堂", "天刑", "朱雀", "金匮", "天德", "白虎", "玉堂", "天牢", "玄武", "司命", "勾陈"];
const REF_YELLOW = new Set(["青龙", "明堂", "金匮", "天德", "玉堂", "司命"]);
const ZHI = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
/** 参考实现：六组青龙起位（月支组 → 起位） */
const REF_START: Record<string, string> = {
  子: "申", 午: "申", 卯: "寅", 酉: "寅", 寅: "子", 申: "子",
  巳: "午", 亥: "午", 辰: "辰", 戌: "辰", 丑: "戌", 未: "戌",
};
/** 公历月 → 月建近似（引擎口径：1月=丑…12月=子） */
const REF_MONTH_JIAN: Record<number, string> = {
  1: "丑", 2: "寅", 3: "卯", 4: "辰", 5: "巳", 6: "午",
  7: "未", 8: "申", 9: "酉", 10: "戌", 11: "亥", 12: "子",
};

describe("B2547 黄道黑道独立对拍", () => {
  it("锁1 六组青龙起位：12 月建 × 12 日支全格对拍（144 格）", () => {
    // 直接按 12 月建 × 12 日支全格对拍（覆盖六组起位口诀全部）
    for (let m = 1; m <= 12; m++) {
      const jian = REF_MONTH_JIAN[m];
      const start = REF_START[jian];
      const startIdx = ZHI.indexOf(start);
      for (let d = 0; d < 12; d++) {
        const dayBranch = ZHI[d];
        const offset = (d - startIdx + 12) % 12;
        const ref = REF_GODS[offset];
        const got = getDayHuangDao(m, dayBranch);
        expect(got.name, `月${m}(${jian})日支${dayBranch}`).toBe(ref);
        expect(got.isYellow, `月${m}日支${dayBranch} 黄黑`).toBe(REF_YELLOW.has(ref));
      }
    }
  });

  it("锁2 十二神全环顺布：任意日起青龙后依序 12 神环行（月2寅月子日青龙）", () => {
    const seq = getHuangDaoByDayBranch(2, "子");
    expect(seq).toHaveLength(12);
    for (let i = 0; i < 12; i++) {
      expect(seq[i].name, `顺位${i}`).toBe(REF_GODS[i]);
      expect(seq[i].isYellow).toBe(REF_YELLOW.has(REF_GODS[i]));
    }
    // 环行性：日支推进一位 → 序列左移一位
    const seqNext = getHuangDaoByDayBranch(2, "丑");
    expect(seqNext[0].name).toBe(REF_GODS[1]);
    expect(seqNext[11].name).toBe(REF_GODS[0]);
  });

  it("锁3 时黄道 12 时辰逐位（卯日青龙起寅）+ 精确节气月建优先（2025-02-03 立春前）", () => {
    // 卯日青龙起寅：寅青龙/卯明堂/辰天刑/巳朱雀/午金匮/未天德/申白虎/酉玉堂/戌天牢/亥玄武/子司命/丑勾陈
    const hours = getHourHuangDao("卯");
    const expectOrder = ["司命", "勾陈", "青龙", "明堂", "天刑", "朱雀", "金匮", "天德", "白虎", "玉堂", "天牢", "玄武"];
    for (let i = 0; i < 12; i++) {
      expect(hours[i].name, `${ZHI[i]}时`).toBe(expectOrder[i]);
    }
    // 精确节气月建：2025-02-03（立春 2/4 22:10 前）属丑月 → 青龙起戌（戌日=青龙）；
    // 丑日 offset=(1-10+12)%12=3 → 朱雀（近似表按寅月起子 → 丑日=明堂，误差实锤）
    const approx = getDayHuangDao(2, "丑");
    expect(approx.name).toBe("明堂"); // 近似口径回归锚
    const exact = getDayHuangDao(2, "丑", "丑");
    expect(exact.name).toBe("朱雀");
    expect(exact.isYellow).toBe(false);
    // 同月建下起位日支戌日=青龙
    expect(getDayHuangDao(2, "戌", "丑").name).toBe("青龙");
    // 立春后（2/5）属寅月：近似=精确，寅日起子 → 子日青龙
    expect(getDayHuangDao(2, "子").name).toBe("青龙");
  });
});
