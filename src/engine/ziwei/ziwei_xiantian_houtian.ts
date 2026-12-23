/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 紫微斗数先天/后天对比分析
 *
 * 命宫代表先天禀赋（先天格局），身宫代表后天发展（后天努力方向）。
 * 通过对比命宫与身宫的星曜、亮度、四化差异，论断先天与后天的平衡关系。
 */

import type { ZiweiChart, ZiweiPalace } from "./ziwei_engine.ts";
import { getBrightness } from "./ziwei_engine.ts";
import { BRIGHTNESS_SCORES } from "./ziwei_stars.ts";

// ============================================================================
// 接口定义
// ============================================================================

export interface PalaceInfo {
  index: number;
  name: string;
  dizhi: string;
  mainStars: string[];
  auxStars: string[];
  shaStars: string[];
  sihua: string[];
  brightness: string;
  /** B4497：0–100；`null` = 空宫/亮度未解析（缺数据不给分） */
  brightnessScore: number | null;
}

export interface XiantianHoutianComparison {
  minggongPalace: PalaceInfo;
  shengongPalace: PalaceInfo;
  starDifference: {
    minggongStars: string[];
    shengongStars: string[];
    uniqueToMing: string[];
    uniqueToShen: string[];
    common: string[];
  };
  brightnessComparison: string;
  huaComparison: string;
  analysis: {
    innateTalents: string;
    acquiredDevelopment: string;
    balance: string;
    advice: string;
  };
  score: {
    xiantian: number | null;
    houtian: number | null;
    balance: number | null;
  };
}

// ============================================================================
// 辅助函数
// ============================================================================

/**
 * 宫位「亮度分」（0–100）
 *
 * B4497 —— 旧实现是**累加后截断**：主星亮度 庙=100/旺=85，再加辅星 ×5、四化 +8 ⇒
 * 两张主星旺的宫直接 100+ ⇒ 被 `Math.min(100, …)` 压平成 100。
 * 实测后果（跨 3 盘）：`ziweiXiantianHoutian.score.xiantian` 恒 **100**、`minggongPalace.brightnessScore` 恒 **100**
 * ⇒ 先天/后天对比与"平衡度"永远满分，**这一整块等于没有刻度**（B4410 同族：权重和≠1 必须归一化）。
 *
 * 现改为**先取主星平均**（亮度分本身就是 0–100），辅星/煞星/四化只做**有界修正**
 * （辅星合计最多 +15、煞星合计最多 −20、四化每项 ±8/10 后整体夹在 ±15）。
 * 空宫（无主星）不算亮度分：返回 `null`，由调用方决定要不要显示（缺数据不给分）。
 */
function calcPalaceBrightnessScore(palace: ZiweiPalace): number | null {
  const resolved: number[] = [];
  for (const star of palace.mainStars) {
    const brightness = getBrightness(star, palace.index);
    // B3978：亮度未解析 ⇒ 该星不计分（旧写法兜 50：一个未知亮度会贡献 50 分，比「平」还高）
    if (!Object.prototype.hasOwnProperty.call(BRIGHTNESS_SCORES, brightness)) continue;
    resolved.push(BRIGHTNESS_SCORES[brightness]);
  }
  if (resolved.length === 0) return null;   // 空宫/亮度全未解析 ⇒ 不产分

  const mainAvg = resolved.reduce((a, b) => a + b, 0) / resolved.length;
  const auxBonus = Math.min(15, palace.auxStars.length * 5);
  const shaPenalty = Math.min(20, palace.shaStars.length * 8);
  let huaAdj = 0;
  for (const hua of palace.sihua) huaAdj += hua === "化忌" ? -10 : 8;
  huaAdj = Math.max(-15, Math.min(15, huaAdj));
  return Math.max(0, Math.min(100, Math.round(mainAvg + auxBonus - shaPenalty + huaAdj)));
}

function toPalaceInfo(p: ZiweiPalace): PalaceInfo {
  return {
    index: p.index,
    name: p.name,
    dizhi: p.dizhi,
    mainStars: [...p.mainStars],
    auxStars: [...p.auxStars],
    shaStars: [...p.shaStars],
    sihua: [...p.sihua],
    brightness: p.brightness,
    brightnessScore: calcPalaceBrightnessScore(p),
  };
}

const STAR_TALENT: Record<string, string> = {
  "紫微": "领导才能与尊贵气质",
  "天机": "智慧谋略与分析能力",
  "太阳": "光明磊落与声望名望",
  "武曲": "刚毅果断与理财能力",
  "天同": "温和福星与服务精神",
  "廉贞": "权谋手段与法务才能",
  "天府": "稳重守成与管理能力",
  "太阴": "艺术才华与细腻感受",
  "贪狼": "多才多艺与社交魅力",
  "巨门": "口才辩才与研究能力",
  "天相": "辅佐才能与行政能力",
  "天梁": "清高声望与学术能力",
  "七杀": "开拓精神与军事才能",
  "破军": "变革创新与突破能力",
};

// ============================================================================
// 核心函数
// ============================================================================

/**
 * 计算先天（命宫）与后天（身宫）对比分析
 */
export function compareXiantianHoutian(chart: ZiweiChart): XiantianHoutianComparison {
  const mingPalace = chart.palaces[chart.mingGong];
  const shenPalace = chart.palaces[chart.shenGong];

  const mingInfo = toPalaceInfo(mingPalace);
  const shenInfo = toPalaceInfo(shenPalace);

  // 星曜差异
  const mingStars = [...mingPalace.mainStars];
  const shenStars = [...shenPalace.mainStars];
  const common = mingStars.filter((s) => shenStars.includes(s));
  const uniqueToMing = mingStars.filter((s) => !shenStars.includes(s));
  const uniqueToShen = shenStars.filter((s) => !mingStars.includes(s));

  // 亮度对比（B4497：空宫⇒ null，两侧都用 `?? -1` 只为排序：null 既不"高"也不"低"）
  const mingScore = mingInfo.brightnessScore;
  const shenScore = shenInfo.brightnessScore;
  let brightnessComparison: string;
  if (mingScore === null || shenScore === null) {
    brightnessComparison = `亮度未判（命宫 ${mingScore === null ? '空宫/未解析' : mingScore} · 身宫 ${shenScore === null ? '空宫/未解析' : shenScore}）`;
  } else if (mingScore > shenScore + 15) {
    brightnessComparison = `命宫亮度（${mingScore}）明显高于身宫（${shenScore}），先天禀赋优越，但后天需更多努力来发挥先天优势`;
  } else if (shenScore > mingScore + 15) {
    brightnessComparison = `身宫亮度（${shenScore}）明显高于命宫（${mingScore}），先天条件一般但后天发展潜力巨大，属于大器晚成型`;
  } else {
    brightnessComparison = `命宫（${mingScore}）与身宫（${shenScore}）亮度相当，先天后天较为平衡`;
  }

  // 四化对比
  const mingHua = mingPalace.sihua.filter((h) => h.startsWith("化"));
  const shenHua = shenPalace.sihua.filter((h) => h.startsWith("化"));
  let huaComparison: string;
  const mingJi = mingHua.includes("化忌");
  const shenJi = shenHua.includes("化忌");
  const mingLu = mingHua.includes("化禄");
  const shenLu = shenHua.includes("化禄");

  if (mingLu && !shenLu) {
    huaComparison = "命宫有化禄而身宫无，先天财运好但后天需主动把握";
  } else if (shenLu && !mingLu) {
    huaComparison = "身宫有化禄而命宫无，先天财运一般但后天有财运机遇";
  } else if (mingJi && !shenJi) {
    huaComparison = "命宫有化忌而身宫无，先天有执念但后天能释怀转变";
  } else if (shenJi && !mingJi) {
    huaComparison = "身宫有化忌而命宫无，后天发展中需注意执着与压力";
  } else {
    huaComparison = "命宫与身宫四化分布均衡，先天后天能量流通顺畅";
  }

  // 综合论断
  const innateTalents = mingStars.length > 0
    ? `命宫主星${mingStars.join("、")}，先天禀赋为${mingStars.map((s) => STAR_TALENT[s] ?? `${s}（才能描述未收录）`).join("与")}`
    : "命宫无主星，先天禀赋需借对宫之力，适应能力强";

  const acquiredDevelopment = shenStars.length > 0
    ? `身宫主星${shenStars.join("、")}，后天发展方向为${shenStars.map((s) => STAR_TALENT[s] ?? `${s}（才能描述未收录）`).join("与")}`
    : "身宫无主星，后天发展灵活多变，需主动把握方向";

  const isSamePalace = chart.mingGong === chart.shenGong;
  let balance: string;
  let advice: string;

  if (isSamePalace) {
    balance = "命宫与身宫同宫，先天后天一致，一生发展方向明确不易改变";
    advice = "命身同宫者意志坚定方向明确，宜坚持所选道路深耕发展";
  } else if (mingScore !== null && shenScore !== null && Math.abs(mingScore - shenScore) <= 10) {
    balance = "先天后天较为平衡，人生发展平稳，既有天赋又有机遇";
    advice = "先天后天均衡者宜顺势而为，在稳定中求突破";
  } else if (mingScore !== null && shenScore !== null && mingScore > shenScore) {
    balance = "先天优于后天，虽有天赋但后天努力需加强方能发挥潜力";
    advice = "先天优越者切忌恃才傲物，需脚踏实地加倍努力方能不负天赋";
  } else {
    balance = "后天优于先天，虽先天条件一般但后天努力可弥补不足，大器晚成";
    advice = "后天前优越者宜坚持不懈，中年后运势渐旺，努力终将有回报";
  }

  // 评分
  // B4497：空宫（null）⇒ 分数不产（宁可 null，也不要 0/100 这种"编出来的刻度"）
  const xiantianScore = mingScore === null ? null : Math.min(100, Math.max(0, mingScore));
  const houtianScore = shenScore === null ? null : Math.min(100, Math.max(0, shenScore));
  const balanceScore = mingScore === null || shenScore === null ? null : Math.max(0, 100 - Math.abs(mingScore - shenScore) * 2);

  return {
    minggongPalace: mingInfo,
    shengongPalace: shenInfo,
    starDifference: {
      minggongStars: mingStars,
      shengongStars: shenStars,
      uniqueToMing,
      uniqueToShen,
      common,
    },
    brightnessComparison,
    huaComparison,
    analysis: { innateTalents, acquiredDevelopment, balance, advice },
    score: { xiantian: xiantianScore, houtian: houtianScore, balance: balanceScore },
  };
}

/**
 * 获取先天后天对比的文字摘要
 */
export function getXiantianHoutianSummary(comparison: XiantianHoutianComparison): string {
  const { analysis, score } = comparison;
  return [
    `【先天禀赋】${analysis.innateTalents}`,
    `【后天发展】${analysis.acquiredDevelopment}`,
    `【平衡分析】${analysis.balance}`,
    `【综合评分】先天${score.xiantian}分 / 后天${score.houtian}分 / 平衡度${score.balance}分`,
    `【建议】${analysis.advice}`,
  ].join("\n");
}
