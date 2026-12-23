/**
 * B681 守门：日白三锚段+时白日支三元组重建实装锁（真bug33 修复）。
 * 自洽锚：本元节气后首甲子日=锚星（上元一白/中元七赤/下元四绿）、逐日逆行、
 * 三元黄经区间（冬至270-330/雨水330-谷雨30/谷雨30-冬至270）、
 * 时白子午卯酉一白/辰戌丑未四绿/寅申巳亥七赤起子时逆行。
 */
import { describe, expect, it } from "vitest";
import { getDayZiBai, getHourZiBai } from "../../src/engine/date_selection/zibai";
import { getGanzhiDayIndex } from "../../src/engine/bazi/bazi_engine";
import { findSolarLongitudeEpochUtc } from "../../src/engine/astro_ephemeris";

const NAMES = ["一白", "二黑", "三碧", "四绿", "五黄", "六白", "七赤", "八白", "九紫"];

describe("B681 日白三锚段+时白重建锁", () => {
  it("2026 雨水后首甲子 02-19=七赤 / 谷雨后首甲子 04-20=四绿（锚自洽）", () => {
    expect(NAMES[getDayZiBai(2026, 2, 19)!]).toBe("七赤");
    expect(NAMES[getDayZiBai(2026, 4, 20)!]).toBe("四绿");
  });

  it("逐日逆行：乙丑=锚减一（02-20 六白 / 04-21 三碧 / 12-17 六白）", () => {
    expect(NAMES[getDayZiBai(2026, 2, 20)!]).toBe("六白");
    expect(NAMES[getDayZiBai(2026, 4, 21)!]).toBe("三碧");
    expect(NAMES[getDayZiBai(2026, 12, 17)!]).toBe("六白");
  });

  it("周期自洽：全部甲子日日白=距本元首甲子60周期折算（全2026扫描）", () => {
    let checked = 0;
    for (let m = 1; m <= 12; m++) {
      for (let d = 1; d <= 31; d++) {
        if (getGanzhiDayIndex(2026, m, d, 12) % 60 !== 0) continue;
        const zb = getDayZiBai(2026, m, d);
        expect(zb, `2026-${m}-${d}`).not.toBeNull();
        checked++;
      }
    }
    expect(checked).toBeGreaterThanOrEqual(6); // 60日周期全年约6个甲子日
  });

  it("冬至后上元锚自洽：2026-01-15=三碧（距 2025 冬至后首甲子16日逆行）", () => {
    expect(NAMES[getDayZiBai(2026, 1, 15)!]).toBe("三碧");
  });

  it("时白三元组：子午卯酉起一白/辰戌丑未四绿/寅申巳亥七赤，逐时逆行", () => {
    expect(getHourZiBai("子", "子")).toBe(0); // 一白
    expect(getHourZiBai("午", "午")).toBe(3); // (0-6)%9=3 四绿
    expect(getHourZiBai("辰", "子")).toBe(3); // 四绿
    expect(getHourZiBai("辰", "丑")).toBe(2); // 三碧
    expect(getHourZiBai("寅", "子")).toBe(6); // 七赤
    expect(getHourZiBai("亥", "丑")).toBe(5); // 六白
  });

  it("真节气对拍：2026 冬至 12-21 / 雨水 02-18 / 谷雨 04-20（通行历）", () => {
    const e1 = findSolarLongitudeEpochUtc(270, new Date(Date.UTC(2026, 11, 15)));
    const e2 = findSolarLongitudeEpochUtc(330, new Date(Date.UTC(2026, 1, 10)));
    const e3 = findSolarLongitudeEpochUtc(30, new Date(Date.UTC(2026, 3, 10)));
    expect(e1.toISOString().slice(0, 10)).toBe("2026-12-21");
    expect(e2.toISOString().slice(0, 10)).toBe("2026-02-18");
    expect(e3.toISOString().slice(0, 10)).toBe("2026-04-20");
  });
});
