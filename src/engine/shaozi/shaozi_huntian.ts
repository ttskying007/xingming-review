/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 邵子混天四推（第一期：财运/职业）
 *
 * 复用大定数引擎已验证的混天图实现（huntianfu.ts + huntian_tables.ts，
 * 移植自交付包 HUNTIAN.js + HUNTIAN_CALC.js，经《陳搏神數祕旨》书例端到端验证）。
 * 详解 0.2 概念红线：混天四推的输入源只能是邵子/铁板体系产出的后天命卦，
 * 故本模块仅接收邵子后天命卦（上/下卦八卦名 + 人命数），不直接取八字。
 *
 * 算法依据《三神数全套重构详解.md》3.10 与例B 端到端数字链：
 *   用神爻（财运=妻财爻 / 职业=官鬼爻，高位优先；本卦不备取本宫首卦伏神）
 *   → sum = 人命数 + TX_GAN[爻干] + TX_ZHI[爻支]
 *   → 商 = floor(sum/81)、余 = sum%81（余0取81、商-1）
 *   → 动爻 = 商%9（0→9）→ 混天729格归藏卦
 *   → 卦位（财运位/职业位）→ 卦数（先天数公式：下卦×100+上卦）+ 声音气数 → 条文号
 *
 * 例B 黄金向量：归妹（上震下兑，兑宫金）→ 财运 8268 / 职业 5388。
 */

import {
  htDeduce,
  htFindFushen,
  htFindRel,
  htShouMing,
  htLiuNian,
  type HtDeduceResult,
  type HtYao,
} from "../dading/huntianfu.ts";
import { HT_GONG_WX, HT_WX_KE } from "../dading/huntian_tables.ts";

/** 64卦 → 京房八宫映射（"上卦|下卦" → 宫名），按八宫卦序：本宫/一世/二世/三世/四世/五世/游魂/归魂 */
const UD_TO_GONG: Record<string, string> = {
  // 乾宫（金）：乾、姤、遁、否、观、剥、晋、大有
  "乾|乾": "乾", "乾|巽": "乾", "乾|艮": "乾", "乾|坤": "乾",
  "巽|坤": "乾", "艮|坤": "乾", "离|坤": "乾", "离|乾": "乾",
  // 坎宫（水）：坎、节、屯、既济、革、丰、明夷、师
  "坎|坎": "坎", "坎|兑": "坎", "坎|震": "坎", "坎|离": "坎",
  "兑|离": "坎", "震|离": "坎", "坤|离": "坎", "坤|坎": "坎",
  // 艮宫（土）：艮、贲、大畜、损、睽、履、中孚、渐
  "艮|艮": "艮", "艮|离": "艮", "艮|乾": "艮", "艮|兑": "艮",
  "离|兑": "艮", "乾|兑": "艮", "巽|兑": "艮", "巽|艮": "艮",
  // 震宫（木）：震、豫、解、恒、升、井、大过、随
  "震|震": "震", "震|坤": "震", "震|坎": "震", "震|巽": "震",
  "坤|巽": "震", "坎|巽": "震", "兑|巽": "震", "兑|震": "震",
  // 巽宫（木）：巽、小畜、家人、益、无妄、噬嗑、颐、蛊
  "巽|巽": "巽", "巽|乾": "巽", "巽|离": "巽", "巽|震": "巽",
  "乾|震": "巽", "离|震": "巽", "艮|震": "巽", "艮|巽": "巽",
  // 离宫（火）：离、旅、鼎、未济、蒙、涣、讼、同人
  "离|离": "离", "离|艮": "离", "离|巽": "离", "离|坎": "离",
  "艮|坎": "离", "巽|坎": "离", "乾|坎": "离", "乾|离": "离",
  // 坤宫（土）：坤、复、临、泰、大壮、夬、需、比
  "坤|坤": "坤", "坤|震": "坤", "坤|兑": "坤", "坤|乾": "坤",
  "震|乾": "坤", "兑|乾": "坤", "坎|乾": "坤", "坎|坤": "坤",
  // 兑宫（金）：兑、困、萃、咸、蹇、谦、小过、归妹
  "兑|兑": "兑", "兑|坎": "兑", "兑|坤": "兑", "兑|艮": "兑",
  "坎|艮": "兑", "坤|艮": "兑", "震|艮": "兑", "震|兑": "兑",
};

export interface ShaoziHuntianInput {
  /** 邵子后天命卦上卦（八卦名） */
  upper: string;
  /** 邵子后天命卦下卦（八卦名） */
  lower: string;
  /** 人命数（例B：9544） */
  renMingShu: number;
  /** 寿元推演输入（大运条文序数 + 岁数起点，供 htShouMing） */
  shouInput?: {
    /** 命卦世爻干支（六爻取世位） */
    shiGz: string;
    /** 世爻阳/阴（true=阳爻） */
    isYang: boolean;
    /** 第一大运条文序数 */
    dayun1: number;
    /** 第二大运条文序数 */
    dayun2: number;
    /** 岁数对起点（奇数岁起点） */
    agePairStart: number;
  };
}

export interface ShaoziHuntianResult {
  /** 京房宫名（如 兑） */
  gong: string;
  /** 宫五行（如 金） */
  gongWx: string;
  /** 妻财爻（本卦高位优先；本卦不备为伏神；仍无则缺省） */
  caiYao?: HtYao;
  /** 官鬼爻（同上） */
  guiYao?: HtYao;
  /** 财运条文推演（例B：tiaowen=8268） */
  cai?: HtDeduceResult;
  /** 职业条文推演（例B：tiaowen=5388） */
  zhi?: HtDeduceResult;
  /** 寿元推演（htShouMing：÷36 整除→寿年；供二期/面板展示） */
  shouMing?: import('../dading/huntianfu').HtShouMingResult;
  /** 补充说明（伏神来源/宫位缺失等） */
  note?: string;
}

/** 取用神爻：本卦六亲爻高位优先；本卦不备时取本宫首卦同位伏神 */
function pickRelYao(
  upper: string, lower: string, gong: string, gongWx: string, rel: "妻财" | "官鬼",
): { yao: HtYao | null; note?: string } {
  const found = htFindRel(upper, lower, gongWx, rel);
  if (found.yao) return { yao: found.yao };
  const fushen = htFindFushen(upper, lower, gong, gongWx, rel);
  if (fushen) return { yao: fushen, note: `${rel === "妻财" ? "妻财" : "官鬼"}爻本卦不备，取本宫首卦（${gong}）同位伏神 ${fushen.gz}` };
  return { yao: null, note: `${rel === "妻财" ? "妻财" : "官鬼"}爻缺（本卦与伏神均无）` };
}

/**
 * 邵子混天四推（财运/职业两维）。
 * 输入为邵子后天命卦（上/下卦八卦名）+ 人命数，输出混天条文号（卦数+气数）。
 */
export function shaoziHuntian(input: ShaoziHuntianInput): ShaoziHuntianResult {
  const { upper, lower, renMingShu } = input;
  const gong = UD_TO_GONG[`${upper}|${lower}`] ?? upper;
  const gongWx = (HT_GONG_WX as Record<string, string>)[gong] ?? "";
  const out: ShaoziHuntianResult = { gong, gongWx };

  if (!gongWx) {
    out.note = `后天命卦 ${upper}${lower} 无法定位京房宫（上/下卦须为八卦名）`;
    return out;
  }

  const notes: string[] = [];

  // 财运：妻财爻（我克者）
  const caiPick = pickRelYao(upper, lower, gong, gongWx, "妻财");
  if (caiPick.note) notes.push(caiPick.note);
  if (caiPick.yao) {
    out.caiYao = caiPick.yao;
    out.cai = htDeduce("cai", { gan: caiPick.yao.gan, zhi: caiPick.yao.zhi, wx: caiPick.yao.wx }, renMingShu);
  }

  // 职业：官鬼爻（克我者）
  const guiPick = pickRelYao(upper, lower, gong, gongWx, "官鬼");
  if (guiPick.note) notes.push(guiPick.note);
  if (guiPick.yao) {
    out.guiYao = guiPick.yao;
    out.zhi = htDeduce("zhi", { gan: guiPick.yao.gan, zhi: guiPick.yao.zhi, triPos: guiPick.yao.triPos }, renMingShu);
  }

  // 寿元（二期数据补齐）：htShouMing ÷36 整除→寿年；供面板展示
  if (input.shouInput) {
    const { shiGz, isYang, dayun1, dayun2, agePairStart } = input.shouInput;
    out.shouMing = htShouMing(shiGz, isYang, dayun1, dayun2, agePairStart);
    if (out.shouMing?.err) notes.push(`寿元推演：${out.shouMing.err}`);
  }

  if (notes.length) out.note = notes.join("；");
  return out;
}

/**
 * 流年灾祸预警（单段辅助）：htLiuNian 36 秘数=死（si=true）→ 灾祸预警。
 * 诚实化修正（B146）：交付包原文对非死位岁段无吉凶分级——旧实现按卦名
 * （坎震艮巽坤=凶/乾离兑=吉）臆造分级，已按红线清除；现在仅 si=死位一档。
 */
export function shaoziLiunianZaiHuo(
  gz: string,
  isYang: boolean,
  dayun1: number,
  dayun2: number,
  ageStart: number,
): {
  tiaowen?: number | null;
  gua?: string | null;
  isDeath: boolean;
  level: '大凶' | '平';
  note: string;
} {
  const res = htLiuNian(gz, isYang, dayun1, dayun2, ageStart);
  if (res.err) return { isDeath: false, level: '平', note: res.err };
  if (res.si) {
    return { tiaowen: res.tiaowen, gua: res.gua, isDeath: true, level: '大凶', note: `流年卦${res.gua}（36 秘数=死位），灾祸预警，宜化解避让` };
  }
  return { tiaowen: res.tiaowen, gua: res.gua, isDeath: false, level: '平', note: `流年卦${res.gua ?? '—'}（非死位；交付包原文无分级，不臆造吉凶）` };
}

/** 供外部校验/面板展示：卦 → 京房宫五行 */
export function shaoziGongWx(upper: string, lower: string): { gong: string; gongWx: string } {
  const gong = UD_TO_GONG[`${upper}|${lower}`] ?? upper;
  return { gong, gongWx: (HT_GONG_WX as Record<string, string>)[gong] ?? "" };
}

/** 五行相克表（我克），与 huntian_tables 对齐，供六亲文案复用 */
export { HT_WX_KE as SHAOZI_WX_KE };
