/**
 * B349 P0 赋文断语库对拍（bazi_p0_passages.ts 首审计）
 *
 * 语料锚（docs/gj/txt/）：yuanhai_ziping.txt（渊海子平，碧渊赋/玄机赋/金玉赋/
 * 四言独步/五行元理消息赋出处）、sanming_tonghui.txt（三命通会，四言独步声明源）、
 * shenfeng_tongkao.txt（神峰通考，互证）。
 *
 * B349 勘误（561→558 条全量逐字锚定，变体归一后 100% 可锚）：
 *  ① 3 处脏文本剥除（text 混入 URL+分隔线：BXJF_005/BJYF_008/BXXLF_002）；
 *  ② 3 条元数据脏条删除（「收录于…来源」混入断语且带 keywords 会被
 *     findRelevantPassages 当断语展示：BXJF_004/BJYF_007/BXXLF_001）；
 *  ③ 20+ 处讹字修正（语料直锚），代表性证据：
 *     - 「官星桃花，福德堪夸」→ 语料「官星桃花福禄堪夸」（渊海@四言独步）
 *     - 「带印多生/土厚金沉」→「带印多金/土厚金清」（渊海曲直段）
 *     - 「岁运一类，破弃祖基」→「身支年同，破荡祖基」（渊海年根为主段）
 *     - 「会逢根气，会损无猜」→「命逢根气，命殒无猜」（渊海引五言独步段）
 *     - 「壬日亥月」→「壬日亥日」（三命通会声明源；渊海作寅时亥月、
 *       神峰作壬日亥时，版本异文登记台账）
 *     - 「六戊重寅」→「二寅」（渊海「火旺二寅月令水金」）
 *  ④ 异体字保留（隂/阴、迴/回、姪/侄、鸞/鸾、眀/明、夀/寿），归一校验可锚；
 *  ⑤ 版本异文登记：BSYB_107 渊海「休囚官杀…聪明显达」vs 通会「水囚官煞…
 *     聪眀发达」，库取通会。
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import {
  BIYUAN_PASSAGES,
  XUANJI_PASSAGES,
  SIYAN_NEW_PASSAGES,
  JINYU_NEW_PASSAGES,
  XIAOXI_PASSAGES,
  P0_ALL_PASSAGES,
} from "../../src/engine/bazi/bazi_p0_passages";
import { ALL_BAZI_PASSAGES, findRelevantPassages } from "../../src/engine/bazi/bazi_source_passages";

const read = (rel: string) => readFileSync(new URL(`../../${rel}`, import.meta.url), "utf8");
const YUANHAI = read("docs/gj/txt/yuanhai_ziping.txt");
const TONGHUI = read("docs/gj/txt/sanming_tonghui.txt");
const SHENFENG = read("docs/gj/txt/shenfeng_tongkao.txt");

/** 变体归一：异体字映射 + 去标点空白（与 B349 审计口径一致） */
const VAR: Record<string, string> = {
  後: "后", 陽: "阳", 陰: "阴", 婬: "淫", 梟: "枭", 殺: "杀", 煞: "杀", 於: "于",
  歲: "岁", 歳: "岁", 髙: "高", 夀: "寿", 壽: "寿", 剋: "克", 尅: "克", 稟: "禀",
  綬: "绶", 恓: "栖", 刼: "劫", 兇: "凶", 崢: "峥", 嶸: "嵘", 臺: "台", 徳: "德",
  併: "并", 繫: "系", 穡: "穑", 殞: "殒", 貲: "赀", 簫: "箫", 羈: "羁", 絆: "绊",
  閒: "闲", 漿: "浆", 盃: "杯", 眀: "明", 聡: "聪", 鸞: "鸾", 迴: "回", 姪: "侄",
  "『": "", "』": "", "“": "", "”": "",
};
const norm = (s: string) =>
  s
    .replace(/[後陽陰婬梟殺煞於歲歳髙夀壽剋尅稟綬恓刼兇崢嶸臺徳併繫穡殞貲簫羈絆閒漿盃眀聡鸞迴姪]/g, (c) => VAR[c] ?? c)
    .replace(/[，。、！？；：\s,.\n（）()？*「」『』“”《》【】!?！]/g, "");

describe("B349 P0 断语库结构完整性", () => {
  it("五赋分组条数与总数（561−3 元数据脏条=558）", () => {
    expect(BIYUAN_PASSAGES.length).toBe(152);
    expect(XUANJI_PASSAGES.length).toBe(84); // 85−1（BXJF_004 元数据条删除）
    expect(SIYAN_NEW_PASSAGES.length).toBe(97);
    expect(JINYU_NEW_PASSAGES.length).toBe(127); // 128−1（BJYF_007）
    expect(XIAOXI_PASSAGES.length).toBe(98); // 99−1（BXXLF_001）
    expect(P0_ALL_PASSAGES.length).toBe(558);
  });

  it("全库无脏文本（URL/分隔线/乱码占位混入 text）", () => {
    for (const p of P0_ALL_PASSAGES) {
      expect(p.text).not.toMatch(/suanzhun|═|来源$|\?\?\?/);
      expect(p.text.length).toBeGreaterThan(3);
      expect(p.text.length).toBeLessThan(220);
    }
  });

  it("id 唯一且全部并入 ALL_BAZI_PASSAGES", () => {
    const ids = P0_ALL_PASSAGES.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    const allIds = new Set(ALL_BAZI_PASSAGES.map((p) => p.id));
    for (const id of ids) expect(allIds.has(id), id).toBe(true);
  });

  it("verified_original 标记红线：所有 P0 条目均带 verified_original", () => {
    for (const p of P0_ALL_PASSAGES) {
      expect(p.sourceVerification, p.id).toBe("verified_original");
      expect(p.sourceUrl, p.id).toBeTruthy();
    }
  });
});

describe("B349 代表性讹字修复语料直锚", () => {
  const cases: Array<[string, string, string]> = [
    // [库内条文, 权威语料（norm 归一后须包含）, 说明]
    ["官星桃花，福禄堪夸；杀星桃花，朝劫暮巴。", YUANHAI, "四言独步：福德堪夸→福禄堪夸、煞星→杀星"],
    ["曲直丑月，带印多金；壬癸丑月，土厚金清。", TONGHUI, "带印多生→多金、土厚金沉→金清（三命通会版，渊海作土厚多金）"],
    ["年根为主，月令为中；日生百刻，时旺时空。", YUANHAI, "年限为主→年根为主"],
    ["干与支同，损财伤妻；身支年同，破荡祖基。", YUANHAI, "岁运一类破弃祖基→身支年同破荡祖基"],
    ["从财忌煞，从煞喜财；命逢根气，命殒无猜。", YUANHAI, "会逢根气会损无猜→命逢根气命殒无猜"],
    ["甲日金神，偏宜火制。乙日金神，何劳火制。", YUANHAI, "己日金神→乙日金神"],
    ["巳日月戌，火神无气，多水多金，眼昏目闭。", YUANHAI, "己日月戌→巳日月戌"],
    ["辛金坐巳，官印遇禄，顺行南方，贵显荣福。", YUANHAI, "官印用禄→遇禄（渊海）"],
    ["戊己丑月，比肩透出；宜金入局，忌逢午未。", YUANHAI, "叠运入局→宜金入局"],
    ["子午卯酉重逢，害酒色荒淫之志", YUANHAI, "荒婬→荒淫"],
    ["癸日寅提，壬日亥日，莫犯提纲，祸福难推。", TONGHUI, "壬日亥月→亥日（三命通会声明源）"],
    ["甲日干提，见煞喜比；金水栽根，忌寅卯未。", TONGHUI, "甲日乾提→甲日干提（通会用字）"],
    ["月支取格，乃分贵贱", YUANHAI, "月支取榜→取格"],
    ["善恶相交，喜去杀而从善", YUANHAI, "善恶相郊→相交"],
    ["重犯官星，只宜制伏", YUANHAI, "乱码占位→只宜制伏"],
    ["食神叠见，须忌官乡", YUANHAI, "迭见→叠见（渊海用字）"],
    ["土薄寡信", YUANHAI, "毖信→寡信"],
    ["程途偃蹇，禄薄官卑", YUANHAI, "禄薄辟卑→官卑"],
    ["太极判为天地，一气分有阴阳", YUANHAI, "脏文本剥除后正文可锚（陰陽→阴阳简体统一）"],
    ["数体洪范，法遵子平，命天地之奥妙，听空谷之传声", YUANHAI, "金玉赋首句剥除 URL 前缀后可锚"],
    ["详其往圣，鉴以前贤；论生死全凭鬼谷，推消息端的徐公", SHENFENG, "五行元理消息赋首句剥除 URL 前缀后可锚（神峰通考）"],
  ];

  it.each(cases)("%s", (text, corpus, note) => {
    void note;
    const t = norm(text);
    expect(t.length).toBeGreaterThan(3);
    expect(norm(corpus)).toContain(t);
  });

  it("修复后条文确实存在于库内（防测试与库脱钩）", () => {
    const texts = new Set(P0_ALL_PASSAGES.map((p) => norm(p.text)));
    for (const t of [
      "官星桃花，福禄堪夸；杀星桃花，朝劫暮巴。",
      "年根为主，月令为中；日生百刻，时旺时空。",
      "癸日寅提，壬日亥日，莫犯提纲，祸福难推。",
      "土薄寡信",
      "太极判为天地，一气分有阴阳",
    ]) {
      expect(texts.has(norm(t)), t).toBe(true);
    }
  });

  it("被删除的元数据脏条不再存在（BXJF_004/BJYF_007/BXXLF_001）", () => {
    const ids = new Set(P0_ALL_PASSAGES.map((p) => p.id));
    expect(ids.has("BXJF_004")).toBe(false);
    expect(ids.has("BJYF_007")).toBe(false);
    expect(ids.has("BXXLF_001")).toBe(false);
    const texts = P0_ALL_PASSAGES.map((p) => p.text);
    expect(texts.some((t) => t.includes("收录于"))).toBe(false);
  });
});

describe("B349 消费链回归（findRelevantPassages）", () => {
  it("关键词匹配注入链路通畅且不再吐出元数据脏条", () => {
    const hits = findRelevantPassages(["子息"]);
    expect(hits.length).toBeGreaterThan(0);
    for (const h of hits) {
      expect(h.text).not.toContain("收录于");
      expect(h.text).not.toMatch(/suanzhun|═/);
    }
  });

  it("category 过滤分支正常（pattern 桶）", () => {
    const hits = findRelevantPassages(["大运"], "dayun");
    expect(hits.length).toBeGreaterThan(0);
    for (const h of hits) expect(h.category).toBe("dayun");
  });
});
