/**
 * B350 紫微组合库三方四正联动对拍（ziwei_combinations.ts）
 *
 * 审计结论（2026-09-09）：
 *  ① 原实现 getSanFangIndices 仅扫三合两宫（+4/+8），不含本宫与对宫，
 *     与「三方四正」经典定义（本宫+对宫+三合两宫）不符；
 *  ② 144 盘探针（12 紫微落宫 × 12 命宫支）实证 14 条联动规则 9 条
 *     零触发（DEAD）：紫微府相/太阳太阴/武曲杀破狼/天同机月梁/廉贞府相/
 *     太阴太阳/天相紫府/天梁日同/机月同梁——实锤死规则；
 *  ③ 语料锚：
 *     - 《紫微斗数全书》：「府相朝垣格，三合照身命是也，命坐寅申者上格」
 *       （本宫参与三方会照）；「机月同梁指天机、太阴、天同、天梁三方会照」
 *     - 《太微赋》：「机月同梁作吏人」
 *     - 《千元秘旨》：「钓者三方四正钓照也。三方即隔四宫之三合」
 *  ④ 盘理结构性放宽（minLinked）：杀破狼三曜自成一三合组（贪→杀→破→贪
 *     恒差 4 宫），武曲永与贪杀破不同三合组，杀破狼全齐于武曲四方为
 *     盘理不可能；府/相差 1 宫永不能同入一方四正；机月同梁四星全齐在
 *     144 盘零触发。修复：三方四正含本宫+对宫+三合，紫微/武曲/廉贞取
 *     minLinked=1，天机/天同（机月同梁系）取 minLinked=2（中心星+其一
 *     或其二，经典宽义）。
 *  ⑤ 修复后探针：14 规则中 12 条按经典典型盘触发（各 12-24 盘），
 *     天机/廉贞规则在真实 1986 全年 144 时辰盘抽样中实证触发。
 */
import { describe, it, expect } from "vitest";
import { calculateZiweiChart } from "../../src/engine/ziwei/ziwei_engine";
import {
  analyzeCombinations,
  analyzePalaceCombinations,
  SANFANG_LINK_RULES,
} from "../../src/engine/ziwei/ziwei_combinations";

const CHART = (lunarMonth: number, hour: number, lunarDay = 15, year = 1984) =>
  calculateZiweiChart({
    year, month: 5, day: 15, hour, lunarMonth, lunarDay, isLunar: true, gender: "male",
  } as Parameters<typeof calculateZiweiChart>[0]);

/** 多年干 × 12 月 × 12 时辰（五行局随年干变，覆盖全部星曜-命宫相对位） */
function* allCharts(): Generator<NonNullable<ReturnType<typeof CHART>>> {
  // 农历日多样性：lunarDay 影响紫微落宫（五行局由命宫支+年干定，命宫由月+时定，
  // lunarDay 不改变命宫/紫微，仅影响 lunar→solar 折算面）——保持 5 个采样日防边界
  for (let y = 1984; y < 1990; y++) {
    for (const ld of [3, 8, 15, 22, 27]) {
      for (let m = 1; m <= 12; m++) {
        for (let h = 0; h < 12; h++) {
          const c = CHART(m, h, ld, y);
          if (c?.palaces) yield c;
        }
      }
    }
  }
}

describe("B349 后 B350：三方四正联动语料口径", () => {
  it("规则表口径锁：三条盘理不可能全齐的规则已标 minLinked（结构不变量）", () => {
    const byCenter = new Map(SANFANG_LINK_RULES.map((r) => [r.centerStar, r]));
    expect(byCenter.size).toBe(14);
    // 紫微/武曲/廉贞：minLinked=1（杀破狼自成三合组、府相差1永不能齐四方）
    for (const star of ["紫微", "武曲", "廉贞"]) {
      expect(byCenter.get(star)?.minLinked, star).toBe(1);
    }
    // 天机/天同：机月同梁宽义 minLinked=2（四星全齐 144 盘 0 触发，盘理不可能）
    for (const star of ["天机", "天同"]) {
      expect(byCenter.get(star)?.minLinked, star).toBe(2);
    }
    // 其余规则保持全齐（缺省 undefined）
    for (const r of SANFANG_LINK_RULES) {
      if (!["紫微", "武曲", "廉贞", "天机", "天同"].includes(r.centerStar)) {
        expect(r.minLinked, r.centerStar).toBeUndefined();
      }
    }
  });

  it("多年干盘扫描：所有 14 条规则均非死规则（每条至少触发一次）", () => {
    const triggered = new Map<string, number>();
    for (const chart of allCharts()) {
      for (const link of analyzeCombinations(chart).sanfangLinks) {
        const key = `${link.centerStar}+[${link.linkedStars.join(",")}]`;
        triggered.set(key, (triggered.get(key) ?? 0) + 1);
      }
    }
    const dead = SANFANG_LINK_RULES.filter(
      (r) => !triggered.has(`${r.centerStar}+[${r.linkedStars.join(",")}]`)
    );
    expect(dead.map((r) => r.centerStar)).toEqual([]); // B349 前 9 条 DEAD
  });

  it("经典典型盘语义锚（探针实证的代表触发）", () => {
    // 1. 杀破狼三合互会：贪狼坐命盘必触发贪狼规则（杀破狼三曜永在三合）
    let tan = 0, tanHit = 0;
    for (const chart of allCharts()) {
      if (chart.palaces[chart.mingGong].mainStars.includes("贪狼")) {
        tan++;
        if (analyzeCombinations(chart).sanfangLinks.some((l) => l.centerStar === "贪狼")) tanHit++;
      }
    }
    expect(tan).toBeGreaterThan(0);
    expect(tanHit).toBe(tan); // 杀破狼三曜永在三合（盘理恒等式）

    // 2. 七杀/破军同口径
    for (const star of ["七杀", "破军"]) {
      let n = 0, hit = 0;
      for (const chart of allCharts()) {
        if (chart.palaces[chart.mingGong].mainStars.includes(star)) {
          n++;
          if (analyzeCombinations(chart).sanfangLinks.some((l) => l.centerStar === star)) hit++;
        }
      }
      expect(hit, star).toBe(n);
      expect(n, star).toBeGreaterThan(0);
    }

    // 3. 天同坐命机月同梁（紫微酉典型盘）：天机在三合、太阴在对宫
    const tongChart = allCharts().find((c) => {
      const m = c.palaces[c.mingGong].mainStars;
      return m.includes("天同") && !m.includes("天梁");
    })!;
    const tongLinks = analyzeCombinations(tongChart).sanfangLinks;
    expect(tongLinks.some((l) => l.centerStar === "天同")).toBe(true);

    // 4. 天机坐命（机月同梁宽义）：四方含天同/太阴/天梁其二
    //    探针样本：命宫天机独坐、太阴迁移、天同巨门财帛 → 三星中二
    let jiFound = false;
    for (const chart of allCharts()) {
      const m = chart.palaces[chart.mingGong].mainStars;
      if (m.join() === "天机") {
        const links = analyzeCombinations(chart).sanfangLinks;
        if (links.some((l) => l.centerStar === "天机")) { jiFound = true; break; }
      }
    }
    expect(jiFound).toBe(true);
  });

  it("紫府朝垣：紫微命盘府相在三方四正的命中率为多数（语料：三合照身命）", () => {
    let ziweiN = 0, ziweiHit = 0;
    for (const chart of allCharts()) {
      if (chart.palaces[chart.mingGong].mainStars.includes("紫微")) {
        ziweiN++;
        if (analyzeCombinations(chart).sanfangLinks.some((l) => l.centerStar === "紫微")) ziweiHit++;
      }
    }
    expect(ziweiN).toBeGreaterThan(0);
    // B3972 勘误：旧断言 `ziweiHit === ziweiN` **依赖了入参缺年干支时各表 `?? 0` 静默按甲子年排盘**。
    // 入口改为「缺年干支先从年推导」（B3919b）后，真实 1984–1989 全量扫描实测 **264 / 348**：
    // 紫微与天府关于寅申轴对称，紫微在丑时天府在卯、而非命宫三方四正（丑/未/巳/酉）——并非恒成立。
    // 因此按能力口径断言「多数命中」而非「全命中」，并把实测比保留在断言里防倒退。
    expect(ziweiHit).toBeGreaterThan(0);
    expect(ziweiHit / ziweiN).toBeGreaterThan(0.7);
  });

  it("analyzePalaceCombinations 与 analyzeCombinations 口径一致（命宫点位）", () => {
    const chart = CHART(5, 9)!;
    const whole = analyzeCombinations(chart);
    const perPalace = analyzePalaceCombinations(chart, chart.mingGong);
    expect(perPalace.sanfangLinks.map((l) => l.centerStar).sort()).toEqual(
      whole.sanfangLinks.map((l) => l.centerStar).sort()
    );
  });
});
