/**
 * B636 守门：跨系锁 20——七政果老驾前主星序列 vs 八字宫层驾前主星全对拍
 *
 * 七政侧（qizheng_liunian_engine.ts 驾前 12 位内联表，主煞名入表）：
 *   太岁/天空/丧门/贯索/官符/死符/岁破/暴败/白虎/天德/吊客/病符
 * 八字侧主星等价映射（B630-B636 别名链补齐后逐位齐备）：
 *   位1 太岁≡岁驾（年支本位伏尸剑锋岁殿）/位2 天空/位3 丧门/位4 贯索/
 *   位5 官符/位6 死符/位7 岁破/位8 暴败（B636 补建）/位9 白虎/位10 天德（驾前，B635）/
 *   位11 吊客/位12 病符
 * 位序锚：张果驾前歌（三版本）+例二表逐行；七政流年太岁宫=年支本位顺数。
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { calculatePalaceShensha } from "../../src/engine/bazi/bazi_engine.ts";

const DIZHI = "子丑寅卯辰巳午未申酉戌亥".split("");

/** 七政主星名 → 八字宫层等价断言星名（位 N = 年支+N-1） */
const QIZHENG_MAIN: Array<[string, string]> = [
  ["太岁", "岁驾"],
  ["天空", "天空"],
  ["丧门", "丧门"],
  ["贯索", "贯索"],
  ["官符", "官符"],
  ["死符", "死符"],
  ["岁破", "岁破"],
  ["暴败", "暴败"],
  ["白虎", "白虎"],
  ["天德", "天德"],
  ["吊客", "吊客"],
  ["病符", "病符"],
];

function pal(yearZhi: string, palaceZhi: string): string[] {
  return calculatePalaceShensha(palaceZhi, yearZhi, "子", "甲", "甲", "申", "子");
}

describe("B636 跨系锁20：七政/八字驾前主星序列全等", () => {
  it("七政源码静态锁：驾前 12 位主星名按序在案", () => {
    const src = readFileSync(new URL("../../src/engine/qizheng/qizheng_liunian_engine.ts", import.meta.url), "utf8");
    let cursor = src.indexOf("驾前神煞 12 位");
    expect(cursor).toBeGreaterThan(-1);
    for (const [qz] of QIZHENG_MAIN) {
      const at = src.indexOf(`name: "${qz}"`, cursor);
      expect(at, `七政驾前主星 ${qz} 按序在案`).toBeGreaterThan(-1);
      cursor = at;
    }
  });

  it("八字运行时锁：12 年支×12 位主星逐位全等（位 N=年支+N-1）", () => {
    for (let y = 0; y < 12; y++) {
      for (let i = 0; i < 12; i++) {
        const [qz, bz] = QIZHENG_MAIN[i];
        const hit = pal(DIZHI[y], DIZHI[(y + i) % 12]);
        expect(hit, `${DIZHI[y]}年位${i + 1} ${qz}≡${bz}`).toContain(bz);
        // 前一位负断言（防撞位漂移）；天德与月系同名异源（月例/四孟月德）他位合法
        if (i > 0 && qz !== "天德") {
          const prev = pal(DIZHI[y], DIZHI[(y + i - 1) % 12]);
          expect(prev, `${DIZHI[y]}年位${i} 误含 ${bz}`).not.toContain(bz);
        }
      }
    }
  });
});
