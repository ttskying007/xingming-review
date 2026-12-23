/**
 * B1671 喜忌篇续两则锁（L1814-1819）
 */
import { describe, it, expect } from "vitest";
import { assessXijiPianRules } from "../../src/engine/bazi/bazi_xiji_pian1.ts";
import type { BaziChart } from "../../src/engine/bazi/bazi_engine.ts";

function mk(year: string, month: string, day: string, hour: string): BaziChart {
  const p = (s: string) => ({ gan: s[0], zhi: s[1] });
  return { year: p(year), month: p(month), day: p(day), hour: p(hour) } as unknown as BaziChart;
}

describe("B1671 喜忌篇续锁", () => {
  it("锁1 四孟格局：古籍例壬申辛亥己巳丙寅4孟→positive；2孟→不构成", () => {
    const h = assessXijiPianRules(mk("壬申", "辛亥", "己巳", "丙寅"), "male");
    const r1 = h.rules.find((x) => x.id === "四孟格局")!;
    expect(r1.hit).toBe(true);
    expect(r1.verdict).toContain("positive");
    const n = assessXijiPianRules(mk("壬申", "辛亥", "己卯", "丙子"), "male");
    expect(n.rules.find((x) => x.id === "四孟格局")!.hit).toBe(false);
  });

  it("锁3 官旺身弱（B1675）：庚申戊子甲申庚午→negative 官太旺；壬申壬子甲申庚午（印透）→不构成", () => {
    // 正例：甲日庚杀双透+申申支藏=4，干无印比劫；五虎遁庚年戊子月✓五鼠遁甲日庚午时✓
    const g = assessXijiPianRules(mk("庚申", "戊子", "甲申", "庚午"), "male");
    const r3 = g.rules.find((x) => x.id === "官旺身弱")!;
    expect(r3.hit).toBe(true);
    expect(r3.verdict).toContain("negative");
    // 负例：壬印双透扶身（壬年壬子月五虎遁合法✓）
    const n = assessXijiPianRules(mk("壬申", "壬子", "甲申", "庚午"), "male");
    const r3n = n.rules.find((x) => x.id === "官旺身弱")!;
    expect(r3n.hit).toBe(false);
    expect(r3n.reason).toContain("扶身");
  });

  it("锁4 时刃无气+弱处复生（B1677）：庚申戊子甲申丁卯——时刃豁免中性+申中庚杀壬印弱处复生", () => {
    // 五虎遁庚年戊子月✓五鼠遁甲日丁卯时✓（原文甲申日卯时例）
    const g = assessXijiPianRules(mk("庚申", "戊子", "甲申", "丁卯"), "male");
    const ren = g.rules.find((x) => x.id === "时刃无气")!;
    expect(ren.hit).toBe(true);
    expect(ren.verdict).toContain("不为凶");
    // B1680 演化：申=甲绝位且藏壬印→受气分支优先（同判据域，弱处复生不再双报）
    expect(g.rules.find((x) => x.id === "受气")!.verdict).toContain("positive");
    expect(g.rules.find((x) => x.id === "弱处复生")).toBeUndefined();
    // 负例：甲子日（子藏癸=印非官杀，无印同宫；子非甲绝位）→两规则均不触发
    const n = assessXijiPianRules(mk("庚申", "戊子", "甲子", "丁卯"), "male");
    expect(n.rules.find((x) => x.id === "弱处复生")).toBeUndefined();
    expect(n.rules.find((x) => x.id === "受气")).toBeUndefined();
  });

  it("锁5 制伏太过贫儒（B1679）：古籍例钱雁秀才丙午甲午癸亥乙卯→negative；B1675 例杀多食伤少→不触发", () => {
    // 丙年丙寅首→午月丙午✓；癸日壬子首→卯时乙卯✓（五鼠遁戊癸何方发，壬子居真途）
    const g = assessXijiPianRules(mk("丙午", "甲午", "癸亥", "乙卯"), "male");
    const zhi = g.rules.find((x) => x.id === "制伏太过")!;
    expect(zhi.hit).toBe(true);
    expect(zhi.verdict).toContain("negative");
    expect(zhi.verdict).toContain("贫儒");
    // B1675 例：杀4位食伤1位→制伏不足不触发
    const n = assessXijiPianRules(mk("庚申", "戊子", "甲申", "庚午"), "male");
    expect(n.rules.find((x) => x.id === "制伏太过")).toBeUndefined();
  });

  it("锁6 受气+年伤日干（B1680）：甲申例受气+庚年杀；庚寅日受气（主气财印同宫）；丙年负例", () => {
    // 甲申例：申=甲绝位藏壬印→受气；年干庚=七杀→主本不和
    const g = assessXijiPianRules(mk("庚申", "戊子", "甲申", "丁卯"), "male");
    expect(g.rules.find((x) => x.id === "受气")!.verdict).toContain("positive");
    expect(g.rules.find((x) => x.id === "年伤日干")!.verdict).toContain("negative");
    // 受气分支优先于弱处复生（绝位命中时不再双报）
    expect(g.rules.find((x) => x.id === "弱处复生")).toBeUndefined();
    // 庚绝于寅：寅主气甲=财（弱处复生不触发）但藏戊偏印→受气（差异化锚例）
    const k = assessXijiPianRules(mk("丙午", "戊寅", "庚寅", "丁丑"), "male");
    expect(k.rules.find((x) => x.id === "受气")!.verdict).toContain("受气");
    // 丙年甲日（食神非杀）→年伤日干不触发；戌非甲绝位→受气不触发
    const n = assessXijiPianRules(mk("丙午", "戊子", "甲戌", "丁卯"), "male");
    expect(n.rules.find((x) => x.id === "年伤日干")).toBeUndefined();
    expect(n.rules.find((x) => x.id === "受气")).toBeUndefined();
  });

  it("锁7 禄马同乡+财官双美坐向（B1682）：壬午日/癸巳日 positive；壬子/癸亥负例", () => {
    // 庚年戊寅首→子月戊子✓；壬日庚子首→午时丙午✓
    const g = assessXijiPianRules(mk("庚午", "戊子", "壬午", "丙午"), "male");
    const lm = g.rules.find((x) => x.id === "禄马同乡")!;
    expect(lm.hit).toBe(true);
    expect(lm.verdict).toContain("positive");
    // 甲年丙作首→巳月己巳✓；癸日壬子首→巳时丁巳✓
    const k = assessXijiPianRules(mk("甲午", "己巳", "癸巳", "丁巳"), "male");
    expect(k.rules.find((x) => x.id === "财官双美坐向")!.verdict).toContain("positive");
    // 负例：壬子日（子非午）/癸亥日（亥非巳）
    const n1 = assessXijiPianRules(mk("庚午", "戊子", "壬子", "丙午"), "male");
    expect(n1.rules.find((x) => x.id === "禄马同乡")).toBeUndefined();
    const n2 = assessXijiPianRules(mk("甲午", "己巳", "癸亥", "丁巳"), "male");
    expect(n2.rules.find((x) => x.id === "财官双美坐向")).toBeUndefined();
  });

  it("锁8 印化煞为权+财库冲开（B1683）：庚午戊子甲申丁卯杀印并见；庚申癸未庚子己丑丑未冲开财库", () => {
    // 印化煞：甲日杀庚（年干）+印壬（申藏）→positive
    const g = assessXijiPianRules(mk("庚午", "戊子", "甲申", "丁卯"), "male");
    expect(g.rules.find((x) => x.id === "印化煞为权")!.verdict).toContain("positive");
    // 财库冲开：庚日财=木；未藏乙（正财归库）+柱内丑→丑未冲开
    const k = assessXijiPianRules(mk("庚申", "癸未", "庚子", "己丑"), "male");
    const ck = k.rules.find((x) => x.id === "财库冲开")!;
    expect(ck.hit).toBe(true);
    expect(ck.verdict).toContain("positive");
    // 负例：庚午戊寅甲戌庚午——杀庚庚（干透）但寅午戌藏干全无印、干无壬癸→不触发
    // （庚年五虎遁戊寅首✓；甲日五鼠遁甲己起甲子→午时庚午✓）
    const n = assessXijiPianRules(mk("庚午", "戊寅", "甲戌", "庚午"), "male");
    expect(n.rules.find((x) => x.id === "印化煞为权")).toBeUndefined();
  });

  it("锁9 身强杀浅假煞为权（B1684）：庚午戊寅甲子丙寅（月令比肩+杀1位）→positive；B1675 例杀4位→不触发", () => {
    // 庚年五虎遁戊寅首✓；甲日五鼠遁丙寅时✓——杀庚1位，寅主气甲比肩（月令）→身强
    const g = assessXijiPianRules(mk("庚午", "戊寅", "甲子", "丙寅"), "male");
    const sq = g.rules.find((x) => x.id === "身强杀浅")!;
    expect(sq.hit).toBe(true);
    expect(sq.verdict).toContain("positive");
    // B1675 例：杀4位（庚庚透+申申主气）→杀多非浅→不触发
    const n = assessXijiPianRules(mk("庚申", "戊子", "甲申", "庚午"), "male");
    expect(n.rules.find((x) => x.id === "身强杀浅")).toBeUndefined();
  });

  it("锁10 印绶逢天德（B1687）：丁卯戊寅甲子壬申（壬印透+寅月天德丁临年干）→positive；庚寅负例无德", () => {
    // 丁年五虎遁戊寅首✓；甲日五鼠遁壬申时✓——壬偏印透干+寅月天德=丁（年干命中）
    const g = assessXijiPianRules(mk("丁卯", "戊寅", "甲子", "壬申"), "male");
    const td = g.rules.find((x) => x.id === "印绶逢天德")!;
    expect(td.hit).toBe(true);
    expect(td.verdict).toContain("positive");
    // 负例：庚寅年（无丁无丙，天德月德皆不中）——印壬仍透但无德→不触发
    const n = assessXijiPianRules(mk("庚寅", "戊寅", "甲子", "壬申"), "male");
    expect(n.rules.find((x) => x.id === "印绶逢天德")).toBeUndefined();
  });

  it("锁11 身坐比局（B1693）：甲寅日（寅主气甲比肩占妻宫）→negative；甲子负例", () => {
    // 甲寅日：寅主气甲=比肩；年月时需历法合法：甲年五虎遁丙寅首→寅月丙寅✓；甲日五鼠遁子时甲子✓
    const g = assessXijiPianRules(mk("甲辰", "丙寅", "甲寅", "甲子"), "male");
    const bj = g.rules.find((x) => x.id === "身坐比局")!;
    expect(bj.hit).toBe(true);
    expect(bj.verdict).toContain("negative");
    // 负例：甲子日（子主气癸印非比肩）→不触发
    const n = assessXijiPianRules(mk("甲辰", "丙寅", "甲子", "甲子"), "male");
    expect(n.rules.find((x) => x.id === "身坐比局")).toBeUndefined();
  });

  it("锁2 戊日庚申专旺食神：无甲丙寅卯→positive；古籍例丙子年露丙→negative 遇而不遇", () => {
    // 戊日庚申时（戊癸日壬子起→申=庚申）、辛亥月（丁壬年）
    const h = assessXijiPianRules(mk("壬申", "辛亥", "戊辰", "庚申"), "male");
    const r2 = h.rules.find((x) => x.id === "戊日庚申遇而不遇")!;
    expect(r2.hit).toBe(true);
    expect(r2.verdict).toContain("positive");
    // 古籍负例：丙子 己亥 戊辰 庚申（生员，露丙字）
    const n = assessXijiPianRules(mk("丙子", "己亥", "戊辰", "庚申"), "male");
    const r2n = n.rules.find((x) => x.id === "戊日庚申遇而不遇")!;
    expect(r2n.hit).toBe(true);
    expect(r2n.verdict).toContain("negative");
    expect(r2n.reason).toContain("丙");
  });
});
