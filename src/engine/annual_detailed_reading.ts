/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 百年批算深化引擎 — 每年 200+ 字详细批算
 * 整合八字流年十神交互、大运流年组合、地支冲合刑害、紫微流年命宫与四化、
 * 七政四余流年星曜移位与恩用仇难变化，动态生成个性化年度批断。
 */

import {
  AstroChart,
  TimingPeriod,
  AnnualTransitChart,
  TenGanHuaYao,
  SCORABLE_VERIFICATIONS,
} from "./types.ts";
import type { ZiweiDayunReport, YearlyOverviewEntry } from "./ziwei/ziwei_dayun_report.ts";
import { getTenGod, getTwelveChangsheng, calculatePillarShensha } from "./bazi/bazi_engine.ts";
import { BRANCHES, CLASH_MAP, TIANGAN } from "./constants.ts";
import { calculateTenGanHuaYao } from "./processor_natal.ts";

// ────────────────────────────────────────────────────
// 地支关系映射
// ────────────────────────────────────────────────────
const HEXAGONAL_ALLIANCE: Record<string, string> = {
  "子": "丑", "丑": "子", "寅": "亥", "亥": "寅", "卯": "戌", "戌": "卯",
  "辰": "酉", "酉": "辰", "巳": "申", "申": "巳", "午": "未", "未": "午",
};
const SAN_HE_MAP: Record<string, string[]> = {
  "子": ["申", "辰"], "申": ["子", "辰"], "辰": ["子", "申"],
  "丑": ["巳", "酉"], "巳": ["丑", "酉"], "酉": ["丑", "巳"],
  "寅": ["午", "戌"], "午": ["寅", "戌"], "戌": ["寅", "午"],
  "卯": ["亥", "未"], "亥": ["卯", "未"], "未": ["卯", "亥"],
};
const HARM_MAP: Record<string, string> = {
  "子": "未", "未": "子", "丑": "午", "午": "丑", "寅": "巳", "巳": "寅",
  "卯": "辰", "辰": "卯", "申": "亥", "亥": "申", "酉": "戌", "戌": "酉",
};
const BRANCH_ELEMENTS: Record<string, string> = {
  "子": "水", "亥": "水", "寅": "木", "卯": "木", "巳": "火", "午": "火",
  "申": "金", "酉": "金", "辰": "土", "戌": "土", "丑": "土", "未": "土",
};
const ELEMENT_GENERATE: Record<string, string> = {
  "木": "火", "火": "土", "土": "金", "金": "水", "水": "木",
};

// ────────────────────────────────────────────────────
// 十神交互断语映射
// ────────────────────────────────────────────────────
const TEN_DEITY_INTERACTION: Record<string, Record<string, string>> = {
  "正官": {
    "正官": "流年正官叠见原局官星，官气加重，利于升迁考核但防压力过大",
    "七杀": "流年正官遇原局七杀，官杀混杂，事业虽有突破但防口舌是非",
    "正印": "流年正官得原局正印相生，官印相生格局成立，极利名利权位",
    "偏印": "流年正官遇偏印，官星被泄，虽有职权但思虑过多，决策犹豫",
    "正财": "流年正官得正财滋养，财官双美，收入与地位同步提升",
    "偏财": "流年正官遇偏财，官星得财生扶，利于公门经商或权力变现",
    "食神": "流年正官遇食神制杀，官星有制有化，行事稳健但防过于安逸",
    "伤官": "流年正官遇伤官，伤官见官为祸百端，防官司诉讼或名誉受损",
    "比肩": "流年正官遇比肩，竞争加剧，同辈间争夺权位或资源",
    "劫财": "流年正官遇劫财，官星受劫夺，防小人窃权或同事陷害",
  },
  "七杀": {
    "正官": "流年七杀遇原局正官，官杀并临，压力骤增但危机中蕴藏机遇",
    "七杀": "流年七杀叠见，杀气冲天，主剧变、冒险与极端竞争",
    "正印": "流年七杀得正印化解，杀印相生，化凶为吉，权力大幅提升",
    "偏印": "流年七杀遇偏印，枭神夺食之象，防意外灾祸或决策失误",
    "正财": "流年七杀遇正财，财滋杀旺，虽有财利但伴随巨大压力",
    "偏财": "流年七杀遇偏财，偏财生杀，投机风险极高，防财来财去",
    "食神": "流年七杀遇食神，食神制杀有力，化险为夷且能掌权",
    "伤官": "流年七杀遇伤官，伤官驾杀，胆识过人但行事极端",
    "比肩": "流年七杀遇比肩，杀刃相交，竞争激烈防血光冲突",
    "劫财": "流年七杀遇劫财，劫财合杀，虽有合伙之象但防被夺权",
  },
  "正印": {
    "正官": "流年正印得官星生扶，官印相生，学业事业双丰收",
    "七杀": "流年正印化杀生身，逢凶化吉，贵人暗中庇佑",
    "正印": "流年正印叠见，印星过旺反成惰性，防思维固化不思进取",
    "偏印": "流年正印遇偏印，印枭混杂，思想纷乱但利于玄学修行",
    "食神": "流年正印遇食神，印生食伤，才华得以施展，利于文艺创作",
    "伤官": "流年正印遇伤官，印制伤官，收敛锋芒但内心矛盾",
  },
  "食神": {
    "正官": "流年食神遇正官，食神制官太过，防工作懈怠或与上司不睦",
    "七杀": "流年食神制杀有功，化险为夷，武职或竞争行业得利",
    "正印": "流年食神遇印星，枭神夺食，防口福减损或创意受阻",
    "食神": "流年食神叠见，食伤旺盛，才华横溢但防贪吃懒惰",
    "伤官": "流年食神遇伤官，食伤并旺，才华大爆发但易惹是非",
  },
  "伤官": {
    "正官": "流年伤官见官，为祸百端，防官司口舌或职位不保",
    "七杀": "流年伤官驾杀，胆略超群，利于武职或创业冒险",
    "正印": "流年伤官遇印星，伤官配印，才华得以正统化，利于学术",
    "食神": "流年伤官遇食神，食伤并旺，创意无限但言行需谨慎",
    "伤官": "流年伤官叠见，叛逆之气极盛，大变大革之年",
  },
  "正财": {
    "正官": "流年正财遇正官，财官双美，名利双收之大吉年份",
    "七杀": "流年正财滋七杀，财助杀威，虽有财但防因财惹祸",
    "正印": "流年正财遇正印，财印互碍，求财与求学难以兼顾",
    "食神": "流年正财遇食神，食神生财，财源广进，投资获利",
    "伤官": "流年正财遇伤官，伤官生财，偏门求财有利但防口舌",
    "比肩": "流年正财遇比肩，比肩夺财，防合伙分财或朋友借贷不还",
  },
  "偏财": {
    "正官": "流年偏财遇正官，偏财生官，利于经商从政或权力投资",
    "七杀": "流年偏财滋杀，投机伴随高风险，防大起大落",
    "正印": "流年偏财遇印，财破印，防因贪财损名或房产纠纷",
    "食神": "流年偏财遇食神，食神生偏财，偏门财运亨通",
    "伤官": "流年偏财遇伤官，伤官生偏财，投机得利但防口舌官非",
  },
  "比肩": {
    "正官": "流年比肩遇正官，身旺抗官，防与权威对抗或诉讼",
    "七杀": "流年比肩抗杀，身旺不怕杀，竞争中能占上风",
    "正财": "流年比肩遇正财，比肩夺财，防财物被夺或投资亏损",
    "偏财": "流年比肩遇偏财，争夺流动财，合伙经营需防利益分配不均",
  },
  "劫财": {
    "正官": "流年劫财遇正官，劫财抗官，防因冲动惹上官非",
    "七杀": "流年劫财遇七杀，劫财合杀，有合伙冒险之象",
    "正财": "流年劫财遇正财，劫财夺财，大破大败之象，防被骗被盗",
    "偏财": "流年劫财遇偏财，劫财夺偏财，投机必败，赌博输钱",
  },
  "偏印": {
    "正官": "流年偏印遇正官，偏印泄官星，职权削弱或思虑过多",
    "七杀": "流年偏印化杀，枭印夺食之嫌，防意外变故",
    "食神": "流年偏印夺食神，枭神夺食，防口福健康受损或创意枯竭",
    "伤官": "流年偏印遇伤官，枭伤并见，心性不定但利于偏门学术",
  },
};

/** 十神与领域对应 */
const DEITY_DOMAIN_MAP: Record<string, string[]> = {
  "正官": ["官运", "事业"],
  "七杀": ["官运", "事业", "健康"],
  "正印": ["父母", "学业", "健康"],
  "偏印": ["父母", "健康"],
  "正财": ["财富", "婚姻"],
  "偏财": ["财富", "家庭"],
  "食神": ["子女", "健康", "财富"],
  "伤官": ["子女", "官运", "财富"],
  "比肩": ["兄弟", "财富"],
  "劫财": ["兄弟", "财富"],
};

// ────────────────────────────────────────────────────
// 地支关系描述
// ────────────────────────────────────────────────────
function describeBranchRelation(transZhi: string, targetZhi: string, label: string): string {
  if (transZhi === targetZhi) return `流年太岁[${transZhi}]伏吟${label}宫位[${targetZhi}]，主重复纠结、旧事重提`;
  if (CLASH_MAP[transZhi] === targetZhi) return `流年太岁[${transZhi}]直冲${label}宫位[${targetZhi}]，主动荡变革、分离或突发变故`;
  if (HEXAGONAL_ALLIANCE[transZhi] === targetZhi) return `流年太岁[${transZhi}]六合${label}宫位[${targetZhi}]，主和合顺遂、贵人暗助`;
  if (SAN_HE_MAP[transZhi]?.includes(targetZhi)) return `流年太岁[${transZhi}]三合拱照${label}宫位[${targetZhi}]，主吉庆汇聚、三方助力`;
  if (HARM_MAP[transZhi] === targetZhi) return `流年太岁[${transZhi}]穿害${label}宫位[${targetZhi}]，主暗中损害、小人暗算或亲缘不睦`;
  // 刑
  const zhiAIdx = BRANCHES.indexOf(transZhi);
  const zhiBIdx = BRANCHES.indexOf(targetZhi);
  const diff = (zhiAIdx - zhiBIdx + 12) % 12;
  if (diff === 3 || diff === 9) return `流年太岁[${transZhi}]刑${label}宫位[${targetZhi}]，主口舌纠纷、规则束缚`;
  return `流年太岁[${transZhi}]与${label}宫位[${targetZhi}]气场顺行交感，无剧烈冲害`;
}

// ────────────────────────────────────────────────────
// 核心函数：生成年度详细批算（200+ 字）
// ────────────────────────────────────────────────────
export function generateDetailedAnnualReading(params: {
  chart: AstroChart;
  limit: TimingPeriod;
  year: number;
  birthYear: number;
  domain: string;
  direction: "吉" | "凶" | "动而不稳" | "平" | "不可断";
  transitChart?: AnnualTransitChart | null;
  ziweiDayunReports?: ZiweiDayunReport[];
}): string {
  const { chart, limit, year, birthYear, domain, direction, transitChart, ziweiDayunReports } = params;
  const age = year - birthYear;
  const parts: string[] = [];

  // ── 基础参数计算 ──
  const yearIndex = (year - 4) % 60;
  const transGan = TIANGAN[(yearIndex % 10 + 10) % 10];
  const transZhi = BRANCHES[(yearIndex % 12 + 12) % 12];
  const bz = chart.bazi;
  const dayGan = bz?.day?.gan || "";
  const dayZhi = bz?.day?.zhi || "";
  const yearZhi = bz?.year?.zhi || "";
  const monthZhi = bz?.month?.zhi || "";
  const yearGan = bz?.year?.gan || "";

  let tenDeity = "比肩";
  let changsheng = "平";
  let shensha: string[] = [];
  if (dayGan) {
    tenDeity = getTenGod(dayGan, transGan);
    changsheng = getTwelveChangsheng(dayGan, transZhi);
    shensha = calculatePillarShensha(transZhi, yearZhi, dayZhi, dayGan, yearGan, monthZhi);
  }

  // ── 领域对应宫位 ──
  const DOMAIN_PALACE: Record<string, string> = {
    "家庭": "田宅", "婚姻": "夫妻", "爱情": "夫妻", "财富": "财帛",
    "官运": "官禄", "兄弟": "兄弟", "父母": "相貌", "子女": "男女",
    "健康": "疾厄", "迁移": "迁移",
  };
  const primaryPalace = DOMAIN_PALACE[domain] || "命宫";
  const palaceEntry = chart.palaces[primaryPalace];
  const targetBranch = palaceEntry?.branchPalace || "";
  const rulerStar = palaceEntry?.rulerStar || "";
  const limitBranch = chart.palaces[limit.palaceName]?.branchPalace || "";

  // ── 第一部分：八字流年十神交互分析 ──
  const natalDeities: string[] = [];
  if (bz && dayGan) {
    if (bz.year.gan) natalDeities.push(getTenGod(dayGan, bz.year.gan));
    if (bz.month.gan) natalDeities.push(getTenGod(dayGan, bz.month.gan));
    if (bz.hour?.gan) natalDeities.push(getTenGod(dayGan, bz.hour.gan));
  }
  const interactionMap = TEN_DEITY_INTERACTION[tenDeity];
  let interactionText = "";
  if (interactionMap && natalDeities.length > 0) {
    const matchedDeity = natalDeities.find(d => interactionMap[d]);
    if (matchedDeity) {
      interactionText = interactionMap[matchedDeity];
    }
  }
  if (!interactionText) {
    interactionText = `流年天干[${transGan}]透${tenDeity}，与原局气场交感，主该年${domain}方面有${tenDeity}之意象流转`;
  }

  let deityStrengthText = "";
  if (["长生", "临官", "帝旺"].includes(changsheng)) {
    deityStrengthText = `，十神力量处于[${changsheng}]旺地，能量充沛，${tenDeity}所主之事易于成就`;
  } else if (["死", "墓", "绝"].includes(changsheng)) {
    deityStrengthText = `，十神落于[${changsheng}]弱位，能量衰微，${tenDeity}所主之事需防阻滞`;
  } else {
    deityStrengthText = `，十神处于[${changsheng}]过渡位，能量平和，${tenDeity}所主之事循序渐进`;
  }

  parts.push(`【八字流年十神交互】流年[${transGan}${transZhi}]年，天干透[${tenDeity}]临日主。${interactionText}${deityStrengthText}。`);

  // ── 第二部分：大运流年组合 ──
  const limitDeity = limit.limitTenDeity || "";
  const limitChangsheng = limit.limitTwelveChangsheng || "";
  let limitComboText = "";
  if (limitDeity && dayGan) {
    const limitInteraction = TEN_DEITY_INTERACTION[tenDeity]?.[limitDeity];
    if (limitInteraction) {
      limitComboText = `大运[${limitDeity}]与流年[${tenDeity}]交感：${limitInteraction}。`;
    } else {
      limitComboText = `大运十神[${limitDeity}]与流年十神[${tenDeity}]并行运作，双重气场叠加影响${domain}领域。`;
    }
  } else {
    limitComboText = `大限行入[${limit.palaceName}]宫，与流年[${tenDeity}]气场交叠，运势基调由宫位与十神共同决定。`;
  }

  let limitStrengthNote = "";
  if (limitChangsheng) {
    if (["长生", "临官", "帝旺"].includes(limitChangsheng)) {
      limitStrengthNote = `大运长生处于[${limitChangsheng}]强旺位，大运承载力充沛，能充分支撑流年${tenDeity}之施展`;
    } else if (["死", "墓", "绝"].includes(limitChangsheng)) {
      limitStrengthNote = `大运长生处于[${limitChangsheng}]衰微位，大运承载力偏弱，流年${tenDeity}难以充分发挥`;
    } else {
      limitStrengthNote = `大运长生处于[${limitChangsheng}]平顺位，大运承载力中等，流年${tenDeity}循步渐进`;
    }
  }

  parts.push(`【大运流年组合】${limitComboText}${limitStrengthNote ? limitStrengthNote + "。" : ""}`);

  // ── 第三部分：地支影响（冲合刑害） ──
  const branchRelations: string[] = [];
  if (targetBranch) {
    branchRelations.push(describeBranchRelation(transZhi, targetBranch, primaryPalace));
  }
  if (limitBranch && limitBranch !== targetBranch) {
    branchRelations.push(describeBranchRelation(transZhi, limitBranch, "大限"));
  }
  // 与日支的关系（婚姻/健康领域尤为重要）
  if (dayZhi && dayZhi !== targetBranch && dayZhi !== limitBranch) {
    const dayRelation = describeBranchRelation(transZhi, dayZhi, "日支(配偶)");
    if (dayRelation.includes("冲") || dayRelation.includes("合") || dayRelation.includes("刑")) {
      branchRelations.push(dayRelation);
    }
  }
  // 与年支的关系（父母/家庭领域）
  if (yearZhi && yearZhi !== targetBranch && yearZhi !== dayZhi) {
    const yearRelation = describeBranchRelation(transZhi, yearZhi, "年支(祖上)");
    if (yearRelation.includes("冲") || yearRelation.includes("合")) {
      branchRelations.push(yearRelation);
    }
  }

  parts.push(`【地支冲合刑害】${branchRelations.join("；")}。`);

  // ── 第四部分：吉凶事件预测（含月限窗口） ──
  const eventPredictions: string[] = [];
  const shenshaHighlight = shensha.filter(s =>
    ["天乙贵人", "文昌贵人", "驿马", "桃花", "红鸾", "天喜", "羊刃", "劫煞", "亡神", "大耗", "禄勋"].includes(s)
  );
  if (shenshaHighlight.length > 0) {
    const ssDescMap: Record<string, string> = {
      "天乙贵人": "贵人扶持，逢凶化吉",
      "文昌贵人": "利于考试签约、文书之事",
      "驿马": "变动奔波、出行迁居",
      "桃花": "异性缘佳、感情活跃",
      "红鸾": "婚喜之兆、姻缘成就",
      "天喜": "喜事临门、心情愉悦",
      "羊刃": "刚烈冲突、防血光手术",
      "劫煞": "突发破财、防盗防骗",
      "亡神": "心神不宁、决策失误",
      "大耗": "大量耗费、开支激增",
      "禄勋": "俸禄加增、收入提升",
    };
    eventPredictions.push(`流年神煞[${shenshaHighlight.join("、")}]引动，主${shenshaHighlight.map(s => ssDescMap[s] || "特殊气场").join("，")}`);
  }

  // 月限窗口分析
  if (bz && targetBranch) {
    const monthWindows: string[] = [];
    const taiSuiIdx = BRANCHES.indexOf(transZhi);
    for (let m = 0; m < 12; m++) {
      const monthBranch = BRANCHES[(taiSuiIdx + m) % 12];
      if (monthBranch === targetBranch) {
        const monthNames = ["正月", "二月", "三月", "四月", "五月", "六月", "七月", "八月", "九月", "十月", "十一月", "十二月"];
        monthWindows.push(`${monthNames[m]}(${monthBranch}月)太岁临${primaryPalace}宫`);
      } else if (CLASH_MAP[monthBranch] === targetBranch) {
        const monthNames = ["正月", "二月", "三月", "四月", "五月", "六月", "七月", "八月", "九月", "十月", "十一月", "十二月"];
        monthWindows.push(`${monthNames[m]}(${monthBranch}月)冲${primaryPalace}宫`);
      }
    }
    if (monthWindows.length > 0) {
      eventPredictions.push(`关键月限：${monthWindows.slice(0, 3).join("，")}`);
    }
  }

  if (eventPredictions.length === 0) {
    eventPredictions.push(`流年${domain}方面无特别显著的神煞或月限引动，气场相对平稳`);
  }
  parts.push(`【吉凶事件预测】${eventPredictions.join("；")}。`);

  // ── 第五部分：紫微流年分析 ──
  const ziweiReport = ziweiDayunReports?.find(r => age >= r.startAge && age <= r.endAge);
  if (ziweiReport) {
    const ziweiParts: string[] = [];

    // 流年命宫
    const yearlyEntry = ziweiReport.yearlyOverview?.find(y => y.year === year || y.age === age);
    if (yearlyEntry) {
      ziweiParts.push(`紫微流年命宫落于原局[${yearlyEntry.liunianPalace}]宫，运势评级[${yearlyEntry.liunianScore}]分（${yearlyEntry.liunianScore >= 70 ? "吉旺" : yearlyEntry.liunianScore >= 50 ? "平稳" : "低迷"}）`);
    }

    // 大限四化飞入
    const sihua = ziweiReport.daxianSihua;
    if (sihua) {
      const sihuaEffects: string[] = [];
      if (sihua.huaLu) sihuaEffects.push(`化禄飞入[${sihua.huaLu}]宫，该领域财禄丰盈`);
      if (sihua.huaQuan) sihuaEffects.push(`化权飞入[${sihua.huaQuan}]宫，该领域权柄增重`);
      if (sihua.huaKe) sihuaEffects.push(`化科飞入[${sihua.huaKe}]宫，该领域声名彰显`);
      if (sihua.huaJi) sihuaEffects.push(`化忌飞入[${sihua.huaJi}]宫，该领域多烦忧阻滞`);
      if (sihuaEffects.length > 0) {
        ziweiParts.push(`大限四化：${sihuaEffects.join("，")}`);
      }
    }

    // 大限与流年叠加
    const daxianPalace = ziweiReport.daxianPalace;
    if (yearlyEntry && daxianPalace) {
      if (yearlyEntry.liunianPalace === daxianPalace) {
        ziweiParts.push(`流年命宫与大限宫重叠于[${daxianPalace}]，运势叠动加强，吉凶感应倍加显著`);
      } else {
        ziweiParts.push(`流年命宫[${yearlyEntry.liunianPalace}]与大限宫[${daxianPalace}]分立，运势呈双线交织`);
      }
    }

    // 领域专项断语
    const domainSihuaMap: Record<string, keyof typeof ziweiReport.domains> = {
      "官运": "career", "财富": "wealth", "婚姻": "marriage", "爱情": "marriage",
      "健康": "health",
    };
    const domainKey = domainSihuaMap[domain];
    if (domainKey && ziweiReport.domains?.[domainKey]) {
      ziweiParts.push(`紫微${domain}专项：${ziweiReport.domains[domainKey]}`);
    }

    // 主星与煞星
    const majorStarStr = ziweiReport.majorStars?.length > 0 ? ziweiReport.majorStars.join("、") : "";
    const evilStarStr = ziweiReport.evilStars?.length > 0 ? ziweiReport.evilStars.join("、") : "";
    if (majorStarStr || evilStarStr) {
      let starNote = "";
      if (majorStarStr) starNote += `大限主星[${majorStarStr}]`;
      if (evilStarStr) starNote += `${majorStarStr ? "，" : ""}煞星[${evilStarStr}]`;
      ziweiParts.push(`${starNote}执掌本限${domain}气运`);
    }

    if (ziweiParts.length > 0) {
      parts.push(`【紫微流年叠析】${ziweiParts.join("；")}。`);
    }
  }

  // ── 第六部分：七政四余流年星曜移位 ──
  const eycn = chart.ennYongChouNan;
  if (transitChart?.transitStars && eycn) {
    const qizhengParts: string[] = [];

    // 流年星曜进入领域宫位
    const transitInDomain: string[] = [];
    const transitClashDomain: string[] = [];
    for (const [starName, pos] of Object.entries(transitChart.transitStars)) {
      if (pos.branchPalace === targetBranch) {
        transitInDomain.push(starName);
      } else if (pos.branchPalace === CLASH_MAP[targetBranch]) {
        transitClashDomain.push(starName);
      }
    }

    if (transitInDomain.length > 0) {
      const beneficIn = transitInDomain.filter(s => ["太阳", "太阴", "木星", "金星", "水星", "紫气"].includes(s));
      const maleficIn = transitInDomain.filter(s => ["火星", "土星", "罗睺", "计都", "月孛"].includes(s));
      if (beneficIn.length > 0) {
        qizhengParts.push(`流曜吉星[${beneficIn.join("、")}]飞临本命[${primaryPalace}]宫，${domain}领域得生旺之气`);
      }
      if (maleficIn.length > 0) {
        qizhengParts.push(`流曜凶星[${maleficIn.join("、")}]飞临本命[${primaryPalace}]宫，${domain}领域受克伐压力`);
      }
    }
    if (transitClashDomain.length > 0) {
      qizhengParts.push(`流曜[${transitClashDomain.join("、")}]于对宫冲照[${primaryPalace}]宫，${domain}方面有震荡变动`);
    }

    // 恩用仇难变化
    if (rulerStar && eycn) {
      let rulerRole = "平星";
      if (eycn.enStars.includes(rulerStar)) rulerRole = "恩星";
      else if (eycn.yongStars.includes(rulerStar)) rulerRole = "用星";
      else if (eycn.chouStars.includes(rulerStar)) rulerRole = "仇星";
      else if (eycn.nanStars.includes(rulerStar)) rulerRole = "难星";
      else if (eycn.tiStar === rulerStar) rulerRole = "度主";

      // 检查流年化曜对领域主星的影响（七政四余体系：禄权印刑囚科贵衰福败）
      let huaYaoEffect = "";
      if (TIANGAN.includes(transGan)) {
        const huaYao = calculateTenGanHuaYao(transGan);
        for (const [hType, hStar] of Object.entries(huaYao)) {
          if (hStar === rulerStar) {
            if (["禄", "贵", "印", "权", "福", "科"].includes(hType)) {
              huaYaoEffect = `流年天干化曜天[${hType}]临[${rulerStar}]，${primaryPalace}宫主星化吉，${domain}领域得吉气加持`;
            } else {
              huaYaoEffect = `流年天干化曜天[${hType}]临[${rulerStar}]，${primaryPalace}宫主星化凶，${domain}领域需防阻滞`;
            }
            break;
          }
        }
      }

      qizhengParts.push(`[${primaryPalace}]宫主星[${rulerStar}]为本命[${rulerRole}]${huaYaoEffect ? "，" + huaYaoEffect : ""}`);
    }

    // 星曜交会
    const conjunctionStars: string[] = [];
    if (transitChart.transitStars) {
      const starEntries = Object.entries(transitChart.transitStars);
      for (let i = 0; i < starEntries.length; i++) {
        for (let j = i + 1; j < starEntries.length; j++) {
          const [nameA, posA] = starEntries[i];
          const [nameB, posB] = starEntries[j];
          if (posA.branchPalace === posB.branchPalace && posA.branchPalace === targetBranch) {
            conjunctionStars.push(`${nameA}与${nameB}同宫交会于[${targetBranch}]`);
          }
        }
      }
    }
    if (conjunctionStars.length > 0) {
      qizhengParts.push(`星曜交会：${conjunctionStars.slice(0, 2).join("，")}`);
    }

    if (qizhengParts.length > 0) {
      parts.push(`【七政四余流年移位】${qizhengParts.join("；")}。`);
    }
  }

  // ── 第七部分：综合定调与趋避建议 ──
  let overallTone = "";
  if (direction === "吉") {
    overallTone = `综合八字、紫微、七政三层流年推演，本年[${domain}]领域总体呈上扬吉庆之象。宜积极进取、把握机遇，在${tenDeity}所主的方面大胆开拓`;
  } else if (direction === "凶") {
    overallTone = `综合三层流年推演，本年[${domain}]领域呈低迷受克之象。宜守静蓄势、谨慎行事，防${tenDeity}所主方面的突发变故与损耗`;
  } else if (direction === "动而不稳") {
    overallTone = `综合三层流年推演，本年[${domain}]领域呈动荡起伏之象。宜稳中求变、顺势而为，在${tenDeity}所主方面保持灵活应变`;
  } else {
    overallTone = `综合三层流年推演，本年[${domain}]领域气场平和、无剧烈引动。宜守成安常、蓄势待发`;
  }
  parts.push(`【综合定调与建议】${overallTone}。`);

  return parts.join("\n");
}

