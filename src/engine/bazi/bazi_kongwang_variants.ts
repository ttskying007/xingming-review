/**
 * B1761 空亡变体条目：《三命通会》卷三 L668-682 空亡节细分
 * （旬空主干已由 bazi_kongwang.ts 覆盖，本模块补四条细分）
 *
 * ① 四大空亡（L669）：甲子/甲午旬（旬内无水）生人见水、甲寅/甲申旬（旬内无金）
 *    生人见金为正犯（纳音五行）；当生不犯而行运至水金亦犯（大运域登记不实装）。
 *    「蹇滞夭折」寿元断语不输出（红线），仅注格名防象。
 * ② 五鬼空亡（洞微经 L670）：甲己见己午/乙庚见寅卯/丙辛见子丑/丁壬见戌亥/
 *    戊癸见申酉，限至主贫 → 财域防象。
 * ③ 克害空亡（L671）：甲乙见午/丙丁见申/戊己见巳/庚辛见寅/壬癸见酉丑，
 *    主克害妻子 → 六亲域判定实装、断语中性化（仅注格名防象）。
 * ④ 破祖空亡（L672）：戊己见戌/庚辛见子/壬癸见寅，主破祖业；
 *    「甲乙丙丁同上」歧义 → 甲乙/丙丁按克害表推演（午/申）并注记歧义。
 *
 * 诚实登记：行运犯四大空亡（大运域）；「百事皆忌」吉凶总纲句（评分域）。
 */

import { getGanzhiEmpty } from "./bazi_engine.ts";
import { getNayin, getNayinElement } from "./bazi_nayin.ts";

const GAN_GROUP: Readonly<Record<string, string>> = {
  甲: "甲己", 己: "甲己", 乙: "乙庚", 庚: "乙庚",
  丙: "丙辛", 辛: "丙辛", 丁: "丁壬", 壬: "丁壬",
  戊: "戊癸", 癸: "戊癸",
};

// 五行阴阳组（克害/破祖空亡按此分组，原文：甲乙/丙丁/戊己/庚辛/壬癸）
const WX_GROUP: Readonly<Record<string, string>> = {
  甲: "甲乙", 乙: "甲乙", 丙: "丙丁", 丁: "丙丁",
  戊: "戊己", 己: "戊己", 庚: "庚辛", 辛: "庚辛",
  壬: "壬癸", 癸: "壬癸",
};

// 五鬼空亡：干组 → 空亡支
const WUGUI_KW: Readonly<Record<string, string[]>> = {
  "甲己": ["午"], "乙庚": ["寅", "卯"], "丙辛": ["子", "丑"],
  "丁壬": ["戌", "亥"], "戊癸": ["申", "酉"],
};

// 克害空亡：干组 → 空亡支
const KEHAI_KW: Readonly<Record<string, string[]>> = {
  "甲乙": ["午"], "丙丁": ["申"], "戊己": ["巳"],
  "庚辛": ["寅"], "壬癸": ["酉", "丑"],
};

// 破祖空亡：干组 → 空亡支（甲乙/丙丁原文「同上」歧义，按克害表推演）
const POZU_KW: Readonly<Record<string, string[]>> = {
  "甲乙": ["午"], "丙丁": ["申"], "戊己": ["戌"],
  "庚辛": ["子"], "壬癸": ["寅"],
};

export interface KongwangVariantsResult {
  sida: boolean;
  wugui: boolean;
  kehai: boolean;
  pozu: boolean;
  detail: string;
}

export function assessKongwangVariants(
  dayGan: string,
  dayZhi: string,
  yearGan: string,
  pillars: Array<{ gan: string; zhi: string }>,
): KongwangVariantsResult {
  const r: KongwangVariantsResult = {
    sida: false, wugui: false, kehai: false, pozu: false, detail: "",
  };
  if (pillars.length < 4) return r;
  const notes: string[] = [];
  const xunKw = getGanzhiEmpty(dayGan, dayZhi); // 旬空支定旬归属
  const kwKey = xunKw.join("");
  // ① 四大空亡：甲子旬空戌亥/甲午旬空辰巳→缺水；甲寅旬空子丑/甲申旬空午未→缺金
  const missingWx = kwKey === "戌亥" || kwKey === "辰巳" ? "水"
    : kwKey === "子丑" || kwKey === "午未" ? "金" : "";
  if (missingWx) {
    const hit = pillars.some(p => getNayinElement(getNayin(`${p.gan}${p.zhi}`)) === missingWx);
    if (hit) {
      r.sida = true;
      notes.push(`四大空亡（${missingWx === "水" ? "甲子甲午" : "甲寅甲申"}旬缺${missingWx}，柱见${missingWx}纳音正犯，防象注记，《三命通会》L669）`);
    }
  }
  // ② 五鬼空亡（年干组 + 各柱支）
  const wgGroup = GAN_GROUP[yearGan] ?? "";
  const wgZhis = WUGUI_KW[wgGroup];
  if (wgZhis && pillars.some(p => wgZhis.includes(p.zhi))) {
    r.wugui = true;
    notes.push(`五鬼空亡（${wgGroup}命见${wgZhis.join("/")}，限至防贫，《三命通会》L670）`);
  }
  // ③ 克害空亡（按年干五行阴阳组）
  const khGroup = WX_GROUP[yearGan] ?? "";
  const khZhis = KEHAI_KW[khGroup];
  if (khZhis && pillars.some(p => khZhis.includes(p.zhi))) {
    r.kehai = true;
    notes.push(`克害空亡（${khGroup}命见${khZhis.join("/")}，六亲防象注记，《三命通会》L671）`);
  }
  // ④ 破祖空亡
  const pzZhis = POZU_KW[khGroup];
  if (pzZhis && pillars.some(p => pzZhis.includes(p.zhi))) {
    r.pozu = true;
    notes.push(`破祖空亡（${khGroup}命见${pzZhis.join("/")}，祖业防象注记；《三命通会》L672 甲乙丙丁同上句歧义按克害表推演）`);
  }
  r.detail = notes.join("；");
  return r;
}
