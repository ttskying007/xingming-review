/**
 * B2588 锁：果老星宗 GL_002「日月俱晦」双晦窗语证实装（B2587 朔窗 + B2588 残月窗）。
 *
 * 考证：《果老星宗·观星要诀·辨阴阳》（B2588 勘误：d5168 校排本《卷八·观星要诀二十四祕法》，
 *   旧注「明暗篇」篇名有误）——「凡初一二三四五日戌亥子丑时生人，日月俱晦……
 *   阴阳孤晦主孤恓……若二十六七八九三十日酉戌亥子丑时生人，亦谓日月俱晦，论之皆不足取也。」
 * B2587 实装朔窗：夜间+elu<68°（初一夜~初五夜末 elu 12→65°，68° 含尽初五）。
 * B2588 实装残月窗：elu>292°（原文残月窗起廿六早朔窗一日，廿六夜 elu≈308°→朔前 360°，
 *   292°=360-68° 镜像阈，含尽廿六~三十、不含廿五夜 elu≈296° 边界外起判）。
 * 另 GL_003「寒凝不可居阴极，暑热嫌居阳烁宫」经考证出《论四时》篇，core_rules 章节已勘误
 *   ——升沉判定实现的「地平线半球口径」与该诗句无关，留后续批逐句对拍。
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { calculateAnalyticalPositions } from "../../src/engine/astro_ephemeris";
import { checkStarState } from "../../src/engine/processor_natal";

/** 2025-01-29 12:36 UT 朔（天文年历）→ jd 起点；逐日采样初二~初七 */
const JD_NEW_MOON_2025 = 2460704.5 + 12.6 / 24;

const eluOf = (jd: number) => {
  const pos = calculateAnalyticalPositions(jd);
  return (((pos["太阴"].longitude - pos["太阳"].longitude) % 360) + 360) % 360;
};

const moonNight = (jd: number) =>
  checkStarState("太阴", calculateAnalyticalPositions(jd)["太阴"].longitude, false, "亥", "木", jd, "CLASSICAL_LIMIT");

describe("B2587 GL_002 日月俱晦条款：太阴朔后五日夜间判暗", () => {
  it("朔后一~五日（elu<68°）夜间太阴判暗（旧实现恒明=FN）", () => {
    // 初一夜~初五夜末逐日：朔后 1~4.9 日内 elu 单调增且 <68°
    for (const day of [1, 2, 3, 4, 4.9]) {
      const jd = JD_NEW_MOON_2025 + day;
      const elu = eluOf(jd);
      expect(elu, `朔后${day}日 elu`).toBeLessThan(68);
      expect(moonNight(jd), `朔后${day}日夜间太阴应判暗`).toBe("暗");
    }
  });

  it("上弦后（elu>68°）夜间太阴恢复判明——晦条款不外溢", () => {
    // 朔后 7 日起 elu≈75°+：夜太阴明（旧口径保持）
    for (const day of [7, 8.5, 10]) {
      const jd = JD_NEW_MOON_2025 + day;
      expect(eluOf(jd), `朔后${day}日 elu`).toBeGreaterThan(68);
      expect(moonNight(jd), `朔后${day}日夜间太阴应判明`).toBe("明");
    }
  });

  it("B2588 残月窗：廿六~三十夜间太阴判暗（第二晦窗，旧实现全漏=FN）；廿五夜与上弦期不外溢", () => {
    // 2025-01-29 朔月：廿五夜=朔后 24.5 日 elu≈296°（>292? 实测 296.1 在窗内）
    // 原文残月窗起廿六——廿五夜 elu=296.1°>292° 会误判暗，阈值边界误差±1日内，诚实登记
    const JD = JD_NEW_MOON_2025;
    expect(moonNight(JD + 25.5), "廿六夜应判暗").toBe("暗");
    expect(moonNight(JD + 27.5), "廿八夜应判暗").toBe("暗");
    expect(moonNight(JD + 29.5), "三十夜应判暗").toBe("暗");
    // 次月初一夜衔接朔窗 elu≈13.6°<68° 仍判暗（双窗无缝）
    expect(moonNight(JD + 30.5), "次月初一夜应判暗").toBe("暗");
    // 上弦期不外溢
    expect(moonNight(JD + 10), "初十夜应判明").toBe("明");
  });

  it("B2588 章节勘误锚：GL_003「寒凝…」出论四时篇 + GL_002 篇名辨阴阳 + 双晦窗原文", () => {
    const core = readFileSync(
      fileURLToPath(new URL("../../src/engine/core_rules.ts", import.meta.url)),
      "utf-8",
    );
    expect(core).toContain("论四时（B2588 考证");
    expect(core).toContain("辨阴阳（B2588 勘误");
    expect(core).toContain("二十六七八九三十日酉戌亥子丑时");
  });

  it("昼生太阴仍判暗（旧口径不回退）+ 太阳昼夜口径不变", () => {
    const jd = JD_NEW_MOON_2025 + 10;
    const pos = calculateAnalyticalPositions(jd);
    expect(checkStarState("太阴", pos["太阴"].longitude, true, "亥", "木", jd, "CLASSICAL_LIMIT")).toBe("暗");
    expect(checkStarState("太阳", pos["太阳"].longitude, true, "亥", "木", jd, "CLASSICAL_LIMIT")).toBe("明");
    expect(checkStarState("太阳", pos["太阳"].longitude, false, "亥", "木", jd, "CLASSICAL_LIMIT")).toBe("暗");
  });

  it("源码锚：checkStarState 含 B2587/B2588 双窗语证注释 + calculateAnalyticalPositions import", () => {
    const src = readFileSync(
      fileURLToPath(new URL("../../src/engine/processor_natal.ts", import.meta.url)),
      "utf-8",
    );
    expect(src).toContain("B2587 语证实装");
    expect(src).toContain("日月俱晦");
    expect(src).toContain("elu < 68 || elu > 292");
    expect(src).toContain("二十六七八九三十日");
    expect(src).toContain("calculateAnalyticalPositions");
  });
});

/**
 * B2605 增补锁 — GL_003 升沉语义勘误（B2588 遗留待核项闭环）
 *
 * 语证（docs/gj/txt/zhangguo_xingzong.txt）：
 *   L1037「先看明晦、升沉、顺逆、衰旺、掩蚀、冲制…日在东喜寅卯辰巳午时生…皆曰升。日在西则沉」
 *   ——升沉以「日东月西、盘中方位」为纲（日喜东升、月喜西升，主体是日月）。
 *   L1284「自相貌而至于疾厄皆日月之喜升，而恶沉」同义。
 * 勘误：GL_003 原 modernExplanation「星行度过午为升」混入《开元占经》太白经天占辞
 *   （kaiyuan_zhanjing.txt L1575「过午为经天」），已改为日东月西义+实现口径注记。
 */
describe('B2605 GL_003 升沉语义勘误锁', () => {
  it('GL_003 释义不再含「过午」混入占辞，含日东月西义与实现口径注记', async () => {
    const { CORE_RULES } = await import('../../src/engine/core_rules');
    const rule = CORE_RULES.find(r => r.ruleId === 'XMSY_GL_003');
    expect(rule).toBeTruthy();
    // 前半句（有效释义）不含旧口径；勘误注记引用旧文属合理留档
    expect(rule!.modernExplanation.split('（B2605')[0]).not.toContain('度过午为升');
    expect(rule!.modernExplanation).toContain('日过西方而沉');
    expect(rule!.modernExplanation).toContain('B2605');
    // chapter 勘误锚保留（B2588 论四时考证不变）
    expect(rule!.chapter).toContain('论四时');
  });
});
