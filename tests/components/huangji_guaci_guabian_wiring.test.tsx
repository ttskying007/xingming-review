// @vitest-environment jsdom
/**
 * B520 守门：皇极经世前端接线（guaCiAndDaxiang 卦辞大象传 / guaBian 本命卦卦变 / cosmicCycle 元会运世）。
 * 引擎字段此前无任何面板消费（UI 同步遗漏），本测试锁定 NumerologyPanel 皇极卡渲染三区块。
 */
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import NumerologyPanel from "../../src/components/panels/NumerologyPanel";
import type { HuangjiResult } from "../../src/engine/huangji/huangji_engine";

const huangjiResult = {
  natalGua: "乾",
  annualGua: "姤",
  guaSequence: 1,
  upperTrigram: "乾",
  lowerTrigram: "乾",
  bianYao: 1,
  bianYaoEffect: 5,
  guaEnergy: 80,
  direction: "西北",
  finalScore: 82,
  yearlyScores: [],
  score: 82,
  guaCiAndDaxiang: {
    guaCi: "乾：元亨，利贞。",
    daxiang: "天行健，君子以自强不息。",
    guaCiReading: "大吉大利的吉卦",
    daxiangReading: "",
    sourceVerification: "verified",
    source: "中国哲学书电子化计划",
    sourceUrl: "https://ctext.org/book-of-changes",
  },
  guaBian: {
    originalHexagram: "乾",
    singleChanges: [
      { yao: 1, resultHexagram: "姤", interpretation: "一爻变见微知著" },
      { yao: 2, resultHexagram: "同人", interpretation: "" },
      { yao: 3, resultHexagram: "履", interpretation: "" },
    ],
    doubleChanges: [],
    tripleChanges: [],
    quadChanges: [],
    quintChanges: [],
    fullChange: { resultHexagram: "坤", interpretation: "" },
    multiChangeSummary: "",
  },
  cosmicCycle: { yuan: 6, hui: 3, yun: 62, shi: 728, yunInHui: 2, shiInYun: 3, yearInShi: 5 },
  matchedClauses: [],
} as unknown as HuangjiResult;

describe("B520 皇极卦辞大象传/卦变/元会运世前端接线", () => {
  it("皇极卡渲染卦辞与大象传（含来源标注）", () => {
    render(<NumerologyPanel huangjiResult={huangjiResult} isDeep />);
    expect(screen.getByText(/本命卦辞 · 大象传/)).toBeTruthy();
    expect(screen.getByText(/乾：元亨，利贞。/)).toBeTruthy();
    expect(screen.getByText(/天行健，君子以自强不息。/)).toBeTruthy();
    expect(screen.getByText(/中国哲学书电子化计划/)).toBeTruthy();
  });

  it("皇极卡渲染本命卦卦变区块（一爻变之卦）", () => {
    render(<NumerologyPanel huangjiResult={huangjiResult} isDeep />);
    expect(screen.getByText(/本命卦卦变/)).toBeTruthy();
    expect(screen.getByText(/→ 姤/)).toBeTruthy();
    expect(screen.getByText(/→ 同人/)).toBeTruthy();
  });

  it("皇极卡渲染元会运世位置", () => {
    render(<NumerologyPanel huangjiResult={huangjiResult} isDeep />);
    expect(screen.getByText(/第6元 · 第3会 · 第2运 · 第3世/)).toBeTruthy();
  });

  it("无扩展字段时不渲染区块（回退安全）", () => {
    const bare = {
      natalGua: "乾", annualGua: "姤", guaSequence: 1, upperTrigram: "乾",
      lowerTrigram: "乾", bianYao: 1, bianYaoEffect: 5, guaEnergy: 80,
      direction: "西北", finalScore: 82, yearlyScores: [], score: 82,
    } as unknown as HuangjiResult;
    render(<NumerologyPanel huangjiResult={bare} isDeep />);
    expect(screen.queryByText(/本命卦辞/)).toBeNull();
    expect(screen.queryByText(/本命卦卦变/)).toBeNull();
  });
});

// B524 追加：天运交互层守门
describe("B524 皇极天运交互层前端接线", () => {
  const hjWithWorld = {
    ...huangjiResult,
    worldFortune: {
      cycle: { yuan: 6, hui: 3, yun: 62, shi: 728, yunInHui: 2, shiInYun: 3, yearInShi: 5 },
      hexagrams: { huiGuaName: "大壮", yunGuaName: "夬", shiGuaName: "大有", huiZhengGuaName: "泰" },
      worldFortune: 68, huiFortune: 70, yunFortune: 65, shiFortune: 62,
      description: "会运当令，天时渐旺",
    },
    personalWorld: {
      personalGua: "乾", worldGua: "大有", interactionScore: 76,
      elementRelation: "火天大有·比和", synergyLevel: 8, combinedFortune: 80,
      description: "命卦与世卦比和，得天时之助",
    },
  } as unknown as HuangjiResult;

  it("渲染天运区块（会卦/运卦/世卦 + 天运分）", () => {
    render(<NumerologyPanel huangjiResult={hjWithWorld} isDeep />);
    expect(screen.getByText(/皇极天运/)).toBeTruthy();
    expect(screen.getByText(/会卦 大壮/)).toBeTruthy();
    expect(screen.getAllByText(/世卦 大有/).length).toBeGreaterThan(0);
    expect(screen.getByText(/天运分 68/)).toBeTruthy();
  });

  it("渲染命卦×天运交互区块", () => {
    render(<NumerologyPanel huangjiResult={hjWithWorld} isDeep />);
    expect(screen.getByText(/命卦×天运交互/)).toBeTruthy();
    expect(screen.getByText(/命卦 乾 × 世卦 大有/)).toBeTruthy();
    expect(screen.getByText(/得天时之助/)).toBeTruthy();
  });
});

// B529 追加：阴阳消长守门
describe("B529 皇极阴阳消长前端接线", () => {
  const hjWithYY = {
    ...huangjiResult,
    natalYinyang: {
      hexagram: "乾", hexagramNumber: 1, yinPower: 0, yangPower: 100,
      balance: "阳极转阴", season: "四月纯阳", phase: "长",
      yangYaoCount: 6, yinYaoCount: 0, description: "六爻纯阳，阳极而阴生",
    },
    annualYinyang: {
      hexagram: "大有", hexagramNumber: 14, yinPower: 17, yangPower: 83,
      balance: "阳盛", season: "春末夏初", phase: "长",
      yangYaoCount: 5, yinYaoCount: 1, description: "五阳一阴，火天大有",
    },
  } as unknown as HuangjiResult;

  it("渲染阴阳消长区块（本命卦/值年卦对比 + 阳阴值 + 平衡态季节）", () => {
    render(<NumerologyPanel huangjiResult={hjWithYY} isDeep />);
    expect(screen.getByText(/阴阳消长/)).toBeTruthy();
    expect(screen.getByText(/本命卦·乾/)).toBeTruthy();
    expect(screen.getByText(/值年卦·大有/)).toBeTruthy();
    expect(screen.getByText(/阳100 阴0/)).toBeTruthy();
    expect(screen.getByText(/阳极转阴/)).toBeTruthy();
    expect(screen.getByText(/五阳一阴，火天大有/)).toBeTruthy();
  });

  it("无阴阳消长字段时不渲染区块", () => {
    render(<NumerologyPanel huangjiResult={huangjiResult} isDeep />);
    expect(screen.queryByText(/阴阳消长/)).toBeNull();
  });
});
