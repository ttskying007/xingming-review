// @vitest-environment jsdom
/**
 * B1288 守门：流年博士十二神/岁前十二星前端接线锁
 * ZiweiQizhengSection.ZiweiTransitPanel 渲染 TransitResult.liunianBoshi
 * （gender 提供时）与 liunianSuiqian（常显）徽章。
 */
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import React from "react";
import ZiweiQizhengSection from "../../src/components/report/sections/ZiweiQizhengSection";

const makeTransit = (extra: Record<string, unknown> = {}) => ({
  liunian: { palaceName: "命宫", dizhi: "子" },
  liuyue: { palaceName: "兄弟", dizhi: "丑" },
  liuri: { palaceName: "夫妻", dizhi: "寅" },
  liushi: { palaceName: "子女", dizhi: "卯" },
  liunianOverlay: { assessment: "auspicious" },
  liuyueOverlay: { assessment: "neutral" },
  flyingStar: {},
  summary: "测试摘要",
  ...extra,
});

// 甲年男命流年博士：禄存寅(2)顺行（B1286 锁律值）
const BOSHI_JIA_MALE: Record<string, number> = {
  博士: 2, 力士: 3, 青龙: 4, 小耗: 5, 将军: 6, 奏书: 7,
  飞廉: 8, 喜神: 9, 病符: 10, 大耗: 11, 伏兵: 0, 官府: 1,
};
// 子年岁前：岁建子(0)顺行（B1287 锁律值）
const SUIQIAN_ZI: Record<string, number> = {
  岁建: 0, 晦气: 1, 丧门: 2, 贯索: 3, 官符: 4, 小耗: 5,
  大耗: 6, 龙德: 7, 白虎: 8, 天德: 9, 吊客: 10, 病符: 11,
};
const ZH = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];

describe("B1288 流年博士/岁前 UI 接线锁", () => {
  it("① 流年博士十二神徽章渲染且落宫正确（甲男：博士寅…官府丑）", () => {
    render(
      <ZiweiQizhengSection
        report={{ ziweiTransit: makeTransit({ liunianBoshi: BOSHI_JIA_MALE }) } as never}
      />
    );
    for (const [name, idx] of Object.entries(BOSHI_JIA_MALE)) {
      expect(screen.getByText(`${name}${ZH[idx]}`)).toBeTruthy();
    }
  });

  it("② 流年岁前十二星徽章渲染且落宫正确（子年：岁建子…病符亥）", () => {
    render(
      <ZiweiQizhengSection
        report={{ ziweiTransit: makeTransit({ liunianSuiqian: SUIQIAN_ZI }) } as never}
      />
    );
    for (const [name, idx] of Object.entries(SUIQIAN_ZI)) {
      expect(screen.getByText(`${name}${ZH[idx]}`)).toBeTruthy();
    }
  });

  it("③ liunianBoshi 缺省时不渲染博士徽章（gender 未传回退兼容）", () => {
    render(
      <ZiweiQizhengSection
        report={{ ziweiTransit: makeTransit() } as never}
      />
    );
    expect(screen.queryByText("博士寅")).toBeNull();
  });

  it("④ 流年将前十二星徽章渲染且落宫正确（子年：将星子…亡神亥）", () => {
    const JQ_ZI: Record<string, number> = {
      将星: 0, 攀鞍: 1, 岁驿: 2, 息神: 3, 华盖: 4, 劫煞: 5,
      灾煞: 6, 天煞: 7, 指背: 8, 咸池: 9, 月煞: 10, 亡神: 11,
    };
    render(
      <ZiweiQizhengSection
        report={{ ziweiTransit: makeTransit({ liunianJiangqian: JQ_ZI }) } as never}
      />
    );
    for (const [name, idx] of Object.entries(JQ_ZI)) {
      expect(screen.getByText(`${name}${ZH[idx]}`)).toBeTruthy();
    }
  });
});
