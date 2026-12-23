/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 神煞群批引擎 (Shensha Batch Engine)
 *
 * 将 301 神煞库命中结果组装为"群批"：
 *   - 按 吉神 / 凶煞 / 婚恋 / 子息 / 中性 分组（固定展示顺序）
 *   - 组内按 |score| 降序（优先级排序：分越高越应事）
 *   - 净得分 = 吉分和 − 凶分和，据此给出 大吉/吉/小吉/平/小凶/凶/大凶 判定
 *
 * 同时提供 calcDynamicShensha 便捷入口：从 BaziChart 组装四柱，
 * 计算大运 / 流年 / 小运 等动态维度的神煞（排除命盘静态四柱命中）。
 */

import type { BaziChart } from "./bazi_engine.ts";
import { calcShensha } from "./shensha_calc.ts";
import type { ShenshaResult } from "./shensha_calc.ts";
import { getShenshaKnowledge, JISHEN_SHORT_NAMES, type ShenshaKnowledge } from "./shensha_knowledge.ts";

// ═══════════════════════════════════════════
// 类型定义
// ═══════════════════════════════════════════

/** 神煞群批分组键（对应 ShenshaCategory） */
export type ShenshaGroupKey = "ji" | "xiong" | "marriage" | "children" | "neutral";

/** 分组固定展示顺序（仅含命中类别时按此序输出） */
export const SHENSHA_GROUP_ORDER: ShenshaGroupKey[] = [
  "ji",
  "xiong",
  "marriage",
  "children",
  "neutral",
];

/** 分组中文标签 */
export const SHENSHA_GROUP_LABEL: Record<ShenshaGroupKey, string> = {
  ji: "吉神",
  xiong: "凶煞",
  marriage: "婚恋",
  children: "子息",
  neutral: "中性",
};

/** 净得分判定等级 */
export type ShenshaVerdictLevel = "大吉" | "吉" | "小吉" | "平" | "小凶" | "凶" | "大凶";

/** 群批命中神煞（附知识层细化字段） */
export type EnrichedShenshaResult = ShenshaResult & {
  /** 知识层（强度/领域/五行/六亲/化解/转化） */
  knowledge?: ShenshaKnowledge;
};

export interface ShenshaVerdict {
  level: ShenshaVerdictLevel;
  /** 一句话应事描述 */
  desc: string;
  /** 关键吉神（按 |score| 降序 top3，附强度/领域） */
  keyJi?: EnrichedShenshaResult[];
  /** 关键凶煞（按 |score| 降序 top3，附强度/领域/制化） */
  keyXiong?: EnrichedShenshaResult[];
  /** 应事领域汇总（取关键吉凶并集，最多 5 项） */
  domains?: string[];
  /** 涉及五行（去重，最多 4 项） */
  wuxing?: string[];
  /** 涉及六亲（去重，最多 4 项） */
  liuqin?: string[];
  /** 化解分析（凶煞 × 制化吉神逐条；无制化则明示「无解需注意」） */
  resolveText?: string;
  /** 吉凶转化说明（吉变凶/凶被制化，最多 3 条） */
  transformText?: string[];
}

/** 群批结果 */
export interface ShenshaBatch {
  /** 按类别分组（仅含命中的类别；组内 |score| 降序） */
  groups: Partial<Record<ShenshaGroupKey, EnrichedShenshaResult[]>>;
  /** 吉分和（仅计正分） */
  jiScore: number;
  /** 凶分和（仅计负分绝对值） */
  xiongScore: number;
  /** 净得分 = jiScore − xiongScore */
  netScore: number;
  /** 净得分判定 */
  verdict: ShenshaVerdict;
  /** 命中总数 */
  total: number;
}

// ═══════════════════════════════════════════
// 净得分判定
// ═══════════════════════════════════════════

function judgeVerdict(net: number): ShenshaVerdict {
  if (net >= 8) return { level: "大吉", desc: "吉神群集，气势如虹，谋事多成" };
  if (net >= 4) return { level: "吉", desc: "吉神当道，顺水行舟，贵人暗助" };
  if (net >= 1) return { level: "小吉", desc: "吉多于凶，尚可进取，小有波折" };
  if (net <= -8) return { level: "大凶", desc: "凶煞汇聚，切宜守静，防患未然" };
  if (net <= -4) return { level: "凶", desc: "凶煞抬头，诸事小心，避其锋芒" };
  if (net <= -1) return { level: "小凶", desc: "凶多于吉，宜守不宜攻，谨防口舌" };
  return { level: "平", desc: "吉凶相当，平稳过渡，动静相宜" };
}

/** 判定强化：基于知识层补全关键吉凶/领域/五行六亲/化解/转化 */
function enrichVerdict(
  base: ShenshaVerdict,
  enriched: EnrichedShenshaResult[],
): ShenshaVerdict {
  const ji = enriched.filter((s) => s.category === "ji")
    .sort((a, b) => b.score - a.score);
  const xiong = enriched.filter((s) => s.category === "xiong")
    .sort((a, b) => Math.abs(b.score) - Math.abs(a.score));
  const keyJi = ji.slice(0, 3);
  const keyXiong = xiong.slice(0, 3);

  // 应事领域汇总（关键吉凶的领域并集，最多 5 项）
  const domains = Array.from(new Set(
    [...keyJi, ...keyXiong].flatMap((s) => s.knowledge?.domains ?? []),
  )).slice(0, 5);

  // 五行 / 六亲汇总
  const wuxing = Array.from(new Set(
    enriched.flatMap((s) => s.knowledge?.wuxing ?? []),
  )).slice(0, 4);
  const liuqin = Array.from(new Set(
    enriched.flatMap((s) => s.knowledge?.liuqin ?? []),
  )).slice(0, 4);

  // 化解分析：逐个关键凶煞检查其制化吉神是否在场
  const resolveLines: string[] = [];
  for (const x of keyXiong) {
    const kb = x.knowledge;
    const resolvers = (kb?.resolveBy ?? [])
      .filter((rid) => enriched.some((s) => s.id === rid));
    if (resolvers.length > 0) {
      const names = resolvers
        .map((rid) => JISHEN_SHORT_NAMES[rid] ?? enriched.find((s) => s.id === rid)?.name ?? rid)
        .join("、");
      resolveLines.push(`${x.name}：得${names}制化，凶力大减${kb?.resolveNote ? `（${kb.resolveNote}）` : ""}`);
    } else if (kb?.resolveBy?.length) {
      resolveLines.push(`${x.name}：制化吉神（${kb.resolveBy.map((rid) => JISHEN_SHORT_NAMES[rid] ?? rid).join("/")}）未现，凶性难制，须谨慎应对`);
    } else {
      resolveLines.push(`${x.name}：无制化之神，唯有谨言慎行、守静待时`);
    }
  }
  const resolveText = resolveLines.length > 0 ? resolveLines.join("；") : undefined;

  // 吉凶转化：关键神煞的转化备注（最多 3 条）；空亡在场时补通用规则
  const transformText: string[] = [];
  const hasKongWang = enriched.some((s) => s.id === "x033");
  for (const s of [...keyJi, ...keyXiong]) {
    const t = s.knowledge?.transform;
    if (t && transformText.length < 3) transformText.push(t);
  }
  if (hasKongWang && transformText.length < 3) {
    transformText.push("空亡临命：吉神入空亡则力量减半（吉变平），凶煞入空亡则凶力自消（凶变平）");
  }

  return {
    ...base,
    keyJi,
    keyXiong,
    domains,
    wuxing,
    liuqin,
    resolveText,
    transformText: transformText.length > 0 ? transformText : undefined,
  };
}

// ═══════════════════════════════════════════
// 群批组装
// ═══════════════════════════════════════════

/**
 * 将神煞命中列表组装为群批：
 * 按固定顺序分组（ji→xiong→marriage→children→neutral），
 * 组内按 |score| 降序（优先级排序），并给出净得分判定。
 */
export function buildShenshaBatch(hits: ShenshaResult[]): ShenshaBatch {
  // 知识层附着：为每条命中附加强度/领域/五行/六亲/化解/转化（不修改原对象）
  const enriched: EnrichedShenshaResult[] = hits.map((s) => ({
    ...s,
    knowledge: getShenshaKnowledge(s.id, s.category),
  }));
  const groups: Partial<Record<ShenshaGroupKey, EnrichedShenshaResult[]>> = {};
  for (const s of enriched) {
    const key = s.category as ShenshaGroupKey;
    (groups[key] ??= []).push(s);
  }
  for (const key of SHENSHA_GROUP_ORDER) {
    const list = groups[key];
    if (list && list.length > 1) {
      list.sort((a, b) => Math.abs(b.score) - Math.abs(a.score));
    }
  }
  const jiScore = (groups.ji ?? []).reduce((acc, s) => acc + Math.max(0, s.score), 0);
  const xiongScore = (groups.xiong ?? []).reduce(
    (acc, s) => acc + Math.abs(Math.min(0, s.score)),
    0,
  );
  const netScore = jiScore - xiongScore;
  return {
    groups,
    jiScore,
    xiongScore,
    netScore,
    verdict: enrichVerdict(judgeVerdict(netScore), enriched),
    total: hits.length,
  };
}

// ═══════════════════════════════════════════
// 动态神煞便捷入口
// ═══════════════════════════════════════════

/** 动态维度柱（大运 / 流年 / 小运） */
export interface DynamicShenshaPillar {
  gan: string;
  zhi: string;
}

export interface DynamicShenshaDims {
  dayun?: DynamicShenshaPillar;
  liunian?: DynamicShenshaPillar;
  xiaoyun?: DynamicShenshaPillar;
}

/**
 * 按大运 / 流年 / 小运计算动态神煞。
 * 基于命盘四柱 + 动态柱，返回非命盘维度的命中（大运/流年/小运）。
 */
export function calcDynamicShensha(
  chart: BaziChart,
  dims: DynamicShenshaDims = {},
): ShenshaResult[] {
  return calcShensha({
    yearGan: chart.year.gan,
    yearZhi: chart.year.zhi,
    monthGan: chart.month.gan,
    monthZhi: chart.month.zhi,
    dayGan: chart.day.gan,
    dayZhi: chart.day.zhi,
    hourGan: chart.hour.gan,
    hourZhi: chart.hour.zhi,
    dayun: dims.dayun ? { gan: dims.dayun.gan, zhi: dims.dayun.zhi } : undefined,
    liunian: dims.liunian ? { gan: dims.liunian.gan, zhi: dims.liunian.zhi } : undefined,
    xiaoyun: dims.xiaoyun ? { gan: dims.xiaoyun.gan, zhi: dims.xiaoyun.zhi } : undefined,
  }).filter((r) => r.dim !== "natal");
}
