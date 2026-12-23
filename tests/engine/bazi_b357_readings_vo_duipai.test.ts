/**
 * B357 bazi_readings.ts verified_original 引文全量对拍回流锁
 *
 * 审计：1313 条 RawReading 中 10 条标 verified_original（3 碧渊赋 + 7 玄机赋）。
 * 碧渊赋 2 条杜撰引文（「食神制杀，而权倾万里」「杀印相生，而名冠三军」）
 * 在 docs/gj/txt/yuanhai_ziping.txt 零锚定，已换语料逐字真文：
 *   - 食神制杀 → 「食神居先杀居后，衣禄无亏富贵厚；食神近杀却为殃，终日尘寰慢奔走」（诗诀段）
 *   - 杀印相生 → 「禄马同乡而会登台阁，杀印重旺而早入科名」（碧渊赋段，语料语序）
 * 本测试锁：10 条 verified_original 的【原文】片段必须逐字锚定语料。
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

function norm(s: string): string {
  const M: Record<string, string> = {
    "殺": "杀", "煞": "杀", "歲": "岁", "祿": "禄", "爲": "为", "於": "于", "後": "后",
    "臺": "台", "閣": "阁", "樑": "梁", "綬": "绶",
  };
  let out = s;
  for (const [a, b] of Object.entries(M)) out = out.split(a).join(b);
  return out.replace(/[，。；、：？！“”「」『』（）\s\u3000\n\r★]/g, "");
}

/** 按 "\n  ['" 切分 RawReading 条目（含 verified_original 标记的行段） */
function extractVOTuples(src: string): { quote: string; book: string }[] {
  const segs = src.split("\n  ['").slice(1);
  const out: { quote: string; book: string }[] = [];
  for (const seg of segs) {
    const end = seg.indexOf("']");
    if (end < 0) continue;
    const body = "['" + seg.slice(0, end + 2);
    if (!body.includes("'verified_original'")) continue;
    const m = /【原文】(.*?)（(《[^》]+》)）/.exec(body);
    if (m) out.push({ quote: m[1], book: m[2] });
    else out.push({ quote: "", book: "NO_QUOTE:" + body.slice(0, 40) });
  }
  return out;
}

describe("B357 bazi_readings 引文对拍", () => {
  const src = readFileSync("src/engine/bazi/bazi_readings.ts", "utf-8");
  const corpus = norm(readFileSync("docs/gj/txt/yuanhai_ziping.txt", "utf-8"));

  it("10 条 verified_original 的【原文】片段逐字锚定《渊海子平》语料", () => {
    const vo = extractVOTuples(src);
    expect(vo.length).toBe(10);
    const bad = vo
      .filter((v) => v.quote === "" || !corpus.includes(norm(v.quote)))
      .map((v) => (v.book + "|" + v.quote).slice(0, 60));
    expect(bad).toEqual([]);
  });

  it("杜撰引文不得回流", () => {
    expect(src).not.toContain("权倾万里");
    expect(src).not.toContain("名冠三军");
  });

  it("替换后真文在源码与语料双锚", () => {
    expect(src).toContain("食神居先杀居后，衣禄无亏富贵厚");
    expect(src).toContain("禄马同乡而会登台阁，杀印重旺而早入科名");
    expect(corpus).toContain(norm("食神居先杀居后，衣禄无亏富贵厚"));
    expect(corpus).toContain(norm("禄马同乡而会登台阁，杀印重旺而早入科名"));
  });
});
