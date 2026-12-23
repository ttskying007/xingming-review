// @vitest-environment jsdom
/**
 * B518 守门：铁板六亲精细化分析前端接线（kinshipAnalysis 此前仅报告导出消费）。
 * NumerologyPanel 铁板卡必须渲染五亲属相推断区块。
 */
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import NumerologyPanel from "../../src/components/panels/NumerologyPanel";
import type { ShaoziResult } from "../../src/engine/shaozi/shaozi_engine";
import type { TiebanResult } from "../../src/engine/tieban/tieban_engine";

const tiebanResult = {
  taixuanTotal: 720,
  xiantianGua: "乾",
  houtianGua: "兑",
  bianYao: 3,
  xiantianMethod: "standard",
  kaoKe: { keNumber: 8, method: "查八刻数表", verified: false, kinshipMatch: { father: false, mother: false, spouse: false } },
  baguaJiaze: { baseId: 3014, clauseIds: [] },
  clauses: [],
  score: 75,
  kinshipAnalysis: {
    father: { relation: "father", zodiac: { ranked: [{ zodiac: "鼠", confidence: 0.4, reason: "条文 3122 命中" }], excluded: [] }, personality: [], career: [], health: [], longevity: "中寿", affinity: "父子缘厚", specialFlags: [], matchedClauses: [] },
    mother: { relation: "mother", zodiac: { ranked: [{ zodiac: "牛", confidence: 0.35, reason: "条文 3140 命中" }], excluded: [] }, personality: [], career: [], health: [], longevity: "高寿", affinity: "母慈", specialFlags: [], matchedClauses: [] },
    spouse: { relation: "spouse", zodiac: { ranked: [{ zodiac: "狗", confidence: 0.5, reason: "条文 3410 命中" }], excluded: [] }, personality: [], career: [], health: [], longevity: "长寿", affinity: "夫妻和顺", specialFlags: [], matchedClauses: [] },
    children: { relation: "children", zodiac: { ranked: [{ zodiac: "龙", confidence: 0.3, reason: "条文 3501 命中" }], excluded: [] }, personality: [], career: [], health: [], longevity: "", affinity: "子息二三人", specialFlags: [], matchedClauses: [] },
    sibling: { relation: "sibling", zodiac: { ranked: [{ zodiac: "虎", confidence: 0.3, reason: "条文 3200 命中" }], excluded: [] }, personality: [], career: [], health: [], longevity: "", affinity: "兄弟三人", specialFlags: [], matchedClauses: [] },
    keFen: { keNumber: 8, keFen: "正刻" },
    overallScore: 72,
    notes: [],
  },
} as unknown as TiebanResult;

const shaoziResult = {
  score: 80,
  yuanHuiYunShi: { yuan: 6, hui: 7, yun: 8, shi: 9 },
  factSum: 720,
  minuteBase: 1234,
  clauses: [],
} as unknown as ShaoziResult;

describe("B518 铁板六亲精细化分析前端接线", () => {
  it("铁板卡渲染六亲精细化区块（属相推断 + 缘分 + 综合分）", () => {
    render(<NumerologyPanel tiebanResult={tiebanResult} shaoziResult={shaoziResult} isDeep />);
    expect(screen.getByText(/六亲精细化分析/)).toBeTruthy();
    expect(screen.getByText(/综合 72/)).toBeTruthy();
    expect(screen.getByText(/鼠/)).toBeTruthy();
    expect(screen.getByText(/夫妻和顺/)).toBeTruthy();
  });

  it("无 kinshipAnalysis 时不渲染区块（回退安全）", () => {
    const bare = { ...tiebanResult, kinshipAnalysis: undefined } as unknown as TiebanResult;
    render(<NumerologyPanel tiebanResult={bare} shaoziResult={shaoziResult} isDeep />);
    expect(screen.queryByText(/六亲精细化分析/)).toBeNull();
  });
});
