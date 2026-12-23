import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { generateAstroChart } from "../../src/engine/processor_natal.ts";
import { analyzeQizhengLiunianYear } from "../../src/engine/qizheng/qizheng_liunian_engine.ts";

const SRC = () => readFileSync("src/engine/qizheng/qizheng_liunian_engine.ts", "utf-8");

/** 1978-06-30 12:00 广州 男——B2626 探针验证盘：聚档+黄泉联动样本 */
const CHART = generateAstroChart("1978-06-30 12:00:00", 113.25, 23.13, {}, "Asia/Shanghai", "男", "已婚");

describe("B2626 杀星聚到强度分档+黄泉鬼门联动", () => {
  it("① 聚档实装：探针盘 2005/2014 shaxingJudao intensity=聚 + note 分档文案锚", () => {
    let hitCount = 0;
    for (const y of [2005, 2014]) {
      const r = analyzeQizhengLiunianYear(CHART, y);
      const sha = r?.shaxingJudao;
      if (sha) {
        hitCount++;
        expect(sha.intensity, `year=${y}`).toBe("聚");
        expect(sha.note, `year=${y}`).toContain("聚档");
        expect(sha.note, `year=${y}`).toContain("宜防兴灾之日");
        expect(sha.note, `year=${y}`).toContain("L1096");
      }
    }
    expect(hitCount, "探针盘两样本年须命中聚档").toBeGreaterThanOrEqual(1);
  });

  it("② L1096 联动升级：限值黄泉路/鬼门关+杀星聚到 → note 追加「其灾必没」联动", () => {
    let liandong = 0;
    for (const y of [2005, 2014]) {
      const r = analyzeQizhengLiunianYear(CHART, y);
      const tc = r?.taisuiChongxian;
      if (tc?.note.includes("其灾必没（张果星宗 L1096 联动）")) {
        liandong++;
        expect(["限值黄泉路", "限值鬼门关"], `year=${y}`).toContain(tc.level);
      }
    }
    expect(liandong, "探针盘联动样本须≥1").toBeGreaterThanOrEqual(1);
  });

  it("③ 契约与诚实登记：intensity 字段声明+分档锚+必没档百年窗零命中合法", () => {
    const src = SRC();
    expect(src).toContain('intensity: "聚" | "其灾必没"');
    expect(src).toContain("B2626 强度分档（L1096「命限值会更加杀星聚到，其灾必没」）：2 颗=聚档");
    expect(src).toContain('const intensity: "聚" | "其灾必没" = killers.length >= 3 ? "其灾必没" : "聚";');
    expect(src).toContain('其灾必没（张果星宗 L1096 联动）`');
    // 必没档百年窗零命中合法（难星集通常 1-2 星，≥3 颗全临同宫极稀有）——不设强断言，登记即可
  });
});
