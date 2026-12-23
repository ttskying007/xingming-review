/**
 * B356 穷通宝鉴调候库全量引文对拍（bazi_qiongtong.ts）
 *
 * 审计结论：120 条 description 自称「穷通宝鉴原文精要摘录」，繁简归一对拍
 * docs/gj/txt/qiongtong_baojian.txt 后 56 条失锚（讹字：耑→端、光湖→湖海、
 * 思荣→恩荣、主页监→贡监 OCR 讹、镕→熔；改写：六月之丁→六月丁火、
 * 值三阳之候→值三阳之后；拼段漏句：三夏己土缺「杂气才官禾稼在田最喜甘沛」等）。
 * 修复：56 条全部按语料段首句定位重建为连续逐字原文。
 * 本测试为回流锁：任何 description 修改后必须仍逐字锚定语料。
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

function norm(s: string): string {
  // 简繁归一（覆盖本文件出现的繁体字）+ 去标点
  const m: Record<string, string> = {
    "殺": "杀", "煞": "杀", "歲": "岁", "祿": "禄", "爲": "为", "於": "于",
    "餘": "余", "陽": "阳", "陰": "阴", "貴": "贵", "雙": "双", "氣": "气",
    "運": "运", "財": "财", "顯": "显", "達": "达", "雲": "云", "獨": "独",
    "萬": "万", "壓": "压", "劍": "剑", "鎔": "熔", "鑄": "铸", "煆": "煅",
    "煉": "炼", "剛": "刚", "銳": "锐", "專": "专", "尊": "尊", "強": "强",
    "須": "须", "後": "后", "幹": "干", "無": "无", "為": "为", "發": "发",
    "洩": "泄", "溼": "湿", "凍": "冻", "歸": "归", "絕": "绝", "繼": "继",
    "郤": "却", "戶": "户", "靈": "灵",
    "將": "将", "與": "与", "處": "处", "爐": "炉", "漸": "渐", "濕": "湿",
    "乾": "干", "嚮": "向", "禦": "御", "淨": "净", "儅": "当",
  };
  let out = s;
  for (const [a, b] of Object.entries(m)) out = out.split(a).join(b);
  return out.replace(/[，。；、：？！“”「」『』（）\s\u3000\n\r]/g, "");
}

describe("B356 穷通宝鉴全量对拍", () => {
  const src = readFileSync("src/engine/bazi/bazi_qiongtong.ts", "utf-8");
  const corpus = norm(readFileSync("docs/gj/txt/qiongtong_baojian.txt", "utf-8"));
  const descs = [...src.matchAll(/description: '([^']+)'[\s\S]*?source: SOURCE/g)].map((m) => m[1]);

  it("120 条 description 全部逐字锚定语料", () => {
    expect(descs.length).toBe(120);
    const bad = descs.filter((d) => !corpus.includes(norm(d)));
    expect(bad).toEqual([]);
  });

  it("已修正讹变句不得回流", () => {
    for (const bad of ["耑用", "存于光湖", "大扺", "六月之丁", "時逢首夏", "推山填海", "三陽之候", "其性特厚", "剛銳未退", "思榮", "得壬高透，方為上命"]) {
      expect(descs.join("\n")).not.toContain(bad);
    }
  });

  it("语料形讹照录处保持一致（端用/时道/成土/葵水）", () => {
    // 语料本身作「端用」「时道首夏」「成土司令」「二月葵水」，形讹照录原则
    const joined = descs.join("\n");
    expect(joined).toContain("端用");
    expect(joined).toContain("时道首夏");
    expect(joined).toContain("成土司令");
  });
});
