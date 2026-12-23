/**
 * 紫微四化版本差异测试（B120 门派化审计）
 *
 * 现状（2026-09，B149 定案）：《王亭之谈星》（WTZ005 书籍级）+ ziweifu 四派对照表
 * 两独立来源交叉、章节结构自洽，锁定王亭之口径：戊干太阳代科、庚干天府代科
 * （陽武府同）、壬干天府代科（辅弼不入四化）；中州派表已按此重写。
 * - 北派（全书标准）：壬干化科=天府（批次59 修正锚点）
 * - 中州派（王亭之）：戊/庚/壬三干与北派差异（B149）；若日后取得原文与本表
 *   有出入，以原文为准再校
 * - 钦天门（蔡明宏）：差异较多（庚干天府科等）
 */
import { describe, it, expect } from "vitest";
import {
  SIHUA_TABLE_BEIPAI, SIHUA_TABLE_ZHONGZHOU, SIHUA_TABLE_QINTIAN,
} from "../../src/engine/ziwei/ziwei_stars.ts";

describe("四化版本差异（门派化）", () => {
  it("三派十干完整", () => {
    for (const t of [SIHUA_TABLE_BEIPAI, SIHUA_TABLE_ZHONGZHOU, SIHUA_TABLE_QINTIAN]) {
      expect(Object.keys(t)).toHaveLength(10);
    }
  });

  it("北派壬干化科=天府（批次59锚点）", () => {
    expect(SIHUA_TABLE_BEIPAI["壬"].ke).toBe("天府");
  });

  it("中州派王亭之口径：戊太阳科/庚天府科/壬天府科（B149 定案）", () => {
    expect(SIHUA_TABLE_ZHONGZHOU["戊"].ke).toBe("太阳");
    expect(SIHUA_TABLE_ZHONGZHOU["庚"]).toEqual({ lu: "太阳", quan: "武曲", ke: "天府", ji: "天同" });
    expect(SIHUA_TABLE_ZHONGZHOU["壬"].ke).toBe("天府");
    // 庚干与北派差异（北派太阴科）
    expect(SIHUA_TABLE_ZHONGZHOU["庚"].ke).not.toBe(SIHUA_TABLE_BEIPAI["庚"].ke);
    // 戊干与北派差异（北派右弼科）
    expect(SIHUA_TABLE_ZHONGZHOU["戊"].ke).not.toBe(SIHUA_TABLE_BEIPAI["戊"].ke);
  });

  it("钦天门与北派存在差异（癸干化忌等）", () => {
    // 钦天门差异较多——至少一干与北派不同
    const diff = ["甲","乙","丙","丁","戊","己","庚","辛","壬","癸"].some(
      g => JSON.stringify(SIHUA_TABLE_QINTIAN[g]) !== JSON.stringify(SIHUA_TABLE_BEIPAI[g])
    );
    expect(diff).toBe(true);
  });

  it("中州派源码含 B149 定案登记注释", () => {
    const fs = require("node:fs");
    const src = fs.readFileSync("src/engine/ziwei/ziwei_stars.ts", "utf-8");
    expect(src).toContain("庚干：天府化科");
    expect(src).toContain("陽武府同");
    expect(src).toContain("辅弼");
    expect(src).toContain("WTZ005");
    expect(src).toContain("sihuaVersion=\"zhongzhou\"");
  });
});
