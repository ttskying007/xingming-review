/**
 * B613 守门：绞杀驾前位勘误（真 bug 第 16 例，P2）——推翻 B257 off8 裁定改驾前十/+9
 *
 * 三重证据（对冲自洽）：
 * ① 张果驾前神杀歌断行：「九是白虎即天雄／天德绞杀卷舌忌」——绞杀在第十行非第九行；
 *    张果地支吉凶星例二位序行链：天德@酉(+9)有位序行，卷舌/绞杀紧随「同前」继承=+9；
 * ② 命理探源古歌「十来卷舌福星宗」+神峰流年星耀位序同构（福星=天德）；
 * ③ 三命通会·论勾绞「阳男阴女命前三辰为勾命后三辰为绞」=+3/-3 对冲，-3≡+9
 *    与驾前十位重合——勾神+3/绞杀+9 对冲自洽。
 * 旧 B257 off8（白虎同位）系断行误读，与天雄撞位且与卷舌/天德异位，废置。
 */
import { describe, expect, it } from "vitest";
import { calculatePalaceShensha } from "../../src/engine/bazi/bazi_engine.ts";

const DIZHI = "子丑寅卯辰巳午未申酉戌亥".split("");

function pal(yearZhi: string, palaceZhi: string): string[] {
  return calculatePalaceShensha(palaceZhi, yearZhi, "子", "甲", "甲", "寅", "子");
}

describe("B613 绞杀驾前十位勘误守门", () => {
  it("12 年支全对拍：绞杀=+9 与天德卷舌同位；旧 +8 不命中", () => {
    for (const y of DIZHI) {
      const yIdx = DIZHI.indexOf(y);
      const p9 = pal(y, DIZHI[(yIdx + 9) % 12]);
      expect(p9, `${y}年绞杀@+9`).toContain("绞杀");
      expect(p9, `${y}年卷舌同位`).toContain("卷舌");
      expect(pal(y, DIZHI[(yIdx + 8) % 12]), `${y}年旧位+8`).not.toContain("绞杀");
    }
  });

  it("勾绞对冲自洽：勾神@+3 与绞杀@+9 恒对冲（三命命前3/命后3 同构）", () => {
    for (const y of DIZHI) {
      const yIdx = DIZHI.indexOf(y);
      expect(pal(y, DIZHI[(yIdx + 3) % 12]), `${y}年勾神`).toContain("勾神");
      expect(pal(y, DIZHI[(yIdx + 9) % 12]), `${y}年绞杀`).toContain("绞杀");
    }
  });

  it("白虎天雄位不受牵连：+8 仍有白虎天雄（B257 该两项正确保留）", () => {
    expect(pal("子", "申")).toContain("白虎"); // 子+8=申
    expect(pal("子", "申")).toContain("天雄");
  });

  it("bazi_engine 源码静态锁：绞杀=+9 且 B613 勘误注记在案", async () => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync(new URL("../../src/engine/bazi/bazi_engine.ts", import.meta.url), "utf8");
    expect(src).toMatch(/B613 勘误（推翻 B257 off8 裁定）/);
    // B924 合法更新：绞杀改由 gouOff 驱动（默认 gouOff=3 → (yIdx−3+12)%12 ≡ +9，
    // 驾前系默认口径不变；提供 gender 时按通会系互换）
    expect(src).toMatch(/if \(idx === \(yIdx - gouOff \+ 12\) % 12\) list\.push\("绞杀"\)/);
    expect(src).toMatch(/const gouOff = yangMaleB924 \? 3 : -3/);
    expect(src).toMatch(/B924：性别感知/);
  });
});
