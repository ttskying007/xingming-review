/**
 * B354 骨髓赋断语库全量引文对拍（ziwei_gusui_readings.ts）
 *
 * 审计结论：24 条条目 originalText 逐句对拍语料，13 条含失锚句（计 24 句讹变），
 * ORIG_TEXT 14 主星长句同讹。代表性讹字（语料 ziwei_taiwei_gusui_fu.txt /
 * ziwei_doushu_quanshu.txt / ziwei_quanshu_nvming_ruge.txt 逐字核证）：
 * - 位至公卿→位至三公；日照雷门荣华富贵→富贵荣华；日月同宫→日月同临；
 *   官封三少→官封三代；武曲庙旺威名显奕→武曲庙垣威名赫奕（并删杜撰
 *   「武曲闲官多手艺」）；廉贞主下贱之孤寒→下贱孤寒；公胥之辈→公胥吏辈；
 *   太阴主一生之快乐→一生快乐；「先贫后富须还命值武贪」→先贫后富武贪同身命之宫；
 *   「巨机酉上…纵遇财官也不荣」→纵有财官也不终（全书问答论版）；梁居午地→午位；
 *   七杀守命→守身；加官进爵→进禄；粉身碎骨→粉骨碎尸；尪羸→尪赢（准绳形讹）；
 *   「文昌文曲为人多学多能」→文曲武曲；左辅文昌吉星会→左辅文昌会吉星。
 * - 「天机善谈兵」全语料零锚，删。
 * - generatePalaceReadings 154 条将自撰尾巴拼入 originalText 冒充赋文→尾巴移除，
 *   originalText 仅保留语料逐字句；modern 释义「骨髓赋论」改「赋文论」。
 * 本测试为回流锁。
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

const src = readFileSync("src/engine/ziwei/ziwei_gusui_readings.ts", "utf-8");

function norm(s: string): string {
  const m: Record<string, string> = { "殺": "杀", "煞": "杀", "歲": "岁", "祿": "禄", "爲": "为", "於": "于" };
  let out = s;
  for (const [a, b] of Object.entries(m)) out = out.split(a).join(b);
  return out.replace(/[，。；、：？！“”「」『』（）\s\n\r]/g, "");
}

const CORPORA = [
  norm(readFileSync("docs/gj/txt/ziwei_taiwei_gusui_fu.txt", "utf-8")),
  norm(readFileSync("docs/gj/txt/ziwei_doushu_quanshu.txt", "utf-8")),
  norm(readFileSync("docs/gj/txt/ziwei_quanshu_nvming_ruge.txt", "utf-8")),
];
function anchored(q: string): boolean {
  const n = norm(q);
  return CORPORA.some((c) => c.includes(n));
}

describe("B354 骨髓赋断语库全量对拍", () => {
  it("24 条讹变句全部换语料逐字原文", () => {
    const fixed = [
      "紫微居午无杀凑，位至三公",
      "日照雷门，富贵荣华",
      "日月同临，官居侯伯",
      "巨日同宫，官封三代",
      "武曲庙垣，威名赫奕",
      "廉贞主下贱孤寒",
      "贞居卯酉，定是公胥吏辈",
      "太阴主一生快乐",
      "先贫后富武贪同身命之宫",
      "巨机酉上化吉者，纵有财官也不终",
      "梁居午位，官资清显",
      "七杀守身终是夭",
      "子午破军，加官进禄",
      "昌贪居命，粉骨碎尸",
      "疾厄逢忌定有尪赢",
      "文曲武曲，为人多学多能",
      "左辅文昌会吉星，尊居八座",
      "机月同梁作吏人",
      "贪狼陷地作屠人",
      "廉贞杀不加，声名远播",
    ];
    for (const q of fixed) {
      expect(src).toContain(q);
      expect(anchored(q)).toBe(true);
    }
  });

  it("讹变句/杜撰句不得回流（限 originalText 字段）", () => {
    // 仅检查 originalText 字段内容，避免误伤合法释义（如「荣华富贵」常语）
    const origTexts = [...src.matchAll(/originalText: ["'`]([^"'`]+)["'`]/g)].map((m) => m[1]).join("\n");
    const fabricated = [
      "位至公卿", "天机善谈兵", "日照雷门，荣华富贵", "日月同宫", "官封三少",
      "威名显奕", "武曲闲官多手艺", "下贱之孤寒", "公胥之辈", "一生之快乐",
      "须还命值武贪", "纵遇财官也不荣", "梁居午地", "七杀守命终是夭",
      "加官进爵", "粉身碎骨", "尪羸", "文昌文曲，为人多学多能", "左辅文昌吉星会",
    ];
    for (const f of fabricated) expect(origTexts).not.toContain(f);
  });

  it("生成条目 originalText 不再拼自撰尾巴", () => {
    expect(src).not.toContain("originalText: `${ORIG_TEXT[star]}。${star}在${palace}宫");
    expect(src).toContain("originalText: ORIG_TEXT[star],");
    expect(src).not.toContain("骨髓赋论${palace}宫");
  });

  it("运行时全条目 originalText 逐句锚定语料", async () => {
    const { getAllGusuiReadings } = await import("../../src/engine/ziwei/ziwei_gusui_readings");
    const all = getAllGusuiReadings();
    const bad: string[] = [];
    for (const r of all) {
      for (const seg of r.originalText.split(/[。；]/)) {
        const n = seg.trim();
        if (norm(n).length < 4) continue;
        if (!anchored(n)) bad.push(`${r.palace}/${r.starName}: ${seg}`);
      }
    }
    expect(bad).toEqual([]);
  });
});
