/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 紫微十二宫落点合参测试（G7.3b）
 * 覆盖：12 宫全覆盖、乙方命宫对齐甲方命宫、星曜无丢失、关联说明生成。
 */

import { describe, it, expect } from "vitest";
import { calculateSynastry } from "../../src/engine/synastry_engine";

function makeInput() {
  return {
    person1: {
      name: "测试甲",
      birthDate: new Date(1992, 4, 20, 10, 30),
      gender: "male" as const,
      birthPlace: "北京",
    },
    person2: {
      name: "测试乙",
      birthDate: new Date(1994, 8, 8, 16, 0),
      gender: "female" as const,
      birthPlace: "上海",
    },
  };
}

describe("紫微十二宫落点合参", () => {
  it("输出 12 宫落点且覆盖全部地支", () => {
    const result = calculateSynastry(makeInput());
    expect(result.palaceOverlay).toHaveLength(12);
    const dizhis = result.palaceOverlay.map((e) => e.dizhi);
    expect(["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"]).toEqual(
      expect.arrayContaining(dizhis),
    );
  });

  it("乙方命宫按命宫对齐映射，落甲方命宫位", () => {
    const result = calculateSynastry(makeInput());
    const aMing = result.palaceOverlay.find((e) => e.isAMingGong);
    expect(aMing).toBeDefined();
    expect(aMing!.bKeyPalaces.some((k) => k.startsWith("命宫"))).toBe(true);
  });

  it("乙方星曜映射无丢失（乙方主星总数守恒）", () => {
    const result = calculateSynastry(makeInput());
    const bMainCount = result.palaceOverlay.reduce((sum, e) => sum + e.bMain.length, 0);
    // 双方盘各 14 主星（按宫分布，单宫可能 0-3 颗）；守恒校验：两盘主星数一致
    const aMainCount = result.palaceOverlay.reduce((sum, e) => sum + e.aMain.length, 0);
    expect(bMainCount).toBe(aMainCount);
    expect(bMainCount).toBeGreaterThan(0);
  });

  it("关键宫落点 + 双方同见星曜生成关联说明", () => {
    const result = calculateSynastry(makeInput());
    const withRelation = result.palaceOverlay.filter((e) => e.relation.length > 0);
    expect(withRelation.length).toBeGreaterThan(0);
    // 甲方命宫位必含"甲方命宫"说明
    const aMing = result.palaceOverlay.find((e) => e.isAMingGong);
    expect(aMing!.relation).toContain("甲方命宫");
    // 乙方关键宫落点必含"乙方X宫落甲方X宫位"说明
    for (const e of withRelation) {
      if (e.bKeyPalaces.length > 0) {
        expect(e.relation).toMatch(/乙方.+落甲方.+宫位/);
      }
    }
  });

  it("同一人合盘双方落点完全重合", () => {
    const input = makeInput();
    const result = calculateSynastry({
      person1: input.person1,
      person2: { ...input.person1, name: "测试乙" },
    });
    for (const e of result.palaceOverlay) {
      expect(e.bMain).toEqual(e.aMain);
    }
  });
});
