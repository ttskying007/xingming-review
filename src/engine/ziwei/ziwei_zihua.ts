/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 紫微斗数·自化/互化/交驰详细判定系统
 *
 * 自化规则（梁派飞星核心）：
 *   宫内星曜化禄/权/科/忌，且四化落回本宫，称为"自化"。
 *   - 自化禄：宫内星曜化禄落本宫→该事项有自我获益、自我膨胀倾向
 *   - 自化权：宫内星曜化权落本宫→该事项有自我掌控、独断专行倾向
 *   - 自化科：宫内星曜化科落本宫→该事项有自我表现、虚荣浮华倾向
 *   - 自化忌：宫内星曜化忌落本宫→该事项有自我消耗、自我否定倾向（最重要）
 *
 * 互化规则：
 *   A宫宫干化禄入B宫，B宫宫干也化禄入A宫→互相受益
 *   或同类四化在两个宫位之间往返飞动
 *
 * 交驰规则：
 *   三个或以上宫位的四化相互交织，形成复杂的吉凶网络
 *
 * ★B335 勘误：detectZiHua 起五虎遁推宫干原误用 mingGanzhi[0]（命宫干）作年干，
 * 已改取 chart.yearGanzhi?.[0]（出生年干）——与 ziwei_flying_star.ts 取源对齐。
 * 自化/互化/交驰判定体系为梁派飞星派自研量化（developer_note，语料库无四化诀实文）。
 */

import type { ZiweiChart } from "./ziwei_engine.ts";
import { findStarPalaceIndex } from './ziwei_chart_query.ts';
import { getPalaceGan, getSihuaFromGan } from "./ziwei_flying_star.ts";
import { PALACE_NAMES } from "./ziwei_palace_config.ts";

// ============================================================================
// 接口定义
// ============================================================================

export type ZiHuaType =
  | "自化禄" | "自化权" | "自化科" | "自化忌"
  | "互化禄" | "互化权" | "互化科" | "互化忌"
  | "交驰禄" | "交驰权" | "交驰科" | "交驰忌";

export interface ZiHuaResult {
  /** 自化类型 */
  type: ZiHuaType;
  /** 涉及宫位（自化为单宫，互化为两宫，交驰为多宫） */
  palace: string;
  /** 涉及宫位索引 */
  palaceIndex: number;
  /** 相关宫位（互化的另一宫或交驰的其他宫） */
  relatedPalaces: string[];
  /** 相关宫位索引 */
  relatedPalaceIndices: number[];
  /** 四化星曜名称 */
  star: string;
  /** 化类型 */
  huaType: "禄" | "权" | "科" | "忌";
  /** 效应简述 */
  effect: string;
  /** 严重度/影响强度 */
  severity: "high" | "medium" | "low";
  /** 详细描述 */
  description: string;
  /** 吉凶标记 */
  auspicious: "auspicious" | "neutral" | "inauspicious";
  /** 宫干（飞出四化的天干） */
  palaceGan: string;
}

// ============================================================================
// 自化效果规则库
// ============================================================================

interface ZiHuaRule {
  palace: string;
  hua: string;
  effect: string;
  description: string;
  severity: "high" | "medium" | "low";
  auspicious: "auspicious" | "neutral" | "inauspicious";
}

/** 自化效果规则（按宫位+化类型） */
const ZIHUA_EFFECTS: ZiHuaRule[] = [
  // 自化禄
  { palace: "命宫", hua: "禄", effect: "命宫自化禄：自我意识强，自信乐观，有自恋倾向",
    description: "命宫自化禄者，天生自信乐观，有自我成就的动力。但过度自信则流于自恋，需保持谦逊。", severity: "medium", auspicious: "auspicious" },
  { palace: "财帛", hua: "禄", effect: "财帛自化禄：财运好但财来财去，不善守财",
    description: "财帛自化禄者，赚钱能力强但消费欲望也强，财来财去如流水。需注意量入为出，培养储蓄习惯。", severity: "medium", auspicious: "neutral" },
  { palace: "官禄", hua: "禄", effect: "官禄自化禄：事业顺遂但易满足，难有大突破",
    description: "官禄自化禄者，事业有顺遂之象，但易安于现状，缺乏进取心。需在顺境中保持危机感。", severity: "medium", auspicious: "auspicious" },
  { palace: "夫妻", hua: "禄", effect: "夫妻自化禄：感情丰富，配偶关系融洽但易腻",
    description: "夫妻自化禄者，夫妻感情甜蜜，但过度黏腻反生厌倦。需保持适当距离，给彼此空间。", severity: "low", auspicious: "auspicious" },
  { palace: "疾厄", hua: "禄", effect: "疾厄自化禄：注意身体保养，有养生意识",
    description: "疾厄自化禄者，注重身体保养，有健康意识。但过度养生反成心理负担，宜适度。", severity: "low", auspicious: "neutral" },
  { palace: "迁移", hua: "禄", effect: "迁移自化禄：外出有利，但易留恋异乡",
    description: "迁移自化禄者，外出运佳，在外舒适自在。但易留恋异乡不思归，需注意根基。", severity: "low", auspicious: "auspicious" },
  { palace: "田宅", hua: "禄", effect: "田宅自化禄：家宅富裕，置产有利",
    description: "田宅自化禄者，家宅运佳，置产有利。但需防过度投资房产。", severity: "low", auspicious: "auspicious" },
  { palace: "福德", hua: "禄", effect: "福德自化禄：精神愉悦，福报深厚",
    description: "福德自化禄者，内心富足，精神愉悦。天生有福报，但需防过度安逸而懈怠。", severity: "low", auspicious: "auspicious" },
  { palace: "父母", hua: "禄", effect: "父母自化禄：父母关系好，得长辈荫庇",
    description: "父母自化禄者，与父母关系融洽，得长辈荫庇。但需防过度依赖父母。", severity: "low", auspicious: "auspicious" },
  { palace: "兄弟", hua: "禄", effect: "兄弟自化禄：兄弟关系好，朋友助力大",
    description: "兄弟自化禄者，兄弟朋友关系融洽，互相助力。但需防过度依赖同辈。", severity: "low", auspicious: "auspicious" },
  { palace: "子女", hua: "禄", effect: "子女自化禄：子女缘佳，有桃花",
    description: "子女自化禄者，子女缘分好，桃花旺。需注意桃花管理，避免感情混乱。", severity: "low", auspicious: "auspicious" },
  { palace: "交友", hua: "禄", effect: "交友自化禄：人脉广，朋友多",
    description: "交友自化禄者，人脉广阔，朋友众多。但需防狐朋狗友，择友需谨慎。", severity: "low", auspicious: "auspicious" },

  // 自化权
  { palace: "命宫", hua: "权", effect: "命宫自化权：性格强势，事必躬亲，控制欲强",
    description: "命宫自化权者，个性强势有主见，事必躬亲。但过度控制则众叛亲离，需学会放权。", severity: "medium", auspicious: "neutral" },
  { palace: "财帛", hua: "权", effect: "财帛自化权：理财强势，投资果断",
    description: "财帛自化权者，理财有主见，投资果断。但过度自信则易冒大险，需谨慎。", severity: "medium", auspicious: "neutral" },
  { palace: "官禄", hua: "权", effect: "官禄自化权：事业心极强，权力欲旺盛",
    description: "官禄自化权者，事业野心大，权力欲强。有领导才能，但需防霸道专横。", severity: "medium", auspicious: "auspicious" },
  { palace: "夫妻", hua: "权", effect: "夫妻自化权：配偶强势，婚姻权力斗争",
    description: "夫妻自化权者，配偶个性强势，婚姻中权力角力。需学会沟通妥协。", severity: "medium", auspicious: "neutral" },
  { palace: "疾厄", hua: "权", effect: "疾厄自化权：体质较强，但易过劳",
    description: "疾厄自化权者，身体底子好，但易仗着身体好而过度劳累，反致损伤。", severity: "low", auspicious: "neutral" },
  { palace: "迁移", hua: "权", effect: "迁移自化权：外出强势，在外有主导权",
    description: "迁移自化权者，在外强势有主导权，外出发展有利。但需注意待人接物。", severity: "low", auspicious: "neutral" },

  // 自化科
  { palace: "命宫", hua: "科", effect: "命宫自化科：注重形象，有虚荣心",
    description: "命宫自化科者，注重外在形象，有文雅气质。但过度注重表面则流于虚荣浮华。", severity: "low", auspicious: "neutral" },
  { palace: "财帛", hua: "科", effect: "财帛自化科：表面有钱，实际财来财去",
    description: "财帛自化科者，表面看起来财运好，实际财来财去虚有其表。需务实理财。", severity: "low", auspicious: "neutral" },
  { palace: "官禄", hua: "科", effect: "官禄自化科：事业有名声，但虚名多于实利",
    description: "官禄自化科者，事业有名声，但虚名多于实质。需脚踏实地，勿被虚名迷惑。", severity: "low", auspicious: "neutral" },
  { palace: "夫妻", hua: "科", effect: "夫妻自化科：婚姻表面和谐，内在有距离感",
    description: "夫妻自化科者，婚姻表面文雅和谐，内在有情感距离。需加强真实情感交流。", severity: "low", auspicious: "neutral" },

  // 自化忌（最重要！）
  { palace: "命宫", hua: "忌", effect: "命宫自化忌：自我否定，事与愿违，内心矛盾",
    description: "命宫自化忌者，内心矛盾，做事易虎头蛇尾，自我否定倾向强。需建立自信，修身养性。此为最需警惕之自化。", severity: "high", auspicious: "inauspicious" },
  { palace: "财帛", hua: "忌", effect: "财帛自化忌：财来自消，赚钱辛苦，漏财严重",
    description: "财帛自化忌者，赚钱虽有能力但钱财自来消耗，漏财严重。理财需格外谨慎，防被骗破财。", severity: "high", auspicious: "inauspicious" },
  { palace: "官禄", hua: "忌", effect: "官禄自化忌：事业自毁，功亏一篑",
    description: "官禄自化忌者，事业有功亏一篑之象，临门一脚易出问题。需坚持到底，防小人破坏。", severity: "high", auspicious: "inauspicious" },
  { palace: "夫妻", hua: "忌", effect: "夫妻自化忌：婚姻自伤，感情反复折磨",
    description: "夫妻自化忌者，婚姻有自伤之象，感情反复折腾。配偶关系紧张，需修心养性，珍惜眼前人。", severity: "high", auspicious: "inauspicious" },
  { palace: "疾厄", hua: "忌", effect: "疾厄自化忌：健康自损，忽视身体警号",
    description: "疾厄自化忌者，容易忽视身体警号，讳疾忌医。健康有自损倾向，需重视体检和养生。", severity: "high", auspicious: "inauspicious" },
  { palace: "迁移", hua: "忌", effect: "迁移自化忌：外出不利，外出受困",
    description: "迁移自化忌者，外出运不佳，在外易受困。出行需谨慎规划，防意外。", severity: "medium", auspicious: "inauspicious" },
  { palace: "田宅", hua: "忌", effect: "田宅自化忌：家宅不宁，置产困难",
    description: "田宅自化忌者，家宅有不安之象，置产易有波折。房产交易需谨慎，防纠纷。", severity: "medium", auspicious: "inauspicious" },
  { palace: "福德", hua: "忌", effect: "福德自化忌：精神内耗，焦虑不安",
    description: "福德自化忌者，精神内耗严重，易焦虑抑郁。需学习放松，寻求心理疏导。", severity: "high", auspicious: "inauspicious" },
  { palace: "父母", hua: "忌", effect: "父母自化忌：父母关系紧张，缺乏荫庇",
    description: "父母自化忌者，与父母关系紧张，缺乏长辈荫庇。需化解亲子矛盾，修复关系。", severity: "medium", auspicious: "inauspicious" },
  { palace: "兄弟", hua: "忌", effect: "兄弟自化忌：兄弟反目，朋友拖累",
    description: "兄弟自化忌者，兄弟朋友关系有自损之象，易因小事反目。合伙投资需谨慎。", severity: "medium", auspicious: "inauspicious" },
  { palace: "子女", hua: "忌", effect: "子女自化忌：子女缘薄，操心劳累",
    description: "子女自化忌者，子女缘分有自损之象，为子女操心劳累。生育规划需谨慎。", severity: "medium", auspicious: "inauspicious" },
  { palace: "交友", hua: "忌", effect: "交友自化忌：人脉自损，小人缠身",
    description: "交友自化忌者，人脉有自损之象，易交损友。择友需谨慎，防小人暗算。", severity: "medium", auspicious: "inauspicious" },
];

// ============================================================================
// 互化效果规则
// ============================================================================

const HUHUA_EFFECTS: Record<string, { effect: string; description: string; auspicious: "auspicious" | "neutral" | "inauspicious" }> = {
  "禄": {
    effect: "互化禄：两宫互相受益，双赢格局",
    description: "两宫互化禄，彼此互相增益，合作双赢。此为最佳互化，两宫事项均得利。",
    auspicious: "auspicious",
  },
  "权": {
    effect: "互化权：两宫互相角力，竞争中有成就",
    description: "两宫互化权，彼此互相竞争角力，但有互相推动之效。需在竞争中求平衡。",
    auspicious: "neutral",
  },
  "科": {
    effect: "互化科：两宫互相扬名，表面风光",
    description: "两宫互化科，彼此互相增光，有名声传播之象。但虚名多于实利。",
    auspicious: "neutral",
  },
  "忌": {
    effect: "互化忌：两宫互相消耗，双重煞气",
    description: "两宫互化忌，彼此互相拖累消耗，双重煞气交汇。此为最凶互化，两宫事项均受损。",
    auspicious: "inauspicious",
  },
};

// ============================================================================
// 核心检测函数
// ============================================================================

/**
 * 检测命盘中所有自化、互化、交驰
 *
 * @param chart 命盘
 * @returns 所有检测结果
 */
export function detectZiHua(chart: ZiweiChart): ZiHuaResult[] {
  const results: ZiHuaResult[] = [];
  // ★B335 勘误：同 ziwei_palace_flying.ts——五虎遁取【出生年干】（yearGanzhi），
  // 原用命宫干支天干属取源错位；与 ziwei_flying_star.ts 既有取源对齐。
  // B3960: 年干缺失 => 空串（不再用甲）
  const yearGan = chart.yearGanzhi?.[0] || chart.mingGanzhi?.[0] || "";

  // 收集每个宫位的四化飞入信息
  interface PalaceFlying {
    palaceIndex: number;
    palaceName: string;
    palaceGan: string;
    sihua: { lu: string; quan: string; ke: string; ji: string };
    /** 四化落入的宫位索引 */
    huaTargets: { hua: "禄" | "权" | "科" | "忌"; star: string; targetIndex: number }[];
  }

  const palaceFlyings: PalaceFlying[] = [];

  for (let i = 0; i < 12; i++) {
    const palace = chart.palaces[i];
    const gan = getPalaceGan(yearGan, i);
    const sihua = getSihuaFromGan(gan, chart.sihuaVersion);

    const huaTargets: PalaceFlying["huaTargets"] = [];
    const huaMap: Array<{ hua: "禄" | "权" | "科" | "忌"; star: string }> = [
      { hua: "禄", star: sihua.lu },
      { hua: "权", star: sihua.quan },
      { hua: "科", star: sihua.ke },
      { hua: "忌", star: sihua.ji },
    ];

    for (const { hua, star } of huaMap) {
      const targetIdx = findStarPalaceIndex(chart, star);
      if (targetIdx >= 0) {
        huaTargets.push({ hua, star, targetIndex: targetIdx });
      }
    }

    palaceFlyings.push({
      palaceIndex: i,
      palaceName: palace.name,
      palaceGan: gan,
      sihua,
      huaTargets,
    });
  }

  // ---- 自化检测 ----
  for (const pf of palaceFlyings) {
    for (const { hua, star, targetIndex } of pf.huaTargets) {
      if (targetIndex === pf.palaceIndex) {
        // 四化落回本宫 = 自化
        const typeStr = `自化${hua}` as ZiHuaType;
        const rule = ZIHUA_EFFECTS.find(
          (r) => r.palace === pf.palaceName && r.hua === hua,
        );

        results.push({
          type: typeStr,
          palace: pf.palaceName,
          palaceIndex: pf.palaceIndex,
          relatedPalaces: [],
          relatedPalaceIndices: [],
          star,
          huaType: hua,
          effect: rule?.effect || `${pf.palaceName}自化${hua}（${star}）`,
          severity: rule?.severity || "medium",
          description: rule?.description || `${pf.palaceName}宫${star}自化${hua}，有自我${hua === "忌" ? "消耗" : hua === "禄" ? "获益" : hua === "权" ? "掌控" : "表现"}倾向`,
          auspicious: rule?.auspicious || (hua === "忌" ? "inauspicious" : hua === "禄" ? "auspicious" : "neutral"),
          palaceGan: pf.palaceGan,
        });
      }
    }
  }

  // ---- 互化检测 ----
  for (let i = 0; i < palaceFlyings.length; i++) {
    for (let j = i + 1; j < palaceFlyings.length; j++) {
      const a = palaceFlyings[i];
      const b = palaceFlyings[j];

      for (const huaType of ["禄", "权", "科", "忌"] as const) {
        const aTarget = a.huaTargets.find((t) => t.hua === huaType);
        const bTarget = b.huaTargets.find((t) => t.hua === huaType);

        if (!aTarget || !bTarget) continue;

        // A化X入B宫 且 B化X入A宫 = 互化
        if (aTarget.targetIndex === b.palaceIndex && bTarget.targetIndex === a.palaceIndex) {
          const typeStr = `互化${huaType}` as ZiHuaType;
          const rule = HUHUA_EFFECTS[huaType];

          results.push({
            type: typeStr,
            palace: a.palaceName,
            palaceIndex: a.palaceIndex,
            relatedPalaces: [b.palaceName],
            relatedPalaceIndices: [b.palaceIndex],
            star: `${aTarget.star}↔${bTarget.star}`,
            huaType,
            effect: `${a.palaceName}与${b.palaceName}${rule.effect}`,
            severity: huaType === "忌" ? "high" : "medium",
            description: `${a.palaceName}化${huaType}（${aTarget.star}）入${b.palaceName}，${b.palaceName}化${huaType}（${bTarget.star}）入${a.palaceName}。${rule.description}`,
            auspicious: rule.auspicious,
            palaceGan: a.palaceGan,
          });
        }
      }
    }
  }

  // ---- 交驰检测 ----
  // 查找三个或以上宫位的同类四化形成环形飞化链
  for (const huaType of ["禄", "权", "科", "忌"] as const) {
    const chains = findExchangeChains(palaceFlyings, huaType);
    for (const chain of chains) {
      const palaceNames = chain.map((idx) => chart.palaces[idx].name);
      const palaceGans = chain.map((idx) => palaceFlyings[idx].palaceGan);

      results.push({
        type: `交驰${huaType}` as ZiHuaType,
        palace: palaceNames[0],
        palaceIndex: chain[0],
        relatedPalaces: palaceNames.slice(1),
        relatedPalaceIndices: chain.slice(1),
        star: chain.map((idx) => {
          const t = palaceFlyings[idx].huaTargets.find((h) => h.hua === huaType);
          return t?.star || "";
        }).filter(Boolean).join("→"),
        huaType,
        effect: `${huaType}交驰${chain.length}宫：${palaceNames.join("→")}形成循环`,
        severity: "high",
        description: buildExchangeDescription(palaceNames, huaType, chain, palaceFlyings),
        auspicious: huaType === "忌" ? "inauspicious" : huaType === "禄" ? "auspicious" : "neutral",
        palaceGan: palaceGans[0],
      });
    }
  }

  return results;
}

// ============================================================================
// 辅助函数
// ============================================================================

/** 查找星曜所在宫位索引 */
// B1018：原实现与其它模块逐字重复 ⇒ 已改用 ziwei_chart_query 唯一实现。

/** 查找交驰链：三个或以上宫位形成环形飞化 */
function findExchangeChains(
  palaceFlyings: Array<{
    palaceIndex: number;
    huaTargets: Array<{ hua: string; star: string; targetIndex: number }>;
  }>,
  huaType: "禄" | "权" | "科" | "忌",
): number[][] {
  const chains: number[][] = [];
  const visited = new Set<string>();

  // 构建图：A化X→B 的有向边
  const edges = new Map<number, number>();
  for (const pf of palaceFlyings) {
    const target = pf.huaTargets.find((t) => t.hua === huaType);
    if (target && target.targetIndex !== pf.palaceIndex) {
      edges.set(pf.palaceIndex, target.targetIndex);
    }
  }

  // 查找3个节点以上的环
  for (const [start] of edges) {
    const chain: number[] = [start];
    let current = start;
    const seen = new Set<number>([start]);

    while (true) {
      const next = edges.get(current);
      if (next === undefined) break;
      if (next === start && chain.length >= 3) {
        // 找到环
        const key = [...chain].sort().join(",");
        if (!visited.has(key)) {
          visited.add(key);
          chains.push([...chain]);
        }
        break;
      }
      if (seen.has(next)) break;
      seen.add(next);
      chain.push(next);
      current = next;
    }
  }

  return chains;
}

/** 构建交驰描述 */
function buildExchangeDescription(
  palaceNames: string[],
  huaType: string,
  chain: number[],
  palaceFlyings: Array<{ palaceGan: string; huaTargets: Array<{ hua: string; star: string }> }>,
): string {
  const huaLabel = huaType === "忌" ? "煞气" : huaType === "禄" ? "吉力" : "力量";
  const starList = chain.map((idx) => {
    const t = palaceFlyings[idx].huaTargets.find((h) => h.hua === huaType);
    return t?.star || "未知";
  });

  return `${huaType}交驰${chain.length}宫（${palaceNames.join("、")}），${huaLabel}在${palaceNames[0]}→${palaceNames[1]}→${palaceNames.length > 2 ? palaceNames[2] + "→" : ""}...之间循环流动。`
    + `涉及星曜：${starList.join("、")}。`
    + `影响范围广，需综合各宫事项判断吉凶。`;
}

// ============================================================================
// 统计摘要
// ============================================================================

/** 获取自化/互化/交驰检测摘要 */
export function getZiHuaSummary(results: ZiHuaResult[]): string {
  const selfTransforms = results.filter((r) => r.type.startsWith("自化"));
  const interTransforms = results.filter((r) => r.type.startsWith("互化"));
  const exchanges = results.filter((r) => r.type.startsWith("交驰"));

  const parts: string[] = [];

  if (selfTransforms.length > 0) {
    const selfJi = selfTransforms.filter((r) => r.type === "自化忌");
    const selfLu = selfTransforms.filter((r) => r.type === "自化禄");
    parts.push(`自化${selfTransforms.length}个` +
      (selfJi.length > 0 ? `（含${selfJi.length}个自化忌⚠）` : "") +
      (selfLu.length > 0 ? `（${selfLu.length}个自化禄）` : ""));
  }

  if (interTransforms.length > 0) {
    const interJi = interTransforms.filter((r) => r.type === "互化忌");
    parts.push(`互化${interTransforms.length}对` +
      (interJi.length > 0 ? `（含${interJi.length}对互化忌⚠）` : ""));
  }

  if (exchanges.length > 0) {
    parts.push(`交驰${exchanges.length}组`);
  }

  if (parts.length === 0) return "本盘无显著自化/互化/交驰现象。";

  return `自化/互化/交驰综合：${parts.join("，")}。`;
}

/** 获取高严重度的自化结果（用于UI高亮） */
export function getHighSeverityZiHua(results: ZiHuaResult[]): ZiHuaResult[] {
  return results.filter((r) => r.severity === "high");
}
