/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 铁板神数 · 六亲推演精细化模块 (Refined Kinship Inference)
 *
 * 功能：
 *   1. 从八字四柱精确推断六亲属相（父/母/配偶/子女/兄弟）
 *   2. 四柱宫位交叉验证（年柱=父母宫、月柱=兄弟宫、日柱=配偶宫、时柱=子女宫）
 *   3. 刻分细化（初刻/正刻/末刻，每刻32分，共96刻×3=288分辨率）
 *   4. 六亲多维论断（性格、职业、健康、寿元、缘分深浅）
 *   5. 六亲条文智能匹配与排序
 *
 * 算法原理：
 *   - 年干为父、年支为母（《铁版神数·卷一》）
 *   - 日支为配偶宫、时柱为子女宫
 *   - 月柱管兄弟姊妹
 *   - 天干化合、地支刑冲合害影响六亲缘分
 *   - 五行旺衰决定六亲属相特征
 */

import type { BaziChart } from "../bazi/bazi_engine.ts";
import {
  getTiebanClauseMap,
  getAllTiebanClauses,
  type TiebanClause,
  type TiebanDomain,
} from "./tieban_clause_index.ts";

// ════════════════════════════════════════════════════════════
//  常量与映射表
// ════════════════════════════════════════════════════════════

/** 十二生肖 */
const ZODIACS = ["鼠", "牛", "虎", "兔", "龙", "蛇", "马", "羊", "猴", "鸡", "狗", "猪"];

/** 地支对应生肖 */
const DIZHI_TO_ZODIAC: Record<string, string> = {
  子: "鼠", 丑: "牛", 寅: "虎", 卯: "兔", 辰: "龙", 巳: "蛇",
  午: "马", 未: "羊", 申: "猴", 酉: "鸡", 戌: "狗", 亥: "猪",
};

/** 地支序号 (0-11) */
const DIZHI_INDEX: Record<string, number> = {
  子: 0, 丑: 1, 寅: 2, 卯: 3, 辰: 4, 巳: 5,
  午: 6, 未: 7, 申: 8, 酉: 9, 戌: 10, 亥: 11,
};

/** 天干五行 */
const TIANGAN_WUXING: Record<string, string> = {
  甲: "木", 乙: "木", 丙: "火", 丁: "火", 戊: "土",
  己: "土", 庚: "金", 辛: "金", 壬: "水", 癸: "水",
};

/** 地支五行 */
const DIZHI_WUXING: Record<string, string> = {
  子: "水", 丑: "土", 寅: "木", 卯: "木", 辰: "土", 巳: "火",
  午: "火", 未: "土", 申: "金", 酉: "金", 戌: "土", 亥: "水",
};

/** 天干阴阳 */
const TIANGAN_YINYANG: Record<string, string> = {
  甲: "阳", 乙: "阴", 丙: "阳", 丁: "阴", 戊: "阳",
  己: "阴", 庚: "阳", 辛: "阴", 壬: "阳", 癸: "阴",
};

/** 五行生克关系 */
const WUXING_SHENG: Record<string, string> = { 木: "火", 火: "土", 土: "金", 金: "水", 水: "木" };
const WUXING_KE: Record<string, string> = { 木: "土", 土: "水", 水: "火", 火: "金", 金: "木" };

/** 地支六合 */
const LIUHE: Record<string, string> = {
  子: "丑", 丑: "子", 寅: "亥", 卯: "戌", 辰: "酉", 巳: "申",
  午: "未", 未: "午", 申: "巳", 酉: "辰", 戌: "卯", 亥: "寅",
};

/** 地支六冲 */
const LIUCHONG: Record<string, string> = {
  子: "午", 丑: "未", 寅: "申", 卯: "酉", 辰: "戌", 巳: "亥",
  午: "子", 未: "丑", 申: "寅", 酉: "卯", 戌: "辰", 亥: "巳",
};

/** 地支三合局 (三合会局) */
const SANHE: Record<string, string> = {
  申: "水", 子: "水", 辰: "水",
  寅: "火", 午: "火", 戌: "火",
  巳: "金", 酉: "金", 丑: "金",
  亥: "木", 卯: "木", 未: "木",
};

/**
 * 太玄数（太玄甲子数口诀）：
 * "甲己子午九，乙庚丑未八，丙辛寅申七，丁壬卯酉六，戊癸辰戌五，巳亥单四数"
 */
const TIANGAN_TAIXUAN: Record<string, number> = {
  甲: 9, 己: 9, 乙: 8, 庚: 8, 丙: 7, 辛: 7, 丁: 6, 壬: 6, 戊: 5, 癸: 5,
};
const DIZHI_TAIXUAN: Record<string, number> = {
  子: 9, 午: 9, 丑: 8, 未: 8, 寅: 7, 申: 7, 卯: 6, 酉: 6, 辰: 5, 戌: 5, 巳: 4, 亥: 4,
};

// ════════════════════════════════════════════════════════════
//  类型定义
// ════════════════════════════════════════════════════════════

/** 六亲属相推断结果 */
export interface KinZodiacInference {
  /** 最可能的属相（按置信度排序） */
  ranked: Array<{ zodiac: string; confidence: number; reason: string }>;
  /** 排除的属相 */
  excluded: string[];
}

/** 六亲多维论断 */
export interface KinProfile {
  /** 六亲类别 */
  relation: "father" | "mother" | "spouse" | "children" | "sibling";
  /** 推断属相 */
  zodiac: KinZodiacInference;
  /** 性格特征 */
  personality: string[];
  /** 职业倾向 */
  career: string[];
  /** 健康状况 */
  health: string[];
  /** 寿元推断 */
  longevity: string;
  /** 与命主缘分 */
  affinity: string;
  /** 六亲特殊标记（如养父母、继母、过继等） */
  specialFlags: string[];
  /** 匹配到的条文 */
  matchedClauses: TiebanClause[];
}

/** 刻分细化结果 */
export interface KeFenDetail {
  /** 大刻数 (0-95) */
  keNumber: number;
  /** 刻内分 (初刻/正刻/末刻) */
  subKe: "初刻" | "正刻" | "末刻";
  /** 精确分数 (0-287) */
  preciseScore: number;
  /** 验证说明 */
  verification: string;
}

/** 六亲综合推演结果 */
export interface KinshipAnalysis {
  father: KinProfile;
  mother: KinProfile;
  spouse: KinProfile;
  children: KinProfile;
  sibling: KinProfile;
  /** 刻分细化 */
  keFen: KeFenDetail;
  /** 六亲综合评分 (0-100) */
  overallScore: number;
  /** 推演说明 */
  notes: string[];
}

// ════════════════════════════════════════════════════════════
//  核心推断函数
// ════════════════════════════════════════════════════════════

function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

/**
 * 推断六亲属相
 * 算法：基于宫位地支、五行生克、太玄数综合推算
 *
 * @param palaceZhi 对应宫位的地支
 * @param relatedGan 相关天干（如年干推断父亲）
 * @param allZhis 四柱所有地支（用于排除冲突）
 * @param relation 六亲关系
 */
function inferZodiac(
  palaceZhi: string,
  relatedGan: string,
  allZhis: string[],
  relation: string,
): KinZodiacInference {
  const scores: Record<string, number> = {};
  const reasons: Record<string, string[]> = {};
  const excluded: string[] = [];

  for (const z of ZODIACS) {
    scores[z] = 0;
    reasons[z] = [];
  }

  // B3984：宫殿索引缺表 ⇒ 报错（旧写法兜 0=子宫：下面所有“同宫/冲合”判定都基于错位宫）
  const palaceIdx = DIZHI_INDEX[palaceZhi];
  if (palaceIdx === undefined) {
    throw new Error(`铁板六亲宫殿定位失败：地支「${String(palaceZhi)}」不在十二支表内`);
  }
  // B3949：查不到五行 ⇒ **空串**（旧写法 `?? "土"` 会让未知干支按"土"参与下面的生克加减分：
  // +10 生我 / +8 我生 / −15 克我，直接把六亲候选排序改掉）
  const palaceWuxing = DIZHI_WUXING[palaceZhi] ?? "";
  const ganWuxing = TIANGAN_WUXING[relatedGan] ?? "";

  // 规则1：宫位地支对应生肖为基础分
  // 权重25分：宫位地支与生肖的直接对应是六亲推断的基础锚点，
  // 但不宜权重过高以避免单一因素主导，故由30降至25
  const baseZodiac = DIZHI_TO_ZODIAC[palaceZhi];
  if (baseZodiac) {
    scores[baseZodiac] += 25;
    reasons[baseZodiac].push(`${relation}宫${palaceZhi}对应${baseZodiac}`);
  }

  // 规则2：六合生肖加分
  // 权重20分：六合（子丑合、寅亥合等）代表阴阳相吸的和谐关系，
  // 在六亲推断中，合局表示缘分深厚，权重仅次于宫位基础分
  const heZhi = LIUHE[palaceZhi];
  if (heZhi) {
    const heZodiac = DIZHI_TO_ZODIAC[heZhi];
    if (heZodiac) {
      scores[heZodiac] += 20;
      reasons[heZodiac].push(`${palaceZhi}${heZhi}合，${heZodiac}加分`);
    }
  }

  // 规则3：三合局生肖加分
  // 权重15分：三合（申子辰水局、寅午戌火局等）为三方会聚之力，
  // 力量弱于六合的直接亲和，故权重15分，与六冲扣分(-20)形成对称梯度
  const sanheWuxing = SANHE[palaceZhi];
  if (sanheWuxing) {
    for (const [zhi, wx] of Object.entries(SANHE)) {
      if (wx === sanheWuxing && zhi !== palaceZhi) {
        const z = DIZHI_TO_ZODIAC[zhi];
        if (z) {
          scores[z] += 15;
          reasons[z].push(`${palaceZhi}三合${sanheWuxing}局，${z}加分`);
        }
      }
    }
  }

  // 规则4：六冲生肖扣分/排除
  // 权重-20分：六冲（子午冲、丑未冲等）代表对立排斥，
  // 与三合+15分形成正负对称梯度，避免过度惩罚导致单因素排除
  const chongZhi = LIUCHONG[palaceZhi];
  if (chongZhi) {
    const chongZodiac = DIZHI_TO_ZODIAC[chongZhi];
    if (chongZodiac) {
      scores[chongZodiac] -= 20;
      reasons[chongZodiac].push(`${palaceZhi}${chongZhi}冲，${chongZodiac}扣分`);
      // 如果四柱中也出现冲，则排除
      if (allZhis.includes(chongZhi)) {
        excluded.push(chongZodiac);
      }
    }
  }

  // 规则5：五行相生加分
  // 生我者+10分（印星之力，如木生火则火旺）：
  //   五行相生为正向滋养，权重10分属中等辅助因素
  // 我生者+8分（食伤泄秀，如火生土则土得气）：
  //   泄秀为间接有利，力量弱于直接相生，故8分略低于10分
  // 克我者-15分（官杀克制，如金克木则木受制）：
  //   相克为负面压制，扣分幅度与三合加分对称
  // B3949：五行未解析 ⇒ 整段生克规则**不执行**（而不是按"土"算一遍）
  if (!ganWuxing) {
    reasons[ZODIACS[0]].push("天干五行未解析，五行生克规则本轮不参与评分");
  }
  for (const [zhi, zodiac] of Object.entries(DIZHI_TO_ZODIAC)) {
    if (!ganWuxing) break;
    const zWuxing = DIZHI_WUXING[zhi];
    if (!zWuxing) continue;
    if (WUXING_SHENG[zWuxing] === ganWuxing) {
      scores[zodiac] += 10;
      reasons[zodiac].push(`${zodiac}(${zWuxing})生${ganWuxing}，相生加分`);
    }
    if (WUXING_SHENG[ganWuxing] === zWuxing) {
      scores[zodiac] += 8;
      reasons[zodiac].push(`${ganWuxing}生${zodiac}(${zWuxing})，泄秀加分`);
    }
    if (WUXING_KE[zWuxing] === ganWuxing) {
      scores[zodiac] -= 15;
      reasons[zodiac].push(`${zodiac}(${zWuxing})克${ganWuxing}，相克扣分`);
    }
  }

  // 规则6：太玄数配卦加分
  // 权重15分（由12提升至15）：太玄数是铁板神数的核心推演基础，
  // 天干地支各赋太玄数（甲己子午九口诀），合数配卦直接关联条文系统，
  // 作为铁板独有算法，权重应高于一般五行生克因素
  const ganTx = TIANGAN_TAIXUAN[relatedGan] ?? 0;
  const zhiTx = DIZHI_TAIXUAN[palaceZhi] ?? 0;
  const txSum = ganTx + zhiTx;
  const txZodiacIdx = mod(txSum, 12);
  const txZodiac = ZODIACS[txZodiacIdx];
  scores[txZodiac] += 15;
  reasons[txZodiac].push(`太玄数${txSum}配${txZodiac}`);

  // 排序输出
  const ranked = Object.entries(scores)
    .filter(([z]) => !excluded.includes(z))
    .sort(([, a], [, b]) => b - a)
    .map(([zodiac, score]) => ({
      zodiac,
      confidence: Math.min(1.0, Math.max(0.05, score / 100)),
      reason: reasons[zodiac].join("；") || "综合推断",
    }));

  return { ranked: ranked.slice(0, 6), excluded };
}

/**
 * 推断六亲性格特征
 */
function inferPersonality(relation: string, gan: string, zhi: string): string[] {
  // B3949：五行/阴阳查不到 ⇒ 空串（下方"基于五行推断性格"整段跳过，不再按土/阳硬套）
  const ganWuxing = TIANGAN_WUXING[gan] ?? "";
  const zhiWuxing = DIZHI_WUXING[zhi] ?? "";
  const yinyang = TIANGAN_YINYANG[gan] ?? "";
  const traits: string[] = [];

  // 基于天干五行推断性格
  const ganTraits: Record<string, string[]> = {
    木: ["仁慈宽厚", "正直坦荡"],
    火: ["热情豪迈", "明理通达"],
    土: ["诚信敦厚", "稳重踏实"],
    金: ["刚毅果决", "义气分明"],
    水: ["智慧机敏", "善变通达"],
  };

  // 基于地支五行推断内在性格
  const zhiTraits: Record<string, string[]> = {
    水: ["内心深沉", "善于谋略"],
    火: ["内心热烈", "行动力强"],
    木: ["心地善良", "进取向上"],
    金: ["内心坚毅", "原则分明"],
    土: ["内心忠厚", "包容大度"],
  };

  // B3949：五行/阴阳未解析 ⇒ 不产出"性格"断言（旧写法会退回「品性端正/性格平和」，读起来像结论）
  if (!ganWuxing || !zhiWuxing || (yinyang !== "阳" && yinyang !== "阴")) {
    traits.push("五行或阴阳未解析，本条不作性格推断");
    return traits;
  }
  const gt = ganTraits[ganWuxing] ?? ["品性端正"];
  const zt = zhiTraits[zhiWuxing] ?? ["性格平和"];

  traits.push(yinyang === "阳" ? `${gt[0]}（阳${ganWuxing}）` : `${gt[1]}（阴${ganWuxing}）`);
  traits.push(zt[0]);

  // 根据关系添加特定描述
  if (relation === "father") {
    if (ganWuxing === "金" || ganWuxing === "火") traits.push("威严有度");
    else traits.push("慈祥和蔼");
  } else if (relation === "mother") {
    if (ganWuxing === "水" || ganWuxing === "木") traits.push("温柔贤惠");
    else traits.push("持家有方");
  } else if (relation === "spouse") {
    traits.push(zhiWuxing === "火" ? "感情热烈" : "感情内敛");
  }

  return traits;
}

/**
 * 推断六亲职业倾向
 */
function inferCareer(gan: string, zhi: string): string[] {
  // B3949b：五行未解析 ⇒ 不产出职业倾向（旧写法按"土"给「建筑工程/房地产/农业畜牧」）
  const ganWuxing = TIANGAN_WUXING[gan] ?? "";
  const zhiWuxing = DIZHI_WUXING[zhi] ?? "";
  if (!ganWuxing || !zhiWuxing) return ["职业倾向未判定（五行未解析）"];
  const careers: string[] = [];

  const wuxingCareer: Record<string, string[]> = {
    木: ["教育文化", "医药卫生", "园林农林"],
    火: ["科技电子", "文化传媒", "餐饮烹饪"],
    土: ["建筑工程", "房地产", "农业畜牧"],
    金: ["金融财会", "军警司法", "五金机械"],
    水: ["贸易物流", "旅游航运", "水利环保"],
  };

  const gc = wuxingCareer[ganWuxing] ?? ["综合行业"];
  const zc = wuxingCareer[zhiWuxing] ?? ["综合行业"];

  careers.push(gc[0]);
  if (gc[1]) careers.push(gc[1]);
  if (zc[0] !== gc[0]) careers.push(zc[0]);

  return careers;
}

/**
 * 推断六亲健康状况
 */
function inferHealth(gan: string, zhi: string): string[] {
  // B3949b：五行未解析 ⇒ **不产出健康断语**（旧写法按"土"给「脾胃不和/消化系统/皮肤问题」——这是最不该编的一类）
  const ganWuxing = TIANGAN_WUXING[gan] ?? "";
  const zhiWuxing = DIZHI_WUXING[zhi] ?? "";
  if (!ganWuxing || !zhiWuxing) return ["健康状况未判定（五行未解析），本条不作疾病推断"];
  const issues: string[] = [];

  const wuxingHealth: Record<string, string[]> = {
    木: ["肝胆疾患", "筋骨酸痛", "眼目之疾"],
    火: ["心血管疾", "小肠不适", "口舌生疮"],
    土: ["脾胃不和", "消化系统", "皮肤问题"],
    金: ["呼吸系统", "肺部疾患", "大肠不适"],
    水: ["肾脏泌尿", "耳疾耳鸣", "骨骼关节"],
  };

  const gh = wuxingHealth[ganWuxing] ?? [];
  const zh = wuxingHealth[zhiWuxing] ?? [];

  if (gh[0]) issues.push(gh[0]);
  if (zh[0] && zh[0] !== gh[0]) issues.push(zh[0]);

  // 五行相克加重
  if (WUXING_KE[ganWuxing] === zhiWuxing) {
    // B3992：健康断语不允许兜泛化（B3949 口径）—— 五行健康映射缺项时只说“相克”，不凭空指一个症状
    issues.push(zh[0]
      ? `${ganWuxing}克${zhiWuxing}，需防${zh[0]}`
      : `${ganWuxing}克${zhiWuxing}（该五行健康映射未收录，不作具体症状推断）`);
  }

  return issues.length > 0 ? issues : ["总体康健"];
}

/**
 * 推断六亲寿元
 */
function inferLongevity(gan: string, zhi: string, relation: string): string {
  // B3949b：五行/阴阳未解析 ⇒ **不给寿元判词**（旧写法按"土/阳"算出 65+3 分 ⇒「寿逾耳顺，安泰有余」）
  const ganWuxing = TIANGAN_WUXING[gan] ?? "";
  const zhiWuxing = DIZHI_WUXING[zhi] ?? "";
  const yinyang = TIANGAN_YINYANG[gan] ?? "";
  if (!ganWuxing || !zhiWuxing || (yinyang !== "阳" && yinyang !== "阴")) {
    return "寿元未判定（五行或阴阳未解析），本条不作寿元判词";
  }

  // 五行旺相加分，阴阳影响寿元描述
  let baseScore = 65;

  // 相生加分
  if (WUXING_SHENG[ganWuxing] === zhiWuxing || WUXING_SHENG[zhiWuxing] === ganWuxing) {
    baseScore += 10;
  }
  // 相克扣分
  if (WUXING_KE[ganWuxing] === zhiWuxing || WUXING_KE[zhiWuxing] === ganWuxing) {
    baseScore -= 8;
  }

  // 阳干支多长寿
  if (yinyang === "阳") baseScore += 3;

  if (baseScore >= 80) return "寿过古稀，晚岁康泰";
  if (baseScore >= 73) return "寿齐花甲，福寿绵长";
  if (baseScore >= 65) return "寿逾耳顺，安泰有余";
  if (baseScore >= 55) return "寿至知命，宜善颐养";
  return "寿关有坎，宜多行善积德";
}

/**
 * 推断六亲缘分深浅
 */
function inferAffinity(relation: string, pillars: {
  yearGan: string; yearZhi: string; monthGan: string; monthZhi: string;
  dayGan: string; dayZhi: string; hourGan: string; hourZhi: string;
}): string {
  let affinityScore = 50;

  if (relation === "father") {
    // 年干为父星，看年干与日干关系
    const fatherWuxing = TIANGAN_WUXING[pillars.yearGan] ?? ""; // B3949b
    const selfWuxing = TIANGAN_WUXING[pillars.dayGan] ?? ""; // B3949b
    if (WUXING_SHENG[fatherWuxing] === selfWuxing) affinityScore += 20; // 父生我
    else if (WUXING_SHENG[selfWuxing] === fatherWuxing) affinityScore += 10; // 我生父
    else if (WUXING_KE[fatherWuxing] === selfWuxing) affinityScore -= 15; // 父克我
    else if (WUXING_KE[selfWuxing] === fatherWuxing) affinityScore -= 10; // 我克父
    // 年支冲日支
    if (LIUCHONG[pillars.yearZhi] === pillars.dayZhi) affinityScore -= 20;
    if (LIUHE[pillars.yearZhi] === pillars.dayZhi) affinityScore += 15;
  } else if (relation === "mother") {
    const motherWuxing = DIZHI_WUXING[pillars.yearZhi] ?? ""; // B3949b
    const selfWuxing = TIANGAN_WUXING[pillars.dayGan] ?? ""; // B3949b
    if (WUXING_SHENG[motherWuxing] === selfWuxing) affinityScore += 20;
    else if (WUXING_KE[motherWuxing] === selfWuxing) affinityScore -= 15;
    if (LIUCHONG[pillars.yearZhi] === pillars.monthZhi) affinityScore -= 10;
  } else if (relation === "spouse") {
    // 日支为配偶宫
    // B3949c：五行缺表 ⇒ **不跑生克加减分**（旧写法按"土"判生/克 ±20/15）；六合六冲仍按地支判（它们不依赖五行表）
    const spouseWuxing = DIZHI_WUXING[pillars.dayZhi] ?? "";
    const selfWuxing = TIANGAN_WUXING[pillars.dayGan] ?? "";
    const spouseWxResolved = !!spouseWuxing && !!selfWuxing;
    if (spouseWxResolved && (WUXING_SHENG[spouseWuxing] === selfWuxing || WUXING_SHENG[selfWuxing] === spouseWuxing)) {
      affinityScore += 20;
    }
    if (spouseWxResolved && (WUXING_KE[spouseWuxing] === selfWuxing || WUXING_KE[selfWuxing] === spouseWuxing)) {
      affinityScore -= 15;
    }
    // 日支逢合加分
    if (LIUHE[pillars.dayZhi] === pillars.yearZhi || LIUHE[pillars.dayZhi] === pillars.monthZhi) {
      affinityScore += 10;
    }
    // 日支逢冲扣分
    if (LIUCHONG[pillars.dayZhi] === pillars.hourZhi) affinityScore -= 15;
  } else if (relation === "children") {
    // B3949c：同上（旧写法按"土"给 +15/+20/−15）
    const childWuxing = DIZHI_WUXING[pillars.hourZhi] ?? "";
    const selfWuxing = TIANGAN_WUXING[pillars.dayGan] ?? "";
    if (childWuxing && selfWuxing) {
      if (WUXING_SHENG[selfWuxing] === childWuxing) affinityScore += 15; // 我生者
      if (WUXING_SHENG[childWuxing] === selfWuxing) affinityScore += 20; // 生我者
      if (WUXING_KE[childWuxing] === selfWuxing) affinityScore -= 15;
    }
  } else if (relation === "sibling") {
    // 月柱管兄弟
    /**
     * B3868：**两侧各自兜底成「土」⇒ 缺数据判「比和 +20」**（B3863–B3867 同类）。
     * 铁板六亲缘分直接进文案（`>=80 → 缘深恩重`），所以缺数据不许算成加分。
     */
    const siblingWuxingRaw = TIANGAN_WUXING[pillars.monthGan];
    const selfWuxingRaw = TIANGAN_WUXING[pillars.dayGan];
    // B3949c：既然下面用 `wxResolved` 守住了全部加减分，这里的值就不该再"兜成土"——
    // 空串让"未解析"在数据上也可见（旧写法 `?? "土"` 与设防并存，读代码的人会以为真的按土算了）
    const siblingWuxing = siblingWuxingRaw ?? "";
    const selfWuxing = selfWuxingRaw ?? "";
    const wxResolved = !!siblingWuxingRaw && !!selfWuxingRaw;
    if (wxResolved && siblingWuxing === selfWuxing) affinityScore += 20; // 比和
    if (wxResolved && WUXING_SHENG[siblingWuxing] === selfWuxing) affinityScore += 10;
    if (wxResolved && WUXING_KE[siblingWuxing] === selfWuxing) affinityScore -= 15;
  }

  affinityScore = Math.min(100, Math.max(0, affinityScore));

  if (affinityScore >= 80) return "缘深恩重，相伴长久";
  if (affinityScore >= 60) return "缘分尚可，时有牵挂";
  if (affinityScore >= 40) return "缘分平淡，聚散随缘";
  if (affinityScore >= 20) return "缘分偏薄，聚少离多";
  return "缘薄情疏，宜早独立";
}

/**
 * 检测六亲特殊标记
 */
function detectSpecialFlags(relation: string, pillars: {
  yearGan: string; yearZhi: string; monthGan: string; monthZhi: string;
  dayGan: string; dayZhi: string; hourGan: string; hourZhi: string;
}): string[] {
  const flags: string[] = [];

  if (relation === "father") {
    // 年干逢克——父缘有损
    // B3949c：五行缺表 ⇒ 不产出"父缘有损或早别"这类**断语**（下方天干五合判定不依赖五行表，仍保留）
    const yearWuxing = TIANGAN_WUXING[pillars.yearGan] ?? "";
    const monthWuxing = TIANGAN_WUXING[pillars.monthGan] ?? "";
    if (yearWuxing && monthWuxing && WUXING_KE[monthWuxing] === yearWuxing) flags.push("月干克年干，父缘有损或早别");
    // 年干逢合
    if (pillars.yearGan === "甲" && pillars.monthGan === "己") flags.push("年甲月己合，父有外遇或二婚");
    if (pillars.yearGan === "己" && pillars.monthGan === "甲") flags.push("年己月甲合，父有外遇或二婚");
    // 年支逢冲
    if (LIUCHONG[pillars.yearZhi] === pillars.dayZhi) flags.push("年日冲，早年离父或与父缘薄");
  } else if (relation === "mother") {
    // 年支逢冲
    if (LIUCHONG[pillars.yearZhi] === pillars.monthZhi) flags.push("年月冲，母体欠佳或早离母");
    // 年支逢刑
    if (pillars.yearZhi === pillars.dayZhi) flags.push("年日同支，与母亲缘深但性格相似易摩擦");
  } else if (relation === "spouse") {
    // 日支逢冲——婚姻不稳
    if (LIUCHONG[pillars.dayZhi] === pillars.monthZhi) flags.push("日月冲，婚姻多波折");
    if (LIUCHONG[pillars.dayZhi] === pillars.hourZhi) flags.push("日时冲，中年婚姻有变");
    // 日支逢合
    if (LIUHE[pillars.dayZhi] === pillars.monthZhi) flags.push("日月合，配偶与兄弟姊妹缘深");
    // 日干支同
    if (pillars.dayGan === pillars.hourGan) flags.push("日时天干同，或有再婚之象");
  } else if (relation === "children") {
    // 时柱逢冲
    if (LIUCHONG[pillars.hourZhi] === pillars.dayZhi) flags.push("时冲日，子女缘薄或晚得");
    if (LIUCHONG[pillars.hourZhi] === pillars.yearZhi) flags.push("时冲年，子女与祖辈缘薄");
    // 时柱空亡（简化判断）
    if (pillars.hourZhi === "戌" || pillars.hourZhi === "亥") flags.push("时落戌亥，子女宫空亡之象");
  } else if (relation === "sibling") {
    // 月柱逢冲
    if (LIUCHONG[pillars.monthZhi] === pillars.yearZhi) flags.push("月年冲，兄弟与薄或早散");
    if (LIUCHONG[pillars.monthZhi] === pillars.dayZhi) flags.push("月日冲，手足不和");
  }

  return flags;
}

// ════════════════════════════════════════════════════════════
//  刻分细化
// ════════════════════════════════════════════════════════════

/**
 * 刻分精细化：将每刻(0-95)细分为初刻/正刻/末刻
 * 初刻 = ke*3 ~ ke*3+0, 正刻 = ke*3+1, 末刻 = ke*3+2
 * 总分 0-287
 */
function refineKeFen(
  keNumber: number,
  pillars: {
    yearGan: string; yearZhi: string; monthGan: string; monthZhi: string;
    dayGan: string; dayZhi: string; hourGan: string; hourZhi: string;
  },
  knownKinship?: { fatherZodiac?: string; motherZodiac?: string; spouseZodiac?: string },
): KeFenDetail {
  let bestSubKe: "初刻" | "正刻" | "末刻" = "正刻";
  let bestScore = keNumber * 3 + 1;
  let bestVerification = "默认正刻";

  // 如果有已知六亲信息，遍历三刻寻找最佳匹配
  if (knownKinship && (knownKinship.fatherZodiac || knownKinship.motherZodiac || knownKinship.spouseZodiac)) {
    let maxMatch = -1;
    const subKeNames: Array<"初刻" | "正刻" | "末刻"> = ["初刻", "正刻", "末刻"];

    for (let s = 0; s < 3; s++) {
      const preciseScore = keNumber * 3 + s;
      let matchCount = 0;

      // 用不同刻分偏移计算六亲条文ID（以四柱太玄数为步长）
      const offset = s * 7; // 每刻偏移7位
      // B3970：太玄数表只覆盖合法干支；缺表 ⇒ 显式报错（旧写法兜 1 会把六亲条文 ID 整体押到“甲/子”那一档）
      const yearGanTx = TIANGAN_TAIXUAN[pillars.yearGan];
      const yearZhiTx = DIZHI_TAIXUAN[pillars.yearZhi];
      const dayZhiTx  = DIZHI_TAIXUAN[pillars.dayZhi];
      if (!yearGanTx || !yearZhiTx || !dayZhiTx) {
        throw new Error(
          `六亲考刻失败：干支不在太玄数表内（年干「${pillars.yearGan}」年支「${pillars.yearZhi}」日支「${pillars.dayZhi}」）`,
        );
      }
      // 父亲：年干太玄数 × 刻数 → father域(1000-1399)
      const fatherId = 1000 + ((yearGanTx * (keNumber + offset) + yearZhiTx) % 400);
      // 母亲：年支太玄数 × 刻数 → mother域(1400-1799)
      const motherId = 1400 + ((yearZhiTx * (keNumber + offset) + yearGanTx) % 400);
      const spouseId = ((keNumber + offset) * dayZhiTx + dayZhiTx) % 400 + 1800;

      const fatherClause = getTiebanClauseMap().get(fatherId);
      const motherClause = getTiebanClauseMap().get(motherId);
      const spouseClause = getTiebanClauseMap().get(spouseId);

      if (knownKinship.fatherZodiac && fatherClause?.clause.includes(knownKinship.fatherZodiac)) matchCount++;
      if (knownKinship.motherZodiac && motherClause?.clause.includes(knownKinship.motherZodiac)) matchCount++;
      if (knownKinship.spouseZodiac && spouseClause?.clause.includes(knownKinship.spouseZodiac)) matchCount++;

      if (matchCount > maxMatch) {
        maxMatch = matchCount;
        bestSubKe = subKeNames[s];
        bestScore = preciseScore;
        bestVerification = matchCount > 0
          ? `${subKeNames[s]}匹配${matchCount}项六亲属相`
          : `${subKeNames[s]}(无精确匹配)`;
      }
    }
  } else {
    // 无已知六亲，按太玄数余数确定刻分
    const txTotal = (TIANGAN_TAIXUAN[pillars.yearGan] ?? 0) + (DIZHI_TAIXUAN[pillars.yearZhi] ?? 0)
      + (TIANGAN_TAIXUAN[pillars.monthGan] ?? 0) + (DIZHI_TAIXUAN[pillars.monthZhi] ?? 0)
      + (TIANGAN_TAIXUAN[pillars.dayGan] ?? 0) + (DIZHI_TAIXUAN[pillars.dayZhi] ?? 0)
      + (TIANGAN_TAIXUAN[pillars.hourGan] ?? 0) + (DIZHI_TAIXUAN[pillars.hourZhi] ?? 0);
    const subIdx = txTotal % 3;
    const subKeNames: Array<"初刻" | "正刻" | "末刻"> = ["初刻", "正刻", "末刻"];
    bestSubKe = subKeNames[subIdx];
    bestScore = keNumber * 3 + subIdx;
    bestVerification = `太玄总数${txTotal}，余${subIdx}定${bestSubKe}`;
  }

  return {
    keNumber,
    subKe: bestSubKe,
    preciseScore: bestScore,
    verification: bestVerification,
  };
}

// ════════════════════════════════════════════════════════════
//  条文智能匹配
// ════════════════════════════════════════════════════════════

/**
 * 根据推断的属相和特征，在条文库中智能匹配最佳条文
 *
 * 属相优先匹配策略：
 *   1. 先搜索含对应属相关键词（keywords字段）或条文文本包含属相的条文
 *   2. 若找到精确属相匹配，优先返回（提高置信度）
 *   3. 若不足，回退到现有近邻搜索补足
 */
function matchClauses(
  domain: TiebanDomain,
  zodiac: string,
  traits: string[],
  keNumber: number,
): TiebanClause[] {
  const allClauses = getAllTiebanClauses().filter(c => c.domain === domain);

  // ── 第一阶段：属相精确匹配 ──
  const zodiacExact: Array<{ clause: TiebanClause; score: number }> = [];
  for (const clause of allClauses) {
    let isZodiacMatch = false;
    // 通过 keywords 字段精确匹配
    if (clause.keywords?.some(k => k === zodiac)) {
      isZodiacMatch = true;
    }
    // 通过条文文本包含属相字匹配
    if (!isZodiacMatch && clause.clause.includes(zodiac)) {
      isZodiacMatch = true;
    }
    if (isZodiacMatch) {
      let score = 50; // 属相精确匹配基础分
      // 特征关键词匹配加分
      for (const trait of traits) {
        if (clause.clause.includes(trait)) score += 10;
      }
      // keywords中包含更多相关词的加分
      if (clause.keywords) {
        for (const kw of traits) {
          if (clause.keywords.some(k => kw.includes(k) || k.includes(kw))) score += 5;
        }
      }
      zodiacExact.push({ clause, score });
    }
  }
  zodiacExact.sort((a, b) => b.score - a.score);

  // ── 第二阶段：近邻搜索补足 ──
  const usedIds = new Set(zodiacExact.map(z => z.clause.id));
  const neighbors: Array<{ clause: TiebanClause; score: number }> = [];

  if (zodiacExact.length < 5) {
    const domainBase = domain === "father" ? 1000 : domain === "mother" ? 1400 :
      domain === "spouse" ? 1800 : domain === "children" ? 2200 : 2600;
    for (const clause of allClauses) {
      if (usedIds.has(clause.id)) continue;
      let score = 0;
      // 属相匹配（文本中包含）
      if (clause.clause.includes(zodiac)) score += 30;
      // 特征关键词匹配
      for (const trait of traits) {
        if (clause.clause.includes(trait)) score += 10;
      }
      // ID接近刻数的加分
      const idOffset = Math.abs(clause.id - (domainBase + keNumber));
      if (idOffset < 10) score += 20;
      else if (idOffset < 50) score += 10;
      if (score > 0) neighbors.push({ clause, score });
    }
    neighbors.sort((a, b) => b.score - a.score);
  }

  // ── 合并结果（Phase D2 收敛）：主断 ≤2 条属相精确匹配；
  // 无精确命中时才用近邻补足 1 条——对齐交付包 tieban.js benMingTiaoWen
  // 固定小目结构（每目少量固定条文），原 slice(0,5) 近邻填满导致
  // 子女类等多条噪音同屏。
  const primary = zodiacExact.slice(0, 2).map(s => s.clause);
  if (primary.length === 0) {
    const fallback = neighbors.slice(0, 1).map(s => s.clause);
    return fallback;
  }
  return primary;
}

// ════════════════════════════════════════════════════════════
//  主函数
// ════════════════════════════════════════════════════════════

/**
 * 铁板六亲精细化推演
 *
 * @param bazi 八字排盘结果
 * @param keNumber 考刻数 (0-95)
 * @param knownKinship 已知六亲信息（可选，用于刻分校验）
 */
export function analyzeKinship(
  bazi: BaziChart,
  keNumber: number,
  knownKinship?: { fatherZodiac?: string; motherZodiac?: string; spouseZodiac?: string },
): KinshipAnalysis {
  const pillars = {
    yearGan: bazi.year.gan, yearZhi: bazi.year.zhi,
    monthGan: bazi.month.gan, monthZhi: bazi.month.zhi,
    dayGan: bazi.day.gan, dayZhi: bazi.day.zhi,
    hourGan: bazi.hour.gan, hourZhi: bazi.hour.zhi,
  };
  const allZhis = [pillars.yearZhi, pillars.monthZhi, pillars.dayZhi, pillars.hourZhi];

  // ── 父亲：年干为父星，以年干序数推导虚拟地支为父宫锚点 ──
  // 传统铁板：年干=父，年支=母。父亲属相应以年干为锚点推导，
  // 而非与母亲共用年支。此处以天干序数映射地支（甲→子, 乙→丑...）
  // 作为父亲推断的 palaceZhi，使父与母得到不同的候选属相。
  const TIANGAN_TO_VIRTUAL_ZHI: Record<string, string> = {
    甲: '子', 乙: '丑', 丙: '寅', 丁: '卯', 戊: '辰',
    己: '巳', 庚: '午', 辛: '未', 壬: '申', 癸: '酉',
  };
  const fatherPalaceZhi = TIANGAN_TO_VIRTUAL_ZHI[pillars.yearGan] ?? pillars.yearZhi;
  const fatherZodiac = inferZodiac(fatherPalaceZhi, pillars.yearGan, allZhis, "父");
  const fatherTraits = inferPersonality("father", pillars.yearGan, pillars.yearZhi);
  const father: KinProfile = {
    relation: "father",
    zodiac: fatherZodiac,
    personality: fatherTraits,
    career: inferCareer(pillars.yearGan, pillars.yearZhi),
    health: inferHealth(pillars.yearGan, pillars.yearZhi),
    longevity: inferLongevity(pillars.yearGan, pillars.yearZhi, "father"),
    affinity: inferAffinity("father", pillars),
    specialFlags: detectSpecialFlags("father", pillars),
    matchedClauses: matchClauses("father", fatherZodiac.ranked[0]?.zodiac ?? "鼠", fatherTraits, keNumber),
  };

  // ── 母亲：年支为母宫（传统以年支为母宫，年干配合）──
  const motherZodiac = inferZodiac(pillars.yearZhi, pillars.yearGan, allZhis, "母");
  const motherTraits = inferPersonality("mother", pillars.yearGan, pillars.yearZhi);
  const mother: KinProfile = {
    relation: "mother",
    zodiac: motherZodiac,
    personality: motherTraits,
    career: inferCareer(pillars.yearGan, pillars.yearZhi),
    health: inferHealth(pillars.yearGan, pillars.yearZhi),
    longevity: inferLongevity(pillars.yearGan, pillars.yearZhi, "mother"),
    affinity: inferAffinity("mother", pillars),
    specialFlags: detectSpecialFlags("mother", pillars),
    matchedClauses: matchClauses("mother", motherZodiac.ranked[0]?.zodiac ?? "牛", motherTraits, keNumber),
  };

  // ── 配偶：日支为配偶宫 ──
  const spouseZodiac = inferZodiac(pillars.dayZhi, pillars.dayGan, allZhis, "配偶");
  const spouseTraits = inferPersonality("spouse", pillars.dayGan, pillars.dayZhi);
  const spouse: KinProfile = {
    relation: "spouse",
    zodiac: spouseZodiac,
    personality: spouseTraits,
    career: inferCareer(pillars.dayGan, pillars.dayZhi),
    health: inferHealth(pillars.dayGan, pillars.dayZhi),
    longevity: inferLongevity(pillars.dayGan, pillars.dayZhi, "spouse"),
    affinity: inferAffinity("spouse", pillars),
    specialFlags: detectSpecialFlags("spouse", pillars),
    matchedClauses: matchClauses("spouse", spouseZodiac.ranked[0]?.zodiac ?? "虎", spouseTraits, keNumber),
  };

  // ── 子女：时柱为子女宫 ──
  const childrenZodiac = inferZodiac(pillars.hourZhi, pillars.hourGan, allZhis, "子女");
  const childrenTraits = inferPersonality("children", pillars.hourGan, pillars.hourZhi);
  const children: KinProfile = {
    relation: "children",
    zodiac: childrenZodiac,
    personality: childrenTraits,
    career: inferCareer(pillars.hourGan, pillars.hourZhi),
    health: inferHealth(pillars.hourGan, pillars.hourZhi),
    longevity: inferLongevity(pillars.hourGan, pillars.hourZhi, "children"),
    affinity: inferAffinity("children", pillars),
    specialFlags: detectSpecialFlags("children", pillars),
    matchedClauses: matchClauses("children", childrenZodiac.ranked[0]?.zodiac ?? "兔", childrenTraits, keNumber),
  };

  // ── 兄弟：传统以月柱统管兄弟姊妹 ──
  const siblingZodiac = inferZodiac(pillars.monthZhi, pillars.monthGan, allZhis, "兄弟");
  const siblingTraits = inferPersonality("sibling", pillars.monthGan, pillars.monthZhi);
  const sibling: KinProfile = {
    relation: "sibling",
    zodiac: siblingZodiac,
    personality: siblingTraits,
    career: inferCareer(pillars.monthGan, pillars.monthZhi),
    health: inferHealth(pillars.monthGan, pillars.monthZhi),
    longevity: inferLongevity(pillars.monthGan, pillars.monthZhi, "sibling"),
    affinity: inferAffinity("sibling", pillars),
    specialFlags: detectSpecialFlags("sibling", pillars),
    matchedClauses: matchClauses("sibling", siblingZodiac.ranked[0]?.zodiac ?? "龙", siblingTraits, keNumber),
  };

  // ── 刻分细化 ──
  const keFen = refineKeFen(keNumber, pillars, knownKinship);

  // ── 综合评分 ──
  const allProfiles = [father, mother, spouse, children, sibling];
  const totalMatched = allProfiles.reduce((s, p) => s + p.matchedClauses.length, 0);
  const totalFlags = allProfiles.reduce((s, p) => s + p.specialFlags.length, 0);
  const overallScore = Math.min(100, Math.round(
    // Phase D2 收敛后每域主断 ≤2 条 × 5 域 = 上限 10（原每域5条×5域=25），
    // 分母同步更新，否则该项封顶 24 分致综合分系统性走低
    (totalMatched / 10) * 60 + (5 - Math.min(totalFlags, 5)) * 8 + keFen.preciseScore / 287 * 10
  ));

  const notes: string[] = [];
  notes.push(`考刻${keNumber}，${keFen.subKe}（精确分${keFen.preciseScore}），${keFen.verification}`);
  if (totalFlags > 0) notes.push(`检测到${totalFlags}项六亲特殊标记`);
  notes.push(`共匹配${totalMatched}条六亲条文`);

  return { father, mother, spouse, children, sibling, keFen, overallScore, notes };
}
