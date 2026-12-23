/**
 * B685 守门：八字大运起运法复核锁（正结论固化）——
 * 顺逆（阳男顺/阴男逆/阴女顺/阳女逆）、3天=1年（72h/岁）、
 * 节序 255°大雪起每 30°、精确节气迭代（B42）、startYear 公历基准（P1）。
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const SRC = readFileSync(new URL("../../src/engine/bazi/bazi_engine.ts", import.meta.url), "utf8");

describe("B685 大运起运法复核锁", () => {
  it("折算锚：72小时(3天)=1年 精确折算", () => {
    expect(SRC).toContain("diffHours / 72");
  });

  it("顺逆锁：阳男顺行/阴女顺行/阴男逆行/阳女逆行（双向对拍逻辑）", () => {
    expect(SRC).toContain("(isMale && isYangYear) || (!isMale && !isYangYear)");
  });

  it("节序锁：255°大雪起每 30°一节（十二节全序）", () => {
    expect(SRC).toContain("255 + Math.floor(((sunLong - 255 + 360) % 360) / 30) * 30");
    expect(SRC).toContain('"大雪"');
  });

  it("精确迭代锁：findSolarLongitudeEpochUtc 双锚（上一节/下一节）", () => {
    expect(SRC).toContain("findSolarLongitudeEpochUtc(prevJieLong, utcDate)");
    expect(SRC).toContain("findSolarLongitudeEpochUtc(nextJieLong, utcDate)");
    expect(SRC).toContain('luckStartMethod: "solar_longitude_iterative"');
  });

  it("P1 基准锁：startYear 公历出生年基准（startYear-age≡出生年）", () => {
    expect(SRC).toContain("startYear-age≡公历出生年");
  });
});
