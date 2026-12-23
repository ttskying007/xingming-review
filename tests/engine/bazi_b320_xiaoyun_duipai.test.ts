/**
 * B320 — 八字小运/童限（bazi_xiaoyun.ts）语料对拍测试
 *
 * ★语料锚点《三命通会·论小运》（sanming_tonghui.txt L358）：
 * 1. 古法：「男起丙寅顺行女起壬申逆行一定而不可易」（起丙寅/壬申派，未采）
 * 2. 醉醒子法（现行实现依据）：「男女小运皆由时生而行之，逆顺亦以年定，
 *    如阳命阳年甲子时生堕地即行乙丑，二岁丙寅，一位一年周而复始，
 *    阴命阳年逆行亦然，尝试用之屡验」——即阳男阴女从时柱次位顺行、
 *    阴男阳女逆行，一位一年。
 * 3. 「童限未交大运专用此法，行死絶煞旺之宫必有危难……童限」明文。
 *
 * ★B320 补全：头注声明「小运逢空亡→该年体弱」但旧版未实装——
 * 补空亡分支（以日柱查六甲空亡，小运支落入 -8 分 developer_note 经验量化）。
 *
 * 分值结构（±8/±10/±12/±15）系 developer_note 经验量化，古籍无数值明文，
 * 仅锁方向与结构防漂移，不锁死为古籍规则。
 */
import { describe, it, expect } from "vitest";
import { calculateXiaoyun } from "../../src/engine/bazi/bazi_xiaoyun.ts";
import { get60Ganzhi, findGanzhiIndex, getGanzhiEmpty } from "../../src/engine/bazi/bazi_engine.ts";
import type { BaziChart } from "../../src/engine/bazi/bazi_engine.ts";

/** 基础盘：甲子年（阳）男、甲子日、壬戌时、5 岁起大运 */
function mkChart(over: Partial<Record<string, unknown>> = {}): BaziChart {
  return {
    year: { gan: "甲", zhi: "子", ganzhi: "甲子", nayin: "海中金", canggan: [], shensha: [], wuxing: { gan: "木", zhi: "水" } },
    month: { gan: "丙", zhi: "子", ganzhi: "丙子", nayin: "涧下水", canggan: [], shensha: [], wuxing: { gan: "火", zhi: "水" } },
    day: { gan: "甲", zhi: "子", ganzhi: "甲子", nayin: "海中金", canggan: [], shensha: [], wuxing: { gan: "木", zhi: "水" } },
    hour: { gan: "壬", zhi: "戌", ganzhi: "壬戌", nayin: "大海水", canggan: [], shensha: [], wuxing: { gan: "水", zhi: "土" } },
    gender: "male",
    luckDirection: "顺",
    luckStartAge: 5,
    ...over,
  } as unknown as BaziChart;
}

describe("B320 小运起法对拍（《三命通会·论小运》醉醒子法）", () => {
  it("阳男顺行：甲子时生 1 岁堕地行次位——本盘壬戌时 1 岁=癸亥 2 岁=甲子", () => {
    // 语料原文（甲子时例）：「阳命阳年甲子时生堕地即行乙丑，二岁丙寅」
    // → 从时柱下一干支起 1 岁；本盘时柱壬戌（idx 58）：1 岁=癸亥、2 岁=甲子
    const r = calculateXiaoyun(mkChart());
    expect(r.direction).toBe("顺");
    expect(r.entries[0].age).toBe(1);
    expect(r.entries[0].ganzhi).toBe("癸亥");
    expect(r.entries[1].ganzhi).toBe("甲子");
  });

  it("阴男逆行：1 岁=时柱上一位", () => {
    const r = calculateXiaoyun(mkChart({ gender: "female", year: { gan: "乙", zhi: "丑", ganzhi: "乙丑" }, luckDirection: "逆" } as never));
    expect(r.direction).toBe("逆");
    // 壬戌（58）逆行 1 岁 = 57 = 辛酉
    expect(r.entries[0].ganzhi).toBe("辛酉");
  });

  it("覆盖 1 岁至起大运年龄前 1 岁（luckStartAge=5 → 4 条）", () => {
    const r = calculateXiaoyun(mkChart());
    expect(r.dayunStartAge).toBe(5);
    expect(r.entries.length).toBe(4);
    expect(r.entries.map(e => e.age)).toEqual([1, 2, 3, 4]);
  });

  it("一位一年：小运序列干支连续（60 甲子次序）", () => {
    const r = calculateXiaoyun(mkChart());
    for (let i = 1; i < r.entries.length; i++) {
      const prev = findGanzhiIndex(r.entries[i - 1].ganzhi);
      const cur = findGanzhiIndex(r.entries[i].ganzhi);
      expect((prev + 1) % 60).toBe(cur);
    }
  });

  it("60 甲子次序锚定：壬戌 idx=58、癸亥 idx=59（实现取模无漂移）", () => {
    expect(findGanzhiIndex("壬戌")).toBe(58);
    expect(get60Ganzhi(59)).toBe("癸亥");
  });
});

describe("B320 空亡分支补全（日柱查空亡）", () => {
  it("甲子日空亡=戌亥（甲子旬覆盖子至酉）", () => {
    expect(getGanzhiEmpty("甲", "子")).toEqual(["戌", "亥"]);
  });

  it("1 岁小运癸亥落日柱空亡 → 扣分且断语含「空亡」", () => {
    const r = calculateXiaoyun(mkChart());
    const age1 = r.entries[0];
    expect(age1.zhi).toBe("亥");
    expect(age1.score).toBe(52); // 基础 60 - 8 空亡
    expect(age1.reading).toContain("空亡");
  });

  it("非空亡岁不含空亡扣分（2 岁甲子……子亦空亡 → 换乙丑时验证）", () => {
    // 时柱乙丑（顺行 1 岁=丙寅，寅非甲子日空亡）→ 无空亡扣分
    const r = calculateXiaoyun(mkChart({ hour: { gan: "乙", zhi: "丑", ganzhi: "乙丑" } } as never));
    const age1 = r.entries[0];
    expect(age1.ganzhi).toBe("丙寅");
    expect(age1.reading).not.toContain("空亡");
  });
});

describe("B320 冲合关系评分结构（developer_note 量化，锁方向不锁死数值口径）", () => {
  it("8 岁小运庚午：午冲年支子+冲日支子 → 双冲进 keyAges 大凶", () => {
    const r = calculateXiaoyun(mkChart({ luckStartAge: 10 } as never));
    const age8 = r.entries.find(e => e.age === 8)!;
    expect(age8.ganzhi).toBe("庚午");
    expect(age8.relationWithYear).toContain("地支六冲");
    expect(age8.relationWithDay).toContain("地支六冲");
    const ka = r.keyAges.find(k => k.age === 8);
    expect(ka).toBeDefined();
    expect(ka!.warning).toContain("双冲");
  });

  it("小运干支十神以日干为基准（庚午岁：庚对甲=七杀、午藏丁对甲=伤官）", () => {
    const r = calculateXiaoyun(mkChart({ luckStartAge: 10 } as never));
    const age8 = r.entries.find(e => e.age === 8)!;
    expect(age8.tenGodGan).toBe("七杀");
    expect(age8.tenGodZhi).toBe("伤官");
  });

  it("总评均分与 fallback：luckStartAge=1 无小运 → overallScore=60", () => {
    const r = calculateXiaoyun(mkChart({ luckStartAge: 1 } as never));
    expect(r.entries.length).toBe(0);
    expect(r.overallScore).toBe(60);
  });

  it("overallScore = entries 均值四舍五入", () => {
    const r = calculateXiaoyun(mkChart());
    const avg = Math.round(r.entries.reduce((s, e) => s + e.score, 0) / r.entries.length);
    expect(r.overallScore).toBe(avg);
  });
});

describe("B320 确定性与评分界", () => {
  it("同盘两次计算一致", () => {
    const a = JSON.stringify(calculateXiaoyun(mkChart()));
    const b = JSON.stringify(calculateXiaoyun(mkChart()));
    expect(a).toBe(b);
  });

  it("各岁评分均在 [0,100]", () => {
    const r = calculateXiaoyun(mkChart({ luckStartAge: 10 } as never));
    for (const e of r.entries) {
      expect(e.score).toBeGreaterThanOrEqual(0);
      expect(e.score).toBeLessThanOrEqual(100);
    }
  });
});
