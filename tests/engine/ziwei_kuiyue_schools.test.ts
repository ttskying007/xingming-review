/**
 * 天魁天钺门派化测试（B48/B62 收口）
 *
 * 古籍依据：
 * - 《紫微斗数全书》清刊本 卷二·安天魁天钺诀第二十七：
 *   「甲戊庚牛羊，乙己鼠猴乡，六辛逢虎马，壬癸兔蛇藏，丙丁猪鸡位，此是贵人方」
 *   （古文岛影印电子本全文核对）
 * - 《紫微斗数全集》系传本：「甲戊兼牛羊，乙己鼠猴乡，庚辛逢虎马，壬癸兔蛇藏，丙丁猪鸡位」
 * - 反序派（天乙玉堂昼夜贵人序）：同一集内阳贵为魁、阴贵为钺，原系统口径
 *
 * 宫位索引：0=子 1=丑 2=寅 3=卯 4=辰 5=巳 6=午 7=未 8=申 9=酉 10=戌 11=亥
 */
import { describe, it, expect } from "vitest";
import {
  KUIYUE_QUANSHU, KUIYUE_QUANCHENG, KUIYUE_FANXU,
  getKuiyueTables, TIANKUI_TABLE, TIANYUE_TABLE,
} from "../../src/engine/ziwei/ziwei_stars";
import { calculateZiweiChart } from "../../src/engine/ziwei/ziwei_engine";

const GANS = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"] as const;

function expectCompleteTable(t: { kui: Record<string, number>; yue: Record<string, number> }, label: string) {
  for (const gan of GANS) {
    expect(typeof t.kui[gan], `${label} 魁 ${gan} 存在`).toBe("number");
    expect(typeof t.yue[gan], `${label} 钺 ${gan} 存在`).toBe("number");
    expect(t.kui[gan]).toBeGreaterThanOrEqual(0);
    expect(t.kui[gan]).toBeLessThanOrEqual(11);
    expect(t.yue[gan]).toBeGreaterThanOrEqual(0);
    expect(t.yue[gan]).toBeLessThanOrEqual(11);
  }
}

describe("天魁天钺门派表完整性", () => {
  it("三派十干全部落表且宫位合法", () => {
    expectCompleteTable(KUIYUE_QUANSHU, "全书派");
    expectCompleteTable(KUIYUE_QUANCHENG, "全集派");
    expectCompleteTable(KUIYUE_FANXU, "反序派");
  });

  it("deprecated 旧表与反序派恒等（存量口径兼容）", () => {
    for (const gan of GANS) {
      expect(TIANKUI_TABLE[gan]).toBe(KUIYUE_FANXU.kui[gan]);
      expect(TIANYUE_TABLE[gan]).toBe(KUIYUE_FANXU.yue[gan]);
    }
  });
});

describe("全书派（默认）口诀字序锚点", () => {
  const t = getKuiyueTables("quanshu");

  it("六辛逢虎马 → 魁寅钺午", () => {
    expect(t.kui["辛"]).toBe(2); // 寅
    expect(t.yue["辛"]).toBe(6); // 午
  });

  it("壬癸兔蛇藏 → 壬癸同属魁卯钺巳（口诀字面序）", () => {
    expect(t.kui["壬"]).toBe(3); // 卯
    expect(t.yue["壬"]).toBe(5); // 巳
    expect(t.kui["癸"]).toBe(3);
    expect(t.yue["癸"]).toBe(5);
  });

  it("甲戊庚牛羊 → 魁丑钺未", () => {
    for (const gan of ["甲", "戊", "庚"]) {
      expect(t.kui[gan]).toBe(1); // 丑
      expect(t.yue[gan]).toBe(7); // 未
    }
  });

  it("乙己鼠猴乡 → 魁子钺申", () => {
    expect(t.kui["乙"]).toBe(0);
    expect(t.yue["乙"]).toBe(8);
    expect(t.kui["己"]).toBe(0);
    expect(t.yue["己"]).toBe(8);
  });

  it("丙丁猪鸡位 → 丙魁亥钺酉、丁魁酉钺亥", () => {
    expect(t.kui["丙"]).toBe(11);
    expect(t.yue["丙"]).toBe(9);
    expect(t.kui["丁"]).toBe(9);
    expect(t.yue["丁"]).toBe(11);
  });
});

describe("全集派（庚辛同虎马）", () => {
  const t = getKuiyueTables("quancheng");

  it("庚辛逢虎马 → 庚不入丑未，与辛同魁寅钺午", () => {
    expect(t.kui["庚"]).toBe(2);
    expect(t.yue["庚"]).toBe(6);
    expect(t.kui["辛"]).toBe(2);
    expect(t.yue["辛"]).toBe(6);
  });

  it("其余八干与全书派一致", () => {
    for (const gan of ["甲", "乙", "丙", "丁", "戊", "己", "壬", "癸"]) {
      expect(t.kui[gan]).toBe(KUIYUE_QUANSHU.kui[gan]);
      expect(t.yue[gan]).toBe(KUIYUE_QUANSHU.yue[gan]);
    }
  });
});

describe("反序派（原系统口径，天乙玉堂序）", () => {
  const t = getKuiyueTables("fanxu");

  it("辛→魁午钺寅（与全书派相反）", () => {
    expect(t.kui["辛"]).toBe(6);
    expect(t.yue["辛"]).toBe(2);
  });

  it("壬→魁巳钺卯（蛇兔序）", () => {
    expect(t.kui["壬"]).toBe(5);
    expect(t.yue["壬"]).toBe(3);
  });

  it("甲戊庚牛羊不变", () => {
    expect(t.kui["甲"]).toBe(1);
    expect(t.yue["甲"]).toBe(7);
    expect(t.kui["庚"]).toBe(1);
    expect(t.yue["庚"]).toBe(7);
  });
});

describe("引擎集成（kuiyueSchool 可配）", () => {
  // 壬子年生，正月午时：魁钺落宫随门派切换
  const base = {
    lunarYear: 1984,
    lunarMonth: 1,
    lunarDay: 15,
    hour: 6, // 午时
    yearGan: "壬",
    yearZhi: "子",
    gender: "male" as const,
  };

  function findStarPalace(chart: ReturnType<typeof calculateZiweiChart>, star: string): number | undefined {
    for (const p of chart.palaces) {
      if (p.auxStars.includes(star) || p.miscStars.includes(star)) return p.index;
    }
    return undefined;
  }

  it("默认（quanshu）：壬年天魁在卯宫、天钺在巳宫", () => {
    const chart = calculateZiweiChart(base);
    expect(findStarPalace(chart, "天魁")).toBe(3);
    expect(findStarPalace(chart, "天钺")).toBe(5);
  });

  it("fanxu：壬年天魁在巳宫、天钺在卯宫", () => {
    const chart = calculateZiweiChart({ ...base, kuiyueSchool: "fanxu" });
    expect(findStarPalace(chart, "天魁")).toBe(5);
    expect(findStarPalace(chart, "天钺")).toBe(3);
  });

  it("quancheng：庚年天魁在寅宫（与 quanshu 庚丑分派）", () => {
    const geng = { ...base, yearGan: "庚" };
    const qs = calculateZiweiChart(geng);
    const qc = calculateZiweiChart({ ...geng, kuiyueSchool: "quancheng" });
    expect(findStarPalace(qs, "天魁")).toBe(1); // 全书派：庚魁丑
    expect(findStarPalace(qc, "天魁")).toBe(2); // 全集派：庚魁寅
  });
});
