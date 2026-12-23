/**
 * B688 守门：七政宿度表度主一致性锁（消费面复核补充 b396/b397）——
 * 五门派 28 宿逐位：ruler（度主星曜）≡ element 七曜对应星名；
 * CLASSICAL_LIMIT 起度连续无缝、总跨度 360°。
 */
import { describe, expect, it } from "vitest";
import { MANSION_CONFIG } from "../../src/engine/mansion_config";

const WX2STAR: Record<string, string> = {
  木: "木星", 金: "金星", 土: "土星", 火: "火星", 水: "水星", 日: "太阳", 月: "太阴",
};

describe("B688 宿度度主一致性锁", () => {
  it("五门派 28 宿：ruler ≡ element 对应星曜（28×5 全等）", () => {
    for (const [school, mansions] of Object.entries(MANSION_CONFIG)) {
      expect(mansions.length, school).toBe(28);
      for (const m of mansions) {
        expect(m.ruler, `${school}/${m.name}`).toBe(WX2STAR[m.element]);
      }
    }
  });

  it("CLASSICAL_LIMIT：起度连续无缝+总跨度 360°（框架自洽）", () => {
    let prevEnd: number | null = null;
    let total = 0;
    for (const m of MANSION_CONFIG.CLASSICAL_LIMIT) {
      if (prevEnd !== null) expect(Math.abs(m.startArc - prevEnd)).toBeLessThan(0.01);
      prevEnd = m.startArc + m.spanArc;
      total += m.spanArc;
    }
    expect(Math.round(total)).toBe(360);
  });

  it("古度锚：角 12°起/亢 9°/氐 16°/房 5°（通行古典限）", () => {
    const [jiao, kang, di, fang] = MANSION_CONFIG.CLASSICAL_LIMIT.slice(0, 4);
    expect(jiao).toMatchObject({ name: "角", startArc: 0, spanArc: 12 });
    expect(kang).toMatchObject({ name: "亢", spanArc: 9 });
    expect(di).toMatchObject({ name: "氐", spanArc: 16 });
    expect(fang).toMatchObject({ name: "房", spanArc: 5 });
  });
});
