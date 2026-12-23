/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 大定神数 Runner 端到端校验测试
 * 断言 runDading 由八字四柱产出完整 DadingResult：核心四宫盘 + 混天图 + 六亲域，
 * 并校验混天图身卦与六亲推演口径一致（同取运宫身卦），以及缺柱降级为 dadingError。
 */

import { describe, it, expect } from "vitest";
import { runDading } from "../../src/engine/runners/dading_runner.ts";
import type { BaziChart } from "../../src/engine/bazi/bazi_engine.ts";

/** 最小四柱夹具：runDading 仅读取各柱 ganzhi 字段 */
function chart(year: string, month: string, day: string, hour: string): BaziChart {
  return {
    year: { ganzhi: year },
    month: { ganzhi: month },
    day: { ganzhi: day },
    hour: { ganzhi: hour },
  } as unknown as BaziChart;
}

describe("大定 Runner 端到端产出", () => {
  const bazi = chart("甲子", "丙寅", "戊寅", "壬子");
  const birth = new Date(1984, 0, 1);
  const res = runDading(bazi, birth, { gender: "男" });

  it("成功排盘无错误、四柱透传正确", () => {
    expect(res.dadingError).toBeUndefined();
    expect(res.dadingResult).toBeDefined();
    const d = res.dadingResult!;
    expect(d.pillars).toEqual({ year: "甲子", month: "丙寅", day: "戊寅", hour: "壬子" });
    expect(d.gender).toBe("男");
    expect(d.core.guas.length).toBeGreaterThan(0);
  });

  it("混天图 huntian 域完整（身卦/官鬼爻/断语）", () => {
    const h = res.dadingResult!.huntian;
    expect(typeof h.gongGua).toBe("string");
    expect(h.gongGua.length).toBeGreaterThan(0);
    expect(h.gongWx.length).toBeGreaterThan(0);
    expect(h.note).toContain("身卦");
  });

  it("六亲域 kinship 五类用神齐全、与混天身卦口径一致", () => {
    const d = res.dadingResult!;
    const k = d.kinship;
    expect(k.readings).toHaveLength(5);
    expect(k.gongGua).toBe(d.huntian.gongGua);
    expect(k.gongWx).toBe(d.huntian.gongWx);
    expect(k.gender).toBe("男");
    expect(k.yaos).toHaveLength(6);
    // 每条读断都带称谓与至少一句论述
    for (const r of k.readings) {
      expect(r.label.length).toBeGreaterThan(0);
      expect(r.lines.length).toBeGreaterThan(0);
    }
  });

  it("计时字段为非负数", () => {
    expect(res.timing).toBeGreaterThanOrEqual(0);
  });
});

describe("大定 Runner 降级路径", () => {
  it("缺八字四柱时给出 dadingError 而非 dadingResult", () => {
    const res = runDading(undefined, new Date(1984, 0, 1), { gender: "男" });
    expect(res.dadingResult).toBeUndefined();
    expect(res.dadingError).toBeTruthy();
  });

  it("默认性别为男", () => {
    const res = runDading(chart("甲子", "丙寅", "戊寅", "壬子"), new Date(1984, 0, 1));
    expect(res.dadingResult!.gender).toBe("男");
  });
});
