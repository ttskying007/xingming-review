// @vitest-environment jsdom
/**
 * B584 守门：流曜组前端接线锁（B583→B584 UI 轮）
 * ZiweiQizhengSection.ZiweiTransitPanel 渲染 TransitResult.liunianLiuYao
 * 七曜徽章（流禄/羊/陀/昌/曲/魁/钺，吉绿凶红）。
 */
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import React from "react";
import ZiweiQizhengSection from "../../src/components/report/sections/ZiweiQizhengSection";

const DIZHI = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];

const makeTransit = (gan: string) => ({
  liunian: { palaceName: '命宫', dizhi: '子' },
  liuyue: { palaceName: '兄弟', dizhi: '丑' },
  liuri: { palaceName: '夫妻', dizhi: '寅' },
  liushi: { palaceName: '子女', dizhi: '卯' },
  liunianOverlay: { assessment: 'auspicious' },
  liuyueOverlay: { assessment: 'neutral' },
  flyingStar: {},
  summary: '测试摘要',
  // 甲年律值（B582/B583 双源锁）
  liunianLiuYao: {
    liuLu: 2, liuYang: 3, liuTuo: 1,
    liuChang: 5, liuQu: 9, liuKui: 1, liuYue: 7,
  },
});

describe("B584 流曜 UI 接线锁", () => {
  it("① 甲年七曜徽章渲染且落宫正确（流禄寅/流羊卯/流陀丑/流昌巳/流曲酉/流魁丑/流钺未）", () => {
    render(
      <ZiweiQizhengSection
        report={{ ziweiTransit: makeTransit("甲") } as never}
      />
    );
    const expectPairs: Array<[string, string]> = [
      ["流禄", "寅"], ["流羊", "卯"], ["流陀", "丑"],
      ["流昌", "巳"], ["流曲", "酉"], ["流魁", "丑"], ["流钺", "未"],
    ];
    for (const [name, zhi] of expectPairs) {
      expect(screen.getByText(`${name}${zhi}`)).toBeTruthy();
    }
  });
});
