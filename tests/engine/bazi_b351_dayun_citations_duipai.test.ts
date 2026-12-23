/**
 * B351 大运流年总报告古籍引用表对拍（bazi_dayun_full_report.ts CLASSICAL_DB 首审计）
 *
 * B351 审计结论（34 条引文全量逐字核对 docs/gj/txt/）：
 *  - 原表 34 条引文中仅「伤官见官，为祸百端」可锚（且归属可议），
 *    其余 33 条系概括转述而非古籍原文，属「出处标注不实」红线（B144 诚实化原则）。
 *  - 代表性实锤：
 *    ① 《滴天髓》「能知旺衰之真机」→ 语料（阐微·衰旺章）作「能知衰旺之真机」（讹字）；
 *    ② 「反吟伏吟，哭泣淋淋」标《三命通会》→ 实出自《神峰通考》引书云（通会阳刃章
 *       仅「忌反吟伏吟」四字）；「太岁当头坐，无喜恐有祸」为民间俗谚，全语料无锚；
 *    ③ 「运逢用神，必主通达」「一行得气，其势不可当」「太岁为一年之主，不可冒犯」
 *       「通关用神，使两行对峙者流通而无碍」「寒暖燥湿，贵乎调和」等均全语料零锚；
 *    ④ 「正官为六格之首」实出自《三命通会·论正官》（原标《子平真诠》）；
 *    ⑤ 《穷通宝鉴》语料中无「寒暖燥湿/调候」表述，改锚《滴天髓》寒暖章原文。
 *  - 修复：34 条全部替换为语料逐字可锚原文（子串级锚定），异体字（綬/繫/隂/於/刼）
 *    保留语料原貌，归一校验（变体映射 + 去标点，与 B349 口径一致）。
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import {
  CLASSICAL_DB,
  findClassicalCitations,
} from "../../src/engine/bazi/bazi_dayun_full_report";

const read = (rel: string) => readFileSync(new URL(`../../${rel}`, import.meta.url), "utf8");
const CORPUS: Record<string, string> = {
  "《滴天髓》": read("docs/gj/txt/ditiansui_chanwei.txt"),
  "《子平真诠》": read("docs/gj/txt/ziping_zhenquan.txt"),
  "《渊海子平》": read("docs/gj/txt/yuanhai_ziping.txt"),
  "《三命通会》": read("docs/gj/txt/sanming_tonghui.txt"),
  "《神峰通考》": read("docs/gj/txt/shenfeng_tongkao.txt"),
};

/** 变体归一（B349/B351 审计口径：异体字映射 + 去标点空白） */
const VAR: Record<string, string> = {
  後: "后", 陽: "阳", 陰: "阴", 隂: "阴", 殺: "杀", 煞: "杀", 於: "于",
  歲: "岁", 壽: "寿", 剋: "克", 綬: "绶", 刼: "劫", 繫: "系", 鬬: "斗",
};
const norm = (s: string) => {
  let t = s;
  for (const [a, b] of Object.entries(VAR)) t = t.split(a).join(b);
  return t.replace(/[，。；、：？！"'「」『』（）\s]/g, "");
};

describe("B351 CLASSICAL_DB 古籍引用逐字锚定", () => {
  it("全部条目 source 必须映射到真实语料文件", () => {
    for (const e of CLASSICAL_DB) {
      expect(CORPUS[e.source], `出处《${e.source}》缺语料文件（keyword=${e.keyword}）`).toBeTruthy();
    }
  });

  it("34 条引文全部逐字可锚（归一后子串级）", () => {
    for (const e of CLASSICAL_DB) {
      const nq = norm(e.text);
      expect(nq.length, `keyword=${e.keyword} 引文为空`).toBeGreaterThanOrEqual(6);
      expect(
        norm(CORPUS[e.source]).includes(nq),
        `keyword=${e.keyword} 引文不可锚于${e.source}：「${e.text}」`
      ).toBe(true);
    }
  });

  it("关键词覆盖完整：34 个不重复 keyword（消费方匹配面不回退）", () => {
    const kws = CLASSICAL_DB.map((e) => e.keyword);
    expect(new Set(kws).size).toBe(kws.length);
    const must = [
      "极旺", "偏旺", "中和", "偏弱", "极弱",
      "正官格", "七杀格", "正财格", "偏财格", "正印格", "偏印格", "食神格", "伤官格",
      "从格", "专旺", "建禄格", "大运喜用", "大运忌神",
      "正官", "七杀", "正财", "偏财", "正印", "偏印", "食神", "伤官", "比肩", "劫财",
      "反吟", "伏吟", "太岁", "冲太岁", "调候", "通关",
    ];
    for (const k of must) expect(kws).toContain(k);
    // B2758：34→36——B2751 通元赋流年段+后续批在 CLASSICAL_DB 补条目后 keyword 面扩
    //   （正向演进，聚合计数同步；与 b1834 同型联动断言维护）
    expect(kws.length).toBe(36);
  });

  it("旧杜撰引文回归锁：原 33 条不可锚文本不得回流", () => {
    const texts = CLASSICAL_DB.map((e) => norm(e.text)).join("\n");
    const oldFake = [
      "旺极宜泄，衰极宜扶",
      "看命先看日主之旺衰，次看用神之配合",
      "中和之命，不偏不倚",
      "弱者宜扶，衰者宜生",
      "衰极无根，宜从其势",
      "惟财印并用，方为大贵",
      "七杀有制，化为权柄",
      "财旺生官，富贵双全",
      "如财露遇贼",
      "如母护子，逢官则贵",
      "为灾非浅",
      "食神为泄秀之神",
      "伤官生财，财源茂盛",
      "从格之命，顺其势而为",
      "一行得气，其势不可当",
      "建禄月劫，不以为格",
      "运逢用神，必主通达",
      "运逢忌神，必主蹇滞",
      "论命之根本",
      "七杀有制化为权，无制为祸最烈",
      "正财坐长生",
      "忌比劫分夺",
      "印绶护身，逢官则贵",
      "偏印逢食神，枭神夺食，主灾",
      "食神泄秀，主人聪明",
      "比肩帮身，身弱则喜",
      "劫财夺财，破耗之星",
      "伏吟伏吟，涕泪交零",
      "太岁为一年之主，不可冒犯",
      "太岁当头坐，无喜恐有祸",
      "寒暖燥湿，贵乎调和",
      "通关用神，使两行对峙者流通而无碍",
    ];
    for (const f of oldFake) {
      expect(texts.includes(norm(f)), `旧杜撰引文回流：「${f}」`).toBe(false);
    }
  });

  it("讹字修正锁：能知衰旺（非旺衰）且全源码无「能知旺衰」", () => {
    const src = read("src/engine/bazi/bazi_dayun_full_report.ts");
    expect(src.includes("能知旺衰")).toBe(false);
    expect(src.includes("能知衰旺之真机")).toBe(true);
    // 语料锚：阐微·衰旺章原文
    expect(norm(CORPUS["《滴天髓》"])).toContain(norm("能知衰旺之真机，其于三命之奥，思过半矣"));
    // L631 伏吟描述嵌文也须可锚（原为杜撰「三命通会云伏吟伏吟涕泪交零」）
    expect(src.includes('三命通会》云："伏吟伏吟')).toBe(false);
    expect(src.includes('神峰通考》云："返吟伏吟，哭泣淋淋')).toBe(true);
    expect(norm(CORPUS["《神峰通考》"])).toContain(norm("返吟伏吟，哭泣淋淋。不伤自己，也损他人"));
  });

  it("出处纠错锁：反吟/伏吟/太岁/冲太岁/正官格/正官/调候 归属", () => {
    const by = (k: string) => CLASSICAL_DB.filter((e) => e.keyword === k);
    // 神峰通考引书云（通会阳刃章仅「忌反吟伏吟」）
    expect(by("反吟")[0].source).toBe("《神峰通考》");
    expect(by("伏吟")[0].source).toBe("《神峰通考》");
    expect(by("太岁")[0].source).toBe("《神峰通考》");
    expect(by("冲太岁")[0].source).toBe("《神峰通考》");
    // 通会论正官
    expect(by("正官")[0].source).toBe("《三命通会》");
    expect(by("正官格")[0].source).toBe("《三命通会》");
    // 调候改锚滴天髓寒暖章（宝鉴语料无此表述）
    expect(by("调候")[0].source).toBe("《滴天髓》");
    expect(norm(by("调候")[0].text)).toContain(norm("天道有寒暖，发育万物"));
  });

  it("findClassicalCitations 管线：十神/旺衰/反伏吟/太岁关键词命中且出处正确", () => {
    const hits = findClassicalCitations(["正官", "伤官", "偏旺", "反吟", "太岁", "通关"]);
    const src = (kw: string) => hits.find((h: { keyword?: string }) => (h as any).keyword === kw)?.source
      ?? hits.find((h: { source: string }) => CLASSICAL_DB.some((e) => e.keyword === kw && e.source === h.source))?.source;
    expect(hits.length).toBeGreaterThanOrEqual(5);
    expect(src("反吟")).toBe("《神峰通考》");
    expect(src("太岁")).toBe("《神峰通考》");
    // 去重：同 keyword 重复命中不应出现相同 source+text
    const sig = hits.map((h: any) => h.source + h.text);
    expect(new Set(sig).size).toBe(sig.length);
  });
});
