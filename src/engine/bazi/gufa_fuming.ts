/**
 * 古法禄命断语引擎 ——《三车一览命书》卷八校勘实装（B154，2026-09-03）
 *
 * 来源与校勘记录：
 * - 语料：docs/gj/txt/sanche_yilan_mingshu.txt（suanzhun.net 46 章全文，B152 采集）
 *   - 【论富命】行 1619-1653（含陶朱公/猗顿/石崇三个古例及《壶中子》《理愚歌》互证）
 *   - 【推阴人命吉凶】行 1659-1679（含《神白经》、司马季主、沈芝、《壶中子》、《源髓歌》引文）
 * - 人工校勘（B154）：三个古例逐字推演与本文方法一致（石崇 巨富 / 陶朱 巨富 / 猗顿 破库先盛后替），
 *   校勘结论与差异登记见 docs/古籍候选规则校勘报告_B154_20260903.md。
 * - 诚实化：断语类输出为结构化核对结果 + 古籍原文引证，不做数值权重评分
 *   （登记原因：断语权重需 case 库校验后再评估，见整合分析报告候选规则表）。
 *
 * 体系独立性：本模块为八字禄命层（古法纳音/年主视角），不与七政四余模型交叉。
 */

import { NAYIN_MAP } from "./ganzhi.ts";

/** 最小柱结构（兼容 BaziChart.PillarData 与测试用合成盘） */
export interface GufaPillar {
  gan: string;
  zhi: string;
  ganzhi?: string;
  nayin?: string;
}

export interface GufaChart {
  year: GufaPillar;
  month: GufaPillar;
  day: GufaPillar;
  hour: GufaPillar;
}

/** 古籍引证条目 */
export interface GufaPassage {
  book: string;
  text: string;
}

// ─────────────────────────────────────────────────────────────
// 五行十二长生表（以财星五行自坐支位论，阳生顺行）
// 校勘依据：《三车一览·论富命》原文明示 ——
//   水：申长生、子帝旺、辰库墓；卯死、巳绝（戊己人用壬癸财例）
//   木：亥长生、寅临官、卯帝旺、未库；辰衰、午死、申绝（金命用木财例）
//   金：巳长生、申临官（陶朱例"金临官在于申，长生在于巳"）
//   火：寅长生、戌库（猗顿例"火生于寅""库在戌"）
//   土：原文未演示土例，按子平通例火土同宫（长生寅）处理，差异如实登记。
// ─────────────────────────────────────────────────────────────
const WUXING_12GONG: Record<string, string[]> = {
  // 分支顺序：子丑寅卯辰巳午未申酉戌亥
  "木": ["沐浴", "冠带", "临官", "帝旺", "衰", "病", "死", "墓", "长生", "绝", "胎", "养"],
  "火": ["胎", "养", "长生", "沐浴", "冠带", "临官", "帝旺", "衰", "病", "死", "墓", "绝"],
  "土": ["胎", "养", "长生", "沐浴", "冠带", "临官", "帝旺", "衰", "病", "死", "墓", "绝"],
  "金": ["死", "墓", "绝", "胎", "养", "长生", "沐浴", "冠带", "临官", "帝旺", "衰", "病"],
  "水": ["帝旺", "衰", "病", "死", "墓", "绝", "胎", "养", "长生", "沐浴", "冠带", "临官"],
};

const BRANCH_SEQ = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
const YOU_QI_STAGES = new Set(["长生", "临官", "帝旺", "墓"]); // 生旺库 = 财命有气（原文口径）
const LIU_CHONG: Record<string, string> = {
  "子": "午", "午": "子", "丑": "未", "未": "丑", "寅": "申", "申": "寅",
  "卯": "酉", "酉": "卯", "辰": "戌", "戌": "辰", "巳": "亥", "亥": "巳",
};
// 三合局（原文："不见壬癸，而见申子辰"之类，以局证财）
const SANHE_JU: Record<string, string[]> = {
  "木": ["亥", "卯", "未"],
  "火": ["寅", "午", "戌"],
  "金": ["巳", "酉", "丑"],
  "水": ["申", "子", "辰"],
};
// 五行相克所得之财（原文："甲乙生人见戊己，以木克土，则为天财"）
const KE_ELEMENT: Record<string, string> = {
  "木": "土", "土": "水", "水": "火", "火": "金", "金": "木",
};
const ELEMENT_GANS: Record<string, string[]> = {
  "木": ["甲", "乙"], "火": ["丙", "丁"], "土": ["戊", "己"], "金": ["庚", "辛"], "水": ["壬", "癸"],
};

function getGanElement(gan: string): string {
  for (const [elem, gans] of Object.entries(ELEMENT_GANS)) if (gans.includes(gan)) return elem;
  return "";
}

function getNayinElementOf(pillar: GufaPillar): string {
  const nayin = pillar.nayin || (pillar.ganzhi ? NAYIN_MAP[pillar.ganzhi] : "");
  if (!nayin) return "";
  // 六十纳音名末字均为五行（海中金/炉中火/……），取末字即五行
  return nayin.slice(-1);
}

function stageOf(element: string, zhi: string): string {
  const table = WUXING_12GONG[element];
  const idx = BRANCH_SEQ.indexOf(zhi);
  if (!table || idx < 0) return "";
  return table[idx];
}

// ─────────────────────────────────────────────────────────────
// 一、论富命（三车一览·卷八）
// ─────────────────────────────────────────────────────────────

export interface GufaCaiCheck {
  source: "天财(年干所克)" | "地财(年纳音所克)";
  element: string;
  stemsOnChart: string[];        // 财星透干（如壬癸见于天干）
  dayStage: string;              // 财星五行在日支的十二宫
  hourStage: string;             // 财星五行在时支的十二宫
  youQi: boolean;                // 财命有气（日时支逢生旺库之一）
}

export interface GufaFumingResult {
  yearGan: string;
  yearNayin: string;
  caiChecks: GufaCaiCheck[];
  sanheJuYouQi: boolean;         // 三合成局（无透干时的中等富依据）
  poKu: { zhi: string; chong: string } | null;   // 破库（库支逢冲）
  poCai: { zhi: string; chong: string } | null;  // 破财（生/禄/旺支逢冲）
  level: "巨富" | "富而先盛后替" | "中等富" | "不主富";
  caveats: string[];
  passages: GufaPassage[];
}

/**
 * 《三车一览·卷八·论富命》校勘实装：
 * 1. 天财 = 年干五行所克（"甲乙生人见戊己，以木克土，则为天财"）；
 * 2. 地财 = 年柱纳音五行所克（"纳音金命，用木为财……但只以生年为主"）；
 * 3. 财命有气 = 财星五行于日支/时支逢长生/临官/帝旺/库墓
 *    （"若日时上见申子辰……俱到申上而长生、子上而帝旺、辰上为库墓，此乃谓之财命有气"）；
 * 4. 无透干而支成三合局或日时支逢生旺库 → 中等富（"只是此等不为巨富，而亦可以谓之中等矣"）；
 * 5. 破库（库支逢六冲）→"虽先享大富，而末后零替"（猗顿例定案）；破财（生禄旺支逢冲）仅作警示
 *    （校勘登记：陶朱例同有寅申冲而原文断"敌国富"未降级，故破财不降级、如实作 caveat）。
 */
export function analyzeGufaFuming(chart: GufaChart): GufaFumingResult {
  const yearGan = chart.year.gan;
  const yearGanElem = getGanElement(yearGan);
  const yearNayin = chart.year.nayin || (chart.year.ganzhi ? NAYIN_MAP[chart.year.ganzhi] : "") || "";
  const yearNayinElem = getNayinElementOf(chart.year);

  const allStems = [chart.year.gan, chart.month.gan, chart.day.gan, chart.hour.gan];
  const allBranches = [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi];

  const caiChecks: GufaCaiCheck[] = [];
  const sources: Array<{ source: GufaCaiCheck["source"]; element: string }> = [];
  if (yearGanElem && KE_ELEMENT[yearGanElem]) sources.push({ source: "天财(年干所克)", element: KE_ELEMENT[yearGanElem] });
  if (yearNayinElem && KE_ELEMENT[yearNayinElem]) sources.push({ source: "地财(年纳音所克)", element: KE_ELEMENT[yearNayinElem] });

  for (const { source, element } of sources) {
    const stemsOnChart = allStems.filter((g) => ELEMENT_GANS[element]?.includes(g));
    const dayStage = stageOf(element, chart.day.zhi);
    const hourStage = stageOf(element, chart.hour.zhi);
    const youQi = YOU_QI_STAGES.has(dayStage) || YOU_QI_STAGES.has(hourStage);
    caiChecks.push({ source, element, stemsOnChart, dayStage, hourStage, youQi });
  }

  // 三合成局（取财元素；原文以局支证财："不见壬癸，而见申子辰"）
  const juElems = new Set(sources.map((s) => s.element));
  let sanheJuYouQi = false;
  for (const elem of juElems) {
    const ju = SANHE_JU[elem];
    if (ju && ju.every((z) => allBranches.includes(z))) sanheJuYouQi = true;
  }

  // 破库 / 破财（六冲核对，猗顿例定案）
  let poKu: GufaFumingResult["poKu"] = null;
  let poCai: GufaFumingResult["poCai"] = null;
  for (const { element } of sources) {
    for (const zhi of allBranches) {
      const stage = stageOf(element, zhi);
      const chong = LIU_CHONG[zhi];
      if (!chong || !allBranches.includes(chong) || chong === zhi) continue;
      if (stage === "墓") poKu = poKu ?? { zhi, chong };
      else if (["长生", "临官", "帝旺"].includes(stage)) poCai = poCai ?? { zhi, chong };
    }
  }

  const anyTou = caiChecks.some((c) => c.stemsOnChart.length > 0);
  const anyYouQi = caiChecks.some((c) => c.youQi);
  let level: GufaFumingResult["level"] = "不主富";
  if (anyTou && anyYouQi && !poKu) level = "巨富";
  else if (anyTou && anyYouQi && poKu) level = "富而先盛后替";
  else if (sanheJuYouQi || (!anyTou && anyYouQi)) level = "中等富";

  const caveats: string[] = [];
  if (poKu) caveats.push(`破库：${poKu.zhi}${poKu.chong}相冲——原文："辰戌相冲，谓之破库……虽先享大富，而末后零替"（猗顿例；《理愚歌》："土崩瓦解自衰替，有始无终应困穷"）。`);
  if (poCai) caveats.push(`破财警示：财星${poCai.zhi}${poCai.chong}相冲（"寅申相冲，谓之破财"）。校勘登记：陶朱例同有寅申冲而原文断"敌国富"未降级，故破财仅警示不降级。`);
  if (!anyYouQi && !sanheJuYouQi) caveats.push(`《珞琭子》："财绝命衰，总见禄而不富"。`);

  const passages: GufaPassage[] = [
    { book: "三车一览·卷八·论富命", text: "若或合格，贵神相助，天元不秀，得地元气厚，必为富也。" },
    { book: "三车一览·卷八·论富命", text: "但要财气乘生旺者为佳……皆可以为富足之命，加以运气相扶，必主大发财禄。" },
  ];
  if (level === "中等富") passages.push({ book: "三车一览·卷八·论富命", text: "亦谓之财局有气，只是此等不为巨富，而亦可以谓之中等矣。" });

  return { yearGan, yearNayin, caiChecks, sanheJuYouQi, poKu, poCai, level, caveats, passages };
}

// ─────────────────────────────────────────────────────────────
// 二、推阴人命吉凶（三车一览·卷八）
// ─────────────────────────────────────────────────────────────

export interface GufaFemaleCheck {
  rule: string;
  hit: boolean;
  detail: string;
  passage: GufaPassage;
  /** true=原文明确定义可判；false=语义存疑仅登记不判（诚实化） */
  decisive: boolean;
}

export interface GufaFemaleResult {
  checks: GufaFemaleCheck[];
  hits: string[];
  /** 诚实化：本模块不输出断语权重评分，需 case 库校验后再评估（见整合分析报告） */
  scoringNote: string;
}

function getTianyiZhi(gan: string): string[] {
  if (["甲", "戊", "庚"].includes(gan)) return ["丑", "未"];
  if (["乙", "己"].includes(gan)) return ["子", "申"];
  if (["丙", "丁"].includes(gan)) return ["亥", "酉"];
  if (["壬", "癸"].includes(gan)) return ["卯", "巳"];
  if (gan === "辛") return ["午", "寅"];
  return [];
}

function getYimaZhi(z: string): string {
  if (["申", "子", "辰"].includes(z)) return "寅";
  if (["寅", "午", "戌"].includes(z)) return "申";
  if (["巳", "酉", "丑"].includes(z)) return "亥";
  if (["亥", "卯", "未"].includes(z)) return "巳";
  return "";
}

function getTaohuaZhi(z: string): string {
  if (["申", "子", "辰"].includes(z)) return "酉";
  if (["寅", "午", "戌"].includes(z)) return "卯";
  if (["巳", "酉", "丑"].includes(z)) return "午";
  if (["亥", "卯", "未"].includes(z)) return "子";
  return "";
}

/**
 * 《三车一览·卷八·推阴人命吉凶》校勘实装。
 * 仅实装原文明确定义的条目；语义存疑者登记原文与存疑原因，不臆造判定（decisive=false）。
 */
export function analyzeGufaFemale(chart: GufaChart): GufaFemaleResult {
  const checks: GufaFemaleCheck[] = [];
  const stems = [chart.year.gan, chart.month.gan, chart.day.gan, chart.hour.gan];
  const branches = [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi];

  // 1. 桃花刹（沈芝歌诀四句全明示：年支三合局起，见其位）
  const taohuaZhi = getTaohuaZhi(chart.year.zhi);
  const taohuaHits = taohuaZhi ? branches.filter((z) => z === taohuaZhi).length : 0;
  checks.push({
    rule: "桃花刹",
    hit: taohuaHits > 0,
    detail: taohuaHits > 0
      ? `年支${chart.year.zhi}起桃花位在${taohuaZhi}，四柱见${taohuaHits}处`
      : `年支${chart.year.zhi}起桃花位在${taohuaZhi || "无"}，四柱未见`,
    passage: { book: "三车一览·卷八·推阴人命引沈芝", text: "巳酉丑骑马街头走（巳酉丑生人见午），亥卯未鼠子须堪避（见子），寅午戌兔子门前立（见卯），申子辰逢鸡夜不眠（见酉）。" },
    decisive: true,
  });

  // 2. 双鸳合：①一对干双见（"一巳见两甲、一乙见二庚"）②两对不同对合（"四柱干元有甲己、有乙庚"）
  const HE_PAIRS: Array<[string, string]> = [["甲", "己"], ["乙", "庚"], ["丙", "辛"], ["丁", "壬"], ["戊", "癸"]];
  const heHits: string[] = [];
  for (const [a, b] of HE_PAIRS) {
    const ca = stems.filter((g) => g === a).length;
    const cb = stems.filter((g) => g === b).length;
    if (ca >= 1 && cb >= 1) {
      if ((ca >= 2 || cb >= 2) && ca + cb >= 3) heHits.push(`${a}${b}×双见`);
      else heHits.push(`${a}${b}`);
    }
  }
  const doubleHit = heHits.some((h) => h.includes("双见"));
  checks.push({
    rule: "双鸳合",
    hit: doubleHit || heHits.length >= 2,
    detail: doubleHit || heHits.length >= 2
      ? `四柱对合犯双鸳：${heHits.join("、")}`
      : heHits.length === 1 ? `仅一组对合（${heHits[0]}），不犯双鸳` : "无两两对合",
    passage: { book: "三车一览·卷八·推阴人命", text: "或是四柱干元有甲己、有乙庚，但是四柱中两两对合，皆谓之双鸳合。女命有之，皆为不良。" },
    decisive: true,
  });

  // 3. 贵人丛杂（司马季主）
  const tianyiZhis = new Set([...getTianyiZhi(chart.year.gan), ...getTianyiZhi(chart.day.gan)]);
  const tianyiHits = branches.filter((z) => tianyiZhis.has(z));
  checks.push({
    rule: "贵人丛杂",
    hit: tianyiHits.length >= 2,
    detail: tianyiHits.length >= 2
      ? `天乙贵人位（年干${chart.year.gan}/日干${chart.day.gan}所贵）四柱见${tianyiHits.length}处（${tianyiHits.join("、")}）`
      : `贵人见${tianyiHits.length}处（"贵人一者为良"）`,
    passage: { book: "三车一览·卷八·推阴人命引司马季主", text: "女人推命，贵人一者为良，若丛杂合多，不妮即妓。" },
    decisive: true,
  });

  // 4. 驿马遇贵人（《神白经》）
  const yimaZhi = getYimaZhi(chart.year.zhi);
  const yimaTianyiHit = yimaZhi ? tianyiZhis.has(yimaZhi) && branches.includes(yimaZhi) : false;
  checks.push({
    rule: "驿马遇贵人",
    hit: yimaTianyiHit,
    detail: yimaTianyiHit
      ? `年支驿马位${yimaZhi}恰为天乙贵人位且四柱见之`
      : `驿马位${yimaZhi || "无"}与贵人位不相犯`,
    passage: { book: "三车一览·卷八·推阴人命引《神白经》", text: "驿马遇贵人，终竟落风尘。" },
    decisive: true,
  });

  // 5. 朝元羊刃（原文仅明示甲/卯一例："卯生之人见甲日与甲时"；"辰日而时干见乙"变体存疑登记不判）
  const chaoyuanHit = chart.year.zhi === "卯" && (chart.day.gan === "甲" || chart.hour.gan === "甲");
  checks.push({
    rule: "朝元羊刃",
    hit: chaoyuanHit,
    detail: chaoyuanHit
      ? "卯年生人，日干或时干见甲——原文：「卯生之人见甲日与甲时」之类"
      : "年支非卯或日时无甲透（阳刃位干不朝元）",
    passage: { book: "三车一览·卷八·推阴人命引《源髓歌》", text: "或时藏刃入于胎，日刃或朝时上来……妇人之命若如此，敢断定忧生产死。朝元羊刃者，喻如卯生之人见甲日与甲时之类。" },
    decisive: true,
  });
  checks.push({
    rule: "朝元羊刃·阴干变体（辰日时干乙）",
    hit: false,
    detail: "原文「或辰日而时干见乙」语义存疑（辰为乙之刃位一说无独立古证），仅登记原文不判定",
    passage: { book: "三车一览·卷八·推阴人命", text: "或辰日而时干见乙，此皆谓之朝元羊刃。" },
    decisive: false,
  });

  // 6. 卯酉时生叠加警示（"更加卯酉二时生，若免堕胎应克子"）
  const maoYouShi = chart.hour.zhi === "卯" || chart.hour.zhi === "酉";
  checks.push({
    rule: "卯酉时叠加",
    hit: maoYouShi,
    detail: maoYouShi ? `时支${chart.hour.zhi}——卯酉二时生，叠加桃花/羊刃犯之则堕胎克子警示` : "时支非卯酉",
    passage: { book: "三车一览·卷八·推阴人命引《源髓歌》", text: "更加卯酉二时生，若免堕胎应克子。" },
    decisive: true,
  });

  // 存疑登记（不判定，诚实化）：神白经"带禄入生旺/入衰乡"的"生旺"基准原文未明示；"临官帝旺全"属夫妻二命合婚对比，非单盘可判
  checks.push({
    rule: "带禄入生旺（《神白经》）",
    hit: false,
    detail: "存疑不判：「带禄入生旺，产死遭人谤」之「生旺」基准（年干禄？日干禄？以何五行论生旺）原文未明示，需人工进一步校勘",
    passage: { book: "三车一览·卷八·推阴人命引《神白经》", text: "带禄入生旺，产死遭人谤。带禄入衰乡，虽祸未为殃。" },
    decisive: false,
  });
  checks.push({
    rule: "临官帝旺全（夫妻相敌）",
    hit: false,
    detail: "存疑不判：属夫妻二命合婚对比（「相敌者，谓夫妻二命相强相压」），单盘不可判，归合婚模块候选",
    passage: { book: "三车一览·卷八·推阴人命引《源髓歌》", text: "临官帝旺未为好，再嫁重婚亦早。若还相敌作夫妻，头男头女当见夭。" },
    decisive: false,
  });

  const hits = checks.filter((c) => c.hit && c.decisive).map((c) => c.rule);
  return {
    checks,
    hits,
    scoringNote: "断语类输出仅结构化核对+原文引证，不做数值权重评分；权重需 case 库校验后再评估（诚实化登记）。",
  };
}
