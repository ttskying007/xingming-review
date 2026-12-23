/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 「食神得地」操作化判定（线 4 / 八字生育类口径收口）
 *
 * 古籍依据：
 * - 《三命通会·论子息》：「女命取食神为子，伤官为女」「男命以官杀为子」；
 *   又引《渊海子平》子息章，女命食神为子星本神、伤官次之。
 * - 《四言独步》：「食神有气胜财官」——有气 = 透干通根；
 * - 《子平真诠·论食神》：食神喜生旺、忌枭神夺食；
 *   得地 = 通根（地支藏干见同类），月令见根为最旺（月令乃八字提纲）。
 *
 * 操作化分档（本模块定义，全部条件可溯源）：
 *   dedi（得地）：子星透干 + 地支通根；月令通根为最强子档（rootInMonth）
 *   youqi（有气）：地支有根而不透，或透干而无根（「有气」取《四言独步》弱义）
 *   shidi（失地）：不透不根；或透而逢枭印夺食降档（dedi→youqi / youqi→shidi）
 *
 * 诚实化说明：女命以食神为主子星为古籍明文；男命官杀为子亦为明文。
 * 枭印降档强度、评分分值为工程化映射（developer_note），非古籍断言。
 */
import { ZHI_CANG_GAN, getTenGod } from "./bazi_engine.ts";
import type { BaziChart } from "./bazi_engine.ts";

export type DediLevel = "dedi" | "youqi" | "shidi";

export interface ShishenDediResult {
  level: DediLevel;
  /** 子星十神名（女命：食神/伤官；男命：正官/七杀） */
  starShishen: string;
  /** 子星对应天干 */
  starGans: string[];
  /** 透干位置（如 ["年干","时干"]） */
  touGan: string[];
  /** 通根明细 */
  roots: Array<{ zhi: string; gan: string; position: string; isMonth: boolean }>;
  /** 月令通根（最强得地） */
  rootInMonth: boolean;
  /** 逢枭印夺食（偏印透干） */
  xiaoDuoShi: boolean;
  /** 证据链（可溯源） */
  evidences: string[];
}

const GAN_TO_ELEMENT: Record<string, string> = {
  "甲": "木", "乙": "木", "丙": "火", "丁": "火", "戊": "土",
  "己": "土", "庚": "金", "辛": "金", "壬": "水", "癸": "水",
};

const POSITIONS_GAN = ["年干", "月干", "日干", "时干"] as const;
const POSITIONS_ZHI = ["年支", "月支", "日支", "时支"] as const;

export function evaluateShishenDedi(chart: BaziChart, sex: string): ShishenDediResult {
  const dayGan = chart.day.gan;
  const evidences: string[] = [];

  // 1. 定子星十神：女命食神（主）/伤官（次）；男命正官（主）/七杀（次）
  const TIANGAN = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];
  const isFemale = sex === "女" || sex === "female";
  const primary = isFemale ? "食神" : "正官";
  const secondary = isFemale ? "伤官" : "七杀";

  const starGans: string[] = [];
  for (const g of TIANGAN) {
    const sg = getTenGod(dayGan, g);
    if (sg === primary || sg === secondary) starGans.push(g);
  }
  const primaryGans = starGans.filter(g => getTenGod(dayGan, g) === primary);

  // 2. 透干扫描
  const touGan: string[] = [];
  const pillars = [chart.year, chart.month, chart.day, chart.hour];
  pillars.forEach((p, i) => {
    if (p && starGans.includes(p.gan)) touGan.push(`${POSITIONS_GAN[i]}${p.gan}`);
  });

  // 3. 通根扫描（子星五行在地支藏干中）
  const starElements = new Set(starGans.map(g => GAN_TO_ELEMENT[g]));
  const roots: ShishenDediResult["roots"] = [];
  pillars.forEach((p, i) => {
    if (!p) return;
    const hidden = ZHI_CANG_GAN[p.zhi] || [];
    for (const h of hidden) {
      if (starElements.has(GAN_TO_ELEMENT[h])) {
        roots.push({ zhi: p.zhi, gan: h, position: POSITIONS_ZHI[i], isMonth: i === 1 });
      }
    }
  });
  const rootInMonth = roots.some(r => r.isMonth);
  const primaryTou = touGan.filter(t => primaryGans.some(g => t.includes(g)));

  // 4. 分档
  let level: DediLevel;
  if (primaryTou.length > 0 && roots.length > 0) {
    level = "dedi";
  } else if (roots.length > 0) {
    level = "youqi";
  } else if (touGan.length > 0) {
    level = "youqi"; // 透而无根：有气失地
  } else {
    level = "shidi";
  }

  // 5. 逢枭印夺食（女命食神为主子星时，偏印透干）
  let xiaoDuoShi = false;
  if (isFemale) {
    for (const p of [chart.year, chart.month, chart.day, chart.hour]) {
      if (p && getTenGod(dayGan, p.gan) === "偏印") {
        xiaoDuoShi = true;
      }
    }
    if (xiaoDuoShi && level === "dedi") level = "youqi";
    else if (xiaoDuoShi && level === "youqi") level = "shidi";
  }

  // 6. 证据链
  evidences.push(`子星取法：${isFemale ? "女命以食神为子、伤官为女（《三命通会·论子息》）" : "男命以官杀为子（《三命通会》同章）"}，主星【${primary}】次星【${secondary}】。`);
  if (touGan.length > 0) {
    evidences.push(`子星透干：${touGan.join("、")}（${primaryTou.length > 0 ? `主星【${primary}】透出` : `仅次星透出`}）。`);
  } else {
    evidences.push("子星不透干。");
  }
  if (roots.length > 0) {
    evidences.push(`子星通根：${roots.map(r => `${r.position}${r.zhi}（藏${r.gan}）`).join("、")}${rootInMonth ? "；月令得根，得地最旺（月令为提纲）" : ""}。`);
  } else {
    evidences.push("子星四柱无根，虚浮失地。");
  }
  if (isFemale && xiaoDuoShi) {
    evidences.push("偏印透干，枭神夺食（《子平真诠·论食神》忌），子星降档。");
  }
  evidences.push(`食神得地判定：${level === "dedi" ? "得地" : level === "youqi" ? "有气" : "失地"}（${level}）。`);

  const starShishen = primaryTou.length > 0 ? primary : (roots.length > 0 ? primary : secondary);
  return { level, starShishen, starGans, touGan, roots, rootInMonth, xiaoDuoShi, evidences };
}
