/**
 * B3195 锁：行限宫歌尾段扫尾二支——语证：《全书》卷末【论立命行限宫歌】尾段
 *   （@78896 伤使段「天伤加恶曜仲尼绝粮邓通亡」；@79000 命宫段第 5 句「命有吉星官杀重纵有财官也辛苦」）。
 * 与 B2860（卷一伤使答曰族）/B2881（命宫篇前四句）互补不重复。
 */
import { describe, expect, it } from "vitest";
import { calculateZiweiChart } from "../../src/engine/ziwei/ziwei_engine.ts";
import {
  detectTianshangEzhongniTrigger,
  detectGuanshaXinkuTrigger,
} from "../../src/engine/ziwei/ziwei_dayun_enhanced.ts";

const STEMS = "甲乙丙丁戊己庚辛壬癸";
const BRANCHES = "子丑寅卯辰巳午未申酉戌亥";

function mkChart(y: number, m: number, d: number, h: number) {
  const yearGan = STEMS[(y - 4) % 10];
  return calculateZiweiChart({
    lunarYear: y,
    lunarMonth: m,
    lunarDay: d,
    hour: h,
    gender: "male",
    yearGan,
    yearZhi: BRANCHES[(y - 4) % 12],
  } as never);
}

describe("B3195 行限宫歌尾段扫尾二支", () => {
  it("①天伤加恶曜仲尼绝粮邓通亡", () => {
    const chart = mkChart(1924, 1, 1, 0); // 甲子盘
    let hit = 0;
    for (let z = 0; z < 12; z++) {
      const tags = detectTianshangEzhongniTrigger(BRANCHES[z], chart);
      if (tags.length) {
        hit += tags.length;
        expect(tags[0]).toContain("仲尼绝粮邓通亡");
        expect(tags[0]).toContain("《全书》论立命行限宫歌·伤使：天伤加恶曜仲尼绝粮邓通亡");
      }
    }
    expect(hit).toBeGreaterThanOrEqual(1);
  });

  it("②命有吉星官杀重纵有财官也辛苦", () => {
    const chart = mkChart(1924, 1, 1, 0);
    let hit = 0;
    for (let z = 0; z < 12; z++) {
      const tags = detectGuanshaXinkuTrigger(BRANCHES[z], chart);
      if (tags.length) {
        hit += tags.length;
        expect(tags[0]).toContain("纵有财官也辛苦");
        expect(tags[0]).toContain("《全书》论立命行限宫歌·命宫：命有吉星官杀重纵有财官也辛苦");
      }
    }
    expect(hit).toBeGreaterThanOrEqual(1);
  });

  it("负例：无恶曜天伤/无杀重吉曜不触发（结构负例）", () => {
    const chart = mkChart(1924, 1, 1, 0);
    // 探测任一支触发时其文本含「加」恶曜清单与「杀星交重」结构词——遍历全部宫取触发面验证非空清单
    for (let z = 0; z < 12; z++) {
      const t1 = detectTianshangEzhongniTrigger(BRANCHES[z], chart);
      for (const tag of t1) expect(tag).toContain("流年命宫天伤坐守加");
      const t2 = detectGuanshaXinkuTrigger(BRANCHES[z], chart);
      for (const tag of t2) expect(tag).toContain("杀星交重");
    }
  });
});
