/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 紫微斗数宫位飞化互涉分析
 *
 * 实现"宫A化禄/权/科/忌入宫B"的完整飞化链路分析。
 * 通过分析各宫位宫干飞出的四化落入其他宫位，
 * 揭示宫位间的互动关系及吉凶影响。
 *
 * ★B335 勘误：analyzePalaceFlyings 起五虎遁推宫干原误用 mingGanzhi[0]
 * （命宫干支天干）作出生年干，致十二宫宫干系统性错位、飞化链路全盘失准；
 * 已改取 chart.yearGanzhi?.[0]，与 ziwei_flying_star.ts 取源对齐。
 * 飞化效果规则库为自研量化（developer_note，语料库无四化诀实文）。
 */

import type { ZiweiChart } from "./ziwei_engine.ts";
import { findStarPalaceIndex } from './ziwei_chart_query.ts';
import { getPalaceGan, getSihuaFromGan } from "./ziwei_flying_star.ts";
import { PALACE_NAMES } from "./ziwei_palace_config.ts";

// ============================================================================
// 接口定义
// ============================================================================

export interface PalaceFlyingHua {
  fromPalace: string;
  fromPalaceIndex: number;
  toPalace: string;
  toPalaceIndex: number;
  huaType: "禄" | "权" | "科" | "忌";
  star: string;
  effect: string;
  domain: string;
  score: number;
}

export interface PalaceInteraction {
  palaceA: string;
  palaceAIndex: number;
  palaceB: string;
  palaceBIndex: number;
  flyings: PalaceFlyingHua[];
  netEffect: "positive" | "negative" | "neutral";
  analysis: string;
}

// ============================================================================
// 飞化效果规则库
// ============================================================================

interface FlyingRule {
  from: string;
  to: string;
  hua: string;
  effect: string;
  domain: string;
  score: number;
}

const FLYING_RULES: FlyingRule[] = [
  // 命宫 → 各宫
  { from: "命宫", to: "财帛", hua: "禄", effect: "主动求财，财运亨通，善于理财", domain: "财运", score: 85 },
  { from: "命宫", to: "财帛", hua: "忌", effect: "求财辛苦，需防破财，理财需谨慎", domain: "财运", score: 25 },
  { from: "命宫", to: "官禄", hua: "禄", effect: "事业心强，事业顺遂有成就", domain: "事业", score: 85 },
  { from: "命宫", to: "官禄", hua: "忌", effect: "事业多波折，工作压力大", domain: "事业", score: 25 },
  { from: "命宫", to: "夫妻", hua: "禄", effect: "对配偶好，婚姻幸福甜蜜", domain: "婚姻", score: 85 },
  { from: "命宫", to: "夫妻", hua: "忌", effect: "婚姻多波折，对配偶苛刻", domain: "婚姻", score: 25 },
  { from: "命宫", to: "迁移", hua: "禄", effect: "外出有利，贵人运佳", domain: "外出", score: 80 },
  { from: "命宫", to: "迁移", hua: "忌", effect: "外出不利，出行需谨慎", domain: "外出", score: 30 },
  { from: "命宫", to: "疾厄", hua: "禄", effect: "注意健康保养，体质较好", domain: "健康", score: 75 },
  { from: "命宫", to: "疾厄", hua: "忌", effect: "健康隐患多，需注意身体", domain: "健康", score: 20 },
  { from: "命宫", to: "田宅", hua: "禄", effect: "重视家庭，不动产丰厚", domain: "家宅", score: 80 },
  { from: "命宫", to: "田宅", hua: "忌", effect: "家宅不安，置产困难", domain: "家宅", score: 25 },
  { from: "命宫", to: "福德", hua: "禄", effect: "精神愉悦，福报深厚", domain: "精神", score: 85 },
  { from: "命宫", to: "福德", hua: "忌", effect: "精神压力大，福薄劳碌", domain: "精神", score: 20 },
  { from: "命宫", to: "父母", hua: "禄", effect: "与父母关系好，得长辈荫庇", domain: "父母", score: 80 },
  { from: "命宫", to: "父母", hua: "忌", effect: "与父母缘分薄，少荫庇", domain: "父母", score: 30 },

  // 财帛 → 各宫
  { from: "财帛", to: "命宫", hua: "禄", effect: "财来找我，不劳而获", domain: "财运", score: 90 },
  { from: "财帛", to: "命宫", hua: "忌", effect: "为财所困，财来财去", domain: "财运", score: 30 },
  { from: "财帛", to: "官禄", hua: "禄", effect: "以财生官，事业因财而起", domain: "事业", score: 80 },
  { from: "财帛", to: "官禄", hua: "忌", effect: "因财失官，事业受财拖累", domain: "事业", score: 25 },
  { from: "财帛", to: "田宅", hua: "禄", effect: "以财置业，不动产丰厚", domain: "家宅", score: 85 },
  { from: "财帛", to: "田宅", hua: "忌", effect: "因财失产，置产困难", domain: "家宅", score: 25 },
  { from: "财帛", to: "夫妻", hua: "禄", effect: "因财得姻缘，配偶因财而好", domain: "婚姻", score: 80 },
  { from: "财帛", to: "夫妻", hua: "忌", effect: "因财失和，婚姻因钱财争吵", domain: "婚姻", score: 25 },

  // 官禄 → 各宫
  { from: "官禄", to: "命宫", hua: "禄", effect: "事业成就人生，因事业得名得利", domain: "事业", score: 85 },
  { from: "官禄", to: "命宫", hua: "忌", effect: "事业拖累人生，工作压力影响生活", domain: "事业", score: 25 },
  { from: "官禄", to: "财帛", hua: "禄", effect: "因事业得财，事业带财", domain: "财运", score: 85 },
  { from: "官禄", to: "财帛", hua: "忌", effect: "事业耗财，投入多回报少", domain: "财运", score: 25 },
  { from: "官禄", to: "疾厄", hua: "禄", effect: "工作轻松不影响健康", domain: "健康", score: 75 },
  { from: "官禄", to: "疾厄", hua: "忌", effect: "工作影响健康，过劳致病", domain: "健康", score: 20 },
  { from: "官禄", to: "夫妻", hua: "禄", effect: "事业有助婚姻，配偶因事业得益", domain: "婚姻", score: 80 },
  { from: "官禄", to: "夫妻", hua: "忌", effect: "事业影响婚姻，忙碌无暇顾及家庭", domain: "婚姻", score: 25 },

  // 夫妻 → 各宫
  { from: "夫妻", to: "命宫", hua: "禄", effect: "配偶对我好，婚姻助力人生", domain: "婚姻", score: 85 },
  { from: "夫妻", to: "命宫", hua: "忌", effect: "配偶拖累我，婚姻影响人生", domain: "婚姻", score: 25 },
  { from: "夫妻", to: "财帛", hua: "禄", effect: "因婚姻得财，配偶带来财富", domain: "财运", score: 80 },
  { from: "夫妻", to: "财帛", hua: "忌", effect: "因婚姻破财，配偶拖累财运", domain: "财运", score: 25 },
  { from: "夫妻", to: "官禄", hua: "禄", effect: "配偶助力事业", domain: "事业", score: 80 },
  { from: "夫妻", to: "官禄", hua: "忌", effect: "婚姻影响事业", domain: "事业", score: 25 },

  // 迁移 → 各宫
  { from: "迁移", to: "命宫", hua: "禄", effect: "外出遇贵人回来成就", domain: "外出", score: 85 },
  { from: "迁移", to: "命宫", hua: "忌", effect: "外出不利归来受困", domain: "外出", score: 25 },
  { from: "迁移", to: "财帛", hua: "禄", effect: "外地求财有利", domain: "财运", score: 80 },
  { from: "迁移", to: "财帛", hua: "忌", effect: "外地求财不利", domain: "财运", score: 25 },

  // 疾厄 → 各宫
  { from: "疾厄", to: "命宫", hua: "禄", effect: "健康是人生之本", domain: "健康", score: 80 },
  { from: "疾厄", to: "命宫", hua: "忌", effect: "健康问题拖累人生", domain: "健康", score: 20 },
  { from: "疾厄", to: "官禄", hua: "忌", effect: "健康影响事业发展", domain: "健康", score: 25 },

  // 田宅 → 各宫
  { from: "田宅", to: "命宫", hua: "禄", effect: "家宅荫庇人生", domain: "家宅", score: 80 },
  { from: "田宅", to: "命宫", hua: "忌", effect: "家宅拖累人生", domain: "家宅", score: 25 },
  { from: "田宅", to: "财帛", hua: "禄", effect: "以产生财，不动产带来收益", domain: "财运", score: 80 },
  { from: "田宅", to: "财帛", hua: "忌", effect: "因产破财，房产纠纷", domain: "财运", score: 25 },

  // 福德 → 各宫
  { from: "福德", to: "命宫", hua: "禄", effect: "精神愉悦助力人生", domain: "精神", score: 85 },
  { from: "福德", to: "命宫", hua: "忌", effect: "精神空虚拖累人生", domain: "精神", score: 20 },
  { from: "福德", to: "财帛", hua: "禄", effect: "心态好财运自然好", domain: "财运", score: 80 },
  { from: "福德", to: "财帛", hua: "忌", effect: "心态差影响财运", domain: "财运", score: 25 },

  // 父母 → 命宫
  { from: "父母", to: "命宫", hua: "禄", effect: "父母荫庇助力人生", domain: "父母", score: 80 },
  { from: "父母", to: "命宫", hua: "忌", effect: "父母拖累人生", domain: "父母", score: 25 },

  // 兄弟 → 各宫
  { from: "兄弟", to: "命宫", hua: "禄", effect: "兄弟助力人生", domain: "兄弟", score: 80 },
  { from: "兄弟", to: "命宫", hua: "忌", effect: "兄弟拖累人生", domain: "兄弟", score: 25 },
  { from: "兄弟", to: "财帛", hua: "禄", effect: "兄弟助力财运", domain: "财运", score: 75 },
  { from: "兄弟", to: "财帛", hua: "忌", effect: "兄弟拖累财运", domain: "财运", score: 25 },

  // 子女 → 各宫
  { from: "子女", to: "命宫", hua: "禄", effect: "子女带来福气和快乐", domain: "子女", score: 80 },
  { from: "子女", to: "命宫", hua: "忌", effect: "子女操心劳神", domain: "子女", score: 25 },

  // 交友 → 各宫
  { from: "交友", to: "命宫", hua: "禄", effect: "朋友贵人助力人生", domain: "人际", score: 80 },
  { from: "交友", to: "命宫", hua: "忌", effect: "小人拖累人生", domain: "人际", score: 25 },

  // ===== 化权规则（12宫 × 化权）=====
  // 命宫化权入各宫
  { from: "命宫", to: "财帛", hua: "权", effect: "主掌财权，理财强势，钱财由我主宰", domain: "财运", score: 88 },
  { from: "命宫", to: "官禄", hua: "权", effect: "事业掌权，领导力强，职场强势有威", domain: "事业", score: 90 },
  { from: "命宫", to: "夫妻", hua: "权", effect: "婚姻中主导权强，配偶受制约，宜互相尊重", domain: "婚姻", score: 65 },
  { from: "命宫", to: "迁移", hua: "权", effect: "外出有权威，在外掌权得势，社会地位高", domain: "外出", score: 82 },
  { from: "命宫", to: "疾厄", hua: "权", effect: "身体强健有力，但需防过劳及高血压", domain: "健康", score: 70 },
  { from: "命宫", to: "田宅", hua: "权", effect: "家中掌权，不动产支配权大，家宅强势", domain: "家宅", score: 78 },
  { from: "命宫", to: "福德", hua: "权", effect: "精神意志坚强，内心有主宰力，信念坚定", domain: "精神", score: 80 },
  { from: "命宫", to: "父母", hua: "权", effect: "与父母关系中占主导，父母有权威", domain: "父母", score: 72 },
  { from: "命宫", to: "兄弟", hua: "权", effect: "兄弟间居主导地位，能指挥兄弟", domain: "兄弟", score: 70 },
  { from: "命宫", to: "子女", hua: "权", effect: "对子女管教严格，子女有威严", domain: "子女", score: 72 },
  { from: "命宫", to: "交友", hua: "权", effect: "朋友圈中有权威，能领导团队", domain: "人际", score: 78 },

  // 财帛化权入各宫
  { from: "财帛", to: "命宫", hua: "权", effect: "财权在握，以财驭人，经济实力决定话语权", domain: "财运", score: 85 },
  { from: "财帛", to: "官禄", hua: "权", effect: "以财力支撑事业发展，投资掌权", domain: "事业", score: 82 },
  { from: "财帛", to: "田宅", hua: "权", effect: "不动产掌控力强，置产有主导权", domain: "家宅", score: 80 },
  { from: "财帛", to: "夫妻", hua: "权", effect: "婚姻中经济主导权强，配偶受财权影响", domain: "婚姻", score: 68 },

  // 官禄化权入各宫
  { from: "官禄", to: "命宫", hua: "权", effect: "事业成就带来权威，因职得权", domain: "事业", score: 88 },
  { from: "官禄", to: "财帛", hua: "权", effect: "事业掌权带动财运，职权生财", domain: "财运", score: 85 },
  { from: "官禄", to: "夫妻", hua: "权", effect: "事业强势影响婚姻，需平衡工作与家庭", domain: "婚姻", score: 62 },
  { from: "官禄", to: "疾厄", hua: "权", effect: "工作强势影响健康，需防过劳", domain: "健康", score: 55 },

  // 夫妻化权入各宫
  { from: "夫妻", to: "命宫", hua: "权", effect: "配偶强势主导婚姻，对人生有掌控力", domain: "婚姻", score: 70 },
  { from: "夫妻", to: "财帛", hua: "权", effect: "配偶掌控家庭财政，婚后财运由配偶主导", domain: "财运", score: 75 },
  { from: "夫妻", to: "官禄", hua: "权", effect: "配偶对事业有主导权，或因婚姻改变事业方向", domain: "事业", score: 72 },

  // 其他宫位化权
  { from: "迁移", to: "命宫", hua: "权", effect: "外出归来后有权威，在外得势", domain: "外出", score: 78 },
  { from: "田宅", to: "命宫", hua: "权", effect: "家宅掌权，家族中有主导地位", domain: "家宅", score: 75 },
  { from: "福德", to: "命宫", hua: "权", effect: "精神意志力强，内心主宰人生方向", domain: "精神", score: 78 },
  { from: "父母", to: "命宫", hua: "权", effect: "父母权威大，家教严格", domain: "父母", score: 70 },
  { from: "兄弟", to: "命宫", hua: "权", effect: "兄弟强势，在兄弟间居主导地位", domain: "兄弟", score: 68 },
  { from: "子女", to: "命宫", hua: "权", effect: "子女个性强势，有主见", domain: "子女", score: 65 },
  { from: "交友", to: "命宫", hua: "权", effect: "朋友中有权威者，受人领导", domain: "人际", score: 68 },
  { from: "疾厄", to: "命宫", hua: "权", effect: "健康问题需重视，体质偏强但需防过刚", domain: "健康", score: 60 },

  // ===== 化科规则（12宫 × 化科）=====
  // 命宫化科入各宫
  { from: "命宫", to: "财帛", hua: "科", effect: "以名声求财，学识生财，文名远播", domain: "财运", score: 82 },
  { from: "命宫", to: "官禄", hua: "科", effect: "名声显赫，学术成就高，事业以名气取胜", domain: "事业", score: 90 },
  { from: "命宫", to: "夫妻", hua: "科", effect: "配偶有学识修养，婚姻以文明和谐为主", domain: "婚姻", score: 78 },
  { from: "命宫", to: "迁移", hua: "科", effect: "外出有文名，在外以学识得名望", domain: "外出", score: 80 },
  { from: "命宫", to: "疾厄", hua: "科", effect: "注重养生保健，体质文弱但精神充沛", domain: "健康", score: 72 },
  { from: "命宫", to: "田宅", hua: "科", effect: "家宅有文气，书香门第，房产以文名增值", domain: "家宅", score: 78 },
  { from: "命宫", to: "福德", hua: "科", effect: "精神世界丰富，内心文雅，有文化修养", domain: "精神", score: 85 },
  { from: "命宫", to: "父母", hua: "科", effect: "父母有文化修养，得长辈文名荫庇", domain: "父母", score: 78 },
  { from: "命宫", to: "兄弟", hua: "科", effect: "兄弟有学识，彼此以文化交流", domain: "兄弟", score: 72 },
  { from: "命宫", to: "子女", hua: "科", effect: "子女学业有成，聪慧好学", domain: "子女", score: 80 },
  { from: "命宫", to: "交友", hua: "科", effect: "朋友圈多文人学者，以文会友", domain: "人际", score: 75 },

  // 财帛化科入各宫
  { from: "财帛", to: "命宫", hua: "科", effect: "因财得名，理财有声望，文名远播", domain: "财运", score: 80 },
  { from: "财帛", to: "官禄", hua: "科", effect: "财力支撑学术研究，以财助学", domain: "事业", score: 75 },
  { from: "财帛", to: "田宅", hua: "科", effect: "以文名置产，不动产有文化价值", domain: "家宅", score: 78 },
  { from: "财帛", to: "夫妻", hua: "科", effect: "因财得文名，配偶因财运而有学识声望", domain: "婚姻", score: 72 },

  // 官禄化科入各宫
  { from: "官禄", to: "命宫", hua: "科", effect: "事业带来名声，学术事业双收", domain: "事业", score: 88 },
  { from: "官禄", to: "财帛", hua: "科", effect: "因名声得财，学术变现能力强", domain: "财运", score: 82 },
  { from: "官禄", to: "夫妻", hua: "科", effect: "事业文名有助婚姻，配偶因事业名声得益", domain: "婚姻", score: 75 },
  { from: "官禄", to: "疾厄", hua: "科", effect: "工作压力小，注重健康管理", domain: "健康", score: 70 },

  // 夫妻化科入各宫
  { from: "夫妻", to: "命宫", hua: "科", effect: "配偶有文名学识，婚姻带来名声", domain: "婚姻", score: 80 },
  { from: "夫妻", to: "财帛", hua: "科", effect: "因婚姻得文名之财，配偶学识带来财运", domain: "财运", score: 75 },
  { from: "夫妻", to: "官禄", hua: "科", effect: "配偶文名有助事业发展", domain: "事业", score: 78 },

  // 其他宫位化科
  { from: "迁移", to: "命宫", hua: "科", effect: "外出有文名，在外学业有成归来", domain: "外出", score: 80 },
  { from: "田宅", to: "命宫", hua: "科", effect: "家宅有文气，书香世家荫庇", domain: "家宅", score: 75 },
  { from: "福德", to: "命宫", hua: "科", effect: "内心文雅有福，精神世界丰富", domain: "精神", score: 82 },
  { from: "父母", to: "命宫", hua: "科", effect: "父母有文化修养，得文名荫庇", domain: "父母", score: 80 },
  { from: "兄弟", to: "命宫", hua: "科", effect: "兄弟有学识，文化交流互助", domain: "兄弟", score: 72 },
  { from: "子女", to: "命宫", hua: "科", effect: "子女聪慧好学，带来文名之喜", domain: "子女", score: 75 },
  { from: "交友", to: "命宫", hua: "科", effect: "朋友多文人学者，以文会友得益", domain: "人际", score: 75 },
  { from: "疾厄", to: "命宫", hua: "科", effect: "注重养生保健，体质虽弱但精神充沛", domain: "健康", score: 68 },
];

// ============================================================================
// 规则查询
// ============================================================================

function findFlyingRule(from: string, to: string, hua: string): FlyingRule | undefined {
  return FLYING_RULES.find((r) => r.from === from && r.to === to && r.hua === hua);
}

function getDefaultEffect(from: string, to: string, hua: string): { effect: string; domain: string; score: number } {
  const huaLabel: Record<string, string> = { "禄": "禄", "权": "权", "科": "科", "忌": "忌" };
  const isJi = hua === "忌";
  return {
    effect: `${from}宫化${huaLabel[hua] || hua}入${to}宫，${isJi ? "有阻碍牵绊之象" : "有顺遂助力之象"}`,
    domain: "综合",
    score: isJi ? 35 : 70,
  };
}

// ============================================================================
// 核心分析函数
// ============================================================================

/**
 * 获取某星曜所在的宫位索引
 */
// B1018：原实现与其它模块逐字重复 ⇒ 已改用 ziwei_chart_query 唯一实现。

/**
 * 分析宫位间的飞化互涉
 * 计算每个宫位的宫干四化飞入哪些宫位，并分析影响
 */
export function analyzePalaceFlyings(chart: ZiweiChart): PalaceInteraction[] {
  // ★B335 勘误：起五虎遁推宫干须用【出生年干】；原用 mingGanzhi[0]（命宫干支天干）
  // 属取源错位——命宫干≠生年干（仅生年恰使命宫落特定干支时偶合），致十二宫宫干
  // 系统性错位、飞化链路全盘失准。与 ziwei_flying_star.ts 既有取源
  // （yearGanzhi 优先，mingGanzhi 兜底）对齐。
  // B3960: 年干缺失 => 空串（不再用甲；下方 getPalaceGan 对空串会返回空宫干，飞化自然为空）
  const yearGan = chart.yearGanzhi?.[0] || chart.mingGanzhi?.[0] || "";
  const interactions: PalaceInteraction[] = [];

  // 对每个宫位计算其宫干四化
  for (let fromIdx = 0; fromIdx < 12; fromIdx++) {
    const fromPalace = chart.palaces[fromIdx];
    const fromGan = getPalaceGan(yearGan, fromIdx);
    const sihua = getSihuaFromGan(fromGan, chart.sihuaVersion);

    const huaMap: Array<{ type: "禄" | "权" | "科" | "忌"; star: string }> = [
      { type: "禄", star: sihua.lu },
      { type: "权", star: sihua.quan },
      { type: "科", star: sihua.ke },
      { type: "忌", star: sihua.ji },
    ];

    // 按目标宫位分组
    const toMap = new Map<number, PalaceFlyingHua[]>();

    for (const hua of huaMap) {
      const toIdx = findStarPalaceIndex(chart, hua.star);
      if (toIdx < 0) continue;
      // 跳过自化（化入本宫）
      if (toIdx === fromIdx) continue;

      const toPalace = chart.palaces[toIdx];
      const rule = findFlyingRule(fromPalace.name, toPalace.name, hua.type);
      const defaultEff = getDefaultEffect(fromPalace.name, toPalace.name, hua.type);

      const entry: PalaceFlyingHua = {
        fromPalace: fromPalace.name,
        fromPalaceIndex: fromIdx,
        toPalace: toPalace.name,
        toPalaceIndex: toIdx,
        huaType: hua.type,
        star: hua.star,
        effect: rule?.effect || defaultEff.effect,
        domain: rule?.domain || defaultEff.domain,
        score: rule?.score ?? defaultEff.score,
      };

      if (!toMap.has(toIdx)) toMap.set(toIdx, []);
      toMap.get(toIdx)!.push(entry);
    }

    // 构建宫位间交互
    for (const [toIdx, flyings] of toMap) {
      const toPalace = chart.palaces[toIdx];
      const totalScore = flyings.reduce((sum, f) => sum + f.score, 0) / flyings.length;
      const netEffect: PalaceInteraction["netEffect"] =
        totalScore >= 65 ? "positive" : totalScore <= 40 ? "negative" : "neutral";

      const analysisParts = flyings.map(
        (f) => `${f.fromPalace}化${f.huaType}（${f.star}）入${f.toPalace}：${f.effect}`
      );

      interactions.push({
        palaceA: fromPalace.name,
        palaceAIndex: fromIdx,
        palaceB: toPalace.name,
        palaceBIndex: toIdx,
        flyings,
        netEffect,
        analysis: analysisParts.join("；"),
      });
    }
  }

  return interactions;
}

/**
 * 获取飞化互涉的综合摘要
 */
export function getPalaceFlyingSummary(interactions: PalaceInteraction[]): string {
  if (interactions.length === 0) return "暂无显著宫位飞化互涉。";

  const positive = interactions.filter((i) => i.netEffect === "positive");
  const negative = interactions.filter((i) => i.netEffect === "negative");
  const neutral = interactions.filter((i) => i.netEffect === "neutral");

  const parts: string[] = [];

  if (positive.length > 0) {
    const topPositive = positive.sort((a, b) => {
      const aAvg = a.flyings.reduce((s, f) => s + f.score, 0) / a.flyings.length;
      const bAvg = b.flyings.reduce((s, f) => s + f.score, 0) / b.flyings.length;
      return bAvg - aAvg;
    }).slice(0, 3);
    parts.push(`【吉化链路】${topPositive.map((i) => `${i.palaceA}→${i.palaceB}`).join("、")}`);
  }

  if (negative.length > 0) {
    const topNegative = negative.sort((a, b) => {
      const aAvg = a.flyings.reduce((s, f) => s + f.score, 0) / a.flyings.length;
      const bAvg = b.flyings.reduce((s, f) => s + f.score, 0) / b.flyings.length;
      return aAvg - bAvg;
    }).slice(0, 3);
    parts.push(`【凶化链路】${topNegative.map((i) => `${i.palaceA}→${i.palaceB}`).join("、")}`);
  }

  if (neutral.length > 0) {
    parts.push(`【中性链路】${neutral.slice(0, 2).map((i) => `${i.palaceA}→${i.palaceB}`).join("、")}`);
  }

  parts.push(`共${interactions.length}条飞化链路，其中吉化${positive.length}条、凶化${negative.length}条、中性${neutral.length}条。`);

  return parts.join("\n");
}

/**
 * 获取关键宫位对的飞化分析（用于UI展示）
 */
export function getKeyPalaceFlyings(interactions: PalaceInteraction[]): PalaceInteraction[] {
  const keyPalaces = ["命宫", "财帛", "官禄", "夫妻", "疾厄"];
  return interactions.filter(
    (i) => keyPalaces.includes(i.palaceA) && keyPalaces.includes(i.palaceB),
  ).sort((a, b) => {
    const aAvg = a.flyings.reduce((s, f) => s + f.score, 0) / a.flyings.length;
    const bAvg = b.flyings.reduce((s, f) => s + f.score, 0) / b.flyings.length;
    return bAvg - aAvg;
  });
}
