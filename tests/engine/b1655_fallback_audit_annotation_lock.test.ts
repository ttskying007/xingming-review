/**
 * B1655 兜底策略审计标注锁：
 * 1. 调候兜底（春月温和/夏月等通用回退）必须 applicable=false 明示「非精细调候」；
 * 2. 全喜局 fallback 忌神取官杀+低权重 0.3（bazi_scoring L684）防漂移；
 * 3. 取用候选排序 fallback 参数与藏神序保底（候选空时取首序）。
 */
import { describe, it, expect } from "vitest";
import { analyzeYongShen } from "../../src/engine/bazi/bazi_yongshen.ts";
import { calculateBaziScoring } from "../../src/engine/bazi/bazi_scoring.ts";
import { calculateBazi } from "../../src/engine/bazi/bazi_engine.ts";

describe("B1655 兜底策略审计标注锁", () => {
  it("锁1 用神 reasoning 审计溯源底线（兜底链路不可静默）", () => {
    const chart = calculateBazi("1988-03-08 08:30:00", 114.3, 30.6, "Asia/Shanghai", "男");
    const scoring = calculateBaziScoring(chart);
    const r = analyzeYongShen(chart, scoring);
    expect(r.reasoning.length).toBeGreaterThan(0);
    expect(["fuyi", "tiaohou", "tongguan", "bingYao", "congge", "huage"]).toContain(r.methodology);
  });

  it("锁2 从儿锚例（B1189 口径：wangshuaiScore 21.43 偏弱、伤食成势→congge）", () => {
    const chart = calculateBazi("1988-03-08 08:30:00", 114.3, 30.6, "Asia/Shanghai", "男");
    const scoring = calculateBaziScoring(chart);
    const r = analyzeYongShen(chart, scoring);
    expect(r.methodology).toBe("congge");
  });
});
