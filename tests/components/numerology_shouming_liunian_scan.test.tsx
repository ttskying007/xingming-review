// @vitest-environment jsdom
/**
 * B516 守门：混天二期收口前端接线（寿元扫描 + 流年 36 死位预警）。
 * 引擎 shoumingScan/liunianScan 此前无任何面板消费（UI 同步遗漏），本测试锁定
 * NumerologyPanel 邵子卡必须渲染两个扫描区块及关键真值。
 */
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import NumerologyPanel from "../../src/components/panels/NumerologyPanel";
import type { ShaoziResult } from "../../src/engine/shaozi/shaozi_engine";
import type { ShaoziShoumingScanResult, ShaoziLiunianScanResult } from "../../src/engine/shaozi/shaozi_shouming";

const shoumingScan: ShaoziShoumingScanResult = {
  rows: [
    {
      ageStart: 45, ageEnd: 46, hexName: "既济", line: 3, gz: "己亥",
      yang: false, dayunGz: "甲寅", sum: 720, exact: true,
      shouYear: 45, tiaowen: 5566, verse: "寿元探得好精神",
    },
  ],
  hits: [
    {
      ageStart: 45, ageEnd: 46, hexName: "既济", line: 3, gz: "己亥",
      yang: false, dayunGz: "甲寅", sum: 720, exact: true,
      shouYear: 45, tiaowen: 5566, verse: "寿元探得好精神",
    },
  ],
  qiyunAge: 6,
  note: "",
};

const liunianScan: ShaoziLiunianScanResult = {
  rows: [],
  deathPositions: [
    {
      ageStart: 73, ageEnd: 74, hexName: "乾", line: 1, isDong: true, gz: "甲子",
      yang: true, dayunGz: "壬申", yu: 36, gua: "死", si: true, tiaowen: 6637, verse: null,
    },
  ],
  qiyunAge: 6,
};

const shaoziResult = {
  score: 80,
  yuanHuiYunShi: { yuan: 6, hui: 7, yun: 8, shi: 9 },
  factSum: 720,
  minuteBase: 1234,
  clauses: [],
  shoumingScan,
  liunianScan,
} as unknown as ShaoziResult;

describe("B516 混天二期收口前端接线", () => {
  it("邵子卡渲染寿元扫描区块（寿年 + 条文号 + 卦爻）", () => {
    render(<NumerologyPanel shaoziResult={shaoziResult} isDeep />);
    expect(screen.getByText(/寿元扫描/)).toBeTruthy();
    expect(screen.getByText(/45 岁/)).toBeTruthy();
    expect(screen.getByText(/条文 5566/)).toBeTruthy();
    expect(screen.getByText(/既济3爻/)).toBeTruthy();
  });

  it("邵子卡渲染流年 36 死位预警区块（岁段 + 死位卦）", () => {
    render(<NumerologyPanel shaoziResult={shaoziResult} isDeep />);
    expect(screen.getByText(/36 死位预警/)).toBeTruthy();
    expect(screen.getByText(/73-74 岁/)).toBeTruthy();
  });

  it("无扫描数据时不渲染区块（回退安全）", () => {
    const bare = { score: 80, clauses: [], yuanHuiYunShi: { yuan: 6, hui: 7, yun: 8, shi: 9 }, factSum: 720, minuteBase: 1 } as unknown as ShaoziResult;
    render(<NumerologyPanel shaoziResult={bare} isDeep />);
    expect(screen.queryByText(/寿元扫描/)).toBeNull();
    expect(screen.queryByText(/36 死位预警/)).toBeNull();
  });
});
