/**
 * B614 守门：小耗驾前位勘误（真 bug 第 17 例，P2）——B257 修复不彻底遗留 -1 改 +5
 *
 * 证据（四重同向 + 文件内自洽）：
 * ① 驾前神杀歌第六「死符小耗月德具」=+5；张果例二月德@巳(+5)有位序行、死符/小耗无行随之继承；
 * ② 神峰流年星耀「六是死符小耗攻」+命理探源「六逢死符小耗从」；
 * ③ 紫微岁前十二神小耗=岁建+5（B232 锁）；
 * ④ 同文件 L1276 死符勘误注记（B257）明引「小耗与死符同位」三重锚——修复未传导至 L1225
 *    实际小耗 push，属修复不彻底；旧 -1 无锚且与病符（off11≡-1）撞位。
 */
import { describe, expect, it } from "vitest";
import { calculatePalaceShensha } from "../../src/engine/bazi/bazi_engine.ts";

const DIZHI = "子丑寅卯辰巳午未申酉戌亥".split("");

function pal(yearZhi: string, palaceZhi: string): string[] {
  return calculatePalaceShensha(palaceZhi, yearZhi, "子", "甲", "甲", "寅", "子");
}

describe("B614 小耗驾前第六位勘误守门", () => {
  it("12 年支全对拍：小耗=+5 与死符同位；旧 -1 不命中", () => {
    for (const y of DIZHI) {
      const yIdx = DIZHI.indexOf(y);
      const p5 = pal(y, DIZHI[(yIdx + 5) % 12]);
      expect(p5, `${y}年小耗@+5`).toContain("小耗");
      expect(p5, `${y}年死符同位`).toContain("死符");
      expect(pal(y, DIZHI[(yIdx + 11) % 12]), `${y}年旧位-1`).not.toContain("小耗");
    }
  });

  it("病符位不受牵连：-1 处仍有病符（off11≡-1，B257 系正确保留）", () => {
    expect(pal("子", "亥")).toContain("病符"); // 子+11=亥
  });

  it("bazi_engine 源码静态锁：小耗=+5 且勘误注记在案、死符小耗同位注记一致", async () => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync(new URL("../../src/engine/bazi/bazi_engine.ts", import.meta.url), "utf8");
    expect(src).toMatch(/35\. 小耗（驾前第六位=死符同位）：B614 勘误/);
    expect(src).toMatch(/if \(idx === \(yIdx \+ 5\) % 12\) list\.push\("小耗"\)/);
  });
});
