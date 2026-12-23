/**
 * B686 守门：紫微博士十二神+长生十二神辅表复核锁——正结论固化。
 * 博士从禄存起（逐干=禄存位互锁）、阳男阴女顺/阴男阳女逆；
 * 长生十二神五行局起宫对《全书》原文（水申/木亥/金巳/土申/火寅），男顺女逆。
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { BOSHI_START, BOSHI_STARS } from "../../src/engine/ziwei/ziwei_misc_stars";
import { LUCUN_TABLE } from "../../src/engine/ziwei/ziwei_stars";

const ENGINE = readFileSync(new URL("../../src/engine/ziwei/ziwei_engine.ts", import.meta.url), "utf8");

const GANS = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];

describe("B686 博士/长生十二神复核锁", () => {
  it("博士起宫互锁：BOSHI_START 逐干≡禄存位（博士从禄存起，10/10）", () => {
    for (const g of GANS) {
      expect(BOSHI_START[g], `${g}干博士起宫`).toBe(LUCUN_TABLE[g]);
    }
  });

  it("博士十二星序：博士力士青龙小耗将军奏书飞廉喜神病符大耗伏兵官府", () => {
    expect(BOSHI_STARS).toEqual([
      "博士", "力士", "青龙", "小耗", "将军", "奏书",
      "飞廉", "喜神", "病符", "大耗", "伏兵", "官府",
    ]);
  });

  it("博士顺逆锁：阳男阴女顺行/阴男阳女逆行（双向对拍逻辑）", () => {
    // B3994 迁移：B3992 已把 `GAN_YINYANG[yearGan] || "阳"` 收成 `ganYinYang` 并加“缺表报错”，
    // 顺逆公式本身未变 ⇒ 改断能力（两种组合都在、阴阳取自年干表）。
    expect(ENGINE).toContain('isForward');
    expect(ENGINE).toMatch(/ganYinYang === "阳" && gender === "male"/);
    expect(ENGINE).toMatch(/ganYinYang === "阴" && gender === "female"/);
    expect(ENGINE).toContain('GAN_YINYANG[yearGan]');
  });

  it("长生十二神起宫锁：《全书》原文 水二局申/木三局亥/金四局巳/土五局申/火六局寅", () => {
    expect(ENGINE).toContain("2: 8, 3: 11, 4: 5, 5: 8, 6: 2");
    // 申=8 亥=11 巳=5 寅=2 对拍原文注记在案
    expect(ENGINE).toContain("水二局申 木三局亥 金四局巳 土五局申 火");
    expect(ENGINE).toContain('"长生", "沐浴", "冠带", "临官", "帝旺", "衰",');
  });

  it("长生顺逆锁：男顺行/女逆行", () => {
    expect(ENGINE).toContain('gender === "male" ? mod(csStart + st, 12) : mod(csStart - st, 12)');
  });
});
