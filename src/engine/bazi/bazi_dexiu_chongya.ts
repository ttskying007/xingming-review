/**
 * B1755 德秀破冲克压复验+学堂财官组合（《三命通会》卷三 论德秀 L613）
 *
 * 补 B1735 诚实登记缺口（「未做无破冲克压复验（跨柱简化），台账二百八十九」）：
 *  - L613：「凡人命中得此德秀无破冲克压者，赋性聪明温厚和气……冲克减力」
 *    ——德秀干柱的支被他柱支冲（CLASH_MAP）或德秀干被他柱干克（克压）→减力注记。
 *  - L613：「若遇学堂更带财官主贵」——德秀成立且柱含学堂（B268 词馆同款：长生位，
 *    此处用年命纳音长生位见柱？简化为学堂神煞已在库 shensha xuetang）+柱干带正财/正官
 *    （日干推：克日干为官？正官=克日干之阴阳同？——用十神：官杀=克日干者，财=日干克者）
 *    →主贵注记。
 *
 * 德秀本神（dexiu_de/dexiu_xiu 表）=B1735 在库（重叠登记，单源复用不重表）。
 */

import { MONTH_GAN_TABLE } from "./shensha_calc.ts";
import { CLASH_MAP } from "../constants.ts";

/** 十干五行 */
const GAN_WUXING: Readonly<Record<string, string>> = {
  甲: "木", 乙: "木", 丙: "火", 丁: "火", 戊: "土",
  己: "土", 庚: "金", 辛: "金", 壬: "水", 癸: "水",
};

/** 学堂长生位（阳干版）：日干 → 学堂支（五行长生） */
export const XUETANG_CHANGSHENG: Readonly<Record<string, string>> = {
  甲: "亥", 乙: "午", 丙: "寅", 丁: "酉", 戊: "寅",
  己: "酉", 庚: "巳", 辛: "子", 壬: "申", 癸: "卯",
};

export interface DexiuChongyaResult {
  hit: boolean;
  chongya: boolean;
  withXuetangCaiguan: boolean;
  detail: string;
}

export function assessDexiuChongya(
  monthZhi: string,
  dayStem: string,
  pillars: Array<{ gan: string; zhi: string }>,
): DexiuChongyaResult {
  const r: DexiuChongyaResult = { hit: false, chongya: false, withXuetangCaiguan: false, detail: "" };
  if (pillars.length < 4) return r;
  const deGans = (MONTH_GAN_TABLE.dexiu_de[monthZhi] ?? []) as string[];
  const xiuGans = (MONTH_GAN_TABLE.dexiu_xiu[monthZhi] ?? []) as string[];
  if (!deGans.length) return r;
  const dxSet = new Set([...deGans, ...xiuGans]);
  const dxPillars = pillars.filter(p => dxSet.has(p.gan));
  if (!dxPillars.length) return r;
  r.hit = true;

  const notes: string[] = [`德秀贵人（${monthZhi}月德${deGans.join('')}秀${xiuGans.join('')}，单一来源口径）`];

  // 破冲克压复验：德秀柱支被冲 / 德秀干被克
  const allZhis = pillars.map(p => p.zhi);
  const dayWx = GAN_WUXING[dayStem] ?? "";
  let chongya = false;
  for (const p of dxPillars) {
    const chong = CLASH_MAP[p.zhi];
    if (allZhis.includes(chong)) {
      chongya = true;
      notes.push(`德秀柱${p.gan}${p.zhi}被${chong}冲（冲克减力，《三命通会》L613）`);
      break;
    }
    const pWx = GAN_WUXING[p.gan] ?? "";
    // 克压：德秀干五行克日干五行（泄气压日）或日干克德秀干？取「克压」=德秀干被克于强敌——
    // 依古籍「破冲克压」连称，取德秀干被他柱干五行克（克我者为压）
    const beKe = pillars.some(q => {
      if (q.gan === p.gan) return false;
      const qWx = GAN_WUXING[q.gan] ?? "";
      return (
        (qWx === "金" && pWx === "木") || (qWx === "木" && pWx === "土") ||
        (qWx === "土" && pWx === "水") || (qWx === "水" && pWx === "火") ||
        (qWx === "火" && pWx === "金")
      );
    });
    if (beKe) {
      chongya = true;
      notes.push(`德秀干${p.gan}被他柱克压（冲克减力，《三命通会》L613）`);
      break;
    }
  }
  r.chongya = chongya;
  if (!chongya) notes.push("无破冲克压，赋性聪明温厚和气（《三命通会》L613）");

  // 学堂+财官组合：柱支见学堂长生位 且 柱干带财官（克日干者=官、日干克者=财）
  const cs = XUETANG_CHANGSHENG[dayStem] ?? "";
  const hasXuetang = cs && allZhis.includes(cs);
  const dayWxMap: Readonly<Record<string, { guan: string; cai: string }>> = {
    木: { guan: "金", cai: "土" }, 火: { guan: "水", cai: "金" },
    土: { guan: "木", cai: "水" }, 金: { guan: "火", cai: "木" },
    水: { guan: "土", cai: "火" },
  };
  const rel = dayWxMap[dayWx];
  const hasCaiguan = rel ? pillars.some(p => {
    const w = GAN_WUXING[p.gan];
    return w === rel.guan || w === rel.cai;
  }) : false;
  if (hasXuetang && hasCaiguan) {
    r.withXuetangCaiguan = true;
    notes.push("德秀遇学堂更带财官，主贵（《三命通会》L613）");
  }
  r.detail = notes.join("；");
  return r;
}
