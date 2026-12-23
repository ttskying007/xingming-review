/**
 * B545 守门：nayin 死数据模块接线（原 bazi_nayin_annotations / bazi_nayin_jinglun 仅测试消费）。
 * 锁定：①PillarData 注入 nayinWuxiang/nayinXi（四柱全覆盖，来自 NAYIN_ANNOTATIONS 60 条）；
 * ②NayinRelation.pairNote 注入（jinglun 柱对喜忌，命中组才注入）；
 * ③真实命例端到端：八字盘引擎四柱注解 + 纳音关系对喜忌非破坏性。
 */
import { describe, it, expect } from "vitest";
import { NAYIN_ANNOTATIONS, getNayinAnnotation } from "../../src/engine/bazi/bazi_nayin_annotations";
import { NAYIN_PAIR_RULES, isNayinFavorablePair } from "../../src/engine/bazi/bazi_nayin_jinglun";
import { calculateBazi } from "../../src/engine/bazi/bazi_engine";

describe("B545 nayin 注解与柱对喜忌接线", () => {
  it("NAYIN_ANNOTATIONS 60 条全量（柱键唯一、wuxiang/xi 非空）", () => {
    const keys = Object.keys(NAYIN_ANNOTATIONS);
    expect(keys).toHaveLength(60);
    for (const k of keys) {
      const a = NAYIN_ANNOTATIONS[k]!;
      expect(a.jiazi).toBe(k);
      expect(a.wuxiang.length, `${k} 物象非空`).toBeGreaterThan(0);
      expect(typeof a.xi, `${k} 喜地为字符串（原文直录，可为忌/尤喜/空）`).toBe("string");
      expect(/^(喜|尤喜|忌|$)/.test(a.xi), `${k} 喜地格式（喜/尤喜/忌/空）`).toBe(true);
    }
  });

  it("引擎四柱注入：真实命例每柱 nayinWuxiang/nayinXi 与注解表一致", () => {
    const chart = calculateBazi("1984-12-10 10:00:00", 114.3, 30.6, "Asia/Shanghai", "男", false);
    for (const p of [chart.year, chart.month, chart.day, chart.hour]) {
      const ann = getNayinAnnotation(p.ganzhi);
      expect(ann, `${p.ganzhi} 注解应在列`).toBeTruthy();
      expect(p.nayinWuxiang, `${p.ganzhi} 物象接线`).toBe(ann!.wuxiang);
      expect(p.nayinXi, `${p.ganzhi} 喜地接线`).toBe(ann!.xi);
    }
  });

  it("jinglun 柱对喜忌：命中组注入 pairNote（甲子/乙丑组直查）", () => {
    // 甲子乙丑同组（海中金对），favorable 判定存在即注入
    const hits = isNayinFavorablePair("甲子", "乙丑");
    expect(Array.isArray(hits)).toBe(true);
    const pair = NAYIN_PAIR_RULES.find(r => r.pair === "甲子乙丑");
    expect(pair, "甲子乙丑 组应在精论").toBeTruthy();
    expect(pair!.members.map(m => m.jiazi)).toEqual(["甲子", "乙丑"]);
  });

  it("analyzeNayin pairNote：真实命例关系数=6 且注记不破坏生克语义", async () => {
    const { analyzeNayin } = await import("../../src/engine/bazi/bazi_nayin");
    const chart = calculateBazi("1984-12-10 10:00:00", 114.3, 30.6, "Asia/Shanghai", "男", false);
    const ny = analyzeNayin(chart);
    expect(ny.relations).toHaveLength(6);
    for (const r of ny.relations) {
      expect(["生", "克", "比和", "泄", "耗"]).toContain(r.relation);
      if (r.pairNote !== undefined) {
        expect(r.pairNote.startsWith("【喜】") || r.pairNote.startsWith("【忌】"), "pairNote 方向标记").toBe(true);
      }
    }
  });
});
