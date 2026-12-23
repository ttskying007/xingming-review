/**
 * 七政流年引擎古籍引用审计测试（B132 原文核对修正）
 *
 * 背景（2026-09）：qizheng_liunian_engine.ts CLASSIC_QUOTES 原 6 处《星命总括》
 * 引用章名「大限论/流年论/神煞论」经 d5168 四库本卷上原文核对为失实章名
 * （实际结构：28条断例/通关例/论倒限/煞诗二十首/十要），《果老星宗》原
 * 「限运章」亦失实（实际：统论限说/流年论/捷见限论）。B132 已按原文逐条替换
 * 为 verified_original 引用；本测试为登记护栏，防止回退。
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

const src = readFileSync("src/engine/qizheng/qizheng_liunian_engine.ts", "utf-8");

describe("七政流年古籍引用审计（B132）", () => {
  it("失实章名已全部移除（星命总括无大限论/流年论/神煞论，果老无限运章）", () => {
    for (const bad of ["大限论", "神煞论", "限运章"]) {
      expect(src).not.toContain(`chapter: "${bad}"`);
    }
    // 所有《星命总括》引用必须挂「卷上·」真实结构章名
    const xmzkEntries = [...src.matchAll(/book: "《星命总括》"[\s\S]*?sourceVerification: "[^"]+"/g)].map(m => m[0]);
    expect(xmzkEntries.length).toBeGreaterThan(0);
    for (const entry of xmzkEntries) {
      expect(entry).toMatch(/chapter: "卷上·/);
      expect(entry).not.toContain('chapter: "流年论"');
    }
  });

  it("《星命总括》引用改为卷上真实结构+原文", () => {
    // 驿马临官（断例原文，替换原「升迁有路」臆改）
    expect(src).toContain("驿马临官，出祖成家");
    expect(src).not.toContain("驿马临官，升迁有路");
    expect(src).not.toContain("驿马逢冲，动中求财");
    // 天乙（断例原文，替换「逢凶化吉」通行语）
    expect(src).toContain("坐贵不宜冲贵");
    expect(src).not.toContain("天乙贵人，逢凶化吉");
    // 孤辰寡宿（断例原文）
    expect(src).toContain("孤而带寡，妻子难为");
    // 桃花（断例原文）
    expect(src).toContain("见合不宜见滛");
    // 比和/泄气（断例·五行之性原文）
    expect(src).toContain("比和者同类");
    expect(src).toContain("两曜相生，必是后来泄气");
    expect(src).toContain('chapter: "卷上·断例');
  });

  it("《果老星宗》引用改为真实篇名+原文", () => {
    expect(src).toContain('chapter: "统论限说"');
    expect(src).toContain('chapter: "流年论"');
    expect(src).toContain('chapter: "捷见限论（限度互躔生克）"');
    expect(src).toContain("逢生者吉、值剋者凶");
    expect(src).toContain("土躔木，木躔土，限至土度必死");
    expect(src).toContain("凶难守照命宫则祸轻");
    expect(src).toContain("流年祸福，必从当生祸福为準");
    expect(src).toContain("遇红鸾天喜有喜");
    expect(src).toContain("大凡洞微所急者，限主星也");
  });

  it("未核证章名维持诚实标注（杂曜章/岁星篇为 paraphrased 待核）", () => {
    // 天刑/文昌（杂曜章）与天步真原（岁星篇）未取到各书全文，维持转述标注
    const tianxingIdx = src.indexOf("天刑主刑伤");
    expect(src.indexOf("paraphrased", tianxingIdx)).toBeGreaterThan(tianxingIdx);
    const suixingIdx = src.indexOf("岁星篇");
    expect(suixingIdx).toBeGreaterThan(0);
    // B132 登记注释存在
    expect(src).toContain("B132 校对登记");
  });
});
