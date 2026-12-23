// @vitest-environment jsdom
/**
 * B517 守门：大定神数 CoreTab 前端接线（四宫互见生克 arch + 身卦恩用仇难 yongji）。
 * 引擎产出此前无任何面板消费（UI 同步遗漏），本测试锁定 DadingPanel 必须渲染两区块。
 */
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import DadingPanel from "../../src/components/panels/DadingPanel";
import type { DadingResult } from "../../src/engine/runners/dading_runner";

const dadingResult = {
  pillars: { year: "甲子", month: "丙子", day: "戊寅", hour: "丁巳" },
  gender: "男",
  core: {
    baseName: "错", base: 720, total: 720,
    guas: [
      { seat: "元", pos: 1, digit: 6, digitName: "六", gua: "乾", season: "冬", manage: "元宫主始" },
      { seat: "会", pos: 2, digit: 7, digitName: "七", gua: "兑", season: "冬", manage: "会宫主通" },
      { seat: "运", pos: 3, digit: 8, digitName: "八", gua: "离", season: "冬", manage: "运宫主身" },
      { seat: "世", pos: 4, digit: 9, digitName: "九", gua: "震", season: "冬", manage: "世宫主终" },
    ],
    lacks: [],
    items: [
      { gz: "甲子", num: 6, note: "年柱取数" },
      { gz: "丙子", num: 7, note: "月柱取数" },
      { gz: "戊寅", num: 8, note: "日柱取数" },
      { gz: "丁巳", num: 9, note: "时柱取数" },
    ],
  },
  duanjue: [],
  nine: { seatAna: [] },
  arch: {
    map: {},
    lines: [
      "「元」宫金气 生扶「会」宫金气 —— 元之旺气荫庇会所主之事",
      "「世」宫木气 受「运」宫火气 克制 —— 火克木，防火所主之事伤世",
    ],
  },
  yongji: { yong: ["金"], ji: ["火"], xie: ["水"], hao: ["木"], shengWo: "土", keWo: "火", woSheng: "水", woKe: "木" },
  luck: [],
  flow: [],
  fullLife: { rows: [], yuanShu: { total: 720 }, genderNote: "" },
  huntian: { gongGua: "离", gongWx: "火", caiYaoGz: null, guiYaoGz: null, note: "" },
  kinship: {},
  calcSteps: [],
} as unknown as DadingResult;

describe("B517 大定四宫互见/身卦恩用仇难前端接线", () => {
  it("CoreTab 渲染四宫互见生克区块", () => {
    render(<DadingPanel dadingResult={dadingResult} isDeep />);
    expect(screen.getByText(/元会运世四宫互见/)).toBeTruthy();
    expect(screen.getByText(/元之旺气荫庇会所主之事/)).toBeTruthy();
    expect(screen.getByText(/防火所主之事伤世/)).toBeTruthy();
  });

  it("CoreTab 渲染身卦恩用仇难区块（用忌泄耗四格）", () => {
    render(<DadingPanel dadingResult={dadingResult} isDeep />);
    expect(screen.getByText(/身卦五行 · 恩用仇难/)).toBeTruthy();
    expect(screen.getByText("金")).toBeTruthy();
    expect(screen.getByText("火")).toBeTruthy();
    expect(screen.getByText(/用（生扶）/)).toBeTruthy();
    expect(screen.getByText(/忌（克我）/)).toBeTruthy();
  });

  it("无 arch/yongji 数据时不渲染区块（回退安全）", () => {
    const bare = { ...dadingResult, arch: undefined, yongji: undefined } as unknown as DadingResult;
    render(<DadingPanel dadingResult={bare} isDeep />);
    expect(screen.queryByText(/四宫互见/)).toBeNull();
    expect(screen.queryByText(/恩用仇难/)).toBeNull();
  });
});
