/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 飞星四化·宫位转换法（梁派核心技术）
 *
 * 宫位转换法原理：
 *   以某个宫位为"太极点"（当作新的命宫），重新分析其他宫位的含义。
 *   十二宫逆布（B229 勘误，《全书》第二十一「男女俱从逆转」；B315 头注示例勘误）：
 *   新兄弟宫 = 太极点地支逆退一宫 = 原宫序 (taiji+1)。
 *   故：以财帛宫为太极点 → 财帛的兄弟宫 = 原疾厄宫（飞星派财库位）；
 *   原命宫在财帛太极下为「财帛的官禄宫」（原序0→新序8=官禄）。
 *
 *   12种太极点转换 × 每种12宫 = 144种宫位新含义
 */

import type { ZiweiChart, ZiweiPalace } from "./ziwei_engine.ts";
import { PALACE_NAMES, PALACE_INDEX } from "./ziwei_palace_config.ts";

// ============================================================================
// 接口定义
// ============================================================================

export interface TransformedPalace {
  /** 转换后的宫位含义名称（如"财帛的兄弟宫"） */
  palaceName: string;
  /** 原始宫位名 */
  originalName: string;
  /** 原始宫位索引 */
  originalIndex: number;
  /** 该宫位的主星 */
  stars: string[];
  /** 辅星 */
  auxStars: string[];
  /** 煞星 */
  shaStars: string[];
  /** 亮度 */
  brightness: string;
  /** 分析文本 */
  analysis: string;
}

export interface PalaceTransformResult {
  /** 原始宫位名（用作太极点的宫位） */
  originalPalace: string;
  /** 新太极点（作为命宫的宫位名） */
  newTaiJi: string;
  /** 太极点宫位索引 */
  taijiIndex: number;
  /** 转换后的十二宫 */
  transformedPalaces: TransformedPalace[];
  /** 综合分析 */
  summary: string;
  /** 关注领域标签 */
  focusDomain: string;
}

// ============================================================================
// 太极点转换含义配置
// ============================================================================

/** 以某宫为太极点时，该转换的核心关注领域 */
const TAIJI_FOCUS: Record<string, { domain: string; summary: string }> = {
  "命宫":   { domain: "命主格局",   summary: "以命宫为太极点：回归本命，分析先天格局与一生基调" },
  "兄弟":   { domain: "兄弟同辈",   summary: "以兄弟宫为太极点：分析兄弟朋友关系及同辈助力" },
  "夫妻":   { domain: "婚姻质量",   summary: "以夫妻宫为太极点：深入分析婚姻感情与配偶特质" },
  "子女":   { domain: "子女晚辈",   summary: "以子女宫为太极点：分析子女缘分、晚辈及桃花" },
  "财帛":   { domain: "赚钱能力",   summary: "以财帛宫为太极点：深入分析求财能力与理财观念" },
  "疾厄":   { domain: "健康状况",   summary: "以疾厄宫为太极点：深入分析体质倾向与健康隐患" },
  "迁移":   { domain: "外出际遇",   summary: "以迁移宫为太极点：分析外出发展及贵人际遇" },
  "交友":   { domain: "人脉关系",   summary: "以交友宫为太极点：分析朋友下属关系及人际网络" },
  "官禄":   { domain: "事业发展",   summary: "以官禄宫为太极点：深入分析事业方向与功名成就" },
  "田宅":   { domain: "家宅不动产", summary: "以田宅宫为太极点：分析家宅运势及不动产投资" },
  "福德":   { domain: "精神福报",   summary: "以福德宫为太极点：分析精神享受、祖上阴德及内心" },
  "父母":   { domain: "长辈荫庇",   summary: "以父母宫为太极点：分析父母缘分及长辈助力" },
};

/** 十二宫转换后的含义解读规则（以新命宫为基准） */
const TRANSFORM_MEANINGS: Record<string, Record<string, string>> = {
  "命宫": {
    "命宫": "本命格局，先天禀赋与一生基调",
    "兄弟": "兄弟助力，同辈朋友关系",
    "夫妻": "婚姻感情，配偶特质",
    "子女": "子女缘分，晚辈桃花",
    "财帛": "求财能力，理财观念",
    "疾厄": "体质健康，疾病倾向",
    "迁移": "外出际遇，贵人运",
    "交友": "人脉网络，下属关系",
    "官禄": "事业方向，功名成就",
    "田宅": "家宅运势，不动产",
    "福德": "精神享受，福报深浅",
    "父母": "父母缘分，长辈助力",
  },
  "财帛": {
    "命宫": "财帛的命宫=赚钱的主体能力与求财格局",
    "兄弟": "财帛的兄弟宫=理财能力、资金流动性",
    "夫妻": "财帛的夫妻宫=投资合伙、婚后财运",
    "子女": "财帛的子女宫=投资获利、偏财收益",
    "财帛": "财帛的财帛宫=财源的财源、二级收入",
    "疾厄": "财帛的疾厄宫=因病破财、健康支出",
    "迁移": "财帛的迁移宫=外地求财、出差营利",
    "交友": "财帛的交友宫=朋友带财、人脉变现",
    "官禄": "财帛的官禄宫=事业收入、正财来源",
    "田宅": "财帛的田宅宫=置产能力、房产投资",
    "福德": "财帛的福德宫=财的心态、舍得程度",
    "父母": "财帛的父母宫=遗产继承、长辈资助",
  },
  "官禄": {
    "命宫": "官禄的命宫=事业的主体格局与职业倾向",
    "兄弟": "官禄的兄弟宫=事业同辈、同事竞争",
    "夫妻": "官禄的夫妻宫=配偶对事业的影响",
    "子女": "官禄的子女宫=下属员工、学生弟子",
    "财帛": "官禄的财帛宫=事业带来的收入",
    "疾厄": "官禄的疾厄宫=工作压力、过劳风险",
    "迁移": "官禄的迁移宫=外地发展、出差公干",
    "交友": "官禄的交友宫=职场人脉、客户关系",
    "官禄": "官禄的官禄宫=事业的事业、二级事业",
    "田宅": "官禄的田宅宫=办公场所、店面厂房",
    "福德": "官禄的福德宫=事业心态、工作满足感",
    "父母": "官禄的父母宫=上司领导、师长提携",
  },
  "夫妻": {
    "命宫": "夫妻的命宫=配偶的主体特质与婚姻格局",
    "兄弟": "夫妻的兄弟宫=配偶的兄弟、姻亲关系",
    "夫妻": "夫妻的夫妻宫=婚姻的婚姻、二次婚姻",
    "子女": "夫妻的子女宫=婚后子女、共同育儿",
    "财帛": "夫妻的财帛宫=配偶的财运、婚后财务",
    "疾厄": "夫妻的疾厄宫=配偶的健康、婚姻压力",
    "迁移": "夫妻的迁移宫=异地姻缘、配偶外出",
    "交友": "夫妻的交友宫=配偶的朋友、社交圈",
    "官禄": "夫妻的官禄宫=配偶的事业、婚姻对事业影响",
    "田宅": "夫妻的田宅宫=共同居所、婚房",
    "福德": "夫妻的福德宫=婚姻幸福感、内心满足",
    "父母": "夫妻的父母宫=公婆岳父母、长辈对婚姻影响",
  },
  "疾厄": {
    "命宫": "疾厄的命宫=健康的主体格局与体质基调",
    "兄弟": "疾厄的兄弟宫=同辈健康、遗传体质",
    "夫妻": "疾厄的夫妻宫=配偶健康、房事养生",
    "子女": "疾厄的子女宫=生育能力、子女健康",
    "财帛": "疾厄的财帛宫=医疗支出、健康投资",
    "疾厄": "疾厄的疾厄宫=疾病的疾病、深层隐患",
    "迁移": "疾厄的迁移宫=外出健康风险、水土不服",
    "交友": "疾厄的交友宫=社交对健康影响",
    "官禄": "疾厄的官禄宫=职业病、工作致病",
    "田宅": "疾厄的田宅宫=居住环境致病、风水",
    "福德": "疾厄的福德宫=心理健康、精神疾病",
    "父母": "疾厄的父母宫=遗传疾病、父母健康",
  },
};

/** 为未单独定义的太极点生成默认含义 */
function getDefaultTransformMeaning(taijiPalace: string, newPalace: string): string {
  const taijiDesc = taijiPalace.replace("宫", "");
  const palaceDesc = newPalace;
  return `以${taijiDesc}为太极点，${palaceDesc}宫代表${taijiDesc}层面的${palaceDesc}事项`;
}

// ============================================================================
// 核心转换函数
// ============================================================================

/**
 * 宫位转换：以指定宫位为太极点，重新解读十二宫
 *
 * @param chart 命盘
 * @param targetPalace 用作太极点的宫位名（如"财帛"、"官禄"等）
 * @returns 转换结果
 */
export function transformPalace(chart: ZiweiChart, targetPalace: string): PalaceTransformResult {
  // 找到目标太极点在命盘中的索引
  const taijiPalace = chart.palaces.find((p) => p.name === targetPalace);
  const taijiIndex = taijiPalace ? taijiPalace.index : chart.mingGong;

  // 计算十二宫位的"事项宫名"在命盘中的实际索引
  // 十二宫逆布（B229 勘误，《全书》第二十一「男女俱从逆转」）：
  // PALACE_NAMES[0]=命宫 对应 mingGong，[1]=兄弟 对应 mingGong-1，[11]=父母 对应 mingGong+1
  const palaceNameToChartIndex = new Map<string, number>();
  for (let i = 0; i < 12; i++) {
    const chartIdx = (chart.mingGong - i + 12) % 12;
    palaceNameToChartIndex.set(PALACE_NAMES[i], chartIdx);
  }

  // 太极点对应的事项宫序号（在PALACE_NAMES中的位置）
  // B3985：太极点宫名缺表 ⇒ 报错（旧写法兜 0=命宫）
  const taijiNameIdx = PALACE_INDEX[targetPalace];
  if (taijiNameIdx === undefined) throw new Error(`太极点定位失败：宫名「${String(targetPalace)}」不在十二宫表内`);

  const transformedPalaces: TransformedPalace[] = [];

  for (let i = 0; i < 12; i++) {
    // 新命宫序号 = i，对应原始事项宫序号 = (taijiNameIdx + i) % 12
    const origNameIdx = (taijiNameIdx + i) % 12;
    const origName = PALACE_NAMES[origNameIdx];
    const chartIdx = palaceNameToChartIndex.get(origName) ?? 0;
    const palace = chart.palaces[chartIdx];

    const newPalaceName = PALACE_NAMES[i]; // 转换后的新宫位名

    // 查找含义
    const meaningsForTaiji = TRANSFORM_MEANINGS[targetPalace];
    let analysis: string;
    if (meaningsForTaiji && meaningsForTaiji[newPalaceName]) {
      analysis = meaningsForTaiji[newPalaceName];
    } else {
      analysis = getDefaultTransformMeaning(targetPalace, newPalaceName);
    }

    // 星曜亮度加成分析
    const starDesc = buildStarDescription(palace);
    if (starDesc) {
      analysis += `。${starDesc}`;
    }

    transformedPalaces.push({
      palaceName: i === 0 ? `${targetPalace}的命宫（新太极点）` : `${targetPalace}的${newPalaceName}`,
      originalName: origName,
      originalIndex: chartIdx,
      stars: palace.mainStars,
      auxStars: palace.auxStars,
      shaStars: palace.shaStars,
      brightness: palace.brightness,
      analysis,
    });
  }

  const focusInfo = TAIJI_FOCUS[targetPalace] || { domain: targetPalace, summary: `以${targetPalace}为太极点分析` };

  return {
    originalPalace: chart.palaces[chart.mingGong]?.name || "命宫",
    newTaiJi: targetPalace,
    taijiIndex,
    transformedPalaces,
    summary: focusInfo.summary,
    focusDomain: focusInfo.domain,
  };
}

/**
 * 分析全部12种太极点转换
 *
 * @param chart 命盘
 * @returns 12种太极点转换结果
 */
export function analyzeAllTransforms(chart: ZiweiChart): PalaceTransformResult[] {
  const results: PalaceTransformResult[] = [];
  for (const palaceName of PALACE_NAMES) {
    results.push(transformPalace(chart, palaceName));
  }
  return results;
}

/**
 * 分析关键太极点转换（命宫、财帛、官禄、夫妻、疾厄）
 *
 * @param chart 命盘
 * @returns 5种关键太极点转换结果
 */
export function analyzeKeyTransforms(chart: ZiweiChart): PalaceTransformResult[] {
  const keyPalaces = ["命宫", "财帛", "官禄", "夫妻", "疾厄"];
  return keyPalaces.map((name) => transformPalace(chart, name));
}

/**
 * 获取特定太极点下某宫位的转换含义
 *
 * @param chart 命盘
 * @param taijiPalace 太极点宫位名
 * @param targetPalaceName 要查询的目标宫位名（原始名）
 * @returns 转换含义文本
 */
export function getTransformedMeaning(
  chart: ZiweiChart,
  taijiPalace: string,
  targetPalaceName: string,
): string | null {
  const result = transformPalace(chart, taijiPalace);
  const found = result.transformedPalaces.find((p) => p.originalName === targetPalaceName);
  return found ? found.analysis : null;
}

// ============================================================================
// 辅助函数
// ============================================================================

/** 构建宫位星曜描述 */
function buildStarDescription(palace: ZiweiPalace): string {
  const parts: string[] = [];

  if (palace.mainStars.length > 0) {
    const mainDesc = palace.mainStars.join("、");
    const bright = palace.brightness && palace.brightness !== "空宫" ? `（${palace.brightness}）` : "";
    parts.push(`主星${mainDesc}${bright}`);
  } else {
    parts.push("空宫无主星，需借对宫分析");
  }

  if (palace.auxStars.length > 0) {
    parts.push(`辅星${palace.auxStars.join("、")}`);
  }

  if (palace.shaStars.length > 0) {
    parts.push(`煞星${palace.shaStars.join("、")}需注意`);
  }

  return parts.join("，");
}

/**
 * 获取宫位转换分析的简明摘要
 */
export function getTransformSummary(result: PalaceTransformResult): string {
  const keyPalaces = result.transformedPalaces.filter(
    (p) => p.stars.length > 0 && (p.palaceName.includes("命宫") ||
           p.palaceName.includes("财帛") ||
           p.palaceName.includes("官禄")),
  );

  const parts = [result.summary];
  for (const p of keyPalaces.slice(0, 3)) {
    parts.push(`${p.palaceName}：${p.stars.join("、") || "空宫"}`);
  }

  return parts.join("\n");
}
