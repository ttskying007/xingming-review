/**
 * B1746 禄格系列（《三命通会》卷三 论十干禄 L502-514）
 *
 * 本批实装四格（主干 0 处，原例锚可操作）：
 *  ① 食神合禄（L507）：「甲食丙得丙申丙寅、乙食丁得丁未丁卯、庚食壬得壬辰壬子、
 *     辛食癸得癸巳癸丑，八位俱主吉」——日干之食神干配特定支。
 *  ② 干支合禄（L511）：「甲禄寅得甲寅己亥、乙禄卯得乙卯庚戌之类，主官职崇重」
 *     ——四柱同现「日干坐禄」柱与「禄支六合支」柱。
 *  ③ 互换贵禄（L512）：「庚寅见甲申日时之类」——柱对 {庚寅, 甲申} 互换。
 *  ④ 朝元禄（L513）：「寅人见甲日时之类，或朝于胎中尤贵」——年支为某干禄支，
 *     日柱或时柱天干即该干；朝元夹合原例「癸巳见戊辰戊午…主封爵」同批装原例锚。
 *
 * 诚实登记（不实装）：
 *  - 生成禄（L502）/名位禄（L503）/真禄（L504）：柱组合与 B1745 变体表重叠
 *    （甲见丙寅=福星禄、甲见甲寅=长生禄），只登记不重复注记；
 *  - 禄头财（L508 绳缛煞）/禄头鬼（L509 赤口煞）：与 B1745 变体表同柱组合重叠
 *    （戊寅伏马禄/庚寅破禄），重叠登记；
 *  - 禄值恶合（L505 甲禄寅得庚戌）：义理例，登记；
 *  - 旬中禄（L510）：涉旬空遁干机制，登记；
 *  - 禄入禄堂（L514 李虚中甲人得甲戌）：旬遁本位机制，登记；
 *  - 建向近合四字（L515）：义理域登记。
 */

import { LIU_HE } from "../constants.ts";

/** 食神合禄八位表：日干 → 合禄柱集合 */
export const SHISHEN_HE_LU: Readonly<Record<string, ReadonlyArray<string>>> = {
  甲: ["丙寅", "丙申"],
  乙: ["丁卯", "丁未"],
  庚: ["壬子", "壬辰"],
  辛: ["癸丑", "癸巳"],
};

/** 干支合禄原例：日干 → 本位禄柱 + 合禄之支（寅亥/卯戌） */
export const GANZHI_HE_LU: Readonly<Record<string, { luPillar: string; heZhi: string }>> = {
  甲: { luPillar: "甲寅", heZhi: "亥" },
  乙: { luPillar: "乙卯", heZhi: "戌" },
};

/** 互换贵禄原例柱对 */
export const HUHUAN_GUI_LU: ReadonlyArray<readonly [string, string]> = [["庚寅", "甲申"]];

/** 朝元夹合原例：癸巳见戊辰或戊午 */
export const CHAOYUAN_JIAHE: Readonly<Record<string, ReadonlyArray<string>>> = {
  癸巳: ["戊辰", "戊午"],
};

export interface LuGeHit {
  ge: string;
  detail: string;
}

/**
 * 禄格判定：扫四柱柱字符串。
 */
export function assessLuGe(pillars: string[]): LuGeHit[] {
  if (pillars.length < 4) return [];
  const hits: LuGeHit[] = [];
  const dayStem = pillars[2] && pillars[2].length >= 1 ? pillars[2][0] : "";
  const all = pillars;

  // ① 食神合禄（日干或年干为甲乙庚辛皆可依其干查——原文以日干食神为例，取日干）
  const heLuList = SHISHEN_HE_LU[dayStem];
  if (heLuList) {
    for (const p of heLuList) {
      if (all.includes(p)) {
        hits.push({ ge: "食神合禄", detail: `${p}（食神合禄，八位俱主吉，《三命通会》L507）` });
      }
    }
  }

  // ② 干支合禄：同现本位禄柱与禄支六合支
  const gzl = GANZHI_HE_LU[dayStem];
  if (gzl && all.includes(gzl.luPillar) && all.some(p => p.length >= 2 && p[1] === gzl.heZhi)) {
    const heOk = (LIU_HE as Record<string, string>)[gzl.luPillar[1]] === gzl.heZhi;
    hits.push({
      ge: "干支合禄",
      detail: `${gzl.luPillar}得${gzl.heZhi}合（${heOk ? "六合在库" : ""}干支合禄，主官职崇重，《三命通会》L511）`,
    });
  }

  // ③ 互换贵禄：柱对互换
  for (const [a, b] of HUHUAN_GUI_LU) {
    if (all.includes(a) && all.includes(b)) {
      hits.push({ ge: "互换贵禄", detail: `${a}见${b}互换（互换贵禄，《三命通会》L512）` });
    }
  }

  // ④ 朝元禄：年支为某干禄支，日/时柱干即该干
  const LU_BRANCH: Readonly<Record<string, string>> = {
    甲: "寅", 乙: "卯", 丙: "巳", 丁: "午", 戊: "巳",
    己: "午", 庚: "申", 辛: "酉", 壬: "亥", 癸: "子",
  };
  const yearZhi = all[0].length >= 2 ? all[0][1] : "";
  const luOwner = Object.entries(LU_BRANCH).find(([, z]) => z === yearZhi)?.[0];
  if (luOwner && (all[2].startsWith(luOwner) || all[3].startsWith(luOwner))) {
    hits.push({
      ge: "朝元禄",
      detail: `${yearZhi}人见${luOwner}日时（朝元禄，或朝于胎中尤贵，《三命通会》L513）`,
    });
  }

  // ④b 朝元夹合原例
  for (const [base, mates] of Object.entries(CHAOYUAN_JIAHE)) {
    if (all.includes(base) && mates.some(m => all.includes(m))) {
      hits.push({
        ge: "朝元夹合",
        detail: `${base}见${mates.filter(m => all.includes(m)).join("")}（朝元夹合，主封爵，《三命通会》L513）`,
      });
    }
  }

  return hits;
}
