/**
 * B311 — 中国夏令时（DST）校正对拍测试
 *
 * 权威基准（一手政府文件 + 钟变记录）：
 * 1. 国务院办公厅《关于1988年夏时制起止时间的通知》（北京市政府办公厅转发件，
 *    beijing.gov.cn 政策文件库原文存档）：
 *    「1988年夏时制定于4月17日(星期日)凌晨2时开始，届时将钟表从2时拨到3时；
 *    9月11日(星期日)凌晨2时结束，届时将钟表从2时拨回到1时。」
 *    → 1988 年开始日为 4月17日（原表 4月10日系二手源讹传，错 7 天）。
 * 2. timeanddate.com China 1986-1991 钟变记录 + IANA tz 邮件列表引政府公告：
 *    「On 4 May, set the clocks ahead one hour at 2 am」「Sunday, September 14,
 *    1986, 2:00:00 am clocks were turned backward 1 hour」
 *    → 拨拨时刻均为凌晨 02:00（原实现按 00:00 判界，开始日 0-2 时误校正、
 *      结束日 1-2 时漏校正）。
 * 3. 命理早子时规则：夏令时期间钟面 00:00-00:59 减 1 时跨午夜，真实标准时为
 *    前一日 23 时档，依早子时规则（23:00 起日柱进一日）与当日 00 时档四柱等价，
 *    采用等价表示（adjustedHour 保持原值）。
 * 4. bazi_engine 集成缺陷：adjustedHour 已含分/秒（h+m/60+s/3600-1），
 *    原实现再累加 localMin/60 导致分钟重复（14:30 → 14.0，应为 13.5）。
 */
import { describe, it, expect } from "vitest";
import {
  checkDaylightSaving,
  checkDaylightSavingFromString,
  batchCheckDaylightSaving,
} from "../../src/engine/bazi/bazi_daylight_saving.ts";
import { calculateBazi } from "../../src/engine/bazi/bazi_engine.ts";

describe("B311 夏令时边界与日期表对拍", () => {
  it("1988 年开始日为 4月17日（国务院通知原文），4月10日不在夏令时", () => {
    // 修正前：1988-04-10 起即误判 DST（错 7 天，全部时辰多减 1 时）
    expect(checkDaylightSaving(1988, 4, 10, 12).isDST).toBe(false);
    expect(checkDaylightSaving(1988, 4, 16, 23.9).isDST).toBe(false);
    expect(checkDaylightSaving(1988, 4, 17, 2).isDST).toBe(true);
    expect(checkDaylightSaving(1988, 4, 17, 12).isDST).toBe(true);
  });

  it("开始日 00:00-01:59 钟面仍为标准时，不校正（拨拨发生在 02:00）", () => {
    for (const h of [0, 0.5, 1, 1.5, 1.99]) {
      const r = checkDaylightSaving(1986, 5, 4, h); // 1986 首年 5月4日起
      expect(r.isDST, `1986-05-04 ${h}时`).toBe(false);
      expect(r.adjustedHour).toBe(h);
    }
    const r2 = checkDaylightSaving(1990, 4, 15, 1.5);
    expect(r2.isDST).toBe(false);
    expect(r2.adjustedHour).toBe(1.5);
  });

  it("结束日 00:00-01:59 钟面仍为夏令时（02:00 才拨回）", () => {
    expect(checkDaylightSaving(1988, 9, 11, 0.5).isDST).toBe(true);
    expect(checkDaylightSaving(1988, 9, 11, 1.5).isDST).toBe(true);
    expect(checkDaylightSaving(1988, 9, 11, 1.5).adjustedHour).toBeCloseTo(0.5);
    expect(checkDaylightSaving(1988, 9, 11, 2).isDST).toBe(false);
    expect(checkDaylightSaving(1991, 9, 15, 1.9).isDST).toBe(true);
  });

  it("一般夏令时区间减 1 小时（含小数分钟）", () => {
    const r = checkDaylightSaving(1988, 6, 1, 14.5);
    expect(r.isDST).toBe(true);
    expect(r.adjustedHour).toBeCloseTo(13.5);
    expect(r.dstNote).toContain("拨快");
  });

  it("凌晨 0 时档采用早子时等价表示（不产生负数/日期回退）", () => {
    const r = checkDaylightSaving(1988, 6, 1, 0.5);
    expect(r.isDST).toBe(true);
    expect(r.adjustedHour).toBeCloseTo(0.5);
    expect(r.dstNote).toContain("等价");
    const r2 = checkDaylightSaving(1989, 7, 15, 0);
    expect(r2.isDST).toBe(true);
    expect(r2.adjustedHour).toBe(0);
  });

  it("各年区间边界抽查（对照政府公告日期）", () => {
    const edges: Array<[number, number, number, number, number, boolean]> = [
      // [年,月,日,时,期望isDST,说明占位]
      [1986, 5, 4, 2, true, 0],
      [1986, 9, 14, 2, false, 0],
      [1987, 4, 12, 2, true, 0],
      [1987, 9, 13, 2, false, 0],
      [1988, 4, 17, 2, true, 0],
      [1988, 9, 11, 2, false, 0],
      [1989, 4, 16, 2, true, 0],
      [1989, 9, 17, 2, false, 0],
      [1990, 4, 15, 2, true, 0],
      [1990, 9, 16, 2, false, 0],
      [1991, 4, 14, 2, true, 0],
      [1991, 9, 15, 2, false, 0],
    ];
    for (const [y, m, d, h, expectDST] of edges) {
      expect(checkDaylightSaving(y, m, d, h).isDST, `${y}-${m}-${d} ${h}时`).toBe(expectDST);
    }
  });

  it("非夏令时年份原样返回", () => {
    for (const y of [1985, 1992, 2000]) {
      const r = checkDaylightSaving(y, 6, 1, 12);
      expect(r.isDST).toBe(false);
      expect(r.adjustedHour).toBe(12);
      expect(r.dstNote).toContain("无需校正");
    }
  });

  it("FromString 解析含分钟/秒的钟面时间", () => {
    const r = checkDaylightSavingFromString("1988-06-01 14:30:20");
    expect(r.isDST).toBe(true);
    expect(r.originalHour).toBeCloseTo(14 + 30 / 60 + 20 / 3600);
    expect(r.adjustedHour).toBeCloseTo(13 + 30 / 60 + 20 / 3600);
    const r2 = checkDaylightSavingFromString("1988-06-01T03:00:00");
    expect(r2.isDST).toBe(true);
    expect(r2.adjustedHour).toBeCloseTo(2);
  });

  it("batchCheckDaylightSaving 批量一致性", () => {
    const results = batchCheckDaylightSaving([
      { year: 1988, month: 4, day: 10, hour: 12 },
      { year: 1988, month: 6, day: 1, hour: 14.5 },
      { year: 1985, month: 6, day: 1, hour: 8 },
    ]);
    expect(results.map((r) => r.isDST)).toEqual([false, true, false]);
    expect(results[1].adjustedHour).toBeCloseTo(13.5);
  });
});

describe("B311 四柱端到端（夏令时集成）", () => {
  it("DST 期 14:30 → 校正后 13:30，分钟不重复累加（修复前误得 14:00）", () => {
    const r = calculateBazi("1988-06-01 14:30:00", 116.4, 39.9, "Asia/Shanghai", "女", false) as any;
    // 校正后 13:30 属未时（13-15），日柱按当日
    expect(r.hour.zhi).toBe("未");
    expect(r.dst?.adjustedHour).toBeCloseTo(13.5);
    // 修复前 adjustedHour 重复累加分钟得 14.0，仍是未时——改用边界对照锁定：
    // 钟面 15:30 → 校正 14:30（未时）；修复前重复累加得 15.0（申时）✗
    const r2 = calculateBazi("1988-06-01 15:30:00", 116.4, 39.9, "Asia/Shanghai", "女", false) as any;
    expect(r2.hour.zhi).toBe("未");
    expect(r2.dst?.adjustedHour).toBeCloseTo(14.5);
  });

  it("1988-04-10~04-16 不再误校正（修复前全部时辰多减 1 时）", () => {
    // 钟面 12:00 非夏令时 → 午时；修复前被减 1 时得 11:00 仍午时，
    // 用 13:30 边界锁定：未校正 13:30 未时；修复前 12:30 午时 ✗
    const r = calculateBazi("1988-04-12 13:30:00", 116.4, 39.9, "Asia/Shanghai", "女", false) as any;
    expect(r.hour.zhi).toBe("未");
    expect(r.dst).toBeUndefined(); // 非 DST 不挂载校正信息
  });

  it("1988-04-17 02:00 起正确进入校正", () => {
    const r = calculateBazi("1988-04-17 13:30:00", 116.4, 39.9, "Asia/Shanghai", "女", false) as any;
    expect(r.dst?.isDST).toBe(true);
    expect(r.dst?.adjustedHour).toBeCloseTo(12.5);
    // 13:30 钟面 = 12:30 标准时 → 午时
    expect(r.hour.zhi).toBe("午");
  });

  it("夏令时期间凌晨 0:30 四柱与早子时等价表示一致（回归保护）", () => {
    // 钟面 00:30 → 真实标准时前一日 23:30 → 日柱为当日柱、时柱子时
    const r = calculateBazi("1988-06-01 00:30:00", 116.4, 39.9, "Asia/Shanghai", "女", false) as any;
    expect(r.hour.zhi).toBe("子");
    expect(r.dst?.isDST).toBe(true);
  });
});
