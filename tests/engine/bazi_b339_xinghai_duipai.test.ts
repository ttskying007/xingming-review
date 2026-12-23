/**
 * B339 八字对拍：刑害破穿伏吟引擎（bazi_xinghai.ts，此前零测试）
 *
 * 语料直锚（docs/gj/txt/，B339 采集核对）：
 * 1.《三命通会》论三刑（sanming_tonghui.txt）：
 *    「数自卯顺至子子逆至卯极十数而为无礼之刑，寅逆至巳巳逆至申极十数而为无恩之刑，
 *    丑顺至戌戌顺至未极十数而为恃势之刑」——寅巳申/丑戌未/子卯三刑口表。
 *    「申子辰三合加寅卯辰三位则申刑寅子刑卯辰见辰自刑，寅午戌加巳午未则寅刑巳午见午
 *    自刑，巳酉丑加申酉戌则巳刑申酉见酉自刑，亥卯未加亥子丑则亥见亥自刑」——自刑四支。
 * 2.《三命通会》六六亲害条：「子生人畏午冲而未却去合午，丑畏未冲而午却去合未，寅畏申冲
 *    而巳合申，卯畏酉冲而辰合酉，申畏寅冲而亥合寅，酉畏卯冲而戌合卯，所以皆为害也」
 *    ——六害六组：子未/丑午/寅巳/卯辰/申亥/酉戌。
 * 3.《三命通会》行运篇：「岁运与日相对谓之返吟，岁运压日谓之伏吟，二者不利六亲非横
 *    破财不为吉兆」——伏吟=干支全同，反吟=对冲（引擎收紧为天克地冲，语义一致偏严）。
 * 4.《三命通会》破煞条（异文登记）：「卯与午丑与辰子与酉未与戌皆相破，惟寅申巳亥原破
 *    却三合故不取」——四组口径；引擎保持通行六组（B65 版本歧义登记不擅改），出处已诚实化。
 * 5.《子平真诠》（ziping_zhenquan.txt）：「癸生冬月…而以为拱戌之格，填实不利」——
 *    拱格以缺字填实为破（★B339 勘误引擎条件写反：缺中神才为拱合，缺首尾为半合）。
 */
import { describe, it, expect } from "vitest";
import {
  analyzeXingHai,
  getXingHaiScoreModifier,
  type XingHaiResult,
} from "../../src/engine/bazi/bazi_xinghai";

/** 构造可控四柱假盘（刑害检测只依赖柱位干支） */
function mk(y: string, m: string, d: string, h: string) {
  const p = (gz: string) => ({ gan: gz[0], zhi: gz[1], ganzhi: gz });
  return { year: p(y), month: p(m), day: p(d), hour: p(h) } as unknown as Parameters<typeof analyzeXingHai>[0];
}

describe("B339 三刑对拍（《三命通会》论三刑）", () => {
  it("无恩之刑：寅巳申三支齐见 → heavy 完整三刑", () => {
    const r = analyzeXingHai(mk("甲寅", "乙巳", "戊申", "丙寅"));
    const full = r.items.find(i => i.subtype === "无恩之刑（寅巳申）");
    expect(full).toBeTruthy();
    expect(full!.severity).toBe("heavy");
    expect(r.hasFullTriplePunish).toBe(true);
  });

  it("恃势之刑：丑戌未三支齐见 → heavy", () => {
    const r = analyzeXingHai(mk("乙丑", "丙戌", "丁未", "戊戌"));
    const full = r.items.find(i => i.subtype === "恃势之刑（丑戌未）");
    expect(full).toBeTruthy();
    expect(full!.severity).toBe("heavy");
  });

  it("无礼之刑：子卯两支互见 → medium", () => {
    const r = analyzeXingHai(mk("甲子", "乙卯", "丙寅", "丁卯"));
    const wuli = r.items.find(i => i.subtype === "无礼之刑（子卯）");
    expect(wuli).toBeTruthy();
    expect(wuli!.severity).toBe("medium");
  });

  it("半刑：寅巳缺申 → 无恩半刑（寅刑巳），不误报完整三刑", () => {
    const r = analyzeXingHai(mk("甲子", "乙卯", "丙寅", "丁巳"));
    const half = r.items.find(i => i.subtype.includes("无恩之刑半刑"));
    expect(half).toBeTruthy();
    expect(half!.subtype).toContain("寅刑巳");
    expect(r.hasFullTriplePunish).toBe(false);
  });

  it("自刑四支：辰辰/午午/酉酉/亥亥 同支相见", () => {
    for (const [z1, z2, other] of [["辰", "辰", "丑"], ["午", "午", "卯"], ["酉", "酉", "寅"], ["亥", "亥", "巳"]] as const) {
      const r = analyzeXingHai(mk(`甲${z1}`, "乙丑", `丙${z2}`, `丁${other}`));
      expect(r.items.some(i => i.subtype === `自刑（${z1}${z2}）`), `${z1}${z2}自刑应检出`).toBe(true);
    }
    // 单一辰不自刑
    const r0 = analyzeXingHai(mk("甲辰", "乙丑", "丙寅", "丁卯"));
    expect(r0.items.some(i => i.subtype.includes("自刑"))).toBe(false);
  });
});

describe("B339 六害对拍（《三命通会》六六亲害条逐组破冲推导）", () => {
  const LIUHAI = [["子", "未"], ["丑", "午"], ["寅", "巳"], ["卯", "辰"], ["申", "亥"], ["酉", "戌"]] as const;

  it("六组全部检出，非组地支组合不误报", () => {
    for (const [z1, z2] of LIUHAI) {
      const r = analyzeXingHai(mk(`甲${z1}`, "乙丑", `丙${z2}`, "丁卯"));
      expect(r.items.some(i => i.type === "六害" && i.subtype === `${z1}${z2}害`), `${z1}${z2}害应检出`).toBe(true);
    }
    // 子午相冲非害（支组子午寅申无任何六害对）
    const r0 = analyzeXingHai(mk("甲子", "丙寅", "戊午", "庚申"));
    expect(r0.items.some(i => i.type === "六害")).toBe(false);
  });
});

describe("B339 六破对拍（通行六组；三命通会四组异文已登记）", () => {
  it("六组全部检出（含寅亥/巳申——通行口径）", () => {
    const LIUPO = [["子", "酉"], ["丑", "辰"], ["寅", "亥"], ["卯", "午"], ["巳", "申"], ["未", "戌"]] as const;
    for (const [z1, z2] of LIUPO) {
      const r = analyzeXingHai(mk(`甲${z1}`, "乙丑", `丙${z2}`, "丁卯"));
      expect(r.items.some(i => i.type === "六破" && i.subtype === `${z1}${z2}破`), `${z1}${z2}破应检出`).toBe(true);
    }
  });

  it("出处诚实化：六破 source 不再伪标《渊海子平》", () => {
    // 红线#5：语料 yuanhai_ziping.txt 检不出六破表，原标注无实锚
    const r = analyzeXingHai(mk("甲子", "乙丑", "丙酉", "丁卯"));
    const po = r.items.find(i => i.subtype === "子酉破");
    expect(po).toBeTruthy();
    expect(po!.source).not.toContain("渊海子平");
    expect(po!.source).toContain("通行");
  });
});

describe("B339 伏吟反吟对拍（《三命通会》行运篇）", () => {
  it("伏吟：岁运压日（干支与日柱全同）", () => {
    const r = analyzeXingHai(mk("甲子", "乙丑", "丙寅", "丁卯"), "丙寅");
    const fy = r.items.find(i => i.type === "伏吟");
    expect(fy).toBeTruthy();
    expect(fy!.subtype).toContain("大运与日柱伏吟");
  });

  it("反吟：天克地冲（壬克丙+子午冲）", () => {
    const r = analyzeXingHai(mk("丙子", "乙丑", "甲寅", "丁卯"), "壬午");
    const ry = r.items.find(i => i.type === "反吟");
    expect(ry).toBeTruthy();
    expect(ry!.subtype).toContain("大运与年柱反吟");
  });

  it("只冲不克不判反吟（引擎收紧口径：天克地冲二者兼备）", () => {
    // 甲子运 vs 丙午柱：子午冲但甲丙互不克
    const r = analyzeXingHai(mk("丙午", "乙丑", "甲寅", "丁卯"), "甲子");
    expect(r.items.some(i => i.type === "反吟")).toBe(false);
  });
});

describe("B339 拱合对拍（★B339 勘误：缺中神才为拱合，《子平真诠》填实不利）", () => {
  it("真拱局：申辰缺子（中神）→ 申子辰拱水（缺中神子）", () => {
    const r = analyzeXingHai(mk("甲申", "乙丑", "丙辰", "丁卯"));
    const gong = r.items.find(i => i.type === "拱合");
    expect(gong).toBeTruthy();
    expect(gong!.subtype).toBe("申子辰拱水（缺中神子）");
    // 勘误后 effect 语义：填实破格，而非「待其成局」
    expect(gong!.effect).toContain("填实");
    expect(gong!.effect).not.toContain("可成完整三合局");
  });

  it("半合不误报：申子缺辰（缺墓库=半合）", () => {
    const r = analyzeXingHai(mk("甲申", "乙丑", "丙子", "丁卯"));
    expect(r.items.some(i => i.type === "拱合")).toBe(false);
  });

  it("四组拱局各验其一：寅戌拱火缺午", () => {
    const r = analyzeXingHai(mk("甲寅", "乙丑", "丙戌", "丁卯"));
    const gong = r.items.find(i => i.type === "拱合");
    expect(gong).toBeTruthy();
    expect(gong!.subtype).toBe("寅午戌拱火（缺中神午）");
  });

  it("完整三合不判拱合", () => {
    const r = analyzeXingHai(mk("甲申", "乙子", "丙辰", "丁卯"));
    expect(r.items.some(i => i.type === "拱合")).toBe(false);
  });
});

describe("B339 评分汇总", () => {
  it("totalScore 累计、modifier 封顶 -25", () => {
    // 寅巳申全刑 + 大运流年双伏吟日柱
    const r = analyzeXingHai(mk("甲寅", "乙巳", "戊申", "丙寅"), "戊申", "戊申") as XingHaiResult;
    expect(r.items.length).toBeGreaterThan(0);
    expect(r.totalScore).toBeLessThan(-25);
    expect(getXingHaiScoreModifier(r)).toBe(-25);
    // 轻微刑害不触顶
    const light = analyzeXingHai(mk("甲子", "乙丑", "丙酉", "丁卯"));
    expect(getXingHaiScoreModifier(light)).toBeGreaterThan(-25);
    expect(light.hasSelfPunish).toBe(false);
    expect(light.hasFanYin).toBe(false);
  });

  it("干净盘：无刑害破穿，summary 提示（支组子寅辰午无任何刑害破拱）", () => {
    const r = analyzeXingHai(mk("甲寅", "丙辰", "戊午", "庚子"));
    expect(r.items.length).toBe(0);
    expect(r.summary).toContain("无刑害破穿");
    expect(r.hasFullTriplePunish).toBe(false);
  });
});
