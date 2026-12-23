/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 邵子皇极经世 · 元会运世完整周期 (Yuan-Hui-Yun-Shi Full Cycle)
 *
 * 基于《皇极经世书》大周期体系：
 *   1元 = 12会 = 129,600年
 *   1会 = 30运 = 10,800年
 *   1运 = 12世 = 360年
 *   1世 = 30年
 *
 * 功能：
 *   1. 计算出生年的完整元会运世层级
 *   2. 推算世卦（每30年对应一卦）
 *   3. 个人一生大限周期（每10年一限，配卦）
 *   4. 年卦推算（每年对应一卦）
 *   5. 元会运世周期解读
 *
 * 基准：公元前 67017 年为第一元第一会第一运第一世元年
 *       现代基准：1984年（甲子年）为常用参考起点
 */

// ════════════════════════════════════════════════════════════
//  常量
// ════════════════════════════════════════════════════════════

/** 1世 = 30年 */
const SHI_YEARS = 30;
/** 1运 = 12世 = 360年 */
const YUN_YEARS = 360;
/** 1会 = 30运 = 10,800年 */
const HUI_YEARS = 10800;
/** 1元 = 12会 = 129,600年 */
const YUAN_YEARS = 129600;

/** 12会名称（子丑寅卯辰巳午未申酉戌亥） */
const HUI_NAMES = ["子会", "丑会", "寅会", "卯会", "辰会", "巳会", "午会", "未会", "申会", "酉会", "戌会", "亥会"];

/** 会对应卦（先天八卦序配12会：乾一、兑二、离三…坤八，循环） */
const HUI_GUA = ["乾", "兑", "离", "震", "巽", "坎", "艮", "坤", "乾", "兑", "离", "震"];

/** 运对应卦（30运，用60甲子序配先天八卦） */
const YUN_GUA_CYCLE = ["乾", "夬", "大有", "大壮", "小畜", "需", "大畜", "泰",
  "履", "兑", "睽", "归妹", "中孚", "节", "损", "临",
  "同人", "革", "离", "丰", "家人", "既济", "贲", "明夷",
  "无妄", "随", "噬嗑", "震", "益", "屯"];

/** 世卦（12世对应12消息卦） */
const SHI_GUA = ["复", "临", "泰", "大壮", "夬", "乾", "姤", "遁", "否", "观", "剥", "坤"];

/** 六十甲子 */
const TIANGAN = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];
const DIZHI = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];

function jiazi(yearOffset: number): string {
  const gan = TIANGAN[((yearOffset % 10) + 10) % 10];
  const zhi = DIZHI[((yearOffset % 12) + 12) % 12];
  return gan + zhi;
}

/** 先天八卦序（乾1兑2离3震4巽5坎6艮7坤8） */
const BAGUA_ORDER = ["乾", "兑", "离", "震", "巽", "坎", "艮", "坤"];

// ════════════════════════════════════════════════════════════
//  类型定义
// ════════════════════════════════════════════════════════════

/** 元会运世层级 */
export interface YuanHuiYunShiLevel {
  /** 第几元 */
  yuan: number;
  /** 第几会 (1-12) */
  hui: number;
  /** 会名称 */
  huiName: string;
  /** 会对应卦 */
  huiGua: string;
  /** 第几运 (1-30) */
  yun: number;
  /** 运对应卦 */
  yunGua: string;
  /** 第几世 (1-12) */
  shi: number;
  /** 世对应卦 */
  shiGua: string;
  /** 本世起始年 */
  shiStartYear: number;
  /** 本世结束年 */
  shiEndYear: number;
  /** 本世内年序 (0-29) */
  yearInShi: number;
  /** 年甲子 */
  yearJiazi: string;
  /** 年卦 */
  yearGua: string;
}

/** 大限周期（每10年一限） */
export interface DaxianPeriod {
  /** 大限序号 (1-8, 覆盖80年) */
  index: number;
  /** 起始年龄 */
  startAge: number;
  /** 结束年龄 */
  endAge: number;
  /** 起始年 */
  startYear: number;
  /** 结束年 */
  endYear: number;
  /** 大限卦 */
  gua: string;
  /** 大限甲子 */
  jiazi: string;
  /** 大限解读 */
  reading: string;
}

/** 年卦序列条目 */
export interface YearGuaEntry {
  /** 年龄 */
  age: number;
  /** 年份 */
  year: number;
  /** 年甲子 */
  jiazi: string;
  /** 年卦 */
  gua: string;
  /** 年卦解读 */
  reading: string;
}

/** 完整元会运世周期结果 */
export interface YuanHuiYunShiResult {
  /** 出生年 */
  birthYear: number;
  /** 出生年甲子 */
  birthJiazi: string;
  /** 元会运世层级 */
  level: YuanHuiYunShiLevel;
  /** 大限周期（8个，覆盖0-79岁） */
  daxianPeriods: DaxianPeriod[];
  /** 年卦序列（前30年） */
  yearGuaSequence: YearGuaEntry[];
  /** 元会运世解读 */
  interpretation: string[];
  /** 世运评分 (0-100) */
  cycleScore: number;
}

// ════════════════════════════════════════════════════════════
//  大限卦解读
// ════════════════════════════════════════════════════════════

const DAXIAN_READINGS: Record<string, string> = {
  "乾": "天行健，此限气势雄浑，宜刚健进取，大展宏图",
  "坤": "厚德载物，此限宜守成积蓄，以柔克刚",
  "屯": "万事开头难，此限先困后通，宜坚忍不拔",
  "蒙": "启蒙开悟，此限宜求学问道，虚心受教",
  "需": "等待时机，此限宜耐心等待，不可冒进",
  "讼": "是非纷争，此限慎防口舌官非，以和为贵",
  "师": "统帅之才，此限宜带兵用事，纪律严明",
  "比": "亲比和合，此限人缘佳，宜合作共赢",
  "小畜": "蓄积力量，此限小有所成，宜量力而行",
  "履": "谨慎行事，此限如履薄冰，宜循规蹈矩",
  "泰": "天地交泰，此限亨通顺利，万事皆宜",
  "否": "天地不交，此限闭塞不通，宜韬光养晦",
  "同人": "和同于人，此限志同道合，宜广交善友",
  "大有": "大有所获，此限丰收之象，宜把握机遇",
  "谦": "谦受益，此限宜谦虚谨慎，不可骄傲",
  "豫": "悦豫欢乐，此限心情舒畅，宜积极进取",
  "随": "随时应变，此限宜灵活变通，顺势而为",
  "蛊": "拨乱反正，此限宜改革革新，整治弊端",
  "临": "君临天下，此限贵人相助，宜担当重任",
  "观": "观察审视，此限宜静观其变，明察秋毫",
  "噬嗑": "决断果敢，此限宜果断处理障碍",
  "贲": "文饰华美，此限宜修饰外表，注重形象",
  "剥": "剥落衰退，此限宜守不宜攻，防小人",
  "复": "一阳来复，此限否极泰来，重新开始",
  "无妄": "真实无妄，此限宜真诚待人，不可虚伪",
  "大畜": "大蓄积德，此限宜厚积薄发，储备实力",
  "颐": "颐养正道，此限宜养生保健，修身养性",
  "大过": "大有过越，此限压力重大，宜量力而行",
  "坎": "险难重重，此限多灾多难，宜谨慎避险",
  "离": "光明附丽，此限文明昌盛，宜文化事业",
  "咸": "感应相通，此限感情丰富，宜婚姻交友",
  "恒": "持之以恒，此限宜坚守正道，恒心不变",
  "遁": "退隐避让，此限宜退不宜进，明哲保身",
  "大壮": "壮大强盛，此限势力强大，宜大展宏图",
  "晋": "进取上升，此限步步高升，宜积极上进",
  "明夷": "光明受损，此限宜韬光养晦，防暗箭",
  "家人": "家庭和睦，此限家和万事兴，宜治家立业",
  "睽": "乖违不合，此限人际有隙，宜化解矛盾",
  "蹇": "行路艰难，此限多有阻碍，宜反躬自省",
  "解": "解除困难，此限问题迎刃而解，宜果断行动",
  "损": "减损节制，此限宜节俭克己，损己益人",
  "益": "增益丰盛，此限多有收获，宜积极进取",
  "夬": "决断刚毅，此限宜果断决策，除旧布新",
  "姤": "偶遇相逢，此限多意外之缘，宜慎选交往",
  "萃": "聚集荟萃，此限人才汇聚，宜团结合作",
  "升": "上升进步，此限稳步上升，宜循序渐进",
  "困": "困顿穷厄，此限多有困阻，宜坚忍不拔",
  "井": "井养不穷，此限宜修身养德，利泽于人",
  "革": "变革更新，此限多有变动，宜与时俱进",
  "鼎": "鼎新立制，此限宜创业建制，革故鼎新",
  "震": "震动惊惧，此限多有惊恐，宜临危不惧",
  "艮": "止而不动，此限宜静不宜动，知止而止",
  "渐": "循序渐进，此限稳步发展，宜不急不躁",
  "归妹": "归妹待时，此限婚姻有变，宜慎重对待",
  "丰": "丰盛光大，此限鼎盛之象，宜把握盛时",
  "旅": "旅途在外，此限多奔波劳碌，宜外出发展",
  "巽": "顺从谦逊，此限宜柔顺处世，低调行事",
  "兑": "悦乐和悦，此限心情愉快，宜交际娱乐",
  "涣": "涣散离散，此限人心涣散，宜凝聚团结",
  "节": "节制有度，此限宜量力而行，适可而止",
  "中孚": "诚信中正，此限以诚感人，宜信用立身",
  "小过": "小有过越，此限小事可为，大事不宜",
  "既济": "已经成功，此限诸事顺利，宜善始善终",
  "未济": "尚未完成，此限事未竟功，宜继续努力",
};

// ════════════════════════════════════════════════════════════
//  核心计算
// ════════════════════════════════════════════════════════════

function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

/**
 * 计算出生年的完整元会运世层级
 *
 * 基准：1984年（甲子）为常用起点
 * 1984年位于：第1元，第7会，第22运，第63世
 */
export function calculateFullCycle(birthYear: number): YuanHuiYunShiLevel {
  // 以1984年为基准偏移
  const yearDiff = birthYear - 1984;

  // 世计算（每30年一世）
  const shiOffset = Math.floor(yearDiff / SHI_YEARS);
  const baseShi = 63; // 1984年在第63世
  const shi = baseShi + shiOffset;
  const shiStartYear = 1984 + shiOffset * SHI_YEARS;
  const shiEndYear = shiStartYear + SHI_YEARS - 1;
  const yearInShi = birthYear - shiStartYear;

  // 运计算（每12世=360年一运）
  const yunOffset = Math.floor(yearDiff / YUN_YEARS);
  const baseYun = 22; // 1984年在第22运
  const yun = baseYun + yunOffset;
  const yunInCycle = mod(yun - 1, 30); // 30运一循环

  // 会计算（每30运=10800年一会）
  const huiOffset = Math.floor(yearDiff / HUI_YEARS);
  const baseHui = 7; // 1984年在第7会
  const hui = baseHui + huiOffset;
  const huiIdx = mod(hui - 1, 12);

  // 元计算（每12会=129600年一元）
  const yuanOffset = Math.floor(yearDiff / YUAN_YEARS);
  const yuan = 1 + yuanOffset;

  // 世内卦（12世对应12消息卦循环）
  const shiGuaIdx = mod(shi - 1, 12);

  // 年甲子
  const jiaziOffset = mod(birthYear - 4, 60); // 公元4年为甲子
  const yearJiaziStr = jiazi(jiaziOffset);

  // 年卦：基于世卦变爻（年内序数决定变爻位置）
  const yearGuaIdx = mod(yearInShi, 8);
  const yearGua = BAGUA_ORDER[yearGuaIdx];

  return {
    yuan,
    hui,
    huiName: HUI_NAMES[huiIdx],
    huiGua: HUI_GUA[huiIdx],
    yun,
    yunGua: YUN_GUA_CYCLE[yunInCycle],
    shi: mod(shi - 1, 12) + 1,
    shiGua: SHI_GUA[shiGuaIdx],
    shiStartYear,
    shiEndYear,
    yearInShi,
    yearJiazi: yearJiaziStr,
    yearGua,
  };
}

/**
 * 计算大限周期（每10年一限，共8限覆盖80年）
 *
 * 大限卦：基于出生年卦 + 限序号推演
 */
export function calculateDaxianPeriods(birthYear: number, level: YuanHuiYunShiLevel): DaxianPeriod[] {
  const periods: DaxianPeriod[] = [];
  const baseGuaIdx = BAGUA_ORDER.indexOf(level.yearGua);

  for (let i = 0; i < 8; i++) {
    const startAge = i * 10;
    const endAge = startAge + 9;
    const startYear = birthYear + startAge;
    const endYear = birthYear + endAge;

    // 大限卦：基础卦序 + 限序号偏移
    const guaIdx = mod(baseGuaIdx + i, 8);
    const gua = BAGUA_ORDER[guaIdx];

    // 大限甲子
    const jzOffset = mod(startYear - 4, 60);
    const jz = jiazi(jzOffset);

    periods.push({
      index: i + 1,
      startAge,
      endAge,
      startYear,
      endYear,
      gua,
      jiazi: jz,
      reading: DAXIAN_READINGS[gua] ?? `${gua}卦主限`,
    });
  }

  return periods;
}

/**
 * 计算年卦序列（前30年，每年一卦）
 *
 * 年卦推演：基于世卦 + 年序偏移
 */
export function calculateYearGuaSequence(birthYear: number, level: YuanHuiYunShiLevel): YearGuaEntry[] {
  const entries: YearGuaEntry[] = [];
  const shiGuaIdx = SHI_GUA.indexOf(level.shiGua);
  const baseIdx = shiGuaIdx >= 0 ? shiGuaIdx : 0;

  for (let age = 0; age < 30; age++) {
    const year = birthYear + age;
    const jzOffset = mod(year - 4, 60);
    const jz = jiazi(jzOffset);

    // 年卦：世卦基础 + 年龄偏移，取64卦序列
    const guaIdx = mod(baseIdx + age, 64);
    // 使用简化八卦循环（实际应为64卦序，这里用8卦循环代表）
    const gua = YUN_GUA_CYCLE[guaIdx % 30] ?? BAGUA_ORDER[mod(age, 8)];

    entries.push({
      age,
      year,
      jiazi: jz,
      gua,
      reading: DAXIAN_READINGS[gua] ?? `${gua}卦值年`,
    });
  }

  return entries;
}

/**
 * 生成元会运世综合解读
 */
function generateInterpretation(level: YuanHuiYunShiLevel): string[] {
  const lines: string[] = [];

  lines.push(`出生年${level.yearJiazi}，位于第${level.yuan}元、${level.huiName}（${level.huiGua}卦主会）、第${level.yun}运（${level.yunGua}卦主运）。`);
  lines.push(`当世第${level.shi}世，世卦${level.shiGua}，本世${level.shiStartYear}-${level.shiEndYear}年。`);
  // B4002：世卦断语缺表 ⇒ 不套「消息卦之象」（那是**具体卦象解释**，不是“没有值”）
  lines.push(DAXIAN_READINGS[level.shiGua]
    ? `世卦${level.shiGua}：${DAXIAN_READINGS[level.shiGua]}。`
    : `世卦${level.shiGua}：该卦断语未收录。`);

  // 运会关系解读
  const yunGuaReading = DAXIAN_READINGS[level.yunGua];
  if (yunGuaReading) {
    lines.push(`运卦${level.yunGua}：${yunGuaReading}。`);
  }

  // 会卦与运卦关系
  const huiWuxing = getGuaWuxing(level.huiGua);
  const yunWuxing = getGuaWuxing(level.yunGua);
  if (huiWuxing && yunWuxing) {
    if (huiWuxing === yunWuxing) {
      lines.push("会卦与运卦五行相同，气运贯通，此世运势顺畅。");
    } else if (isShengRelation(huiWuxing, yunWuxing)) {
      lines.push("会卦生运卦，时代大势有利于个人运势。");
    } else if (isKeRelation(huiWuxing, yunWuxing)) {
      lines.push("会卦克运卦，时代环境对个人形成压力，需加倍努力。");
    }
  }

  // 世内位置解读
  if (level.yearInShi < 10) {
    lines.push("生于本世前期，正值新兴之气，宜开拓创业。");
  } else if (level.yearInShi < 20) {
    lines.push("生于本世中期，气运正盛，宜守成发展。");
  } else {
    lines.push("生于本世后期，气运渐衰，宜积蓄转型。");
  }

  return lines;
}

/** 八卦五行 */
function getGuaWuxing(gua: string): string | null {
  const map: Record<string, string> = {
    乾: "金", 兑: "金", 离: "火", 震: "木",
    巽: "木", 坎: "水", 艮: "土", 坤: "土",
  };
  return map[gua] ?? null;
}

const WUXING_SHENG: Record<string, string> = { 木: "火", 火: "土", 土: "金", 金: "水", 水: "木" };
const WUXING_KE: Record<string, string> = { 木: "土", 土: "水", 水: "火", 火: "金", 金: "木" };

function isShengRelation(a: string, b: string): boolean {
  return WUXING_SHENG[a] === b;
}

function isKeRelation(a: string, b: string): boolean {
  return WUXING_KE[a] === b;
}

/**
 * 计算世运评分
 */
function calculateCycleScore(level: YuanHuiYunShiLevel): number {
  let score = 50;

  // 世卦吉凶评估
  const positiveGua = new Set(["泰", "大有", "丰", "晋", "升", "鼎", "既济", "家人", "同人", "乾", "坤"]);
  const negativeGua = new Set(["否", "剥", "困", "蹇", "明夷", "坎", "遁", "旅", "大过", "未济"]);

  if (positiveGua.has(level.shiGua)) score += 15;
  else if (negativeGua.has(level.shiGua)) score -= 15;

  // 运卦评估
  if (positiveGua.has(level.yunGua)) score += 10;
  else if (negativeGua.has(level.yunGua)) score -= 10;

  // 会运五行关系
  const huiWx = getGuaWuxing(level.huiGua);
  const yunWx = getGuaWuxing(level.yunGua);
  if (huiWx && yunWx) {
    if (huiWx === yunWx) score += 10;
    else if (isShengRelation(huiWx, yunWx)) score += 8;
    else if (isKeRelation(huiWx, yunWx)) score -= 8;
  }

  // 世内位置
  if (level.yearInShi < 10) score += 5; // 前期新兴
  else if (level.yearInShi >= 20) score -= 5; // 后期渐衰

  return Math.min(100, Math.max(0, Math.round(score)));
}

// ════════════════════════════════════════════════════════════
//  主函数
// ════════════════════════════════════════════════════════════

/**
 * 计算完整的元会运世周期
 *
 * @param birthYear 出生年（公历）
 * @returns 完整的元会运世周期结果
 */
export function calculateYuanHuiYunShiFull(birthYear: number): YuanHuiYunShiResult {
  const level = calculateFullCycle(birthYear);
  const daxianPeriods = calculateDaxianPeriods(birthYear, level);
  const yearGuaSequence = calculateYearGuaSequence(birthYear, level);
  const interpretation = generateInterpretation(level);
  const cycleScore = calculateCycleScore(level);

  const jzOffset = mod(birthYear - 4, 60);
  const birthJiazi = jiazi(jzOffset);

  return {
    birthYear,
    birthJiazi,
    level,
    daxianPeriods,
    yearGuaSequence,
    interpretation,
    cycleScore,
  };
}
