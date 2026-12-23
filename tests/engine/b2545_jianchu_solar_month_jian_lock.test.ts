/**
 * B2545 建除十二神精确节气月建锁（A 方向·择日引擎抽查产物）
 *
 * 审计发现（诚实登记）：MONTH_JIAN 以公历月近似节气月建（1月=丑、2月=寅…12月=子），
 * 与 utils.ts 天德V2/月德V2 注释同口径——但节气换月误差窗口实锤：
 *   公历 1/1-小寒（约 5 天）仍属子月、2/1-立春（约 4 天）仍属丑月……每年每月节前 1-6 天建除错位。
 * 探针实证（astro_ephemeris 太阳黄经）：2025-02-03 12:00 sunLong=314.57°→建丑（近似表误建寅）；
 *   2025-01-03 12:00 sunLong=283.02°→建子（近似表误建丑）。
 *
 * 修复（本轮）：jianchu.ts 新增 solarMonthJianOf（黄经 30° 分界，与 bazi_engine L166 同口径）；
 * getJianChuGod 增可选第 3 参 jianBranch（缺省回落近似表保持兼容）；jianchu.score 与
 * cesarean_planning 两调用点接线精确月建。
 */
import { describe, it, expect } from "vitest";
import { getJianChuGod, solarMonthJianOf, MONTH_JIAN } from "../../src/engine/date_selection/jianchu";

describe("B2545 建除精确节气月建", () => {
  it("锁1 近似表完整性：12 项顺布丑寅卯辰巳午未申酉戌亥子（公历月键）", () => {
    const expectSeq = ["丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥", "子"];
    expect(Object.keys(MONTH_JIAN).map(Number).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    for (let m = 1; m <= 12; m++) expect(MONTH_JIAN[m], `月${m}`).toBe(expectSeq[m - 1]);
  });

  it("锁2 solarMonthJianOf 精确节气界（探针实证锚）：立春前建丑/立春后建寅；小寒前建子/小寒后建丑", () => {
    // 2025 立春 2/4 约 22:10（北京时）：2/3 属丑月、2/5 属寅月
    expect(solarMonthJianOf(2025, 2, 3)).toBe("丑");
    expect(solarMonthJianOf(2025, 2, 5)).toBe("寅");
    // 2025 小寒 1/5 约 10:33：1/3 属子月、1/8 属丑月
    expect(solarMonthJianOf(2025, 1, 3)).toBe("子");
    expect(solarMonthJianOf(2025, 1, 8)).toBe("丑");
    // 盛夏稳定性：7 月整月属未月（小暑后/立秋前）
    expect(solarMonthJianOf(2025, 7, 15)).toBe("未");
  });

  it("锁3 getJianChuGod 精确参优先 + 近似表回落 + 建除偏移语义（建日=月建本支）", () => {
    // 显式传精确月建：2025-02-03（立春前）传丑 → 丑日=建、寅日=除
    const jianDay = getJianChuGod(2, "丑", "丑");
    expect(jianDay.name).toBe("建");
    const chuDay = getJianChuGod(2, "寅", "丑");
    expect(chuDay.name).toBe("除");
    // 不传参回落近似表：month=2 → 建寅 → 寅日=建
    expect(getJianChuGod(2, "寅").name).toBe("建");
    // 十二直顺布：建除满平定执破危成收开闭
    const seq = ["建", "除", "满", "平", "定", "执", "破", "危", "成", "收", "开", "闭"];
    const zhi = ["丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥", "子"];
    for (let i = 0; i < 12; i++) {
      expect(getJianChuGod(2, zhi[i], "丑").name, `${zhi[i]}日`).toBe(seq[i]);
    }
  });
});
