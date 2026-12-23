/**
 * 宫位飞化互涉 + 自化/互化/交驰 对拍测试（B335）
 *
 * ★B335 勘误（取源错位修复）：analyzePalaceFlyings / detectZiHua 起五虎遁推
 * 宫干原误用 mingGanzhi[0]（命宫干支天干）作出生年干——命宫干≠生年干，
 * 致十二宫宫干系统性错位、飞化链路全盘失准；已改取 chart.yearGanzhi?.[0]，
 * 与 ziwei_flying_star.ts 既有取源（yearGanzhi 优先、mingGanzhi 兜底）对齐。
 *
 * 实测案例锁（1990-06-15 午时 庚午男）：命宫在丑 → 命宫干支己丑（庚年五虎遁
 * 戊寅头，丑宫=己丑，引擎本身正确）。
 * 修复前（命宫干「己」误作年干起遁）：己年起丙寅头，丑宫干被判丁丑→丁四化
 * （太阴禄/天同权/天机科/巨门忌）——全盘错位；
 * 修复后（生年干「庚」起遁）：丑宫干=己→己四化武曲禄/贪狼权/天梁科/文曲忌——全对。
 *
 * 方法论标注：飞化效果规则库/自化互化交驰判定为自研量化（developer_note；
 * 语料库无四化诀实文，已核查 ziwei_doushu_quanshu 等全库无「化禄乃是天我」类原文）。
 * 五虎遁取源依据《紫微斗数全书》安宫干传统（起五虎遁于生年干）。
 */
import { describe, it, expect } from "vitest";
import { calculateZiweiChart } from "../../src/engine/ziwei/ziwei_engine.ts";
import type { ZiweiChart } from "../../src/engine/ziwei/ziwei_engine.ts";
import {
  analyzePalaceFlyings, getPalaceFlyingSummary, getKeyPalaceFlyings,
} from "../../src/engine/ziwei/ziwei_palace_flying.ts";
import { detectZiHua, getZiHuaSummary, getHighSeverityZiHua } from "../../src/engine/ziwei/ziwei_zihua.ts";
import { getPalaceGan } from "../../src/engine/ziwei/ziwei_flying_star.ts";

const BJ = { lunarYear: 1990, lunarMonth: 6, lunarDay: 15, hour: 6, yearGan: "庚", yearZhi: "午", gender: "male" };

function buildChart(): ZiweiChart {
  return calculateZiweiChart(BJ as any);
}

/** 找星所在宫索引 */
function starPalace(chart: ZiweiChart, star: string): number {
  for (let i = 0; i < 12; i++) {
    const p = chart.palaces[i];
    if (p.mainStars.includes(star) || p.auxStars.includes(star) || p.shaStars.includes(star)) return i;
  }
  return -1;
}

describe("B335 五虎遁取源正确性（勘误核心）", () => {
  it("案例盘命宫在丑→命宫干支己丑；庚年起遁寅=戊、丑=己（getPalaceGan 职责正确）", () => {
    const chart = buildChart();
    expect(chart.mingGong).toBe(1); // 丑（palaces 索引与地支序数一致：0=子，2=寅）
    expect(chart.mingGanzhi).toBe("己丑");
    expect(getPalaceGan("庚", 2)).toBe("戊"); // 庚年戊寅头：寅=戊
    expect(getPalaceGan("庚", 1)).toBe("己"); // 丑=己丑（命宫宫干）
  });

  it("analyzePalaceFlyings 飞化用生年干起遁：命宫(己丑)四化武曲禄/贪狼权/天梁科/文曲忌落宫锁定", () => {
    const chart = buildChart();
    const interactions = analyzePalaceFlyings(chart);
    // 命宫(1)飞出的链路必须用己卯宫干四化（修复前误为癸卯四化）
    const mingFlyings = interactions.filter((i) => i.palaceA === "命宫");
    expect(mingFlyings.length).toBeGreaterThan(0);
    const byHua = new Map(mingFlyings.map((i) => [i.flyings[0].huaType, i.flyings[0].star]));
    expect(byHua.get("禄")).toBe("武曲");
    expect(byHua.get("权")).toBe("贪狼");
    expect(byHua.get("科")).toBe("天梁");
    expect(byHua.get("忌")).toBe("文曲");
    // 落宫核对（真实排盘）：武曲在财帛(9)、贪狼在官禄(5)、天梁在疾厄(8)、文曲在子女(10)
    expect(mingFlyings.find((i) => i.flyings[0].star === "武曲")?.palaceB).toBe("财帛");
    expect(mingFlyings.find((i) => i.flyings[0].star === "贪狼")?.palaceB).toBe("官禄");
    expect(mingFlyings.find((i) => i.flyings[0].star === "天梁")?.palaceB).toBe("疾厄");
    expect(mingFlyings.find((i) => i.flyings[0].star === "文曲")?.palaceB).toBe("子女");
  });

  it("detectZiHua 同源取源：宫干四化按生年干起遁后自化/交驰结构锁定", () => {
    const chart = buildChart();
    const results = detectZiHua(chart);
    const types = results.map((r) => r.type);
    expect(types).toContain("自化忌"); // 兄弟宫(子宫干戊)忌天机，天机在兄弟宫落回本宫
    expect(types.filter((t) => t.startsWith("交驰")).length).toBeGreaterThanOrEqual(3);
    const zihuaJi = results.find((r) => r.type === "自化忌")!;
    expect(zihuaJi.star).toBe("天机");
  });
});

describe("B335 analyzePalaceFlyings 结构与机制", () => {
  it("返回结构完整：palaceA/B 索引一致、flyings 非空、score 在规则域内", () => {
    const chart = buildChart();
    const interactions = analyzePalaceFlyings(chart);
    expect(interactions.length).toBe(43); // 探针锁定
    for (const it of interactions) {
      expect(it.flyings.length).toBeGreaterThan(0);
      expect(it.palaceAIndex).toBeGreaterThanOrEqual(0);
      expect(it.palaceBIndex).toBeGreaterThanOrEqual(0);
      expect(it.palaceAIndex).not.toBe(it.palaceBIndex); // 自化跳过
      for (const f of it.flyings) {
        expect(["禄", "权", "科", "忌"]).toContain(f.huaType);
        expect(f.score).toBeGreaterThanOrEqual(20);
        expect(f.score).toBeLessThanOrEqual(90);
        expect(typeof f.effect).toBe("string");
      }
    }
  });

  it("自化跳过：四化星落本宫的链路不出现（toIdx===fromIdx 被过滤）", () => {
    const chart = buildChart();
    const interactions = analyzePalaceFlyings(chart);
    for (const it of interactions) {
      expect(it.palaceAIndex).not.toBe(it.palaceBIndex);
    }
    // 田宅宫(4)庚干四化含天机忌，而天机在田宅——该忌应被跳过不出链路
    const tianzhaiSelfJi = interactions.find(
      (it) => it.palaceA === "田宅" && it.palaceB === "田宅",
    );
    expect(tianzhaiSelfJi).toBeUndefined();
  });

  it("netEffect 阈值：>=65 positive / <=40 negative / 其余 neutral", () => {
    const chart = buildChart();
    const interactions = analyzePalaceFlyings(chart);
    for (const it of interactions) {
      const avg = it.flyings.reduce((s, f) => s + f.score, 0) / it.flyings.length;
      if (avg >= 65) expect(it.netEffect).toBe("positive");
      else if (avg <= 40) expect(it.netEffect).toBe("negative");
      else expect(it.netEffect).toBe("neutral");
    }
  });

  it("getPalaceFlyingSummary 空输入/统计行格式；getKeyPalaceFlyings 仅五宫对内", () => {
    expect(getPalaceFlyingSummary([])).toBe("暂无显著宫位飞化互涉。");
    const chart = buildChart();
    const interactions = analyzePalaceFlyings(chart);
    const summary = getPalaceFlyingSummary(interactions);
    expect(summary).toContain("共43条飞化链路");
    expect(summary).toContain("吉化31条、凶化11条、中性1条");
    const keys = getKeyPalaceFlyings(interactions);
    const keyPalaces = new Set(["命宫", "财帛", "官禄", "夫妻", "疾厄"]);
    expect(keys.length).toBe(9); // 探针锁定
    for (const k of keys) {
      expect(keyPalaces.has(k.palaceA)).toBe(true);
      expect(keyPalaces.has(k.palaceB)).toBe(true);
    }
    // 降序排序
    for (let i = 1; i < keys.length; i++) {
      const a = keys[i - 1].flyings.reduce((s, f) => s + f.score, 0) / keys[i - 1].flyings.length;
      const b = keys[i].flyings.reduce((s, f) => s + f.score, 0) / keys[i].flyings.length;
      expect(a).toBeGreaterThanOrEqual(b);
    }
  });
});

describe("B335 detectZiHua 机制与汇总", () => {
  it("结果类型域合法；summary 统计一致；highSeverity 过滤正确", () => {
    const chart = buildChart();
    const results = detectZiHua(chart);
    expect(results.length).toBe(6); // 探针锁定：自化忌/自化科/交驰×4
    for (const r of results) {
      expect(["自化禄", "自化权", "自化科", "自化忌", "互化禄", "互化忌", "互化权", "互化科", "交驰禄", "交驰权", "交驰科", "交驰忌"]).toContain(r.type);
      expect(["禄", "权", "科", "忌"]).toContain(r.huaType);
      expect(typeof r.palace).toBe("string");
      expect(Array.isArray(r.relatedPalaces)).toBe(true);
    }
    const zihua = results.filter((r) => r.type.startsWith("自化"));
    const jiaochi = results.filter((r) => r.type.startsWith("交驰"));
    expect(zihua.length).toBe(2);
    expect(jiaochi.length).toBe(4);
    const summary = getZiHuaSummary(results);
    expect(summary).toContain("自化2个");
    expect(summary).toContain("交驰4组");
    const high = getHighSeverityZiHua(results);
    expect(high.length).toBe(4); // 交驰4组均为 high
    for (const h of high) expect(h.severity).toBe("high");
  });
});

describe("B335 兜底与红线条文", () => {
  it("无 yearGanzhi 时回退 mingGanzhi[0]（与 flying_star 取源一致，兼容旧盘构造）", () => {
    const chart = buildChart();
    const noYg = { ...chart, yearGanzhi: undefined } as ZiweiChart;
    // 回退路径：用命宫干起遁（旧行为），不再抛错即可
    const interactions = analyzePalaceFlyings(noYg);
    expect(Array.isArray(interactions)).toBe(true);
    expect(interactions.length).toBe(41); // 旧行为值，探针锁定（回退兼容）
    const results = detectZiHua(noYg);
    expect(Array.isArray(results)).toBe(true);
  });

  it("红线条文：规则库化禄条文不含负面措辞、化忌条文不含正面措辞", () => {
    const chart = buildChart();
    const interactions = analyzePalaceFlyings(chart);
    for (const it of interactions) {
      for (const f of it.flyings) {
        if (f.huaType === "禄") {
          expect(f.effect).not.toMatch(/破|辛?苦|拖累|压力/);
        }
        if (f.huaType === "忌") {
          expect(f.effect).not.toMatch(/亨通|顺遂|丰厚|深厚/);
        }
      }
    }
  });
});
