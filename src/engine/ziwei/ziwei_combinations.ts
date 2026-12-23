/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 紫微斗数星曜组合效应库
 *
 * 收录星曜两两同宫组合的吉凶判断和解读：
 * 1. 14主星两两同宫组合（约90种）
 * 2. 主星+四化的效应（56种：14星×4化）
 * 3. 主星+煞星的效应
 * 4. 三方四正联动规则
 *
 * B138 出处登记（2026-09）：组合/煞星/四化效应描述为传统格局（紫府同宫、
 * 机月同梁、杀破狼等）的现代白话解读，未逐条标注古籍篇目；已知可溯源锚点：
 * 「紫府朝垣食禄万钟」「日月最嫌反背」等见卷一太微赋/骨髓赋（B134 已核）。
 * 逐条古籍出处核注为后续项（B138 台账），禁止将本库白话描述当作原文引用。
 */

import type { ZiweiChart } from "./ziwei_engine.ts";
import { findStarPalace } from './ziwei_chart_query.ts';
import { MAIN_STAR_NAMES } from "./ziwei_stars.ts";

// ============================================================================
// 接口定义
// ============================================================================

export type CombinationEffect = "auspicious" | "neutral" | "inauspicious";

/** 星曜同宫组合 */
export interface StarCombination {
  stars: string[];            // 参与组合的星曜
  palace?: string;           // 特定宫位时的效应（事项宫名）
  brightness?: string;       // 特定亮度时的效应
  effect: CombinationEffect;  // 吉凶
  description: string;        // 组合效应描述
  domains: string[];          // 影响领域
  /** 分领域详细影响文本（增量字段，非所有组合都有） */
  detailedDomains?: {
    career?: string;
    wealth?: string;
    marriage?: string;
    health?: string;
  };
}

/** 主星+四化效应 */
export interface SihuaCombination {
  star: string;
  huaType: string;            // 化禄/化权/化科/化忌
  effect: CombinationEffect;
  description: string;
  domains: string[];
}

/** 主星+煞星效应 */
export interface ShaCombination {
  mainStar: string;
  shaStar: string;
  effect: CombinationEffect;
  description: string;
  domains: string[];
}

/** 三方四正联动规则 */
export interface SanFangLinkRule {
  centerStar: string;         // 中心宫主星
  linkedStars: string[];      // 三方四正会照的星曜
  /** ★B350：至少需要几颗 linkedStars 在三方四正（缺省 = 全部齐）；
   *  依据：杀破狼自成一三合组互会、府相差一永不能齐四方、
   *  机月同梁四星齐四方在 144 盘探针下零触发，经典均取宽义
   *  （全书「府相朝垣格三合照身命」、太微赋「机月同梁作吏人」） */
  minLinked?: number;
  effect: CombinationEffect;
  description: string;
  domains: string[];
}

/** 组合查询结果 */
export interface CombinationResult {
  samePalace: StarCombination[];      // 同宫组合
  sihuaEffects: SihuaCombination[];   // 四化效应
  shaEffects: ShaCombination[];       // 煞星效应
  sanfangLinks: SanFangLinkRule[];    // 三方四正联动
  summary: string;
}

// ============================================================================
// 14主星两两同宫组合数据（约90种）
// ============================================================================

export const STAR_COMBINATIONS: StarCombination[] = [
  // --- 紫微系组合 ---
  { stars: ["紫微", "天府"], effect: "auspicious",
    description: "紫府同宫，帝星令星合一，主权财兼备，格局极高。紫微为帝座之星主尊贵统御，天府为财库令星主稳重聚财，二星同宫如帝王掌印兼管国库，一生权财双收。但紫微孤高天府保守，性格上易过于自负而不听人言，需修谦逊之德方能长久保持富贵格局",
    domains: ["命格", "财运", "事业"],
    detailedDomains: { career: "事业格局极高，宜管理层和决策岗位，有帝王统御之才，一生多掌权柄位高权重", wealth: "财运极佳，权财兼备，大富之格，理财有方聚财能力强，但需防奢侈", marriage: "配偶有贵气有地位，但帝星孤高需防感情冷淡，婚姻宜迟不宜早", health: "体质强健有贵气，但需防过劳和心血管问题" } },
  { stars: ["紫微", "贪狼"], effect: "neutral",
    description: "紫贪同宫，帝星遇桃花之星，主欲望强烈多才多艺。紫微主尊贵统御，贪狼主桃花欲望才艺，二星同宫使帝星染上桃花色彩，欲望强追求享受。有才华社交广泛但需防纵欲过度荒废正业，宜修心克己将才华用于正道事业，则可化桃花为才艺成就非凡",
    domains: ["命格", "感情", "才华"],
    detailedDomains: { career: "事业以交际才艺取胜，宜公关艺术演艺，但需防沉迷享乐荒废正业", wealth: "财运以人脉桃花带财，偏财运佳但需防纵欲耗财", marriage: "感情丰富桃花旺盛，需防纠葛和多角关系，婚姻宜迟", health: "需注意肝胆和泌尿系统，忌纵欲过度" } },
  { stars: ["紫微", "天相"], effect: "auspicious",
    description: "紫相同宫，帝星印星合一，主掌权印有威望。紫微主尊贵统御，天相主印权辅佐，二星同宫如帝王执印号令天下，权力集中有威望。性格正直有决断力，宜从事行政管理和公职，印权在握一生多掌实权，但需防过于独断而失去人心",
    domains: ["命格", "事业", "权力"],
    detailedDomains: { career: "事业权力集中，宜行政管理公职，印权在握位高权重，一生多掌实权", wealth: "财运因权力而得，靠职位得财，稳定有保障", marriage: "配偶正直可靠，婚姻稳定和谐，夫妻互敬", health: "体质良好，注意皮肤和肾脏" } },
  { stars: ["紫微", "七杀"], effect: "neutral",
    description: "紫杀同宫，帝星将星同宫，主权力极大但性格刚烈。紫微主尊贵，七杀主刚毅开创，二星同宫使帝星增添武将气质，权力大但行事刚猛。有开创力和决断力，宜从事需要魄力和权威的事业，但需防过于刚愎自用冲动行事，刚柔并济方为上策",
    domains: ["命格", "事业", "权力"],
    detailedDomains: { career: "事业权力大宜军警和管理，有开创魄力，但需防刚愎自用", wealth: "财运因权力而得，但冲动投资需防破财", marriage: "配偶性格强势，婚姻中权力争斗多，需互相包容", health: "体质强健但需防外伤和高血压" } },
  { stars: ["紫微", "破军"], effect: "inauspicious",
    description: "紫破同宫，帝星遇叛逆耗星，主一生起伏极大变动频繁。紫微主尊贵稳定，破军主破旧变动，二星同宫产生内在矛盾，如帝王遇叛逆之臣，权力不稳多有变动。一生起伏大先破后立，事业多波折需经历重大变革方能稳定，为人臣者需防不忠之心",
    domains: ["命格", "事业", "变动"],
    detailedDomains: { career: "事业起伏极大先破后立，需经历重大变革方稳定，不宜守成宜创新", wealth: "财运波动大破后得财，不宜保守理财", marriage: "婚姻多变故波折多，需防离婚和感情破裂", health: "体质多变需注意外伤和意外" } },
  { stars: ["紫微", "天机"], effect: "auspicious",
    description: "紫机同宫，帝星谋星合一，主智慧超群善谋略。紫微主尊贵统御，天机主智慧策划，二星同宫如帝王得军师辅佐，既有权威又有智谋。性格聪明有远见，善于策划和决策，宜从事需要智慧和管理并重的事业，学术和政界皆可有大成就",
    domains: ["命格", "智慧", "事业"],
    detailedDomains: { career: "事业智慧与权力并重，宜策划管理学术，有大成就", wealth: "财运以智慧生财，策划得利，财运与智慧挂钩", marriage: "配偶聪慧能干，婚姻以智力交流为基础", health: "需注意神经系统和脾胃" } },
  { stars: ["紫微", "太阳"], effect: "auspicious",
    description: "紫日同宫，二阳星合一，主光明正大，但过刚易折",
    domains: ["命格", "名声"] },
  { stars: ["紫微", "武曲"], effect: "auspicious",
    description: "紫武同宫，帝星财星合一，主财权在握",
    domains: ["财运", "事业"] },
  { stars: ["紫微", "天同"], effect: "neutral",
    description: "紫同同宫，帝星福星合一，主安逸享福，缺开创力",
    domains: ["命格", "福气"] },
  { stars: ["紫微", "廉贞"], effect: "neutral",
    description: "紫廉同宫，帝星囚星合一，主权欲强，易有官非",
    domains: ["命格", "官非"] },
  { stars: ["紫微", "太阴"], effect: "auspicious",
    description: "紫阴同宫，帝星月星合一，主阴阳调和，温文尔雅",
    domains: ["命格", "财运"] },
  { stars: ["紫微", "巨门"], effect: "inauspicious",
    description: "紫巨同宫，帝星暗星同宫，主口舌是非多",
    domains: ["命格", "人际"] },
  { stars: ["紫微", "天梁"], effect: "auspicious",
    description: "紫梁同宫，帝星荫星合一，主逢凶化吉，有威严",
    domains: ["命格", "福气"] },

  // --- 天机系组合 ---
  { stars: ["天机", "太阴"], effect: "auspicious",
    description: "机阴同宫，主聪慧细腻，宜文职艺术",
    domains: ["智慧", "才华"] },
  { stars: ["天机", "巨门"], effect: "neutral",
    description: "机巨同宫，主口才好但多疑，宜学术辩论",
    domains: ["才华", "人际"] },
  { stars: ["天机", "天梁"], effect: "auspicious",
    description: "机梁同宫，主善谋略，有宗教缘，宜学术研究",
    domains: ["智慧", "学业"] },
  { stars: ["天机", "天同"], effect: "neutral",
    description: "机同同宫，主聪明但懒散，需外力推动",
    domains: ["智慧", "福气"] },

  // --- 太阳系组合 ---
  { stars: ["太阳", "太阴"], effect: "neutral",
    description: "日月同宫，主阴阳调和但性格矛盾，刚柔交替",
    domains: ["命格"] },
  { stars: ["太阳", "巨门"], effect: "neutral",
    description: "日巨同宫，主口才好但易招是非，宜异乡发展",
    domains: ["迁移", "人际"] },
  { stars: ["太阳", "天梁"], effect: "auspicious",
    description: "日梁同宫，主正直有威，宜法律、教育",
    domains: ["事业", "名声"] },
  { stars: ["太阳", "天同"], effect: "neutral",
    description: "日同同宫，主温和有礼但缺魄力",
    domains: ["命格"] },

  // --- 武曲系组合 ---
  { stars: ["武曲", "天府"], effect: "auspicious",
    description: "武府同宫，主财库丰盈，理财有方",
    domains: ["财运"] },
  { stars: ["武曲", "贪狼"], effect: "neutral",
    description: "武贪同宫，主文武兼备，晚年发福",
    domains: ["财运", "事业"] },
  { stars: ["武曲", "天相"], effect: "auspicious",
    description: "武相同宫，主财印相合，宜金融行政",
    domains: ["财运", "事业"] },
  { stars: ["武曲", "七杀"], effect: "neutral",
    description: "武杀同宫，主刚毅果断，宜军警武职",
    domains: ["事业"] },
  { stars: ["武曲", "破军"], effect: "inauspicious",
    description: "武破同宫，主财源波动，破后重立",
    domains: ["财运"] },
  { stars: ["武曲", "天梁"], effect: "neutral",
    description: "武梁同宫，主刚正不阿，宜监察审计",
    domains: ["事业"] },

  // --- 天同系组合 ---
  { stars: ["天同", "太阴"], effect: "auspicious",
    description: "同阴同宫，主福禄双全，安享人生",
    domains: ["福气", "财运"] },
  { stars: ["天同", "巨门"], effect: "inauspicious",
    description: "同巨同宫，主感情波折，内心纠结",
    domains: ["感情", "命格"] },
  { stars: ["天同", "天梁"], effect: "auspicious",
    description: "同梁同宫，主逢凶化吉，福荫深厚",
    domains: ["福气"] },
  { stars: ["天同", "天相"], effect: "neutral",
    description: "同相同宫，主温和有印，宜文职",
    domains: ["事业"] },

  // --- 廉贞系组合 ---
  { stars: ["廉贞", "天府"], effect: "auspicious",
    description: "廉府同宫，主公私分明，宜财金行政",
    domains: ["财运", "事业"] },
  { stars: ["廉贞", "贪狼"], effect: "inauspicious",
    description: "廉贪同宫，主感情复杂，欲望强",
    domains: ["感情", "命格"] },
  { stars: ["廉贞", "天相"], effect: "auspicious",
    description: "廉相同宫，主正直有权印，宜法务",
    domains: ["事业"] },
  { stars: ["廉贞", "七杀"], effect: "neutral",
    description: "廉杀同宫，主权力欲强，宜军警",
    domains: ["事业"] },
  { stars: ["廉贞", "破军"], effect: "inauspicious",
    description: "廉破同宫，主感情波折，事业起伏",
    domains: ["感情", "事业"] },
  { stars: ["廉贞", "天梁"], effect: "neutral",
    description: "廉梁同宫，主刚正有威，宜法律",
    domains: ["事业"] },
  { stars: ["廉贞", "太阳"], effect: "neutral",
    description: "廉日同宫，主光明但刚烈，需防冲动",
    domains: ["命格"] },
  { stars: ["廉贞", "太阴"], effect: "neutral",
    description: "廉阴同宫，主阴阳交战，感情纠结",
    domains: ["感情"] },

  // --- 天府系组合 ---
  { stars: ["天府", "太阴"], effect: "auspicious",
    description: "府阴同宫，主田宅财丰，女命大吉",
    domains: ["财运", "田宅"] },
  { stars: ["天府", "贪狼"], effect: "neutral",
    description: "府贪同宫，主有财有欲，需防挥霍",
    domains: ["财运"] },
  { stars: ["天府", "巨门"], effect: "neutral",
    description: "府巨同宫，主财库有口舌，理财需谨慎",
    domains: ["财运", "人际"] },
  { stars: ["天府", "天相"], effect: "auspicious",
    description: "府相同宫，主财印相合，富贵双全",
    domains: ["财运", "事业"] },
  { stars: ["天府", "天梁"], effect: "auspicious",
    description: "府梁同宫，主财稳有荫，保守可靠",
    domains: ["财运", "福气"] },
  { stars: ["天府", "七杀"], effect: "neutral",
    description: "府杀同宫，主财权武职，刚柔并济",
    domains: ["财运", "事业"] },
  { stars: ["天府", "破军"], effect: "inauspicious",
    description: "府破同宫，主财库破败，先破后立",
    domains: ["财运"] },

  // --- 太阴系组合 ---
  { stars: ["太阴", "贪狼"], effect: "neutral",
    description: "阴贪同宫，主桃花旺，感情丰富",
    domains: ["感情"] },
  { stars: ["太阴", "巨门"], effect: "inauspicious",
    description: "阴巨同宫，主暗昧不明，易有口舌",
    domains: ["人际", "感情"] },
  { stars: ["太阴", "天相"], effect: "neutral",
    description: "阴相同宫，主温和有印，宜文职",
    domains: ["事业"] },
  { stars: ["太阴", "天梁"], effect: "auspicious",
    description: "阴梁同宫，主清贵有福，宜艺术",
    domains: ["福气", "才华"] },
  { stars: ["太阴", "七杀"], effect: "inauspicious",
    description: "阴杀同宫，主感情波折，女命不利",
    domains: ["感情"] },
  { stars: ["太阴", "破军"], effect: "inauspicious",
    description: "阴破同宫，主感情破裂，家庭不稳",
    domains: ["感情", "家庭"] },

  // --- 贪狼系组合 ---
  { stars: ["贪狼", "巨门"], effect: "inauspicious",
    description: "贪巨同宫，主桃花口舌，易惹是非",
    domains: ["感情", "人际"] },
  { stars: ["贪狼", "天相"], effect: "neutral",
    description: "贪相同宫，主有欲有印，需修身",
    domains: ["命格"] },
  { stars: ["贪狼", "天梁"], effect: "neutral",
    description: "贪梁同宫，主欲望与克制并存",
    domains: ["命格"] },
  { stars: ["贪狼", "七杀"], effect: "neutral",
    description: "贪杀同宫，主权力与欲望并重，宜武职",
    domains: ["事业"] },
  { stars: ["贪狼", "破军"], effect: "inauspicious",
    description: "贪破同宫，主欲望破败，感情波折",
    domains: ["感情", "财运"] },

  // --- 巨门系组合 ---
  { stars: ["巨门", "天相"], effect: "neutral",
    description: "巨相同宫，主口才好有权印，宜外交",
    domains: ["事业"] },
  { stars: ["巨门", "天梁"], effect: "neutral",
    description: "巨梁同宫，主口才好有正气，宜律师",
    domains: ["事业"] },
  { stars: ["巨门", "七杀"], effect: "inauspicious",
    description: "巨杀同宫，主口舌争斗，易招灾",
    domains: ["人际", "灾厄"] },
  { stars: ["巨门", "破军"], effect: "inauspicious",
    description: "巨破同宫，主口舌破财，动荡不安",
    domains: ["财运", "人际"] },

  // --- 天相系组合 ---
  { stars: ["天相", "天梁"], effect: "auspicious",
    description: "相梁同宫，主正直有印有荫，富贵双全",
    domains: ["事业", "福气"] },
  { stars: ["天相", "七杀"], effect: "neutral",
    description: "相杀同宫，主印权并重，宜武职",
    domains: ["事业"] },
  { stars: ["天相", "破军"], effect: "inauspicious",
    description: "相破同宫，主印破事败，先成后毁",
    domains: ["事业"] },

  // --- 天梁系组合 ---
  { stars: ["天梁", "七杀"], effect: "neutral",
    description: "梁杀同宫，主刚正有威，武职显贵",
    domains: ["事业"] },
  { stars: ["天梁", "破军"], effect: "inauspicious",
    description: "梁破同宫，主破败后有荫，起伏大",
    domains: ["命格"] },

  // --- 七杀破军 ---
  { stars: ["七杀", "破军"], effect: "inauspicious",
    description: "杀破同宫，主极动极变，波折极大",
    domains: ["命格", "事业"] },

  // --- 空宫借星 ---
  { stars: ["太阳", "太阴"], palace: "命宫", brightness: "空宫",
    effect: "neutral",
    description: "命宫空宫借日月，主性格不定，受环境影响大",
    domains: ["命格"] },
  { stars: ["紫微", "天府"], palace: "命宫", brightness: "空宫",
    effect: "neutral",
    description: "命宫空宫借紫府，主有潜在贵气但需激发",
    domains: ["命格"] },
];

// ============================================================================
// 主星+四化效应数据（14星×4化=56种）
// ============================================================================

export const SIHUA_COMBINATIONS: SihuaCombination[] = [
  // 紫微
  { star: "紫微", huaType: "化禄", effect: "auspicious", description: "紫微化禄，帝星得财，主权财两得", domains: ["财运", "事业"] },
  { star: "紫微", huaType: "化权", effect: "auspicious", description: "紫微化权，帝星掌权，主权势显赫", domains: ["事业", "权力"] },
  { star: "紫微", huaType: "化科", effect: "auspicious", description: "紫微化科，帝星得名，主名声显达", domains: ["名声"] },
  { star: "紫微", huaType: "化忌", effect: "inauspicious", description: "紫微化忌，帝星受困，主孤高自负", domains: ["命格"] },
  // 天机
  { star: "天机", huaType: "化禄", effect: "auspicious", description: "天机化禄，智慧生财，策划得利", domains: ["财运", "智慧"] },
  { star: "天机", huaType: "化权", effect: "auspicious", description: "天机化权，谋略掌权，参谋有力", domains: ["事业", "权力"] },
  { star: "天机", huaType: "化科", effect: "auspicious", description: "天机化科，学术有成，心思细腻", domains: ["学业"] },
  { star: "天机", huaType: "化忌", effect: "inauspicious", description: "天机化忌，多思多虑，神经衰弱", domains: ["健康", "命格"] },
  // 太阳
  { star: "太阳", huaType: "化禄", effect: "auspicious", description: "太阳化禄，名声得财，社交广泛", domains: ["名声", "财运"] },
  { star: "太阳", huaType: "化权", effect: "auspicious", description: "太阳化权，刚毅有威，领导力强", domains: ["事业", "权力"] },
  { star: "太阳", huaType: "化科", effect: "auspicious", description: "太阳化科，光明正大，名声远播", domains: ["名声"] },
  { star: "太阳", huaType: "化忌", effect: "inauspicious", description: "太阳化忌，男主自身有灾，女主配偶有灾", domains: ["健康", "感情"] },
  // 武曲
  { star: "武曲", huaType: "化禄", effect: "auspicious", description: "武曲化禄，财源广进，经商得利", domains: ["财运"] },
  { star: "武曲", huaType: "化权", effect: "auspicious", description: "武曲化权，财权在握，事业有成", domains: ["财运", "权力"] },
  { star: "武曲", huaType: "化科", effect: "auspicious", description: "武曲化科，财名两得，金融有名", domains: ["财运", "名声"] },
  { star: "武曲", huaType: "化忌", effect: "inauspicious", description: "武曲化忌，财务困难，钱财纠纷", domains: ["财运"] },
  // 天同
  { star: "天同", huaType: "化禄", effect: "auspicious", description: "天同化禄，福禄双全，安享人生", domains: ["福气", "财运"] },
  { star: "天同", huaType: "化权", effect: "auspicious", description: "天同化权，享福中有权，安逸得贵", domains: ["福气", "权力"] },
  { star: "天同", huaType: "化科", effect: "auspicious", description: "天同化科，温和有才，文艺有成", domains: ["才华", "名声"] },
  { star: "天同", huaType: "化忌", effect: "inauspicious", description: "天同化忌，福转为祸，感情不顺", domains: ["感情", "福气"] },
  // 廉贞
  { star: "廉贞", huaType: "化禄", effect: "auspicious", description: "廉贞化禄，权禄得财，交际广泛", domains: ["财运", "人际"] },
  { star: "廉贞", huaType: "化权", effect: "auspicious", description: "廉贞化权，权力大增，武职显贵", domains: ["事业", "权力"] },
  { star: "廉贞", huaType: "化科", effect: "neutral", description: "廉贞化科，虚名虚利，表面风光", domains: ["名声"] },
  { star: "廉贞", huaType: "化忌", effect: "inauspicious", description: "廉贞化忌，官非牢狱，感情不顺", domains: ["官非", "感情"] },
  // 天府
  { star: "天府", huaType: "化禄", effect: "auspicious", description: "天府化禄，财库丰盈，积聚大富", domains: ["财运"] },
  { star: "天府", huaType: "化权", effect: "auspicious", description: "天府化权，财权在握，理财有道", domains: ["财运", "权力"] },
  { star: "天府", huaType: "化科", effect: "auspicious", description: "天府化科，财名两得，金融有名", domains: ["财运", "名声"] },
  { star: "天府", huaType: "化忌", effect: "inauspicious", description: "天府化忌，财库破损，守财不易", domains: ["财运"] },
  // 太阴
  { star: "太阴", huaType: "化禄", effect: "auspicious", description: "太阴化禄，暗财田宅财，女命大吉", domains: ["财运", "田宅"] },
  { star: "太阴", huaType: "化权", effect: "auspicious", description: "太阴化权，女性掌权，田宅丰盈", domains: ["事业", "田宅"] },
  { star: "太阴", huaType: "化科", effect: "auspicious", description: "太阴化科，文名远播，才女之命", domains: ["名声", "才华"] },
  { star: "太阴", huaType: "化忌", effect: "inauspicious", description: "太阴化忌，感情不顺，女命有灾", domains: ["感情", "健康"] },
  // 贪狼
  { star: "贪狼", huaType: "化禄", effect: "auspicious", description: "贪狼化禄，桃花得财，社交广泛", domains: ["财运", "人际"] },
  { star: "贪狼", huaType: "化权", effect: "neutral", description: "贪狼化权，欲望掌权，需防纵欲", domains: ["事业", "感情"] },
  { star: "贪狼", huaType: "化科", effect: "neutral", description: "贪狼化科，才艺有名，风流雅致", domains: ["才华", "名声"] },
  { star: "贪狼", huaType: "化忌", effect: "inauspicious", description: "贪狼化忌，感情纠葛，欲望难遂", domains: ["感情"] },
  // 巨门
  { star: "巨门", huaType: "化禄", effect: "neutral", description: "巨门化禄，以口得财，但暗昧", domains: ["财运"] },
  { star: "巨门", huaType: "化权", effect: "auspicious", description: "巨门化权，口才了得，以言得权", domains: ["事业", "权力"] },
  { star: "巨门", huaType: "化科", effect: "auspicious", description: "巨门化科，以口得名，演说教学", domains: ["名声", "才华"] },
  { star: "巨门", huaType: "化忌", effect: "inauspicious", description: "巨门化忌，口舌是非，招怨惹祸", domains: ["人际", "官非"] },
  // 天相
  { star: "天相", huaType: "化禄", effect: "auspicious", description: "天相化禄，印星得财，衣食丰足", domains: ["财运"] },
  { star: "天相", huaType: "化权", effect: "auspicious", description: "天相化权，掌印有权，行政显贵", domains: ["事业", "权力"] },
  { star: "天相", huaType: "化科", effect: "neutral", description: "天相化科，虚名虚利，表面风光", domains: ["名声"] },
  { star: "天相", huaType: "化忌", effect: "inauspicious", description: "天相化忌，印星受损，官非诉讼", domains: ["官非"] },
  // 天梁
  { star: "天梁", huaType: "化禄", effect: "auspicious", description: "天梁化禄，逢凶化吉，因祸得福", domains: ["福气", "贵人"] },
  { star: "天梁", huaType: "化权", effect: "auspicious", description: "天梁化权，正直有权，法律显贵", domains: ["事业", "权力"] },
  { star: "天梁", huaType: "化科", effect: "auspicious", description: "天梁化科，学术有名，德高望重", domains: ["名声", "学业"] },
  { star: "天梁", huaType: "化忌", effect: "inauspicious", description: "天梁化忌，荫星失力，逢灾难解", domains: ["健康"] },
  // 七杀
  { star: "七杀", huaType: "化禄", effect: "neutral", description: "七杀化禄，武职得财，辛苦得利", domains: ["财运"] },
  { star: "七杀", huaType: "化权", effect: "auspicious", description: "七杀化权，权力大增，武职显贵", domains: ["事业", "权力"] },
  { star: "七杀", huaType: "化科", effect: "neutral", description: "七杀化科，虚名虚利，武名难实", domains: ["名声"] },
  { star: "七杀", huaType: "化忌", effect: "inauspicious", description: "七杀化忌，刑伤灾祸，灾厄重重", domains: ["灾厄", "健康"] },
  // 破军
  { star: "破军", huaType: "化禄", effect: "auspicious", description: "破军化禄，破旧立新后得财", domains: ["财运"] },
  { star: "破军", huaType: "化权", effect: "auspicious", description: "破军化权，开创有功，变动掌权", domains: ["事业", "权力"] },
  { star: "破军", huaType: "化科", effect: "neutral", description: "破军化科，虚名难实，表里不一", domains: ["名声"] },
  { star: "破军", huaType: "化忌", effect: "inauspicious", description: "破军化忌，破败损耗，灾祸频发", domains: ["财运", "灾厄"] },
];

// ============================================================================
// 主星+煞星效应数据
// ============================================================================

export const SHA_COMBINATIONS: ShaCombination[] = [
  { mainStar: "紫微", shaStar: "擎羊", effect: "inauspicious", description: "紫微遇擎羊，帝星受刑，主刑伤灾厄", domains: ["命格", "灾厄"] },
  { mainStar: "紫微", shaStar: "陀罗", effect: "inauspicious", description: "紫微遇陀罗，帝星受困，主拖延阻碍", domains: ["命格"] },
  { mainStar: "紫微", shaStar: "火星", effect: "inauspicious", description: "紫微遇火星，帝星受灼，主急躁冲动", domains: ["命格"] },
  { mainStar: "紫微", shaStar: "铃星", effect: "inauspicious", description: "紫微遇铃星，帝星受阴伤，主暗损", domains: ["命格"] },
  { mainStar: "紫微", shaStar: "地空", effect: "inauspicious", description: "紫微遇地空，帝星空虚，主精神空虚", domains: ["命格"] },
  { mainStar: "紫微", shaStar: "地劫", effect: "inauspicious", description: "紫微遇地劫，帝星被劫，主破财", domains: ["财运"] },
  { mainStar: "太阳", shaStar: "擎羊", effect: "inauspicious", description: "太阳遇擎羊，主刑伤，男命不利", domains: ["健康"] },
  { mainStar: "太阳", shaStar: "陀罗", effect: "inauspicious", description: "太阳遇陀罗，主眼疾，是非多", domains: ["健康"] },
  { mainStar: "太阳", shaStar: "火星", effect: "inauspicious", description: "太阳遇火星，主暴躁，易冲动", domains: ["命格"] },
  { mainStar: "太阳", shaStar: "地空", effect: "inauspicious", description: "太阳遇地空，主虚花，理想难实现", domains: ["命格"] },
  { mainStar: "太阴", shaStar: "擎羊", effect: "inauspicious", description: "太阴遇擎羊，主克母克妻，感情伤", domains: ["感情"] },
  { mainStar: "太阴", shaStar: "陀罗", effect: "inauspicious", description: "太阴遇陀罗，主暗伤，女命不利", domains: ["感情"] },
  { mainStar: "太阴", shaStar: "地空", effect: "inauspicious", description: "太阴遇地空，主空亡，财散人空", domains: ["财运"] },
  { mainStar: "太阴", shaStar: "地劫", effect: "inauspicious", description: "太阴遇地劫，主破财，田宅有损", domains: ["财运", "田宅"] },
  { mainStar: "武曲", shaStar: "擎羊", effect: "inauspicious", description: "武曲遇擎羊，主刑伤，破财争斗", domains: ["财运", "灾厄"] },
  { mainStar: "武曲", shaStar: "陀罗", effect: "inauspicious", description: "武曲遇陀罗，主拖延，财路受阻", domains: ["财运"] },
  { mainStar: "武曲", shaStar: "火星", effect: "neutral", description: "武曲遇火星，主急中得财，但需防破", domains: ["财运"] },
  { mainStar: "武曲", shaStar: "铃星", effect: "inauspicious", description: "武曲遇铃星，主暗破财，财来财去", domains: ["财运"] },
  { mainStar: "天同", shaStar: "擎羊", effect: "inauspicious", description: "天同遇擎羊，主刑伤，福中有灾", domains: ["健康"] },
  { mainStar: "天同", shaStar: "陀罗", effect: "inauspicious", description: "天同遇陀罗，主拖延，福分减弱", domains: ["福气"] },
  { mainStar: "贪狼", shaStar: "擎羊", effect: "inauspicious", description: "贪狼遇擎羊，主因色招灾", domains: ["感情", "灾厄"] },
  { mainStar: "贪狼", shaStar: "陀罗", effect: "inauspicious", description: "贪狼遇陀罗，主感情拖延纠葛", domains: ["感情"] },
  { mainStar: "贪狼", shaStar: "火星", effect: "auspicious", description: "贪狼遇火星，火贪格，主爆发横财", domains: ["财运"] },
  { mainStar: "贪狼", shaStar: "铃星", effect: "auspicious", description: "贪狼遇铃星，铃贪格，主暗中得财", domains: ["财运"] },
  { mainStar: "巨门", shaStar: "擎羊", effect: "inauspicious", description: "巨门遇擎羊，主口舌争斗，官非", domains: ["人际", "官非"] },
  { mainStar: "巨门", shaStar: "陀罗", effect: "inauspicious", description: "巨门遇陀罗，主口舌拖延，是非不断", domains: ["人际"] },
  { mainStar: "巨门", shaStar: "地空", effect: "inauspicious", description: "巨门遇地空，主空亡，言语无果", domains: ["命格"] },
  { mainStar: "廉贞", shaStar: "擎羊", effect: "inauspicious", description: "廉贞遇擎羊，主官非牢狱，刑伤", domains: ["官非", "灾厄"] },
  { mainStar: "廉贞", shaStar: "陀罗", effect: "inauspicious", description: "廉贞遇陀罗，主拖延官非，纠缠不清", domains: ["官非"] },
  { mainStar: "廉贞", shaStar: "火星", effect: "inauspicious", description: "廉贞遇火星，主灾祸，急躁惹祸", domains: ["灾厄"] },
  { mainStar: "天机", shaStar: "擎羊", effect: "inauspicious", description: "天机遇擎羊，主思虑受伤，神经衰弱", domains: ["健康"] },
  { mainStar: "天机", shaStar: "陀罗", effect: "inauspicious", description: "天机遇陀罗，主多疑多虑，犹豫不决", domains: ["命格"] },
  { mainStar: "天机", shaStar: "地空", effect: "inauspicious", description: "天机遇地空，主空想，理想难实现", domains: ["命格"] },
  { mainStar: "天机", shaStar: "地劫", effect: "inauspicious", description: "天机遇地劫，主破财，策划失败", domains: ["财运"] },
  { mainStar: "天府", shaStar: "擎羊", effect: "inauspicious", description: "天府遇擎羊，主财库有损", domains: ["财运"] },
  { mainStar: "天府", shaStar: "陀罗", effect: "inauspicious", description: "天府遇陀罗，主守财困难", domains: ["财运"] },
  { mainStar: "天府", shaStar: "地空", effect: "inauspicious", description: "天府遇地空，主财库空虚", domains: ["财运"] },
  { mainStar: "天相", shaStar: "擎羊", effect: "inauspicious", description: "天相遇擎羊，主印星受刑，官非", domains: ["官非"] },
  { mainStar: "天相", shaStar: "陀罗", effect: "inauspicious", description: "天相遇陀罗，主印星受困", domains: ["事业"] },
  { mainStar: "天梁", shaStar: "擎羊", effect: "neutral", description: "天梁遇擎羊，主刑后逢荫，因祸得福", domains: ["福气"] },
  { mainStar: "天梁", shaStar: "陀罗", effect: "neutral", description: "天梁遇陀罗，主拖延后有解", domains: ["福气"] },
  { mainStar: "七杀", shaStar: "擎羊", effect: "inauspicious", description: "七杀遇擎羊，主刑伤极重", domains: ["灾厄"] },
  { mainStar: "七杀", shaStar: "陀罗", effect: "inauspicious", description: "七杀遇陀罗，主阻碍重重", domains: ["事业"] },
  { mainStar: "破军", shaStar: "擎羊", effect: "inauspicious", description: "破军遇擎羊，主破败极重", domains: ["财运", "灾厄"] },
  { mainStar: "破军", shaStar: "陀罗", effect: "inauspicious", description: "破军遇陀罗，主破败拖延", domains: ["财运"] },
  { mainStar: "破军", shaStar: "地空", effect: "inauspicious", description: "破军遇地空，主破败空亡", domains: ["财运"] },
];

// ============================================================================
// 三方四正联动规则
// ============================================================================

export const SANFANG_LINK_RULES: SanFangLinkRule[] = [
  { centerStar: "紫微", linkedStars: ["天府", "天相"], minLinked: 1, effect: "auspicious",
    description: "紫微坐命，府相在三方四正朝照，主富贵双全", domains: ["命格", "财运"] },
  { centerStar: "天机", linkedStars: ["太阴", "天同", "天梁"], minLinked: 2, effect: "auspicious",
    description: "天机坐命，机月同梁诸星在三方四正会，主稳重有谋", domains: ["命格", "事业"] },
  { centerStar: "太阳", linkedStars: ["太阴"], effect: "neutral",
    description: "太阳坐命，太阴在三方会，主日月辉映", domains: ["命格"] },
  { centerStar: "武曲", linkedStars: ["贪狼", "七杀", "破军"], minLinked: 1, effect: "neutral",
    description: "武曲坐命，杀破狼在三方四正会，主开创波动", domains: ["命格", "事业"] },
  { centerStar: "天同", linkedStars: ["天机", "太阴", "天梁"], minLinked: 2, effect: "auspicious",
    description: "天同坐命，机月同梁诸星在三方四正会，主福中有谋", domains: ["福气", "智慧"] },
  { centerStar: "廉贞", linkedStars: ["天府", "天相"], minLinked: 1, effect: "auspicious",
    description: "廉贞坐命，府相在三方四正会，主权贵有印", domains: ["事业"] },
  { centerStar: "天府", linkedStars: ["紫微", "天相"], effect: "auspicious",
    description: "天府坐命，紫相在三方会，主财权双得", domains: ["财运", "事业"] },
  { centerStar: "太阴", linkedStars: ["太阳"], effect: "neutral",
    description: "太阴坐命，太阳在三方会，主日月辉映", domains: ["命格"] },
  { centerStar: "贪狼", linkedStars: ["七杀", "破军"], effect: "inauspicious",
    description: "贪狼坐命，杀破在三方会，主欲望波动", domains: ["命格"] },
  { centerStar: "巨门", linkedStars: ["太阳"], effect: "neutral",
    description: "巨门坐命，太阳在三方会，主口才有光", domains: ["才华"] },
  { centerStar: "天相", linkedStars: ["天府", "紫微"], effect: "auspicious",
    description: "天相坐命，紫府在三方会，主印权双得", domains: ["事业"] },
  { centerStar: "天梁", linkedStars: ["太阳", "天同"], effect: "auspicious",
    description: "天梁坐命，日同在三方会，主荫福深厚", domains: ["福气"] },
  { centerStar: "七杀", linkedStars: ["破军", "贪狼"], effect: "inauspicious",
    description: "七杀坐命，破贪在三方会，杀破狼格，波动大", domains: ["命格"] },
  { centerStar: "破军", linkedStars: ["七杀", "贪狼"], effect: "inauspicious",
    description: "破军坐命，杀贪在三方会，杀破狼格，变动大", domains: ["命格"] },
];

// ============================================================================
// 查询函数
// ============================================================================

/** 查找某星所在宫位索引 */
// B1019：findStarPalace 与 findStarPalaceIndex 为同一逻辑（历史两名）⇒ 统一改用共享实现。

/** 获取命宫所有星曜 */
function getPalaceAllStars(chart: ZiweiChart, palaceIndex: number): string[] {
  const p = chart.palaces[palaceIndex];
  if (!p) return [];
  return [...p.mainStars, ...p.auxStars, ...p.shaStars];
}

/**
 * 查找两星同宫组合
 */
export function findStarCombination(star1: string, star2: string): StarCombination | undefined {
  return STAR_COMBINATIONS.find(
    (c) => c.stars.includes(star1) && c.stars.includes(star2)
  );
}

/**
 * 查找主星+四化效应
 */
export function findSihuaCombination(star: string, huaType: string): SihuaCombination | undefined {
  return SIHUA_COMBINATIONS.find((c) => c.star === star && c.huaType === huaType);
}

/**
 * 查找主星+煞星效应
 */
export function findShaCombination(mainStar: string, shaStar: string): ShaCombination | undefined {
  return SHA_COMBINATIONS.find((c) => c.mainStar === mainStar && c.shaStar === shaStar);
}

/**
 * 分析命宫的星曜组合效应
 *
 * @param chart 命盘
 * @returns 组合效应综合结果
 */
export function analyzeCombinations(chart: ZiweiChart): CombinationResult {
  const mingPalace = chart.palaces[chart.mingGong];
  const allStars = getPalaceAllStars(chart, chart.mingGong);
  const mainStars = mingPalace.mainStars;

  // 1. 同宫组合
  const samePalace: StarCombination[] = [];
  for (let i = 0; i < mainStars.length; i++) {
    for (let j = i + 1; j < mainStars.length; j++) {
      const combo = findStarCombination(mainStars[i], mainStars[j]);
      if (combo) samePalace.push(combo);
    }
    // 主星与辅星/煞星同宫
    for (const auxStar of mingPalace.auxStars) {
      const combo = findStarCombination(mainStars[i], auxStar);
      if (combo) samePalace.push(combo);
    }
  }

  // 2. 四化效应
  const sihuaEffects: SihuaCombination[] = [];
  for (const star of mainStars) {
    for (const hua of mingPalace.sihua) {
      const effect = findSihuaCombination(star, hua);
      if (effect) sihuaEffects.push(effect);
    }
  }

  // 3. 煞星效应
  const shaEffects: ShaCombination[] = [];
  for (const mainStar of mainStars) {
    for (const sha of mingPalace.shaStars) {
      const effect = findShaCombination(mainStar, sha);
      if (effect) shaEffects.push(effect);
    }
  }

  // 4. 三方四正联动
  // ★B350 勘误：原实现仅扫三合两宫（不含本宫/对宫），致 14 规则中 9 条
  //   在 144 盘探针下零触发（紫府朝垣/机月同梁等死规则）。语料锚：
  //   《紫微斗数全书》「府相朝垣格，三合照身命是也，命坐寅申者上格」
  //   《千元秘旨》「钓者三方四正钓照也。三方即隔四宫之三合」——
  //   三方=本宫+三合两宫，四正再加对宫；同宫亦属会照（紫府同宫即朝垣）。
  const sanfangIndices = getSanFangSizhengIndices(chart.mingGong);
  const sanfangStars: string[] = [...allStars];
  for (const idx of sanfangIndices) {
    sanfangStars.push(...getPalaceAllStars(chart, idx));
  }
  const sanfangLinks: SanFangLinkRule[] = [];
  for (const rule of SANFANG_LINK_RULES) {
    if (mainStars.includes(rule.centerStar)) {
      const linkedCount = rule.linkedStars.filter((s) => sanfangStars.includes(s)).length;
      const need = rule.minLinked ?? rule.linkedStars.length;
      if (linkedCount >= need) sanfangLinks.push(rule);
    }
  }

  // 5. 摘要
  const auspicious = [...samePalace, ...sihuaEffects, ...shaEffects, ...sanfangLinks].filter(
    (e) => e.effect === "auspicious"
  ).length;
  const inauspicious = [...samePalace, ...sihuaEffects, ...shaEffects, ...sanfangLinks].filter(
    (e) => e.effect === "inauspicious"
  ).length;

  let summary: string;
  if (auspicious > inauspicious + 2) {
    summary = `星曜组合偏吉：吉${auspicious}凶${inauspicious}，星曜配合良好`;
  } else if (inauspicious > auspicious + 2) {
    summary = `星曜组合偏凶：吉${auspicious}凶${inauspicious}，煞星影响较大`;
  } else {
    summary = `星曜组合吉凶参半：吉${auspicious}凶${inauspicious}`;
  }

  return { samePalace, sihuaEffects, shaEffects, sanfangLinks, summary };
}

/** 获取三方四正宫索引（本宫+三合两宫+对宫；语料锚：全书「府相朝垣格三合照身命」、千元秘旨「三方即隔四宫之三合」） */
function getSanFangSizhengIndices(palaceIndex: number): number[] {
  return [palaceIndex, (palaceIndex + 4) % 12, (palaceIndex + 6) % 12, (palaceIndex + 8) % 12];
}

/**
 * 分析指定宫位的组合效应
 */
export function analyzePalaceCombinations(chart: ZiweiChart, palaceIndex: number): CombinationResult {
  const palace = chart.palaces[palaceIndex];
  if (!palace) {
    return { samePalace: [], sihuaEffects: [], shaEffects: [], sanfangLinks: [], summary: "宫位不存在" };
  }

  const allStars = [...palace.mainStars, ...palace.auxStars, ...palace.shaStars];

  // 同宫组合
  const samePalace: StarCombination[] = [];
  for (let i = 0; i < palace.mainStars.length; i++) {
    for (let j = i + 1; j < palace.mainStars.length; j++) {
      const combo = findStarCombination(palace.mainStars[i], palace.mainStars[j]);
      if (combo) samePalace.push(combo);
    }
  }

  // 四化效应
  const sihuaEffects: SihuaCombination[] = [];
  for (const star of palace.mainStars) {
    for (const hua of palace.sihua) {
      const effect = findSihuaCombination(star, hua);
      if (effect) sihuaEffects.push(effect);
    }
  }

  // 煞星效应
  const shaEffects: ShaCombination[] = [];
  for (const mainStar of palace.mainStars) {
    for (const sha of palace.shaStars) {
      const effect = findShaCombination(mainStar, sha);
      if (effect) shaEffects.push(effect);
    }
  }

  // 三方四正联动（★B350 同勘误：含本宫+对宫）
  const sanfangLinks: SanFangLinkRule[] = [];
  const sanfangIndices = getSanFangSizhengIndices(palaceIndex);
  const sanfangStars: string[] = [...allStars];
  for (const idx of sanfangIndices) {
    sanfangStars.push(...getPalaceAllStars(chart, idx));
  }
  for (const rule of SANFANG_LINK_RULES) {
    if (palace.mainStars.includes(rule.centerStar)) {
      const linkedCount = rule.linkedStars.filter((s) => sanfangStars.includes(s)).length;
      const need = rule.minLinked ?? rule.linkedStars.length;
      if (linkedCount >= need) sanfangLinks.push(rule);
    }
  }

  const auspicious = [...samePalace, ...sihuaEffects, ...shaEffects, ...sanfangLinks].filter(
    (e) => e.effect === "auspicious"
  ).length;
  const inauspicious = [...samePalace, ...sihuaEffects, ...shaEffects, ...sanfangLinks].filter(
    (e) => e.effect === "inauspicious"
  ).length;

  let summary: string;
  if (auspicious > inauspicious + 2) {
    summary = `${palace.name}组合偏吉：吉${auspicious}凶${inauspicious}`;
  } else if (inauspicious > auspicious + 2) {
    summary = `${palace.name}组合偏凶：吉${auspicious}凶${inauspicious}`;
  } else {
    summary = `${palace.name}组合吉凶参半：吉${auspicious}凶${inauspicious}`;
  }

  return { samePalace, sihuaEffects, shaEffects, sanfangLinks, summary };
}
