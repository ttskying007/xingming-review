/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 紫微斗数十二宫详细批断文本库
 *
 * 提供14主星在不同亮度下的详细批断文本，覆盖：
 * - 总论(general)：星曜在该亮度下的总体特征
 * - 事业(career)：事业方向与发展建议
 * - 财运(wealth)：财运特征与理财建议
 * - 婚姻(marriage)：感情婚姻特征
 * - 健康(health)：健康注意事项
 *
 * 查询时结合宫位上下文，生成针对性的宫位批断。
 */

import type { ZiweiChart } from "./ziwei_engine.ts";
import { findPalaceModifier, type PalaceModifier } from "./ziwei_palace_modifiers.ts";

/**
 * B352 出处诚实化（2026-09）：《太微赋》《女命骨髓赋》《全书》星性总论各引文已逐字锚定
 * docs/gj/txt/ 语料（ziwei_taiwei_gusui_fu.txt / ziwei_quanshu_nvming_ruge.txt /
 * ziwei_doushu_quanshu.txt），见 tests/engine/ziwei_b352_readings_citations_duipai.test.ts。
 * buildFullBookReadings 中 MAIN/AUX/SHA 三表的 originalText 为现代自撰概断（非全书原文），
 * 统一降级为 developer_note 严禁再标 traditional/verified_original。
 */

export type { PalaceModifier };
export { PALACE_MODIFIERS, findPalaceModifier, findPalaceModifiersByStar } from "./ziwei_palace_modifiers.ts";

// ============================================================================
// 接口定义
// ============================================================================

export interface PalaceReading {
  palace: string;
  mainStar: string;
  brightness: string;
  reading: {
    general: string;
    career: string;
    wealth: string;
    marriage: string;
    health: string;
  };
  source: string;
}

export interface StarReadingEntry {
  star: string;
  brightness: string;
  general: string;
  career: string;
  wealth: string;
  marriage: string;
  health: string;
  source: string;
  sourceVerification?: string;
  originalText?: string;
  sourceUrl?: string;
}

/** 宫位领域释义修饰 */
export interface PalaceDomainModifier {
  palace: string;
  careerFocus: string;
  wealthFocus: string;
  marriageFocus: string;
  healthFocus: string;
}

/** 《紫微斗数全书》原文断语条目 */
export interface FullBookReading {
  /** 星曜名称 */
  star: string;
  /** 宫位名称 */
  palace: string;
  /** 全书原文 */
  originalText: string;
  /** 现代释义 */
  modernInterpretation: string;
  /** 领域解读 */
  domains: Record<string, string>;
  /** 出处 */
  source: string;
  /** 来源可信度 */
  sourceVerification?: string;
  /** 来源链接 */
  sourceUrl?: string;
}

// ============================================================================
// 十四主星 × 四亮度 批断数据
// ============================================================================

export const STAR_READINGS: StarReadingEntry[] = [
  // ---- 紫微 ----
  { star: "紫微", brightness: "庙", source: "《紫微斗数全书》",
    general: "《太微赋》云：\u201C辅弼夹帝为上品\u201D\u201C紫微辅弼同宫，一呼百诺居上品\u201D\u201C紫微天府全依辅弼之功\u201D。《太微赋》云：\u201C紫微帝座在南极，不能施功\u201D。《女命骨髓赋》云：\u201C端正紫微太阳星，早遇贤夫性可凭\u201D。紫微庙旺，帝王之命，主尊贵威严，统御之才强，有决断力",
    career: "事业有成，宜政界、管理层，有贵人提携，可成大器",
    wealth: "财源广进，有贵人助财，大富之命，但需注意理财",
    marriage: "配偶有贵气，但紫微孤高，需防配偶专权，宜晚婚",
    health: "身体强健，但需防过劳及心血管疾病，注意脾胃", sourceVerification: "verified_original", originalText: "辅弼夹帝为上品（太微赋）。紫微辅弼同宫，一呼百诺居上品（太微赋）。紫微天府全依辅弼之功（骨髓赋）。紫微帝座在南极，不能施功（太微赋）。端正紫微太阳星，早遇贤夫性可凭（女命骨髓赋）。", sourceUrl: "https://zh.wikisource.org/wiki/紫微斗數全書" },
  { star: "紫微", brightness: "旺", source: "《紫微斗数全书》",
    general: "《太微赋》云：\u201C紫微乃中天星主，为众星之枢纽，为造化也\u201D。紫微旺地，主有领导才能，但需辅弼扶持方显",
    career: "事业顺遂，宜管理、行政，但需团队配合",
    wealth: "财运不错，有稳定收入，但需防过度开支",
    marriage: "配偶能干，但性格较强，需互相包容",
    health: "身体尚可，注意饮食节制", sourceVerification: "verified_original", originalText: "紫微乃中天星主，为众星之枢纽，为造化也。", sourceUrl: "https://zh.wikisource.org/wiki/紫微斗數全書" },
  { star: "紫微", brightness: "平", source: "《诸星问答论》",
    general: "紫微平位，贵气减弱，需努力方有成就",
    career: "事业平稳，需脚踏实地，不宜好高骛远",
    wealth: "财运平平，需勤俭持家",
    marriage: "婚姻一般，需多沟通包容",
    health: "身体中等，注意日常保健", sourceVerification: "paraphrased" },
  { star: "紫微", brightness: "陷", source: "《诸星问答论》",
    general: "《太微赋》云：\u201C日月最嫌反背\u201D。紫微落陷，孤高自负，志大才疏，易孤芳自赏",
    career: "事业受阻，眼高手低，需务实脚踏实地",
    wealth: "财运不佳，入不敷出，需防破财",
    marriage: "婚姻不顺，配偶难相处，易孤独",
    health: "身体较弱，注意脾胃及精神压力", sourceVerification: "verified_original", originalText: "日月最嫌反背。", sourceUrl: "https://zh.wikisource.org/wiki/紫微斗數全書" },

  // ---- 天机 ----
  { star: "天机", brightness: "庙", source: "《紫微斗数全书》",
    general: "《太微赋》云：\u201C天机七杀同宫，也善三分\u201D。天机庙旺，智慧超群，善谋略，反应敏捷，有宗教缘",
    career: "宜学术、策划、术数工艺、宗教，智慧型事业大有可为",
    wealth: "智慧生财，靠脑力赚钱，但财来财去",
    marriage: "配偶聪明，但多变思虑，需互相信任",
    health: "注意神经系统，易失眠多虑，肝胆需保养", sourceVerification: "verified_original", originalText: "天机七杀同宫，也善三分。", sourceUrl: "https://zh.wikisource.org/wiki/紫微斗數全書" },
  { star: "天机", brightness: "旺", source: "《紫微斗数全书》",
    general: "《太微赋》云：\u201C巨机同宫，公卿之位\u201D。天机旺地，聪慧多谋，善于分析，做事有条理",
    career: "宜文职、参谋、企划，有发展潜力",
    wealth: "靠智慧赚钱，财源尚可",
    marriage: "婚姻尚可，配偶有才，但需防多疑",
    health: "注意神经衰弱，保持心情舒畅", sourceVerification: "verified_original", originalText: "巨机同宫，公卿之位。", sourceUrl: "https://zh.wikisource.org/wiki/紫微斗數全書" },
  { star: "天机", brightness: "平", source: "《诸星问答论》",
    general: "天机平位，聪明但浮荡，需定力方有成就",
    career: "事业多变，需选定方向坚持",
    wealth: "财来财去，需理财规划",
    marriage: "感情多变，需稳定心性",
    health: "注意神经紧张，多运动", sourceVerification: "paraphrased" },
  { star: "天机", brightness: "陷", source: "《诸星问答论》",
    general: "天机落陷，多思多虑，优柔寡断，神经敏感",
    career: "事业不顺，多变不稳定，需防投机",
    wealth: "财运不佳，易因犹豫错失良机",
    marriage: "婚姻不顺，多疑多虑，易生变化",
    health: "神经衰弱，失眠焦虑，肝胆不佳", sourceVerification: "paraphrased" },

  // ---- 太阳 ----
  { star: "太阳", brightness: "庙", source: "《紫微斗数全书》",
    general: "《太微赋》云：\u201C太阳居午，谓之日丽中天，有专权之贵，敌国之富\u201D。太阳庙旺，光明磊落，热情大方，有统御之才，男命尤吉",
    career: "宜政界、外交、教育，声名远播",
    wealth: "财运不错，靠名声得财，但花钱大方",
    marriage: "男命配偶温柔，女命自身能干但配偶弱",
    health: "身体强健，注意眼疾及心血管", sourceVerification: "verified_original", originalText: "太阳居午，谓之日丽中天，有专权之贵，敌国之富。", sourceUrl: "https://zh.wikisource.org/wiki/紫微斗數全書" },
  { star: "太阳", brightness: "旺", source: "《紫微斗数全书》",
    general: "《太微赋》云：\u201C太阳属火，南北斗，化贵，为官禄主\u201D。太阳旺地，热情积极，有正义感，人缘好",
    career: "事业有成，宜公职、教育",
    wealth: "财运尚可，有稳定收入",
    marriage: "婚姻不错，配偶开朗",
    health: "身体尚可，注意用眼卫生", sourceVerification: "verified_original", originalText: "太阳属火，南北斗，化贵，为官禄主。", sourceUrl: "https://zh.wikisource.org/wiki/紫微斗數全書" },
  { star: "太阳", brightness: "平", source: "《诸星问答论》",
    general: "太阳平位，热情减退，需努力方显光华",
    career: "事业平稳，需积累经验",
    wealth: "财运一般，量入为出",
    marriage: "婚姻平常，需多关心配偶",
    health: "身体中等，注意心脏", sourceVerification: "paraphrased" },
  { star: "太阳", brightness: "陷", source: "《诸星问答论》",
    general: "《太微赋》云：\u201C日月最嫌反背\u201D。太阳落陷，劳碌辛苦，付出多收获少，男命不利自身",
    career: "事业辛苦，需防小人阻碍",
    wealth: "财运不佳，辛苦求财",
    marriage: "男命克妻，女命配偶有灾，感情不顺",
    health: "眼疾、心脏不佳，男命尤需注意", sourceVerification: "verified_original", originalText: "日月最嫌反背。", sourceUrl: "https://zh.wikisource.org/wiki/紫微斗數全書" },

  // ---- 武曲 ----
  { star: "武曲", brightness: "庙", source: "《紫微斗数全书》",
    general: "《女命骨髓赋》云：\u201C武曲之宿为寡宿\u201D。武曲庙旺，刚毅果决，重义气，有财星之质",
    career: "宜金融、军警、武职，事业有成",
    wealth: "财运极佳，理财有方，可成大富",
    marriage: "配偶能干但性格刚强，宜晚婚",
    health: "身体强健，注意呼吸系统", sourceVerification: "verified_original", originalText: "武曲之宿为寡宿。", sourceUrl: "https://zh.wikisource.org/wiki/紫微斗數全書" },
  { star: "武曲", brightness: "旺", source: "《紫微斗数全书》",
    general: "《太微赋》云：\u201C先贫后富武贪同身命之宫\u201D。武曲旺地，刚毅有决断力，重实际",
    career: "事业有成，宜金融、管理",
    wealth: "财运不错，善于理财",
    marriage: "婚姻尚可，需互相包容刚强性格",
    health: "身体尚可，注意肺部", sourceVerification: "verified_original", originalText: "先贫后富武贪同身命之宫。", sourceUrl: "https://zh.wikisource.org/wiki/紫微斗數全書" },
  { star: "武曲", brightness: "平", source: "《诸星问答论》",
    general: "武曲平位，刚毅但缺魄力，需外力推动",
    career: "事业平稳，需把握机遇",
    wealth: "财运一般，需勤俭",
    marriage: "婚姻平常，需多沟通",
    health: "身体中等，注意呼吸系统", sourceVerification: "paraphrased" },
  { star: "武曲", brightness: "陷", source: "《诸星问答论》",
    general: "武曲落陷，刚愎自用，固执不通，易破财",
    career: "事业不顺，固执己见易失败",
    wealth: "破财之象，需防被骗破财",
    marriage: "婚姻不顺，配偶难相处",
    health: "呼吸系统弱，易有肺疾", sourceVerification: "paraphrased" },

  // ---- 天同 ----
  { star: "天同", brightness: "庙", source: "《紫微斗数全书》",
    general: "《女命骨髓赋》云：\u201C更有天同理亦然\u201D。天同庙旺，福星高照，温和乐观，享福之命",
    career: "宜文职、服务、餐饮，安逸中得成就",
    wealth: "财运不错，衣食不愁，但非大富",
    marriage: "婚姻幸福，配偶温柔体贴",
    health: "身体尚好，注意饮食过量", sourceVerification: "verified_original", originalText: "更有天同理亦然。", sourceUrl: "https://zh.wikisource.org/wiki/紫微斗數全書" },
  { star: "天同", brightness: "旺", source: "《紫微斗数全书》",
    general: "《太微赋》云：\u201C天同属水金，南斗，化福，为福德主\u201D。天同旺地，温和有福，人缘好，乐观",
    career: "事业顺利，宜服务业",
    wealth: "财运尚可，生活富足",
    marriage: "婚姻美满，感情和谐",
    health: "身体不错，注意保养", sourceVerification: "verified_original", originalText: "天同属水金，南斗，化福，为福德主。", sourceUrl: "https://zh.wikisource.org/wiki/紫微斗數全書" },
  { star: "天同", brightness: "平", source: "《诸星问答论》",
    general: "天同平位，福气减弱，需努力方有成就",
    career: "事业平稳，需积极进取",
    wealth: "财运一般，需规划",
    marriage: "婚姻平常，需多沟通",
    health: "身体中等，注意保养", sourceVerification: "paraphrased" },
  { star: "天同", brightness: "陷", source: "《诸星问答论》",
    general: "天同落陷，懒散懈怠，享乐主义，缺乏进取",
    career: "事业无成，好逸恶劳",
    wealth: "财运不佳，入不敷出",
    marriage: "感情波折，易因懒散生问题",
    health: "身体偏胖，注意代谢问题", sourceVerification: "paraphrased" },

  // ---- 廉贞 ----
  { star: "廉贞", brightness: "庙", source: "《紫微斗数全书》",
    general: "《女命骨髓赋》云：\u201C廉贞清白能相守，更有天同理亦然\u201D。廉贞庙旺，正直有威，公私分明，有权贵之质",
    career: "宜法务、军警、政界，权贵之命",
    wealth: "财运不错，靠权力得财",
    marriage: "配偶能干，但需防感情纠葛",
    health: "身体尚可，注意精神压力", sourceVerification: "verified_original", originalText: "廉贞清白能相守，更有天同理亦然。", sourceUrl: "https://zh.wikisource.org/wiki/紫微斗數全書" },
  { star: "廉贞", brightness: "旺", source: "《紫微斗数全书》",
    general: "《太微赋》云：\u201C廉贞属火，北斗，化殺囚，在官禄为官禄主，在身命为次桃花\u201D。廉贞旺地，刚正不阿，有决断力",
    career: "事业有成，宜法务、管理",
    wealth: "财运尚可，正当得财",
    marriage: "婚姻尚可，需防桃花",
    health: "身体不错，注意血液", sourceVerification: "verified_original", originalText: "廉贞属火，北斗，化殺囚，在官禄为官禄主，在身命为次桃花。", sourceUrl: "https://zh.wikisource.org/wiki/紫微斗數全書" },
  { star: "廉贞", brightness: "平", source: "《诸星问答论》",
    general: "廉贞平位，刚正但缺威，需历练",
    career: "事业平稳，需积累",
    wealth: "财运一般",
    marriage: "婚姻平常，需防桃花",
    health: "身体中等，注意血液", sourceVerification: "paraphrased" },
  { star: "廉贞", brightness: "陷", source: "《诸星问答论》",
    general: "廉贞落陷，官非牢狱，感情混乱，易招灾祸",
    career: "事业不顺，易有官非诉讼",
    wealth: "破财之象，需防被骗",
    marriage: "感情混乱，桃花纠葛",
    health: "血液、生殖系统需注意", sourceVerification: "paraphrased" },

  // ---- 天府 ----
  { star: "天府", brightness: "庙", source: "《紫微斗数全书》",
    general: "《太微赋》云：\u201C禄存守于田财，堆金积玉\u201D。《女命骨髓赋》云：\u201C府相之星女命躔，必当子贵与夫贤\u201D\u201C府相朝垣命必荣\u201D。天府庙旺，财库丰盈，稳重保守，有令星之质",
    career: "宜金融、财政、管理，财权在握",
    wealth: "财运极佳，理财有道，大富之命",
    marriage: "配偶贤惠，家庭稳定",
    health: "身体强健，注意脾胃", sourceVerification: "verified_original", originalText: "禄存守于田财，堆金积玉。府相之星女命躔，必当子贵与夫贤。府相朝垣命必荣。", sourceUrl: "https://zh.wikisource.org/wiki/紫微斗數全書" },
  { star: "天府", brightness: "旺", source: "《紫微斗数全书》",
    general: "《太微赋》云：\u201C天府属土，南斗，化令星，为财帛、田宅主\u201D。天府旺地，稳重有财，保守可靠",
    career: "事业稳定，宜金融、管理",
    wealth: "财运不错，善于守财",
    marriage: "婚姻稳定，配偶可靠",
    health: "身体尚好，注意饮食", sourceVerification: "verified_original", originalText: "天府属土，南斗，化令星，为财帛、田宅主。", sourceUrl: "https://zh.wikisource.org/wiki/紫微斗數全書" },
  { star: "天府", brightness: "平", source: "《诸星问答论》",
    general: "天府平位，财气减弱，需努力积聚",
    career: "事业平稳，需规划",
    wealth: "财运一般，需勤俭",
    marriage: "婚姻平常",
    health: "身体中等", sourceVerification: "paraphrased" },
  { star: "天府", brightness: "陷", source: "《诸星问答论》",
    general: "天府落陷，财库空虚，守财困难",
    career: "事业不顺，财源不稳",
    wealth: "财运不佳，财来财去",
    marriage: "婚姻有波折",
    health: "脾胃不佳，注意饮食", sourceVerification: "paraphrased" },

  // ---- 太阴 ----
  { star: "太阴", brightness: "庙", source: "《紫微斗数全书》",
    general: "《太微赋》云：\u201C太阴居子，号曰水澄桂萼，得清要之职，忠谏之材\u201D。太阴庙旺，温柔细腻，有田宅财，女命大吉",
    career: "宜田宅置产、艺术、文职，暗中得利",
    wealth: "财运极佳，田宅丰盈，暗财多",
    marriage: "女命旺夫益子，男命配偶温柔",
    health: "身体尚好，注意肾脏、妇科", sourceVerification: "verified_original", originalText: "太阴居子，号曰水澄桂萼，得清要之职，忠谏之材。", sourceUrl: "https://zh.wikisource.org/wiki/紫微斗數全書" },
  { star: "太阴", brightness: "旺", source: "《紫微斗数全书》",
    general: "《太微赋》云：\u201C太阴属水，南北斗，化富，为财帛、田宅主\u201D。太阴旺地，温柔有财，细心体贴",
    career: "事业顺利，宜文职、田宅置产",
    wealth: "财运不错，有积蓄",
    marriage: "婚姻美满，配偶温柔",
    health: "身体尚好，注意保养", sourceVerification: "verified_original", originalText: "太阴属水，南北斗，化富，为财帛、田宅主。", sourceUrl: "https://zh.wikisource.org/wiki/紫微斗數全書" },
  { star: "太阴", brightness: "平", source: "《诸星问答论》",
    general: "太阴平位，温柔但缺财气，需努力",
    career: "事业平稳，需积累",
    wealth: "财运一般",
    marriage: "婚姻平常",
    health: "身体中等，注意肾脏", sourceVerification: "paraphrased" },
  { star: "太阴", brightness: "陷", source: "《诸星问答论》",
    general: "《太微赋》云：\u201C太阴火铃同位，反成十恶\u201D。太阴落陷，感情不顺，女命不利自身",
    career: "事业不顺，暗中受损",
    wealth: "财运不佳，田宅有损",
    marriage: "感情波折，女命克夫",
    health: "肾脏、妇科需注意，女命尤甚", sourceVerification: "verified_original", originalText: "太阴火铃同位，反成十恶。", sourceUrl: "https://zh.wikisource.org/wiki/紫微斗數全書" },

  // ---- 贪狼 ----
  { star: "贪狼", brightness: "庙", source: "《紫微斗数全书》",
    general: "《太微赋》云：\u201C贪居亥子，名为犯水桃花\u201D\u201C贪坐生乡，寿考永如彭祖\u201D。贪狼庙旺，多才多艺，社交广泛，桃花旺",
    career: "宜艺术、演艺、外交、业务，交际能力强",
    wealth: "靠交际得财，偏财运佳",
    marriage: "感情丰富，需防桃花纠葛，宜晚婚",
    health: "身体尚好，注意肝胆及泌尿", sourceVerification: "verified_original", originalText: "贪居亥子，名为犯水桃花。贪坐生乡，寿考永如彭祖。", sourceUrl: "https://zh.wikisource.org/wiki/紫微斗數全書" },
  { star: "贪狼", brightness: "旺", source: "《紫微斗数全书》",
    general: "《太微赋》云：\u201C贪狼属水木，北斗，化桃花殺，主祸福\u201D。贪狼旺地，才华洋溢，社交活跃",
    career: "事业有成，宜公关、艺术",
    wealth: "财运不错，靠人脉得财",
    marriage: "婚姻尚可，需防外遇",
    health: "身体不错，注意节制", sourceVerification: "verified_original", originalText: "贪狼属水木，北斗，化桃花殺，主祸福。", sourceUrl: "https://zh.wikisource.org/wiki/紫微斗數全書" },
  { star: "贪狼", brightness: "平", source: "《诸星问答论》",
    general: "贪狼平位，有才但缺机遇，需把握",
    career: "事业平稳，需寻找机会",
    wealth: "财运一般",
    marriage: "感情平常，需专注",
    health: "身体中等，注意肝胆", sourceVerification: "paraphrased" },
  { star: "贪狼", brightness: "陷", source: "《诸星问答论》",
    general: "《女命骨髓赋》云：\u201C贪狼内狠多淫佚\u201D。《太微赋》云：\u201C刑遇贪狼，号曰风流彩杖\u201D。贪狼落陷，纵欲好色，荒废正业，感情混乱",
    career: "事业无成，沉迷享乐",
    wealth: "破财之象，挥霍无度",
    marriage: "感情混乱，桃花过多",
    health: "泌尿、肝胆不佳，需节制", sourceVerification: "verified_original", originalText: "贪狼内狠多淫佚。刑遇贪狼，号曰风流彩杖。", sourceUrl: "https://zh.wikisource.org/wiki/紫微斗數全書" },

  // ---- 巨门 ----
  { star: "巨门", brightness: "庙", source: "《紫微斗数全书》",
    general: "《太微赋》云：\u201C巨门为恶曜，得垣尤美\u201D。《女命骨髓赋》云：\u201C巨门天机为破荡\u201D。巨门庙旺，口才了得，善于分析，有钻研精神",
    career: "宜律师、教师、研究、口才相关行业",
    wealth: "靠口才生财，但财来暗昧",
    marriage: "感情有口舌，需多沟通，宜晚婚",
    health: "注意口腔、食道，易有暗疾", sourceVerification: "verified_original", originalText: "巨门为恶曜，得垣尤美（太微赋）。巨门天机为破荡（女命骨髓赋）。", sourceUrl: "https://zh.wikisource.org/wiki/紫微斗數全書" },
  { star: "巨门", brightness: "旺", source: "《紫微斗数全书》",
    general: "《太微赋》云：\u201C巨门属水，北斗，化暗，主是非\u201D。巨门旺地，口才好，善于表达",
    career: "事业有成，宜口才行业",
    wealth: "财运尚可，靠口才赚钱",
    marriage: "婚姻尚可，需防口舌",
    health: "注意口腔健康", sourceVerification: "verified_original", originalText: "巨门属水，北斗，化暗，主是非。", sourceUrl: "https://zh.wikisource.org/wiki/紫微斗數全書" },
  { star: "巨门", brightness: "平", source: "《诸星问答论》",
    general: "巨门平位，口才一般，易招是非",
    career: "事业平稳，需注意人际",
    wealth: "财运一般",
    marriage: "婚姻平常，需少争吵",
    health: "身体中等，注意口腔", sourceVerification: "paraphrased" },
  { star: "巨门", brightness: "陷", source: "《诸星问答论》",
    general: "巨门落陷，口舌是非多，猜疑心重，人际不佳",
    career: "事业不顺，易招是非",
    wealth: "财运不佳，因口舌破财",
    marriage: "婚姻不顺，争吵不断",
    health: "口腔、食道疾病，暗疾多", sourceVerification: "paraphrased" },

  // ---- 天相 ----
  { star: "天相", brightness: "庙", source: "《紫微斗数全书》",
    general: "《太微赋》云：\u201C天相属水，南斗，化印，为官禄主\u201D。天相庙旺，正直有印，辅佐有力，衣食丰足",
    career: "宜行政、副手、秘书、公务员，印权在握",
    wealth: "财运不错，衣食不愁",
    marriage: "配偶端正，婚姻稳定",
    health: "身体尚好，注意皮肤", sourceVerification: "verified_original", originalText: "天相属水，南斗，化印，为官禄主。", sourceUrl: "https://zh.wikisource.org/wiki/紫微斗數全書" },
  { star: "天相", brightness: "旺", source: "《紫微斗数全书》",
    general: "《女命骨髓赋》云：\u201C左辅天魁为福寿，左弼天相福相临\u201D。天相旺地，正直可靠，有辅佐之才",
    career: "事业顺利，宜行政、副职",
    wealth: "财运尚可，稳定收入",
    marriage: "婚姻稳定",
    health: "身体不错", sourceVerification: "verified_original", originalText: "左辅天魁为福寿，左弼天相福相临。", sourceUrl: "https://zh.wikisource.org/wiki/紫微斗數全書" },
  { star: "天相", brightness: "平", source: "《诸星问答论》",
    general: "天相平位，正直但缺印权，需努力",
    career: "事业平稳",
    wealth: "财运一般",
    marriage: "婚姻平常",
    health: "身体中等", sourceVerification: "paraphrased" },
  { star: "天相", brightness: "陷", source: "《诸星问答论》",
    general: "天相落陷，印星受损，易有官非，受人牵制",
    career: "事业不顺，易受牵制",
    wealth: "财运不佳",
    marriage: "婚姻有波折",
    health: "皮肤、肾脏需注意", sourceVerification: "paraphrased" },

  // ---- 天梁 ----
  { star: "天梁", brightness: "庙", source: "《紫微斗数全书》",
    general: "《女命骨髓赋》云：\u201C天梁月曜女命贫\u201D。天梁庙旺，正直有威，逢凶化吉，荫星高照",
    career: "宜法律、医学、教育、宗教，德高望重",
    wealth: "财运尚可，不愁衣食",
    marriage: "婚姻稳定，配偶有德",
    health: "身体尚好，逢凶化吉", sourceVerification: "verified_original", originalText: "天梁月曜女命贫。", sourceUrl: "https://zh.wikisource.org/wiki/紫微斗數全書" },
  { star: "天梁", brightness: "旺", source: "《紫微斗数全书》",
    general: "《太微赋》云：\u201C天梁属土，南斗，化荫，主寿星\u201D。天梁旺地，正直有威望，有逢凶化吉之能",
    career: "事业有成，宜教育、法律",
    wealth: "财运不错",
    marriage: "婚姻稳定",
    health: "身体不错，逢凶化吉", sourceVerification: "verified_original", originalText: "天梁属土，南斗，化荫，主寿星。", sourceUrl: "https://zh.wikisource.org/wiki/紫微斗數全書" },
  { star: "天梁", brightness: "平", source: "《诸星问答论》",
    general: "天梁平位，正直但荫力减弱",
    career: "事业平稳",
    wealth: "财运一般",
    marriage: "婚姻平常",
    health: "身体中等", sourceVerification: "paraphrased" },
  { star: "天梁", brightness: "陷", source: "《诸星问答论》",
    general: "天梁落陷，荫星失力，逢灾难解，浮荡不定",
    career: "事业不顺，漂泊不定",
    wealth: "财运不佳",
    marriage: "婚姻有波折",
    health: "身体较弱，难逢化解", sourceVerification: "paraphrased" },

  // ---- 七杀 ----
  { star: "七杀", brightness: "庙", source: "《紫微斗数全书》",
    general: "《太微赋》云：\u201C七杀廉贞同位，路上埋尸\u201D\u201C杀居绝地，天年夭似颜回\u201D。七杀庙旺，刚毅果决，有开创力，武职显贵",
    career: "宜军警、创业、武职，有冲劲",
    wealth: "靠冲劲赚钱，有偏财运",
    marriage: "婚姻有波折，宜晚婚，配偶刚强",
    health: "身体强健，注意外伤", sourceVerification: "verified_original", originalText: "七杀廉贞同位，路上埋尸。杀居绝地，天年夭似颜回。", sourceUrl: "https://zh.wikisource.org/wiki/紫微斗數全書" },
  { star: "七杀", brightness: "旺", source: "《紫微斗数全书》",
    general: "《太微赋》云：\u201C七杀属火金，南斗，将星，遇帝为权\u201D。七杀旺地，刚毅有决断，有开创精神",
    career: "事业有成，宜创业、武职",
    wealth: "财运不错",
    marriage: "婚姻尚可，需包容",
    health: "身体不错，注意外伤", sourceVerification: "verified_original", originalText: "七杀属火金，南斗，将星，遇帝为权。", sourceUrl: "https://zh.wikisource.org/wiki/紫微斗數全書" },
  { star: "七杀", brightness: "平", source: "《诸星问答论》",
    general: "七杀平位，有冲劲但缺机遇",
    career: "事业平稳，需把握机会",
    wealth: "财运一般",
    marriage: "婚姻平常",
    health: "身体中等", sourceVerification: "paraphrased" },
  { star: "七杀", brightness: "陷", source: "《诸星问答论》",
    general: "《女命骨髓赋》云：\u201C七杀临身终是夭\u201D\u201C七杀沉吟福不荣\u201D。七杀落陷，刑伤灾祸，冲动莽撞，易有意外",
    career: "事业不顺，易因冲动失败",
    wealth: "破财之象，需防意外损失",
    marriage: "婚姻不顺，刑伤克害",
    health: "易有外伤、手术，身体不佳", sourceVerification: "verified_original", originalText: "七杀临身终是夭。七杀沉吟福不荣。", sourceUrl: "https://zh.wikisource.org/wiki/紫微斗數全書" },

  // ---- 破军 ----
  { star: "破军", brightness: "庙", source: "《紫微斗数全书》",
    general: "《太微赋》云：\u201C破军暗曜同乡，水中作冢\u201D\u201C七杀破军专依羊铃之虐\u201D。破军庙旺，破旧立新，有开创力，变动中得利",
    career: "宜创业、改革、新兴行业，先破后立",
    wealth: "财运波动，破后得财，有偏财运",
    marriage: "婚姻有波折，宜晚婚，感情多变",
    health: "身体尚可，注意外伤", sourceVerification: "verified_original", originalText: "破军暗曜同乡，水中作冢。七杀破军专依羊铃之虐。", sourceUrl: "https://zh.wikisource.org/wiki/紫微斗數全書" },
  { star: "破军", brightness: "旺", source: "《紫微斗数全书》",
    general: "《太微赋》云：\u201C破军属水，北斗，化耗，司夫妻、子女、奴仆\u201D。破军旺地，有变革精神，敢于突破",
    career: "事业有成，宜创新行业",
    wealth: "财运波动中向好",
    marriage: "婚姻尚可，需防变化",
    health: "身体不错，注意外伤", sourceVerification: "verified_original", originalText: "破军属水，北斗，化耗，司夫妻、子女、奴仆。", sourceUrl: "https://zh.wikisource.org/wiki/紫微斗數全書" },
  { star: "破军", brightness: "平", source: "《诸星问答论》",
    general: "破军平位，有变动但缺方向",
    career: "事业多变，需定方向",
    wealth: "财运一般，财来财去",
    marriage: "感情不稳",
    health: "身体中等", sourceVerification: "paraphrased" },
  { star: "破军", brightness: "陷", source: "《诸星问答论》",
    general: "《女命骨髓赋》云：\u201C破军一曜性难明\u201D。破军落陷，破败损耗，灾祸频发，变动不利",
    career: "事业破败，变动不顺",
    wealth: "大破之象，破财严重",
    marriage: "婚姻破裂，感情极不顺",
    health: "身体不佳，易有外伤手术", sourceVerification: "verified_original", originalText: "破军一曜性难明。", sourceUrl: "https://zh.wikisource.org/wiki/紫微斗數全書" },
];

// ============================================================================
// 空宫批断数据
// ============================================================================

/**
 * 十二宫空宫断语
 *
 * 每宫包含：
 * - general: 总论断语
 * - source: 文献出处
 * - detailedDomains: 事业/财运/婚姻/健康四维度差异化断语（共12×4=48条）
 */
export const EMPTY_PALACE_READINGS: Record<string, {
  general: string;
  source: string;
  detailedDomains: { career: string; wealth: string; marriage: string; health: string };
}> = {
  "命宫": {
    general: "命宫空宫无主星，性格不定，易受环境影响，需借对宫星曜判断",
    source: "《紫微斗数全书》",
    detailedDomains: {
      career: "命宫空则事业需借外力成就，适合合作型事业，不宜独当一面创业",
      wealth: "命宫空则财来财去，不宜独资经营，宜合伙分利",
      marriage: "命宫空则配偶为命主主要依靠，感情上依赖性强",
      health: "命宫空则体质受环境影响大，需随季节调养",
    },
  },
  "兄弟": {
    general: "兄弟宫空宫，兄弟缘分薄，互动少",
    source: "《紫微斗数全书》",
    detailedDomains: {
      career: "兄弟宫空则同辈助力弱，事业发展靠自己打拼",
      wealth: "兄弟宫空则合伙不利，与手足间无财缘",
      marriage: "兄弟宫空则妯娌关系淡薄，婚姻中少同辈干扰",
      health: "兄弟宫空则手足易有隐疾，或兄弟间健康互不影响",
    },
  },
  "夫妻": {
    general: "夫妻宫空宫，感情缘分不定，需借对宫判断",
    source: "《紫微斗数全书》",
    detailedDomains: {
      career: "夫妻宫空则配偶对事业无直接助力，亦无拖累",
      wealth: "夫妻宫空则婚后财运变化不大，不因婚姻得财或破财",
      marriage: "夫妻宫空则感情淡泊，晚婚为宜，配偶个性难以捉摸",
      health: "夫妻宫空则配偶健康无明显特征，需借对宫细判",
    },
  },
  "子女": {
    general: "子女宫空宫，子女缘分薄，需借对宫",
    source: "《紫微斗数全书》",
    detailedDomains: {
      career: "子女宫空则下属缘薄，事业中难得后辈助力",
      wealth: "子女宫空则子女花费少，但也难因子女得财",
      marriage: "子女宫空则生育较迟或子女少，对婚姻影响中性",
      health: "子女宫空则生育方面无大碍，但需注意保养肾气",
    },
  },
  "财帛": {
    general: "财帛宫空宫，财运不定，需借对宫判断",
    source: "《紫微斗数全书》",
    detailedDomains: {
      career: "财帛宫空则事业收入不稳定，宜多元化收入来源",
      wealth: "财帛宫空则财运起伏大，聚散无常，宜守不宜攻",
      marriage: "财帛宫空则经济因素影响婚姻程度低",
      health: "财帛宫空则因财致病或因吝啬伤身之象",
    },
  },
  "疾厄": {
    general: "疾厄宫空宫，健康状况需借对宫判断",
    source: "《紫微斗数全书》",
    detailedDomains: {
      career: "疾厄宫空则健康不拖累事业，但也缺乏精力支撑",
      wealth: "疾厄宫空则因病破财风险低，但也无因健康得财之象",
      marriage: "疾厄宫空则健康对婚姻影响小，夫妻间无病灾之忧",
      health: "疾厄宫空则无明显疾病倾向，但体质偏弱需借对宫详判",
    },
  },
  "迁移": {
    general: "迁移宫空宫，外出运不定，需借对宫",
    source: "《紫微斗数全书》",
    detailedDomains: {
      career: "迁移宫空则外出发展机缘不定，宜静守不宜远行",
      wealth: "迁移宫空则外地求财无定数，不宜远行经商",
      marriage: "迁移宫空则异地姻缘难成，宜本地结亲",
      health: "迁移宫空则外出无特别健康风险，但也无外出养身之利",
    },
  },
  "交友": {
    general: "交友宫空宫，朋友缘不定，需借对宫",
    source: "《紫微斗数全书》",
    detailedDomains: {
      career: "交友宫空则人脉助力弱，事业中少贵人提携",
      wealth: "交友宫空则因友得财或因友破财均不明显",
      marriage: "交友宫空则朋友对婚姻干扰少，社交圈较窄",
      health: "交友宫空则社交压力小，精神较轻松",
    },
  },
  "官禄": {
    general: "官禄宫空宫，事业方向不定，需借对宫",
    source: "《紫微斗数全书》",
    detailedDomains: {
      career: "官禄宫空则事业方向不明，宜从事灵活多变之业",
      wealth: "官禄宫空则事业收入不稳，宜兼职或多元经营",
      marriage: "官禄宫空则事业对婚姻影响小，工作不占据生活重心",
      health: "官禄宫空则工作压力不大，不易因事业伤身",
    },
  },
  "田宅": {
    general: "田宅宫空宫，家宅运不定，需借对宫",
    source: "《紫微斗数全书》",
    detailedDomains: {
      career: "田宅宫空则不动产投资不宜，事业根基不稳",
      wealth: "田宅宫空则置产困难，不宜过早购房投资",
      marriage: "田宅宫空则居住环境影响婚姻，搬家频繁不利感情",
      health: "田宅宫空则居住环境对健康影响不定，宜常通风采光",
    },
  },
  "福德": {
    general: "福德宫空宫，福分不定，需借对宫",
    source: "《紫微斗数全书》",
    detailedDomains: {
      career: "福德宫空则精神享受少，事业中缺乏满足感",
      wealth: "福德宫空则求财辛苦，难享清福",
      marriage: "福德宫空则婚姻中幸福感不强，需主动经营",
      health: "福德宫空则精神压力大，需注意心理健康与睡眠",
    },
  },
  "父母": {
    general: "父母宫空宫，父母缘薄，需借对宫",
    source: "《紫微斗数全书》",
    detailedDomains: {
      career: "父母宫空则长辈助力弱，事业起步需自力更生",
      wealth: "父母宫空则遗产继承少，难因长辈得财",
      marriage: "父母宫空则父母对婚姻干预少，但也少父母祝福",
      health: "父母宫空则遗传体质中性，需后天自我调养",
    },
  },
};

/**
 * 获取空宫详细断语（结合借星安宫）
 *
 * 当某宫无主星时，取对宫（相隔六宫）星曜信息来辅助判断。
 * 对宫有强主星时，可借其力量弥补空宫之不足。
 *
 * @param palaceName 宫位名称
 * @param oppositePalaceStars 对宫星曜列表（借星安宫的来源）
 * @returns 包含总论、四维度断语和出处的详细批断
 */
export function getEmptyPalaceDetailedReading(
  palaceName: string,
  oppositePalaceStars: string[],
): { general: string; career: string; wealth: string; marriage: string; health: string; source: string } {
  const reading = EMPTY_PALACE_READINGS[palaceName];
  if (!reading) {
    return {
      general: `${palaceName}空宫，需借对宫判断`,
      career: "借对宫星曜判断事业方向",
      wealth: "借对宫星曜判断财运",
      marriage: "借对宫星曜判断婚姻",
      health: "借对宫星曜判断健康",
      source: "《紫微斗数全书》",
    };
  }

  const base = reading.detailedDomains;

  // 若无对宫星曜，直接返回基础断语
  if (oppositePalaceStars.length === 0) {
    return {
      general: reading.general,
      career: base.career,
      wealth: base.wealth,
      marriage: base.marriage,
      health: base.health,
      source: reading.source,
    };
  }

  // 借星安宫：根据对宫主星生成增强断语
  const starList = oppositePalaceStars.join("、");
  const starDetailMap: Record<string, { career: string; wealth: string; marriage: string; health: string }> = {
    "紫微": {
      career: `${base.career}；对宫紫微照命，主外在气质尊贵，借势成事，宜管理领导类事业`,
      wealth: `${base.wealth}；紫微照宫，有贵气带财，但需借平台运作`,
      marriage: `${base.marriage}；紫微照宫，配偶有贵气但个性强势`,
      health: `${base.health}；紫微照宫，注意脾胃与过劳`,
    },
    "天机": {
      career: `${base.career}；对宫天机照命，善谋略策划，宜智慧型事业`,
      wealth: `${base.wealth}；天机照宫，靠脑力灵活求财`,
      marriage: `${base.marriage}；天机照宫，配偶聪慧但多变`,
      health: `${base.health}；天机照宫，注意神经与肝胆`,
    },
    "太阳": {
      career: `${base.career}；对宫太阳照命，光明正大，宜公职外交`,
      wealth: `${base.wealth}；太阳照宫，靠名声得财`,
      marriage: `${base.marriage}；太阳照宫，男命利婚姻，女命配偶开朗`,
      health: `${base.health}；太阳照宫，注意眼疾与心血管`,
    },
    "武曲": {
      career: `${base.career}；对宫武曲照命，刚毅果决，宜金融武职`,
      wealth: `${base.wealth}；武曲照宫，财星之力可补空宫之缺`,
      marriage: `${base.marriage}；武曲照宫，配偶能干但性格刚`,
      health: `${base.health}；武曲照宫，注意呼吸系统`,
    },
    "天同": {
      career: `${base.career}；对宫天同照命，福星相助，宜服务类事业`,
      wealth: `${base.wealth}；天同照宫，衣食不缺但非大富`,
      marriage: `${base.marriage}；天同照宫，配偶温和体贴`,
      health: `${base.health}；天同照宫，注意饮食节制`,
    },
    "廉贞": {
      career: `${base.career}；对宫廉贞照命，进取心强，宜军警法律`,
      wealth: `${base.wealth}；廉贞照宫，偏财运佳但需防投机`,
      marriage: `${base.marriage}；廉贞照宫，感情浓烈易生纠葛`,
      health: `${base.health}；廉贞照宫，注意心血管与情绪`,
    },
    "天府": {
      career: `${base.career}；对宫天府照命，稳重保守，宜财经管理`,
      wealth: `${base.wealth}；天府照宫，库藏之星可补财帛之空`,
      marriage: `${base.marriage}；天府照宫，配偶稳重顾家`,
      health: `${base.health}；天府照宫，注意脾胃消化`,
    },
    "太阴": {
      career: `${base.career}；对宫太阴照命，细腻柔和，宜文艺内勤`,
      wealth: `${base.wealth}；太阴照宫，财星带柔，缓慢积蓄`,
      marriage: `${base.marriage}；太阴照宫，女命利婚姻，男命配偶温柔`,
      health: `${base.health}；太阴照宫，注意肾脏与内分泌`,
    },
    "贪狼": {
      career: `${base.career}；对宫贪狼照命，多才艺，宜娱乐交际类事业`,
      wealth: `${base.wealth}；贪狼照宫，偏财桃花并存`,
      marriage: `${base.marriage}；贪狼照宫，感情丰富多变，需防桃花`,
      health: `${base.health}；贪狼照宫，注意肝胆与桃花煞`,
    },
    "巨门": {
      career: `${base.career}；对宫巨门照命，口才好，宜法律教育类事业`,
      wealth: `${base.wealth}；巨门照宫，口舌生财亦口舌破财`,
      marriage: `${base.marriage}；巨门照宫，多口舌纷争，婚姻需多沟通`,
      health: `${base.health}；巨门照宫，注意口腔与肠胃`,
    },
    "天相": {
      career: `${base.career}；对宫天相照命，善辅佐，宜幕僚秘书类事业`,
      wealth: `${base.wealth}；天相照宫，靠贵人引荐得财`,
      marriage: `${base.marriage}；天相照宫，配偶温良贤淑`,
      health: `${base.health}；天相照宫，注意皮肤与面部`,
    },
    "天梁": {
      career: `${base.career}；对宫天梁照命，清高正直，宜宗教慈善类事业`,
      wealth: `${base.wealth}；天梁照宫，清贵不重财利`,
      marriage: `${base.marriage}；天梁照宫，配偶年长或成熟稳重`,
      health: `${base.health}；天梁照宫，有逢凶化吉之力`,
    },
    "七杀": {
      career: `${base.career}；对宫七杀照命，魄力十足，宜军警开拓类事业`,
      wealth: `${base.wealth}；七杀照宫，大起大落，需防冒险破财`,
      marriage: `${base.marriage}；七杀照宫，配偶刚烈，婚姻多波折`,
      health: `${base.health}；七杀照宫，注意外伤与手术`,
    },
    "破军": {
      career: `${base.career}；对宫破军照命，变动求新，宜创新变革类事业`,
      wealth: `${base.wealth}；破军照宫，大破大立，财运剧烈波动`,
      marriage: `${base.marriage}；破军照宫，感情动荡，宜晚婚`,
      health: `${base.health}；破军照宫，注意外伤与筋骨`,
    },
  };

  // 查找对宫第一颗主星的增强断语，若无匹配则使用通用增强
  let enhanced = false;
  const result = {
    general: `${reading.general}。对宫有${starList}照命，借星安宫可补空宫之不足`,
    career: base.career,
    wealth: base.wealth,
    marriage: base.marriage,
    health: base.health,
    source: reading.source,
  };

  for (const star of oppositePalaceStars) {
    const starDetail = starDetailMap[star];
    if (starDetail) {
      result.career = starDetail.career;
      result.wealth = starDetail.wealth;
      result.marriage = starDetail.marriage;
      result.health = starDetail.health;
      enhanced = true;
      break;
    }
  }

  // 若无特定星曜匹配，使用通用增强
  if (!enhanced) {
    result.career = `${base.career}；对宫有${starList}照命，借星之力可助事业方向`;
    result.wealth = `${base.wealth}；对宫${starList}照宫，借星生财`;
    result.marriage = `${base.marriage}；对宫${starList}照宫，借星定感情方向`;
    result.health = `${base.health}；对宫${starList}照宫，借星调养`;
  }

  return result;
}

// ============================================================================
// 宫位领域释义修饰
// ============================================================================

export const PALACE_DOMAIN_MODIFIERS: PalaceDomainModifier[] = [
  { palace: "命宫", careerFocus: "个人事业发展与性格对事业的影响", wealthFocus: "个人财运与理财观念", marriageFocus: "个人感情观与婚姻态度", healthFocus: "整体体质与健康倾向" },
  { palace: "兄弟", careerFocus: "与同辈合作的事业发展", wealthFocus: "与兄弟朋友的财运关系", marriageFocus: "兄弟对婚姻的影响", healthFocus: "兄弟姐妹的健康状况" },
  { palace: "夫妻", careerFocus: "配偶对事业的影响", wealthFocus: "婚后财运变化", marriageFocus: "婚姻质量与配偶特征", healthFocus: "配偶的健康状况" },
  { palace: "子女", careerFocus: "子女对事业的影响", wealthFocus: "子女相关花费与收益", marriageFocus: "子女对婚姻的影响", healthFocus: "生育与子女健康" },
  { palace: "财帛", careerFocus: "事业财运前景", wealthFocus: "财运强弱与理财方式", marriageFocus: "财运对婚姻的影响", healthFocus: "健康支出" },
  { palace: "疾厄", careerFocus: "健康对事业的影响", wealthFocus: "因病破财的风险", marriageFocus: "健康对婚姻的影响", healthFocus: "具体疾病倾向与体质" },
  { palace: "迁移", careerFocus: "外出发展事业的前景", wealthFocus: "外地求财的运势", marriageFocus: "异地姻缘与外出对婚姻的影响", healthFocus: "外出健康风险" },
  { palace: "交友", careerFocus: "人脉对事业的助力", wealthFocus: "交友带来的财运", marriageFocus: "朋友对婚姻的影响", healthFocus: "社交对健康的影响" },
  { palace: "官禄", careerFocus: "事业发展方向与成就高低", wealthFocus: "事业收入与财运", marriageFocus: "事业对婚姻的影响", healthFocus: "工作压力对健康的影响" },
  { palace: "田宅", careerFocus: "家业与不动产投资", wealthFocus: "不动产财运与家产", marriageFocus: "家庭与居住对婚姻的影响", healthFocus: "居住环境对健康的影响" },
  { palace: "福德", careerFocus: "福气对事业的助力", wealthFocus: "福分财运", marriageFocus: "福气对婚姻的影响", healthFocus: "精神健康与福气" },
  { palace: "父母", careerFocus: "长辈对事业的助力", wealthFocus: "遗产与长辈财运", marriageFocus: "父母对婚姻的影响", healthFocus: "父母健康状况" },
];

// ============================================================================
// 查询辅助函数
// ============================================================================

/**
 * 亮度等级映射：将 利/闲 映射到最近的已定义亮度
 */
function mapBrightness(brightness: string): string {
  const defined = ["庙", "旺", "平", "陷"];
  if (defined.includes(brightness)) return brightness;
  if (brightness === "得" || brightness === "利") return "旺";
  if (brightness === "不") return "平";
  if (brightness === "空宫") return "空宫";
  return "平";
}

/**
 * 查找星曜批断
 */
export function findStarReading(star: string, brightness: string): StarReadingEntry | undefined {
  const mapped = mapBrightness(brightness);
  let entry = STAR_READINGS.find((r) => r.star === star && r.brightness === mapped);
  if (!entry) {
    entry = STAR_READINGS.find((r) => r.star === star && r.brightness === "平");
  }
  return entry;
}

/**
 * 获取宫位领域修饰
 */
export function getPalaceModifier(palaceName: string): PalaceDomainModifier | undefined {
  return PALACE_DOMAIN_MODIFIERS.find((m) => m.palace === palaceName);
}

// ============================================================================
// 宫位批断主函数
// ============================================================================

/**
 * 获取指定宫位的详细批断
 *
 * @param chart 命盘
 * @param palaceIndex 宫位索引(0-11)
 * @returns 宫位批断结果
 */
export function getPalaceReading(chart: ZiweiChart, palaceIndex: number): PalaceReading | null {
  const palace = chart.palaces[palaceIndex];
  if (!palace) return null;

  // 空宫处理：借对宫星曜生成差异化断语
  if (palace.mainStars.length === 0 || palace.brightness === "空宫") {
    // 对宫索引：相隔六宫（命盘十二宫对宫固定为+6 mod 12）
    const oppositeIndex = (palaceIndex + 6) % 12;
    const oppositePalace = chart.palaces[oppositeIndex];
    const oppositeStars = oppositePalace ? oppositePalace.mainStars : [];

    const detailed = getEmptyPalaceDetailedReading(palace.name, oppositeStars);
    return {
      palace: palace.name,
      mainStar: "空宫",
      brightness: "空宫",
      reading: {
        general: detailed.general,
        career: detailed.career,
        wealth: detailed.wealth,
        marriage: detailed.marriage,
        health: detailed.health,
      },
      source: detailed.source,
    };
  }

  const mainStar = palace.mainStars[0];
  const brightness = palace.brightness;
  const entry = findStarReading(mainStar, brightness);

  if (!entry) {
    return {
      palace: palace.name,
      mainStar,
      brightness,
      reading: {
        general: `${mainStar}在${palace.name}（${brightness}），暂无详细批断`,
        career: "",
        wealth: "",
        marriage: "",
        health: "",
      },
      source: "暂无",
    };
  }

  // 结合宫位上下文修饰文本
  const modifier = getPalaceModifier(palace.name);
  const prefix = modifier ? `[${palace.name}] ` : "";

  return {
    palace: palace.name,
    mainStar,
    brightness,
    reading: {
      general: `${prefix}${entry.general}`,
      career: `${prefix}${entry.career}（${modifier?.careerFocus || "事业"}）`,
      wealth: `${prefix}${entry.wealth}（${modifier?.wealthFocus || "财运"}）`,
      marriage: `${prefix}${entry.marriage}（${modifier?.marriageFocus || "婚姻"}）`,
      health: `${prefix}${entry.health}（${modifier?.healthFocus || "健康"}）`,
    },
    source: entry.source,
  };
}

/**
 * 获取宫位差异化完整断语
 *
 * 先查基础断语（STAR_READINGS按亮度），再叠加宫位修饰（PALACE_MODIFIERS），
 * 返回组合后的完整断语。
 *
 * @param star 星曜名
 * @param brightness 亮度
 * @param palace 宫位名
 * @returns 完整断语（general/career/wealth/marriage/health）
 */
export function getPalaceSpecificReading(
  star: string,
  brightness: string,
  palace: string,
): { general: string; career: string; wealth: string; marriage: string; health: string; palaceModifier: string } | null {
  const entry = findStarReading(star, brightness);
  const modifier = findPalaceModifier(star, palace);
  const palaceModifier = getPalaceModifier(palace);

  if (!entry) return null;

  const palaceContext = modifier?.modifier ?? "";
  const prefix = palaceModifier ? `[${palace}] ` : "";

  return {
    general: palaceContext
      ? `${prefix}${entry.general}。${palaceContext}`
      : `${prefix}${entry.general}`,
    career: `${prefix}${entry.career}（${palaceModifier?.careerFocus || "事业"}）${palaceContext ? `——${palaceContext}` : ""}`,
    wealth: `${prefix}${entry.wealth}（${palaceModifier?.wealthFocus || "财运"}）`,
    marriage: `${prefix}${entry.marriage}（${palaceModifier?.marriageFocus || "婚姻"}）`,
    health: `${prefix}${entry.health}（${palaceModifier?.healthFocus || "健康"}）`,
    palaceModifier: palaceContext,
  };
}

/**
 * 获取命宫批断
 */
export function getMingGongReading(chart: ZiweiChart): PalaceReading | null {
  return getPalaceReading(chart, chart.mingGong);
}

/**
 * 获取身宫批断
 */
export function getShenGongReading(chart: ZiweiChart): PalaceReading | null {
  return getPalaceReading(chart, chart.shenGong);
}

/**
 * 获取全部十二宫批断
 */
export function getAllPalaceReadings(chart: ZiweiChart): PalaceReading[] {
  const readings: PalaceReading[] = [];
  for (let i = 0; i < 12; i++) {
    const reading = getPalaceReading(chart, i);
    if (reading) readings.push(reading);
  }
  return readings;
}

/**
 * 获取关键宫位批断（命/身/财/官/夫）
 */
export function getKeyPalaceReadings(chart: ZiweiChart): PalaceReading[] {
  const keyPalaces = ["命宫", "财帛", "官禄", "夫妻"];
  const readings: PalaceReading[] = [];

  // 命宫
  const mingReading = getPalaceReading(chart, chart.mingGong);
  if (mingReading) readings.push(mingReading);

  // 身宫
  const shenReading = getPalaceReading(chart, chart.shenGong);
  if (shenReading) readings.push(shenReading);

  // 财帛、官禄、夫妻
  for (const name of keyPalaces.slice(1)) {
    const idx = chart.palaces.findIndex((p) => p.name === name);
    if (idx >= 0) {
      const reading = getPalaceReading(chart, idx);
      if (reading) readings.push(reading);
    }
  }

  return readings;
}

/**
 * 生成批断摘要
 */
export function getReadingSummary(chart: ZiweiChart): string {
  const mingReading = getMingGongReading(chart);
  if (!mingReading) return "无法生成批断";

  const parts: string[] = [];
  parts.push(`命宫：${mingReading.mainStar}（${mingReading.brightness}）`);
  parts.push(mingReading.reading.general);

  // 财帛
  const caiboIdx = chart.palaces.findIndex((p) => p.name === "财帛");
  if (caiboIdx >= 0) {
    const caiboReading = getPalaceReading(chart, caiboIdx);
    if (caiboReading && caiboReading.mainStar !== "空宫") {
      parts.push(`财运：${caiboReading.mainStar}（${caiboReading.brightness}）${caiboReading.reading.wealth}`);
    }
  }

  // 官禄
  const guanluoIdx = chart.palaces.findIndex((p) => p.name === "官禄");
  if (guanluoIdx >= 0) {
    const guanluoReading = getPalaceReading(chart, guanluoIdx);
    if (guanluoReading && guanluoReading.mainStar !== "空宫") {
      parts.push(`事业：${guanluoReading.mainStar}（${guanluoReading.brightness}）${guanluoReading.reading.career}`);
    }
  }

  // 夫妻
  const fuqiIdx = chart.palaces.findIndex((p) => p.name === "夫妻");
  if (fuqiIdx >= 0) {
    const fuqiReading = getPalaceReading(chart, fuqiIdx);
    if (fuqiReading && fuqiReading.mainStar !== "空宫") {
      parts.push(`婚姻：${fuqiReading.mainStar}（${fuqiReading.brightness}）${fuqiReading.reading.marriage}`);
    }
  }

  return parts.join("\n");
}

/**
 * 获取特定领域批断
 *
 * @param chart 命盘
 * @param domain 领域：career/wealth/marriage/health
 */
export function getDomainReading(
  chart: ZiweiChart,
  domain: "career" | "wealth" | "marriage" | "health",
): string {
  const palaceMap: Record<string, string> = {
    career: "官禄",
    wealth: "财帛",
    marriage: "夫妻",
    health: "疾厄",
  };

  const targetPalace = palaceMap[domain];
  const idx = chart.palaces.findIndex((p) => p.name === targetPalace);

  if (idx < 0) return `无法找到${targetPalace}宫`;

  const reading = getPalaceReading(chart, idx);
  if (!reading) return `无法生成${targetPalace}宫批断`;

  const domainText = reading.reading[domain];
  return `${targetPalace}宫 ${reading.mainStar}（${reading.brightness}）：${domainText}`;
}

// ============================================================================
// 《紫微斗数全书》逐宫详细断语库（~300条）
// 参考《紫微斗数全书》原文，覆盖十四主星 + 六辅星 + 六煞星在十二宫的断语
// ============================================================================

const PALACE_LIST = [
  "命宫", "兄弟", "夫妻", "子女", "财帛", "疾厄",
  "迁移", "交友", "官禄", "田宅", "福德", "父母",
];

const MAIN_STARS_14 = [
  "紫微", "天机", "太阳", "武曲", "天同", "廉贞", "天府",
  "太阴", "贪狼", "巨门", "天相", "天梁", "七杀", "破军",
];

const AUX_STARS_6 = ["文昌", "文曲", "左辅", "右弼", "天魁", "天钺"];
const SHA_STARS_6 = ["擎羊", "陀罗", "火星", "铃星", "地空", "地劫"];

/** 十四主星在十二宫的全书原文断语表（紧凑编码） */
const MAIN_STAR_DATA: Record<string, Record<string, { orig: string; modern: string; domain: string }>> = {
  "紫微": {
    "命宫": { orig: "紫微乃中天星主，为众星之枢纽，为造化也，主人尊贵", modern: "紫微坐命者，天生有领导气质，志向远大，有帝王之风。性格高傲，宜修谦逊之德。", domain: "格局" },
    "兄弟": { orig: "紫微在兄弟，主兄弟有能力", modern: "兄弟中有地位高者，能得兄弟助力，但兄弟数量不多。", domain: "人际" },
    "夫妻": { orig: "紫微在夫妻，配偶贤良有地位", modern: "配偶有贵气有地位，但紫微孤高之星，婚姻宜迟不宜早。", domain: "婚姻" },
    "子女": { orig: "紫微在子女，子女优秀有出息", modern: "子女有才能出息，但数量较少，宜精心培养。", domain: "子女" },
    "财帛": { orig: "紫微在财帛，主财运亨通", modern: "财运极佳，有贵人助财，可成大富。但需注意理财规划。", domain: "财运" },
    "疾厄": { orig: "紫微在疾厄，主身体康健", modern: "体质较强，但需防脾胃失调和心血管疾病，勿过度劳累。", domain: "健康" },
    "迁移": { orig: "紫微在迁移，出外有贵人", modern: "外出运佳，有贵人提携，宜外地发展事业。", domain: "外出" },
    "交友": { orig: "紫微在交友，部属得力", modern: "人脉广阔，朋友中有地位者，下属得力。", domain: "人际" },
    "官禄": { orig: "紫微在官禄，仕途顺遂", modern: "事业运势极佳，宜从事管理、行政、政界工作。", domain: "事业" },
    "田宅": { orig: "紫微在田宅，家业兴旺", modern: "家宅运佳，有富贵之象，不动产丰厚。", domain: "家宅" },
    "福德": { orig: "紫微在福德，心宽体胖", modern: "天生福报深厚，内心高贵，有精神追求。", domain: "精神" },
    "父母": { orig: "紫微在父母，得父母荫庇", modern: "父母有地位，能得长辈荫庇提携。", domain: "长辈" },
  },
  "天机": {
    "命宫": { orig: "天机属木，南斗，化善，为兄弟主，主人机智善变", modern: "天机坐命者，智慧超群，善于策划分析，反应敏捷。但多变不定，需修定力。", domain: "格局" },
    "兄弟": { orig: "天机在兄弟，主兄弟聪慧，缘薄", modern: "兄弟聪慧有才，但缘分较浅，互动不多。", domain: "人际" },
    "夫妻": { orig: "天机在夫妻，配偶聪慧，多变多虑", modern: "配偶聪明能干，但性格多变，婚姻需互相信任。", domain: "婚姻" },
    "子女": { orig: "天机在子女，子女聪明多才", modern: "子女智力出众，有才华，宜注重教育引导。", domain: "子女" },
    "财帛": { orig: "天机在财帛，智慧生财，财来财去", modern: "靠脑力赚钱，财运波动，需防财来财去。", domain: "财运" },
    "疾厄": { orig: "天机在疾厄，主肝胆不佳，神经衰弱", modern: "需防神经紧张、失眠焦虑，肝胆系统需保养。", domain: "健康" },
    "迁移": { orig: "天机在迁移，外出多变，宜脑力工作", modern: "外出运多变，宜从事策划研究类工作。", domain: "外出" },
    "交友": { orig: "天机在交友，朋友多智囊，深交难", modern: "朋友中多智慧型，但真正深交者少。", domain: "人际" },
    "官禄": { orig: "天机在官禄，宜策划术数工艺宗教", modern: "宜从事策划、术数工艺、宗教智慧型事业，事业多变需坚持。", domain: "事业" },
    "田宅": { orig: "天机在田宅，家宅多变，宜迁居", modern: "家宅有变动之象，迁居有利。", domain: "家宅" },
    "福德": { orig: "天机在福德，多思多虑，心神不定", modern: "内心思虑过多，心神不定，宜修心养性。", domain: "精神" },
    "父母": { orig: "天机在父母，父母有智识，缘薄", modern: "父母有学识智慧，但亲子缘分较浅。", domain: "长辈" },
  },
  "太阳": {
    "命宫": { orig: "太阳属火，南北斗，化贵，为官禄主，主人光明磊落", modern: "太阳坐命者，性格开朗热情，有正义感，统御之才强。男命尤佳。", domain: "格局" },
    "兄弟": { orig: "太阳在兄弟，主兄弟热情，助力大", modern: "兄弟性格开朗，能给予有力支持。", domain: "人际" },
    "夫妻": { orig: "太阳在夫妻，男命配偶温柔，女命自身强", modern: "男命得贤妻，女命自身能干但配偶较弱。", domain: "婚姻" },
    "子女": { orig: "太阳在子女，子女阳光开朗", modern: "子女性格开朗阳光，有领导潜质。", domain: "子女" },
    "财帛": { orig: "太阳在财帛，靠名声得财，花钱大方", modern: "因名声地位得财，但花钱大方不吝啬。", domain: "财运" },
    "疾厄": { orig: "太阳在疾厄，注意眼疾及心血管", modern: "需注意眼睛健康和心血管系统。", domain: "健康" },
    "迁移": { orig: "太阳在迁移，外出光明，有贵人", modern: "外出运佳，在外受人尊敬，有贵人相助。", domain: "外出" },
    "交友": { orig: "太阳在交友，朋友广泛，人缘佳", modern: "人脉广泛，人缘极佳，朋友遍布。", domain: "人际" },
    "官禄": { orig: "太阳在官禄，宜政界外交教育", modern: "宜从事政治、外交、教育等公开性事业。", domain: "事业" },
    "田宅": { orig: "太阳在田宅，家宅光明，但防过曝", modern: "家宅明亮开阔，但需防过于张扬。", domain: "家宅" },
    "福德": { orig: "太阳在福德，心态积极乐观", modern: "内心积极乐观，精神充沛，有正能量。", domain: "精神" },
    "父母": { orig: "太阳在父母，父亲强势，得父荫", modern: "父亲有地位有权威，能得父亲荫庇。", domain: "长辈" },
  },
  "武曲": {
    "命宫": { orig: "武曲属金，北斗，化财，为财帛主，主人刚毅果断", modern: "武曲坐命者，性格刚毅果断，重情重义，有理财天赋。", domain: "格局" },
    "兄弟": { orig: "武曲在兄弟，主兄弟刚强，缘薄", modern: "兄弟性格刚强，有才干，但感情较淡。", domain: "人际" },
    "夫妻": { orig: "武曲在夫妻，配偶刚强，宜迟婚", modern: "配偶个性强势，婚姻宜迟不宜早，需互相包容。", domain: "婚姻" },
    "子女": { orig: "武曲在子女，子女刚毅有财缘", modern: "子女有刚毅性格，财运不错。", domain: "子女" },
    "财帛": { orig: "武曲在财帛，财运极佳，理财有方，可成大富", modern: "财运极佳，天生理财高手，可成富豪。", domain: "财运" },
    "疾厄": { orig: "武曲在疾厄，呼吸系统需注意", modern: "需注意肺部和呼吸系统健康。", domain: "健康" },
    "迁移": { orig: "武曲在迁移，外出求财有利", modern: "外出发展有利，尤其利于求财。", domain: "外出" },
    "交友": { orig: "武曲在交友，朋友少但精，讲义气", modern: "朋友不多但关系深厚，重义气。", domain: "人际" },
    "官禄": { orig: "武曲在官禄，宜金融军警武职", modern: "宜从事金融、军警、武术等刚性事业。", domain: "事业" },
    "田宅": { orig: "武曲在田宅，家宅有财气，置产有利", modern: "家宅有财气，置产购房运势佳。", domain: "家宅" },
    "福德": { orig: "武曲在福德，内心刚毅，重实际", modern: "内心刚毅务实，不尚虚华。", domain: "精神" },
    "父母": { orig: "武曲在父母，父母严格，得财荫", modern: "父母管教严格，能得经济上的荫庇。", domain: "长辈" },
  },
  "天同": {
    "命宫": { orig: "天同属水金，南斗，化福，为福德主，主人温和谦逊", modern: "天同坐命者，温和乐观，有福气，但需防懒散。", domain: "格局" },
    "兄弟": { orig: "天同在兄弟，主兄弟和睦，缘分深", modern: "兄弟关系融洽和睦，感情深厚。", domain: "人际" },
    "夫妻": { orig: "天同在夫妻，婚姻幸福，配偶温柔", modern: "婚姻幸福和谐，配偶温柔体贴。", domain: "婚姻" },
    "子女": { orig: "天同在子女，子女乖巧有福", modern: "子女性格温和乖巧，有福气。", domain: "子女" },
    "财帛": { orig: "天同在财帛，衣食不缺，但非大富", modern: "财运平稳，衣食无忧，但不是大富之命。", domain: "财运" },
    "疾厄": { orig: "天同在疾厄，注意饮食过量，肾脏需保养", modern: "需注意饮食过量导致的肥胖，肾脏需保养。", domain: "健康" },
    "迁移": { orig: "天同在迁移，外出安逸，有福气", modern: "外出运佳，在外生活安逸舒适。", domain: "外出" },
    "交友": { orig: "天同在交友，朋友多且和谒", modern: "朋友众多，关系和谐融治。", domain: "人际" },
    "官禄": { orig: "天同在官禄，宜服务业餐饮业", modern: "宜从事服务业、餐饮业等与人 related 的工作。", domain: "事业" },
    "田宅": { orig: "天同在田宅，家宅和谐温馨", modern: "家庭氛围温馨和谐，居住环境舒适。", domain: "家宅" },
    "福德": { orig: "天同在福德，福报深厚，精神愉悦", modern: "天生福报深厚，内心愉悦满足。", domain: "精神" },
    "父母": { orig: "天同在父母，父母慈爱，家庭温馨", modern: "父母慈爱温和，家庭氛围温馨。", domain: "长辈" },
  },
  "廉贞": {
    "命宫": { orig: "廉贞属火，北斗，化殺囚，在官禄为官禄主，在身命为次桃花，主人精明干练", modern: "廉贞坐命者，正直刚烈，有威望权威，宜从事法务军警。", domain: "格局" },
    "兄弟": { orig: "廉贞在兄弟，主兄弟有权威，感情纠葛", modern: "兄弟有权威地位，但关系复杂有纠葛。", domain: "人际" },
    "夫妻": { orig: "廉贞在夫妻，配偶能干，但感情纠葛多", modern: "配偶能干有才华，但感情路上多波折纠葛。", domain: "婚姻" },
    "子女": { orig: "廉贞在子女，子女有才华，但叛逆", modern: "子女有才华但性格叛逆，需耐心引导。", domain: "子女" },
    "财帛": { orig: "廉贞在财帛，靠权力得财，防官非", modern: "因权力地位得财，但需防官非诉讼破财。", domain: "财运" },
    "疾厄": { orig: "廉贞在疾厄，血液生殖系统需注意", modern: "需注意血液系统和生殖系统健康。", domain: "健康" },
    "迁移": { orig: "廉贞在迁移，外出有权贵，但防官非", modern: "外出有权贵运，但需防官非纠纷。", domain: "外出" },
    "交友": { orig: "廉贞在交友，朋友有权贵，但关系复杂", modern: "朋友中有权贵者，但人际关系复杂。", domain: "人际" },
    "官禄": { orig: "廉贞在官禄，权贵之命，宜法务军警", modern: "事业运势强，宜从事法务、军警、政界工作。", domain: "事业" },
    "田宅": { orig: "廉贞在田宅，家宅有权贵气，但防纠纷", modern: "家宅有权贵之气，但需防房产纠纷。", domain: "家宅" },
    "福德": { orig: "廉贞在福德，内心刚正，精神压力大", modern: "内心刚正不阿，但精神压力较大。", domain: "精神" },
    "父母": { orig: "廉贞在父母，父母严格，关系紧张", modern: "父母管教严格，亲子关系较紧张。", domain: "长辈" },
  },
  "天府": {
    "命宫": { orig: "天府属土，南斗，化令星，为财帛、田宅主，主人稳重", modern: "天府坐命者，稳重可靠，理财有方，有令星气质。", domain: "格局" },
    "兄弟": { orig: "天府在兄弟，主兄弟稳重，有财力", modern: "兄弟稳重可靠，有一定经济实力。", domain: "人际" },
    "夫妻": { orig: "天府在夫妻，配偶贤惠，家庭稳定", modern: "配偶贤惠能干，婚姻稳定和谐。", domain: "婚姻" },
    "子女": { orig: "天府在子女，子女稳重有财缘", modern: "子女性格稳重，有财运。", domain: "子女" },
    "财帛": { orig: "天府在财帛，财运极佳，理财有道，大富之命", modern: "财运极佳，善于理财守财，可成大富。", domain: "财运" },
    "疾厄": { orig: "天府在疾厄，脾胃需注意，防肥胖", modern: "需注意脾胃健康，防肥胖和代谢问题。", domain: "健康" },
    "迁移": { orig: "天府在迁移，外出有利，有贵人", modern: "外出运佳，在外有贵人相助，发展顺利。", domain: "外出" },
    "交友": { orig: "天府在交友，朋友稳重可靠", modern: "朋友稳重可靠，人脉质量高。", domain: "人际" },
    "官禄": { orig: "天府在官禄，宜金融财政管理", modern: "宜从事金融、财政、管理类工作。", domain: "事业" },
    "田宅": { orig: "天府在田宅，家宅富裕，房产丰厚", modern: "家宅富裕，不动产丰厚，置产运佳。", domain: "家宅" },
    "福德": { orig: "天府在福德，内心安稳，福报深厚", modern: "内心安稳踏实，福报深厚，精神富足。", domain: "精神" },
    "父母": { orig: "天府在父母，父母稳重，得财荫", modern: "父母稳重有财力，能得经济荫庇。", domain: "长辈" },
  },
  "太阴": {
    "命宫": { orig: "太阴属水，南北斗，化富，为财帛、田宅主，主人清秀温柔", modern: "太阴坐命者，温柔细心，有田宅财运。女命尤佳。", domain: "格局" },
    "兄弟": { orig: "太阴在兄弟，主兄弟温柔，姐妹情深", modern: "兄弟性格温和，姐妹感情尤深。", domain: "人际" },
    "夫妻": { orig: "太阴在夫妻，女命旺夫益子，男命配偶温柔", modern: "女命旺夫益子，男命得温柔贤惠配偶。", domain: "婚姻" },
    "子女": { orig: "太阴在子女，子女温柔有艺术天分", modern: "子女性格温柔，有艺术天赋。", domain: "子女" },
    "财帛": { orig: "太阴在财帛，财运极佳，田宅丰盈，暗财多", modern: "财运极佳，田宅丰厚，暗财多。", domain: "财运" },
    "疾厄": { orig: "太阴在疾厄，肾脏妇科需注意", modern: "需注意肾脏和妇科健康，女命尤甚。", domain: "健康" },
    "迁移": { orig: "太阴在迁移，外出有利，暗中得贵人", modern: "外出运佳，有暗中贵人相助。", domain: "外出" },
    "交友": { orig: "太阴在交友，朋友温柔，女性朋友多", modern: "朋友中女性居多，关系温和。", domain: "人际" },
    "官禄": { orig: "太阴在官禄，宜田宅置产艺术文职", modern: "宜从事田宅置产、艺术、文职类工作。", domain: "事业" },
    "田宅": { orig: "太阴在田宅，田宅丰厚，家宅温馨", modern: "田宅运极佳，家宅温馨美满。", domain: "家宅" },
    "福德": { orig: "太阴在福德，内心细腻，感情丰富", modern: "内心细腻敏感，感情丰富，有艺术气质。", domain: "精神" },
    "父母": { orig: "太阴在父母，母亲强势，得母荫", modern: "母亲对家庭影响大，能得母亲荫庇。", domain: "长辈" },
  },
  "贪狼": {
    "命宫": { orig: "贪狼属水木，北斗，化桃花殺，主祸福，主人聪明多才", modern: "贪狼坐命者，才华横溢，社交能力强，桃花旺盛。", domain: "格局" },
    "兄弟": { orig: "贪狼在兄弟，主兄弟多才，桃花多", modern: "兄弟有才华，但感情生活复杂。", domain: "人际" },
    "夫妻": { orig: "贪狼在夫妻，感情丰富，桃花纠葛多，宜迟婚", modern: "感情丰富但桃花过多，婚姻宜迟不宜早。", domain: "婚姻" },
    "子女": { orig: "贪狼在子女，子女多才多艺，桃花旺", modern: "子女有才华，桃花运旺。", domain: "子女" },
    "财帛": { orig: "贪狼在财帛，靠交际得财，偏财运佳", modern: "靠人脉交际得财，偏财运好。", domain: "财运" },
    "疾厄": { orig: "贪狼在疾厄，肝胆泌尿需注意", modern: "需注意肝胆和泌尿系统健康。", domain: "健康" },
    "迁移": { orig: "贪狼在迁移，外出社交广，桃花多", modern: "外出社交广泛，桃花运旺。", domain: "外出" },
    "交友": { orig: "贪狼在交友，朋友广泛，人脉丰富", modern: "人脉极广，社交能力出众。", domain: "人际" },
    "官禄": { orig: "贪狼在官禄，宜艺术演艺外交业务", modern: "宜从事艺术、演艺、外交、业务类工作。", domain: "事业" },
    "田宅": { orig: "贪狼在田宅，家宅有桃花气，防纠纷", modern: "家宅有桃花之气，需防感情纠纷影响家庭。", domain: "家宅" },
    "福德": { orig: "贪狼在福德，内心多彩，欲望强", modern: "内心丰富多彩，欲望强烈，需修心。", domain: "精神" },
    "父母": { orig: "贪狼在父母，父母有才华，但感情复杂", modern: "父母有才华，但感情生活较复杂。", domain: "长辈" },
  },
  "巨门": {
    "命宫": { orig: "巨门属水，北斗，化暗，主是非，主人口才好", modern: "巨门坐命者，口才出众，善于分析研究，但易招是非。", domain: "格局" },
    "兄弟": { orig: "巨门在兄弟，主兄弟口舌多，缘分薄", modern: "与兄弟口舌争吵多，缘分较浅。", domain: "人际" },
    "夫妻": { orig: "巨门在夫妻，感情多口舌，宜迟婚", modern: "婚姻中口舌争吵多，宜迟婚并学会沟通。", domain: "婚姻" },
    "子女": { orig: "巨门在子女，子女口才好，但叛逆", modern: "子女口才好但性格叛逆，需耐心教育。", domain: "子女" },
    "财帛": { orig: "巨门在财帛，靠口才生财，财来暗昧", modern: "靠口才赚钱，但财源有暗昧之象。", domain: "财运" },
    "疾厄": { orig: "巨门在疾厄，口腔食道需注意，易有暗疾", modern: "需注意口腔和食道健康，易有难以察觉的疾病。", domain: "健康" },
    "迁移": { orig: "巨门在迁移，外出防口舌是非", modern: "外出需防口舌是非，谨言慎行。", domain: "外出" },
    "交友": { orig: "巨门在交友，朋友多口舌，深交难", modern: "朋友间口舌是非多，真正深交者少。", domain: "人际" },
    "官禄": { orig: "巨门在官禄，宜律师教师研究", modern: "宜从事律师、教师、研究等口才行业。", domain: "事业" },
    "田宅": { orig: "巨门在田宅，家宅多口舌，防邻里纠纷", modern: "家宅口舌多，需防邻里纠纷。", domain: "家宅" },
    "福德": { orig: "巨门在福德，多疑多虑，心神不安", modern: "内心多疑多虑，心神不安，需修心安神。", domain: "精神" },
    "父母": { orig: "巨门在父母，父母口舌多，关系紧张", modern: "与父母关系紧张，口舌争吵多。", domain: "长辈" },
  },
  "天相": {
    "命宫": { orig: "天相属水，南斗，化印，为官禄主，主人忠厚", modern: "天相坐命者，正直可靠，有辅佐之才，衣食丰足。", domain: "格局" },
    "兄弟": { orig: "天相在兄弟，主兄弟可靠，助力大", modern: "兄弟可靠，能给予有力支持。", domain: "人际" },
    "夫妻": { orig: "天相在夫妻，配偶端正，婚姻稳定", modern: "配偶品行端正，婚姻稳定和谐。", domain: "婚姻" },
    "子女": { orig: "天相在子女，子女端正有礼貌", modern: "子女品行端正，有礼貌教养。", domain: "子女" },
    "财帛": { orig: "天相在财帛，衣食不缺，财运平稳", modern: "财运平稳，衣食无忧，量入为出。", domain: "财运" },
    "疾厄": { orig: "天相在疾厄，皮肤需注意", modern: "需注意皮肤健康，防皮肤病。", domain: "健康" },
    "迁移": { orig: "天相在迁移，外出有贵人，宜辅佐职", modern: "外出有贵人，宜从事辅佐类工作。", domain: "外出" },
    "交友": { orig: "天相在交友，朋友可靠，关系稳定", modern: "朋友可靠，人际关系稳定。", domain: "人际" },
    "官禄": { orig: "天相在官禄，宜行政副手秘书公务员", modern: "宜从事行政、副职、秘书、公务员等工作。", domain: "事业" },
    "田宅": { orig: "天相在田宅，家宅稳定，衣食丰足", modern: "家宅稳定，生活环境舒适。", domain: "家宅" },
    "福德": { orig: "天相在福德，内心正直，精神安稳", modern: "内心正直安稳，精神满足。", domain: "精神" },
    "父母": { orig: "天相在父母，父母正直，得荫庇", modern: "父母品行端正，能得荫庇。", domain: "长辈" },
  },
  "天梁": {
    "命宫": { orig: "天梁属土，南斗，化荫，主寿星，主人正直", modern: "天梁坐命者，正直有威望，逢凶化吉，有荫庇之力。", domain: "格局" },
    "兄弟": { orig: "天梁在兄弟，主兄弟有德，助力大", modern: "兄弟有德有才，能给予帮助。", domain: "人际" },
    "夫妻": { orig: "天梁在夫妻，配偶有德，婚姻稳定", modern: "配偶品德好，婚姻稳定有保障。", domain: "婚姻" },
    "子女": { orig: "天梁在子女，子女有德行", modern: "子女有德行，品性端正。", domain: "子女" },
    "财帛": { orig: "天梁在财帛，不愁衣食，但非大富", modern: "财运平稳，不愁衣食，但非大富之命。", domain: "财运" },
    "疾厄": { orig: "天梁在疾厄，逢凶化吉，但防脾胃", modern: "健康有逢凶化吉之力，但需注意脾胃。", domain: "健康" },
    "迁移": { orig: "天梁在迁移，外出有贵人化解", modern: "外出运佳，遇难有贵人化解。", domain: "外出" },
    "交友": { orig: "天梁在交友，朋友有德，关系正直", modern: "朋友品性正直，关系良好。", domain: "人际" },
    "官禄": { orig: "天梁在官禄，宜法律医学教育宗教", modern: "宜从事法律、医学、教育、宗教类工作。", domain: "事业" },
    "田宅": { orig: "天梁在田宅，家宅有荫庇，祖产丰厚", modern: "家宅有荫庇之力，祖产丰厚。", domain: "家宅" },
    "福德": { orig: "天梁在福德，福报深厚，逢凶化吉", modern: "福报深厚，精神有庇护，逢凶化吉。", domain: "精神" },
    "父母": { orig: "天梁在父母，父母有德，得荫庇", modern: "父母有德行，能得长辈荫庇。", domain: "长辈" },
  },
  "七杀": {
    "命宫": { orig: "七杀属火金，南斗，将星，遇帝为权，主人刚强果断", modern: "七杀坐命者，刚毅果断，有开创精神，宜武职发展。", domain: "格局" },
    "兄弟": { orig: "七杀在兄弟，主兄弟刚强，缘薄", modern: "兄弟性格刚强，但缘分较浅。", domain: "人际" },
    "夫妻": { orig: "七杀在夫妻，配偶刚强，宜迟婚", modern: "配偶个性强势，婚姻宜迟，需互相包容。", domain: "婚姻" },
    "子女": { orig: "七杀在子女，子女刚毅有冲劲", modern: "子女性格刚毅，有冲劲和开创力。", domain: "子女" },
    "财帛": { orig: "七杀在财帛，靠冲劲赚钱，有偏财运", modern: "靠冲劲和魄力赚钱，有偏财运。", domain: "财运" },
    "疾厄": { orig: "七杀在疾厄，防外伤手术", modern: "需防外伤和手术，注意安全。", domain: "健康" },
    "迁移": { orig: "七杀在迁移，外出有冲劲，但防意外", modern: "外出有冲劲，但需防意外伤害。", domain: "外出" },
    "交友": { orig: "七杀在交友，朋友少但精，重义气", modern: "朋友不多但重义气，关系深厚。", domain: "人际" },
    "官禄": { orig: "七杀在官禄，宜军警创业武职", modern: "宜从事军警、创业、武职类工作。", domain: "事业" },
    "田宅": { orig: "七杀在田宅，家宅有冲劲，防冲突", modern: "家宅有冲劲，但需防家庭冲突。", domain: "家宅" },
    "福德": { orig: "七杀在福德，内心刚烈，精神紧张", modern: "内心刚烈，精神较紧张，需学会放松。", domain: "精神" },
    "父母": { orig: "七杀在父母，父母严格，关系紧张", modern: "父母管教严格，亲子关系较紧张。", domain: "长辈" },
  },
  "破军": {
    "命宫": { orig: "破军属水，北斗，化耗，司夫妻、子女、奴仆，主人变动开创", modern: "破军坐命者，有破旧立新之能，在变动中求发展。", domain: "格局" },
    "兄弟": { orig: "破军在兄弟，主兄弟变动多，缘分薄", modern: "兄弟生活动荡，缘分较浅。", domain: "人际" },
    "夫妻": { orig: "破军在夫妻，感情多变，宜迟婚", modern: "感情多变不稳定，婚姻宜迟不宜早。", domain: "婚姻" },
    "子女": { orig: "破军在子女，子女叛逆有开创力", modern: "子女性格叛逆但有开创力，需耐心引导。", domain: "子女" },
    "财帛": { orig: "破军在财帛，财运波动，破后得财", modern: "财运波动大，先破后得，有偏财运。", domain: "财运" },
    "疾厄": { orig: "破军在疾厄，防外伤手术，体质较弱", modern: "需防外伤手术，体质偏弱，注意保养。", domain: "健康" },
    "迁移": { orig: "破军在迁移，外出变动多，防意外", modern: "外出变动多，需防意外和风险。", domain: "外出" },
    "交友": { orig: "破军在交友，朋友变动多，深交难", modern: "朋友关系多变，真正深交者少。", domain: "人际" },
    "官禄": { orig: "破军在官禄，宜创业改革新兴行业", modern: "宜从事创业、改革、新兴行业。", domain: "事业" },
    "田宅": { orig: "破军在田宅，家宅变动多，防破财", modern: "家宅变动频繁，需防因宅破财。", domain: "家宅" },
    "福德": { orig: "破军在福德，内心不安，多变焦虑", modern: "内心不安定，情绪多变，需修心。", domain: "精神" },
    "父母": { orig: "破军在父母，父母变动多，缘薄", modern: "父母生活动荡，亲子缘分较浅。", domain: "长辈" },
  },
};

/** 辅星在十二宫的断语 */
const AUX_STAR_DATA: Record<string, Record<string, { orig: string; modern: string }>> = {
  "文昌": {
    "命宫": { orig: "文昌主科甲，聪明好学，文才出众", modern: "文昌坐命者，聪明好学，文采出众，宜学术文艺。" },
    "兄弟": { orig: "文昌在兄弟，主兄弟有文才", modern: "兄弟有文化修养，才华出众。" },
    "夫妻": { orig: "文昌在夫妻，主配偶有才学", modern: "配偶有文化修养，才华横溢。" },
    "子女": { orig: "文昌在子女，主子女聪慧好学", modern: "子女聪明好学，学业有成。" },
    "财帛": { orig: "文昌在财帛，主以文生财", modern: "靠文化学识赚钱，如写作教育等。" },
    "疾厄": { orig: "文昌在疾厄，主防神经衰弱", modern: "用脑过度，需防神经衰弱和失眠。" },
    "迁移": { orig: "文昌在迁移，主外出利学", modern: "外出利于学习进修，考试运佳。" },
    "交友": { orig: "文昌在交友，主朋友有文才", modern: "朋友中有文化修养者多。" },
    "官禄": { orig: "文昌在官禄，宜文化教育学术", modern: "宜从事文化、教育、学术类事业。" },
    "田宅": { orig: "文昌在田宅，主家宅有文气", modern: "家宅有文化气息，宜书房。" },
    "福德": { orig: "文昌在福德，主内心文雅", modern: "内心文雅，有文化追求。" },
    "父母": { orig: "文昌在父母，主父母有文化", modern: "父母有文化修养，重视教育。" },
  },
  "文曲": {
    "命宫": { orig: "文曲主才艺，桃花旺，艺术出众", modern: "文曲坐命者，才艺出众，有艺术天赋，桃花旺。" },
    "兄弟": { orig: "文曲在兄弟，主兄弟有艺术才", modern: "兄弟有艺术才华。" },
    "夫妻": { orig: "文曲在夫妻，主配偶有才艺，桃花多", modern: "配偶有才艺，但桃花运旺需注意。" },
    "子女": { orig: "文曲在子女，主子女有艺术天分", modern: "子女有艺术天赋，宜培养。" },
    "财帛": { orig: "文曲在财帛，主靠才艺生财", modern: "靠艺术才华赚钱。" },
    "疾厄": { orig: "文曲在疾厄，主防泌尿系统", modern: "需注意泌尿系统健康。" },
    "迁移": { orig: "文曲在迁移，主外出利艺术", modern: "外出利于艺术发展。" },
    "交友": { orig: "文曲在交友，主朋友有才艺", modern: "朋友中有艺术才华者多。" },
    "官禄": { orig: "文曲在官禄，宜艺术演艺", modern: "宜从事艺术、演艺类事业。" },
    "田宅": { orig: "文曲在田宅，主家宅有艺术气", modern: "家宅有艺术氛围。" },
    "福德": { orig: "文曲在福德，主内心多彩", modern: "内心丰富多彩，有艺术追求。" },
    "父母": { orig: "文曲在父母，主父母有才艺", modern: "父母有艺术才华。" },
  },
  "左辅": {
    "命宫": { orig: "左辅主辅佐，忠厚可靠，人缘佳", modern: "左辅坐命者，有辅佐才能，人缘好，善合作。" },
    "兄弟": { orig: "左辅在兄弟，主兄弟助力大", modern: "兄弟能给予有力帮助。" },
    "夫妻": { orig: "左辅在夫妻，主配偶贤助", modern: "配偶贤惠能干，是得力助手。" },
    "子女": { orig: "左辅在子女，子女乖巧助力", modern: "子女乖巧，能给予帮助。" },
    "财帛": { orig: "左辅在财帛，财运有贵人助", modern: "财运有贵人相助，合作生财。" },
    "疾厄": { orig: "左辅在疾厄，体质较好", modern: "体质较好，有康复之力。" },
    "迁移": { orig: "左辅在迁移，外出有贵人助", modern: "外出有贵人相助，发展顺利。" },
    "交友": { orig: "左辅在交友，朋友助力大", modern: "朋友能给予有力支持。" },
    "官禄": { orig: "左辅在官禄，事业有贵人助", modern: "事业有贵人提携，发展顺利。" },
    "田宅": { orig: "左辅在田宅，家宅和谐有助", modern: "家宅和谐，家人互相支持。" },
    "福德": { orig: "左辅在福德，内心安稳有助力", modern: "内心安稳，有精神支持。" },
    "父母": { orig: "左辅在父母，父母有助力", modern: "父母能给予有力帮助。" },
  },
  "右弼": {
    "命宫": { orig: "右弼主辅佐，女命尤佳，温柔贤惠", modern: "右弼坐命者，有辅佐才能，女命更佳。" },
    "兄弟": { orig: "右弼在兄弟，主姐妹助力大", modern: "姐妹能给予有力帮助。" },
    "夫妻": { orig: "右弼在夫妻，配偶贤惠，但防第三者", modern: "配偶贤惠，但右弼有桃花之嫌，需防第三者。" },
    "子女": { orig: "右弼在子女，子女乖巧", modern: "子女乖巧懂事。" },
    "财帛": { orig: "右弼在财帛，财运有贵人", modern: "财运有贵人相助。" },
    "疾厄": { orig: "右弼在疾厄，体质较好", modern: "体质较好，有康复力。" },
    "迁移": { orig: "右弼在迁移，外出有贵人", modern: "外出有贵人相助。" },
    "交友": { orig: "右弼在交友，朋友助力大", modern: "朋友支持力强。" },
    "官禄": { orig: "右弼在官禄，事业有助力", modern: "事业有得力助手。" },
    "田宅": { orig: "右弼在田宅，家宅和谐", modern: "家宅和谐稳定。" },
    "福德": { orig: "右弼在福德，内心安稳", modern: "内心安稳满足。" },
    "父母": { orig: "右弼在父母，母亲助力大", modern: "母亲对家庭帮助大。" },
  },
  "天魁": {
    "命宫": { orig: "天魁主贵人，男性贵人为甚", modern: "天魁坐命者，贵人运极佳，男性贵人尤多。" },
    "兄弟": { orig: "天魁在兄弟，主兄弟有贵气", modern: "兄弟有贵气，能带来好运。" },
    "夫妻": { orig: "天魁在夫妻，配偶有贵气", modern: "配偶有贵气，能带来好运。" },
    "子女": { orig: "天魁在子女，子女有贵气", modern: "子女有贵气，将来有出息。" },
    "财帛": { orig: "天魁在财帛，财运有贵人助", modern: "财运有贵人相助，得财顺利。" },
    "疾厄": { orig: "天魁在疾厄，逢凶化吉", modern: "健康有逢凶化吉之力。" },
    "迁移": { orig: "天魁在迁移，外出有贵人", modern: "外出贵人运极佳。" },
    "交友": { orig: "天魁在交友，朋友中有贵人", modern: "朋友中有贵人。" },
    "官禄": { orig: "天魁在官禄，事业有贵人提携", modern: "事业有贵人提携，发展顺利。" },
    "田宅": { orig: "天魁在田宅，家宅有贵气", modern: "家宅有贵气。" },
    "福德": { orig: "天魁在福德，内心有贵人感", modern: "内心有安全感，贵人气场强。" },
    "父母": { orig: "天魁在父母，父亲助力大", modern: "父亲对人生助力大。" },
  },
  "天钺": {
    "命宫": { orig: "天钺主贵人，女性贵人为甚", modern: "天钺坐命者，贵人运佳，女性贵人尤多。" },
    "兄弟": { orig: "天钺在兄弟，主姐妹有贵气", modern: "姐妹有贵气，能带来好运。" },
    "夫妻": { orig: "天钺在夫妻，配偶有贵气", modern: "配偶有贵气。" },
    "子女": { orig: "天钺在子女，子女有贵气", modern: "子女有贵气。" },
    "财帛": { orig: "天钺在财帛，财运有女性贵人助", modern: "财运有女性贵人相助。" },
    "疾厄": { orig: "天钺在疾厄，逢凶化吉", modern: "健康有逢凶化吉之力。" },
    "迁移": { orig: "天钺在迁移，外出有女性贵人", modern: "外出有女性贵人相助。" },
    "交友": { orig: "天钺在交友，女性朋友是贵人", modern: "女性朋友中有贵人。" },
    "官禄": { orig: "天钺在官禄，事业有女性贵人", modern: "事业有女性贵人提携。" },
    "田宅": { orig: "天钺在田宅，家宅有贵气", modern: "家宅有贵气。" },
    "福德": { orig: "天钺在福德，内心安稳有贵气", modern: "内心安稳，有贵人气场。" },
    "父母": { orig: "天钺在父母，母亲助力大", modern: "母亲对人生助力大。" },
  },
};

/** 煞星在十二宫的断语 */
const SHA_STAR_DATA: Record<string, Record<string, { orig: string; modern: string }>> = {
  "擎羊": {
    "命宫": { orig: "擎羊主刑杀，刚烈冲动，易有刑伤", modern: "擎羊坐命者，性格刚烈冲动，易有外伤官非。" },
    "兄弟": { orig: "擎羊在兄弟，主兄弟有刑伤", modern: "兄弟间有刑伤冲突。" },
    "夫妻": { orig: "擎羊在夫妻，主婚姻有刑伤克害", modern: "婚姻有刑伤克害之象，需防争吵。" },
    "子女": { orig: "擎羊在子女，子女叛逆冲动", modern: "子女性格叛逆冲动。" },
    "财帛": { orig: "擎羊在财帛，财运有破损", modern: "财运有破损之象，防破财。" },
    "疾厄": { orig: "擎羊在疾厄，易有外伤手术", modern: "易有外伤手术，注意安全。" },
    "迁移": { orig: "擎羊在迁移，外出防意外", modern: "外出需防意外伤害。" },
    "交友": { orig: "擎羊在交友，朋友有冲突", modern: "朋友间有冲突争执。" },
    "官禄": { orig: "擎羊在官禄，事业有阳碍冲动", modern: "事业有阻碍，需防冲动决策。" },
    "田宅": { orig: "擎羊在田宅，家宅有冲突", modern: "家宅有冲突不安。" },
    "福德": { orig: "擎羊在福德，内心焦躁不安", modern: "内心焦躁不安，精神紧张。" },
    "父母": { orig: "擎羊在父母，父母有刑伤", modern: "与父母关系紧张，有刑伤之象。" },
  },
  "陀罗": {
    "命宫": { orig: "陀罗主暗耗，拖泥带水，事多波折", modern: "陀罗坐命者，做事拖泥带水，事情多波折延迟。" },
    "兄弟": { orig: "陀罗在兄弟，主兄弟关系拖拉", modern: "兄弟关系拖拉，事情难决。" },
    "夫妻": { orig: "陀罗在夫妻，婚姻拖拉波折", modern: "婚姻拖拉波折，难以下定决心。" },
    "子女": { orig: "陀罗在子女，子女固执拖拉", modern: "子女性格固执拖拉。" },
    "财帛": { orig: "陀罗在财帛，财运拖拉不顺", modern: "财运拖拉不顺，得财延迟。" },
    "疾厄": { orig: "陀罗在疾厄，疾病缠身难愈", modern: "疾病缠身难愈，慢性病需注意。" },
    "迁移": { orig: "陀罗在迁移，外出多波折", modern: "外出多波折延迟。" },
    "交友": { orig: "陀罗在交友，朋友关系拖拉", modern: "朋友关系拖拉不清。" },
    "官禄": { orig: "陀罗在官禄，事业多波折延迟", modern: "事业多波折延迟，难有突破。" },
    "田宅": { orig: "陀罗在田宅，家宅有拖泥带水之事", modern: "家宅有拖拉不清之事。" },
    "福德": { orig: "陀罗在福德，内心纠结不安", modern: "内心纠结不安，难以释怀。" },
    "父母": { orig: "陀罗在父母，父母关系拖拉", modern: "与父母关系拖拉复杂。" },
  },
  "火星": {
    "命宫": { orig: "火星主暴烈，性急暴躁，易有火灾", modern: "火星坐命者，性急暴躁，易有火灾烫伤。" },
    "兄弟": { orig: "火星在兄弟，主兄弟性急", modern: "兄弟性格急躁。" },
    "夫妻": { orig: "火星在夫妻，婚姻急躁冲突", modern: "婚姻中急躁冲突多。" },
    "子女": { orig: "火星在子女，子女性急暴躁", modern: "子女性格急躁。" },
    "财帛": { orig: "火星在财帛，财运急起急落", modern: "财运急起急落，波动大。" },
    "疾厄": { orig: "火星在疾厄，防火灾烫伤炎症", modern: "需防火灾烫伤和炎症。" },
    "迁移": { orig: "火星在迁移，外出防灾", modern: "外出需防火灾意外。" },
    "交友": { orig: "火星在交友，朋友性急冲突", modern: "朋友间性急易冲突。" },
    "官禄": { orig: "火星在官禄，事业急躁多变", modern: "事业急躁多变，需防冲动。" },
    "田宅": { orig: "火星在田宅，家宅防火", modern: "家宅需防火灾。" },
    "福德": { orig: "火星在福德，内心急躁焦虎", modern: "内心急躁焦虑。" },
    "父母": { orig: "火星在父母，父母性急", modern: "父母性格急躁。" },
  },
  "铃星": {
    "命宫": { orig: "铃星主暗火，内心阴暗，易有阴谋", modern: "铃星坐命者，内心阴暗多疑，易遭阴谋暗算。" },
    "兄弟": { orig: "铃星在兄弟，主兄弟有暗斗", modern: "兄弟间有暗斗阴谋。" },
    "夫妻": { orig: "铃星在夫妻，婚姻有暗流", modern: "婚姻中有暗流涌动，需防暗箱操作。" },
    "子女": { orig: "铃星在子女，子女内心复杂", modern: "子女内心复杂，不善表达。" },
    "财帛": { orig: "铃星在财帛，财运有暗损", modern: "财运有暗损，防被骗。" },
    "疾厄": { orig: "铃星在疾厄，暗疾缠身", modern: "易有难以察觉的暗疾。" },
    "迁移": { orig: "铃星在迁移，外出防暗算", modern: "外出需防暗算阴谋。" },
    "交友": { orig: "铃星在交友，朋友有暗损", modern: "朋友中有暗损者。" },
    "官禄": { orig: "铃星在官禄，事业有阴谋", modern: "事业中需防阴谋暗算。" },
    "田宅": { orig: "铃星在田宅，家宅有暗患", modern: "家宅有暗患，需注意隐患。" },
    "福德": { orig: "铃星在福德，内心阴暗多疑", modern: "内心阴暗多疑，精神压力大。" },
    "父母": { orig: "铃星在父母，父母有暗患", modern: "父母有暗患隐忧。" },
  },
  "地空": {
    "命宫": { orig: "地空主虚空，空虚不实，巧思创新佳", modern: "地空坐命者，思维巧思创新佳，但做事空虚不实。" },
    "兄弟": { orig: "地空在兄弟，主兄弟缘分薄", modern: "兄弟缘分薄，关系淡。" },
    "夫妻": { orig: "地空在夫妻，婚姻空虚不实", modern: "婚姻空虚不实，缺乏安全感。" },
    "子女": { orig: "地空在子女，子女缘薄", modern: "子女缘分较薄。" },
    "财帛": { orig: "地空在财帛，财运虚空，财来财去", modern: "财运虚空，财来财去难积聚。" },
    "疾厄": { orig: "地空在疾厄，体质虚弱", modern: "体质虚弱，精神不振。" },
    "迁移": { orig: "地空在迁移，外出虚空不实", modern: "外出发展虚空不实。" },
    "交友": { orig: "地空在交友，朋友缘薄", modern: "朋友缘分薄，深交难。" },
    "官禄": { orig: "地空在官禄，事业虚空难成", modern: "事业虚空难成，需防泡沫。" },
    "田宅": { orig: "地空在田宅，家宅空虚", modern: "家宅空虚不实。" },
    "福德": { orig: "地空在福德，精神空虚", modern: "精神空虚，需修心养性。" },
    "父母": { orig: "地空在父母，父母缘薄", modern: "与父母缘分较薄。" },
  },
  "地劫": {
    "命宫": { orig: "地劫主劫耗，劫财劫福，易有意外损失", modern: "地劫坐命者，易有意外损失，需防破财。" },
    "兄弟": { orig: "地劫在兄弟，主兄弟有劫损", modern: "兄弟间有劫损之象。" },
    "夫妻": { orig: "地劫在夫妻，婚姻有劫难", modern: "婚姻有劫难波折。" },
    "子女": { orig: "地劫在子女，子女有劫损", modern: "子女有劫损之象。" },
    "财帛": { orig: "地劫在财帛，财运有劫损，大破之象", modern: "财运有劫损，大破之象，需极度谨慎。" },
    "疾厄": { orig: "地劫在疾厄，防意外伤灾", modern: "需防意外伤害和灾难。" },
    "迁移": { orig: "地劫在迁移，外出防灾劫", modern: "外出需防意外灾劫。" },
    "交友": { orig: "地劫在交友，朋友有劫损", modern: "朋友中有劫损者。" },
    "官禄": { orig: "地劫在官禄，事业有劫难", modern: "事业有劫难波折。" },
    "田宅": { orig: "地劫在田宅，家宅有劫损", modern: "家宅有劫损之象，防破财。" },
    "福德": { orig: "地劫在福德，精神有劫损", modern: "精神有劫损，内心不安。" },
    "父母": { orig: "地劫在父母，父母有劫损", modern: "父母有劫损之象。" },
  },
};

// ============================================================================
// 辅星/煞星按宫位独立断语库（含事业/财运/婚姻/健康维度）
// ============================================================================

export interface AuxShaPalaceReading {
  star: string;
  palace: string;
  general: string;
  career: string;
  wealth: string;
  marriage: string;
  health: string;
}

export const AUX_SHA_PALACE_READINGS: AuxShaPalaceReading[] = [
  // ---- 文昌 × 12宫 ----
  { star: "文昌", palace: "命宫", general: "文昌坐命，聪明好学，文才出众，气质儒雅，宜学术文艺方向发展", career: "宜从事教育、文化、出版、媒体等文职工作，考试运佳，学术有成", wealth: "以文生财，靠学识写作赚钱，财运平稳，不宜投机", marriage: "配偶有文化修养，婚姻以知性交流为基础，感情细腻", health: "用脑过度需防神经衰弱、失眠，注意视力保护" },
  { star: "文昌", palace: "兄弟", general: "兄弟宫文昌，兄弟姐妹有文才，关系以文化交流为纽带", career: "兄弟中有人从事文教行业，可互相提携助力", wealth: "兄弟间因文化合作得财，但不宜合伙经商", marriage: "兄弟对婚姻有文化层面的影响，配偶与兄弟关系文雅", health: "兄弟健康状况良好，但需注意用脑过度" },
  { star: "文昌", palace: "夫妻", general: "夫妻宫文昌，配偶才华横溢，有书卷气，婚姻有文化品位", career: "配偶助力事业，尤其在文教、策划方面有益", wealth: "婚后财运因配偶才华而提升，以文生财", marriage: "配偶有学识，夫妻以文会友，感情细腻但需防过于理想化", health: "配偶健康良好，注意神经紧张和失眠" },
  { star: "文昌", palace: "子女", general: "子女宫文昌，子女聪慧好学，学业有成，文才出众", career: "子女将来宜走学术文教路线，有发展潜力", wealth: "子女将来以文生财，教育投资回报好", marriage: "子女对婚姻有正面影响，文雅有礼", health: "子女健康良好，注意保护视力和神经" },
  { star: "文昌", palace: "财帛", general: "财帛宫文昌，以文生财，靠知识学识赚钱", career: "宜文化教育、写作出版、媒体传播等行业", wealth: "财运平稳，以正当文职得财，不宜投机冒险", marriage: "财运对婚姻有文雅影响，夫妻以文化共鸣", health: "财运平稳不影响健康，注意用脑过度" },
  { star: "文昌", palace: "疾厄", general: "疾厄宫文昌，体质偏文弱，用脑过度", career: "健康对事业有影响，需注意劳逸结合", wealth: "健康支出主要在神经系统和视力方面", marriage: "健康对婚姻影响不大，但精神状态影响感情", health: "易神经衰弱、失眠多梦，注意视力和肝胆" },
  { star: "文昌", palace: "迁移", general: "迁移宫文昌，外出利学业，考试运佳，在外有文名", career: "外出发展利文教事业，进修学习有好成果", wealth: "外地以文生财，文化差异带来财运", marriage: "异地姻缘多文化因素，外出遇文雅之人", health: "外出注意水土不服和神经紧张" },
  { star: "文昌", palace: "交友", general: "交友宫文昌，朋友中多文人学者，以文会友", career: "朋友助力事业，尤其文化学术领域有人脉", wealth: "因人脉得文财，合作文化项目有利", marriage: "朋友对婚姻有文化影响，社交圈文雅", health: "社交活动不影响健康，但注意应酬过度" },
  { star: "文昌", palace: "官禄", general: "官禄宫文昌，事业宜文教、学术、出版、媒体方向", career: "事业发展顺利，考试升职有利，宜文化管理岗", wealth: "事业带来稳定收入，以文名得财", marriage: "事业对婚姻有正面影响，配偶支持文化事业", health: "工作压力主要来自脑力劳动，注意劳逸结合" },
  { star: "文昌", palace: "田宅", general: "田宅宫文昌，家宅有文化气息，宜书房布局", career: "家宅环境利于学习研究，可在家从事文职", wealth: "不动产有文化价值，房产因文气增值", marriage: "家庭氛围文雅和谐，利于婚姻经营", health: "居住环境清净利于健康，注意室内通风" },
  { star: "文昌", palace: "福德", general: "福德宫文昌，内心文雅，有文化追求，精神世界丰富", career: "内心对事业有文化追求，宜从事有意义的工作", wealth: "心态好财运自然来，不贪不躁", marriage: "内心对婚姻有理想化倾向，需务实", health: "精神状态良好，但多思多虑需注意" },
  { star: "文昌", palace: "父母", general: "父母宫文昌，父母有文化修养，重视教育", career: "父母助力文教事业，家庭有文化底蕴", wealth: "父母有文财，可继承文化资产", marriage: "父母对婚姻有文雅影响，家教好", health: "父母健康状况良好，注意神经系统" },

  // ---- 文曲 × 12宫 ----
  { star: "文曲", palace: "命宫", general: "文曲坐命，才艺出众，有艺术天赋，桃花旺，感性细腻", career: "宜从事艺术、演艺、音乐、设计等创意行业", wealth: "靠才艺赚钱，偏财运佳，但需防桃花耗财", marriage: "桃花运旺，感情丰富，需防多情而伤，宜专一", health: "注意泌尿系统和肾脏，情绪波动影响健康" },
  { star: "文曲", palace: "兄弟", general: "兄弟宫文曲，兄弟姐妹有艺术才华，关系有桃花色彩", career: "兄弟中有人从事艺术行业，可互相启发", wealth: "兄弟间因艺术合作得财，桃花耗财需注意", marriage: "兄弟对婚姻有桃花影响，需防三角关系", health: "兄弟健康需注意泌尿系统" },
  { star: "文曲", palace: "夫妻", general: "夫妻宫文曲，配偶有才艺，婚姻有桃花色彩，感情丰富", career: "配偶在艺术方面有才华，可互相启发创意", wealth: "婚后因配偶才艺得财，但桃花耗财需防", marriage: "配偶有才艺魅力，但桃花旺需防外遇，宜互相信任", health: "配偶健康需注意泌尿系统和情绪" },
  { star: "文曲", palace: "子女", general: "子女宫文曲，子女有艺术天分，桃花旺，感性多才", career: "子女将来宜走艺术路线，有发展潜力", wealth: "子女将来以才艺得财，艺术教育投资好", marriage: "子女桃花旺，对婚姻有感性影响", health: "子女健康需注意泌尿和情绪管理" },
  { star: "文曲", palace: "财帛", general: "财帛宫文曲，靠才艺赚钱，偏财运佳，有暗财", career: "宜艺术、演艺、音乐等创意行业生财", wealth: "财运以才艺为主，偏财可得，但需防桃花耗财", marriage: "财运对婚姻有桃花影响，因财得情", health: "财运不影响健康，但情绪波动需注意" },
  { star: "文曲", palace: "疾厄", general: "疾厄宫文曲，需注意泌尿系统和肾脏健康", career: "健康问题对事业有影响，需调理身体", wealth: "健康支出主要在泌尿系统方面", marriage: "健康问题对婚姻有一定影响", health: "泌尿系统、肾脏需保养，情绪波动大" },
  { star: "文曲", palace: "迁移", general: "迁移宫文曲，外出利艺术发展，在外桃花旺", career: "外出从事艺术事业有利，在外得名", wealth: "外地以才艺得财，桃花带财", marriage: "异地桃花旺，外出遇艺术缘分", health: "外出注意泌尿系统和情绪管理" },
  { star: "文曲", palace: "交友", general: "交友宫文曲，朋友中多艺术人才，桃花人脉广", career: "朋友中有人助力艺术事业发展", wealth: "因人脉得艺财，合作创意项目有利", marriage: "朋友中有桃花对象，需防社交影响婚姻", health: "社交活动需注意情绪和泌尿" },
  { star: "文曲", palace: "官禄", general: "官禄宫文曲，事业宜艺术、演艺、音乐、设计方向", career: "事业在艺术领域有成就，以才艺立足", wealth: "事业带来艺财，名声变现能力强", marriage: "事业桃花旺，需防影响婚姻稳定", health: "工作压力影响情绪，需注意心理健康" },
  { star: "文曲", palace: "田宅", general: "田宅宫文曲，家宅有艺术氛围，桃花入宅", career: "家宅环境利于艺术创作", wealth: "不动产有艺术价值，房产因艺术增值", marriage: "家庭有桃花色彩，需注意婚姻稳定", health: "居住环境有艺术气息，但需注意湿气" },
  { star: "文曲", palace: "福德", general: "福德宫文曲，内心多彩，有艺术追求，桃花心重", career: "内心对艺术事业有强烈追求", wealth: "心态好财运自然来，艺术带来收入", marriage: "内心对婚姻有浪漫期待，需务实", health: "精神状态丰富但情绪波动大" },
  { star: "文曲", palace: "父母", general: "父母宫文曲，父母有艺术才华，桃花气质", career: "父母在艺术方面有才华，可传承", wealth: "父母有艺财，可继承艺术资产", marriage: "父母对婚姻有艺术影响，家庭有文艺氛围", health: "父母健康需注意泌尿系统" },

  // ---- 左辅 × 12宫 ----
  { star: "左辅", palace: "命宫", general: "左辅坐命，有辅佐之才，人缘佳，善于合作，忠厚可靠", career: "宜从事管理、行政、副手等辅佐性工作，团队合作有利", wealth: "财运有贵人相助，合作生财，稳定增长", marriage: "配偶贤惠能干，是得力助手，婚姻稳定和谐", health: "体质较好，有康复之力，注意脾胃保养" },
  { star: "左辅", palace: "兄弟", general: "兄弟宫左辅，兄弟姐妹助力大，关系融洽", career: "兄弟能给予有力帮助，合作事业有利", wealth: "兄弟助力财运，合作得财", marriage: "兄弟对婚姻有正面影响，互相支持", health: "兄弟健康状况良好" },
  { star: "左辅", palace: "夫妻", general: "夫妻宫左辅，配偶贤惠能干，婚姻有助力", career: "配偶助力事业发展，是得力合作伙伴", wealth: "婚后财运因配偶而提升，合作生财", marriage: "配偶贤惠体贴，婚姻稳定和谐，但需防第三者", health: "配偶健康良好，注意脾胃" },
  { star: "左辅", palace: "子女", general: "子女宫左辅，子女乖巧听话，能给予帮助", career: "子女将来对事业有助力", wealth: "子女将来财运不错，能守成", marriage: "子女对婚姻有正面影响", health: "子女健康良好" },
  { star: "左辅", palace: "财帛", general: "财帛宫左辅，财运有贵人相助，合作生财", career: "宜合作经营、团队管理等行业", wealth: "财运稳定，有贵人助财，合作得利", marriage: "财运对婚姻有稳定影响", health: "财运不影响健康" },
  { star: "左辅", palace: "疾厄", general: "疾厄宫左辅，体质较好，有康复之力", career: "健康对事业影响不大，恢复力强", wealth: "健康支出不大，有康复之运", marriage: "健康对婚姻影响小", health: "体质较好，注意脾胃保养" },
  { star: "左辅", palace: "迁移", general: "迁移宫左辅，外出有贵人相助，发展顺利", career: "外出事业有贵人提携，合作有利", wealth: "外地财运有贵人助，合作得财", marriage: "外出遇贵人姻缘，异地婚姻有利", health: "外出健康良好" },
  { star: "左辅", palace: "交友", general: "交友宫左辅，朋友助力大，人际关系和谐", career: "朋友能给予有力支持，团队合作顺利", wealth: "因人脉得财，合作生财", marriage: "朋友对婚姻有正面影响", health: "社交不影响健康" },
  { star: "左辅", palace: "官禄", general: "官禄宫左辅，事业有贵人提携，团队合作有利", career: "事业发展顺利，有贵人助力，宜副职管理", wealth: "事业带来稳定收入，合作得财", marriage: "事业对婚姻有助力，配偶支持", health: "工作压力不大，健康良好" },
  { star: "左辅", palace: "田宅", general: "田宅宫左辅，家宅和谐，家人互相支持", career: "家宅环境利于事业发展", wealth: "不动产运佳，家宅有助力", marriage: "家庭氛围和谐，利于婚姻经营", health: "居住环境良好" },
  { star: "左辅", palace: "福德", general: "福德宫左辅，内心安稳，有精神支持，福报深厚", career: "内心对事业有信心和动力", wealth: "心态好财运自然来", marriage: "内心对婚姻有安全感", health: "精神状态良好" },
  { star: "左辅", palace: "父母", general: "父母宫左辅，父母能给予有力帮助，关系融洽", career: "父母助力事业发展", wealth: "父母有财力支持", marriage: "父母对婚姻有正面影响", health: "父母健康状况良好" },

  // ---- 右弼 × 12宫 ----
  { star: "右弼", palace: "命宫", general: "右弼坐命，有辅佐之才，女命尤佳，温柔贤惠，人缘好", career: "宜从事辅佐、协调、人事等工作，女命更顺遂", wealth: "财运有贵人相助，女命财运尤佳", marriage: "配偶贤惠，但右弼有桃花之嫌，需防第三者介入", health: "体质较好，女命尤佳，注意保养" },
  { star: "右弼", palace: "兄弟", general: "兄弟宫右弼，姐妹助力大，关系融洽", career: "姐妹能给予有力帮助", wealth: "姐妹助力财运", marriage: "姐妹对婚姻有影响，需防桃花", health: "姐妹健康良好" },
  { star: "右弼", palace: "夫妻", general: "夫妻宫右弼，配偶贤惠，但需防第三者介入", career: "配偶助力事业，女命尤佳", wealth: "婚后财运因配偶提升", marriage: "配偶贤惠体贴，但桃花旺需防第三者，宜互相信任", health: "配偶健康良好" },
  { star: "右弼", palace: "子女", general: "子女宫右弼，子女乖巧懂事，女命子女缘佳", career: "子女将来对事业有助力", wealth: "子女将来财运不错", marriage: "子女对婚姻有正面影响", health: "子女健康良好" },
  { star: "右弼", palace: "财帛", general: "财帛宫右弼，财运有贵人相助，女命财运尤佳", career: "宜合作经营、人事管理等行业", wealth: "财运稳定，贵人助财，女命更佳", marriage: "财运对婚姻有稳定影响", health: "财运不影响健康" },
  { star: "右弼", palace: "疾厄", general: "疾厄宫右弼，体质较好，有康复力", career: "健康对事业影响不大", wealth: "健康支出不大", marriage: "健康对婚姻影响小", health: "体质较好，注意日常保养" },
  { star: "右弼", palace: "迁移", general: "迁移宫右弼，外出有贵人相助，女命外出运尤佳", career: "外出事业有贵人提携", wealth: "外地财运有贵人助", marriage: "外出遇贵人姻缘", health: "外出健康良好" },
  { star: "右弼", palace: "交友", general: "交友宫右弼，朋友助力大，女性朋友尤多", career: "朋友能给予有力支持", wealth: "因人脉得财", marriage: "朋友对婚姻有影响，需防桃花", health: "社交不影响健康" },
  { star: "右弼", palace: "官禄", general: "官禄宫右弼，事业有得力助手，女命事业尤顺", career: "事业发展顺利，有贵人助力", wealth: "事业带来稳定收入", marriage: "事业对婚姻有助力", health: "工作压力不大" },
  { star: "右弼", palace: "田宅", general: "田宅宫右弼，家宅和谐稳定，女命家宅运尤佳", career: "家宅环境利于事业", wealth: "不动产运佳", marriage: "家庭氛围和谐", health: "居住环境良好" },
  { star: "右弼", palace: "福德", general: "福德宫右弼，内心安稳满足，精神有福报", career: "内心对事业有信心", wealth: "心态好财运自然来", marriage: "内心对婚姻有安全感", health: "精神状态良好" },
  { star: "右弼", palace: "父母", general: "父母宫右弼，母亲助力大，关系融洽", career: "母亲对事业有帮助", wealth: "母亲有财力支持", marriage: "母亲对婚姻有正面影响", health: "母亲健康状况良好" },

  // ---- 天魁 × 12宫 ----
  { star: "天魁", palace: "命宫", general: "天魁坐命，贵人运极佳，男性贵人尤多，一生逢凶化吉", career: "事业多贵人提携，男性上司助力大，宜公职管理", wealth: "财运有贵人助财，得财顺利，不费力气", marriage: "配偶有贵气，能带来好运，男命尤佳", health: "健康有逢凶化吉之力，体质较好" },
  { star: "天魁", palace: "兄弟", general: "兄弟宫天魁，兄弟有贵气，能带来好运", career: "兄弟中有贵人，可互相提携", wealth: "兄弟助力财运，有贵人带财", marriage: "兄弟对婚姻有贵人影响", health: "兄弟健康良好" },
  { star: "天魁", palace: "夫妻", general: "夫妻宫天魁，配偶有贵气，能带来好运和地位", career: "配偶助力事业，带来贵人运", wealth: "婚后因配偶得贵人财，婚后财运提升", marriage: "配偶有贵气地位，婚姻带来好运，感情和谐", health: "配偶健康良好，逢凶化吉" },
  { star: "天魁", palace: "子女", general: "子女宫天魁，子女有贵气，将来有出息", career: "子女将来有贵人运，事业有成", wealth: "子女将来财运佳，有贵人带财", marriage: "子女对婚姻有贵人影响", health: "子女健康良好" },
  { star: "天魁", palace: "财帛", general: "财帛宫天魁，财运有贵人相助，得财顺利", career: "宜从事有贵人助力的行业", wealth: "财运佳，贵人助财，不费力气可得财", marriage: "财运对婚姻有贵人影响", health: "财运不影响健康" },
  { star: "天魁", palace: "疾厄", general: "疾厄宫天魁，健康有逢凶化吉之力", career: "健康对事业影响小，恢复力强", wealth: "健康支出不大", marriage: "健康对婚姻影响小", health: "体质较好，逢凶化吉，注意日常保养" },
  { star: "天魁", palace: "迁移", general: "迁移宫天魁，外出贵人运极佳，男性贵人尤多", career: "外出事业有贵人提携，发展顺利", wealth: "外地财运有贵人助", marriage: "外出遇贵人姻缘，异地有好运", health: "外出健康良好" },
  { star: "天魁", palace: "交友", general: "交友宫天魁，朋友中有贵人，男性朋友助力大", career: "朋友中有贵人提携事业", wealth: "因人脉得贵人财", marriage: "朋友中有贵人影响婚姻", health: "社交不影响健康" },
  { star: "天魁", palace: "官禄", general: "官禄宫天魁，事业有贵人提携，男性上司尤多", career: "事业发展顺利，贵人助力大，升职有望", wealth: "事业带来贵人财，收入稳定增长", marriage: "事业对婚姻有贵人影响", health: "工作压力不大" },
  { star: "天魁", palace: "田宅", general: "田宅宫天魁，家宅有贵气，祖上有德", career: "家宅环境有贵人助力", wealth: "不动产有贵人运，置产顺利", marriage: "家庭有贵气，利于婚姻", health: "居住环境良好" },
  { star: "天魁", palace: "福德", general: "福德宫天魁，内心有安全感，贵人气场强", career: "内心对事业有信心", wealth: "心态好贵人自然来", marriage: "内心对婚姻有贵人期待", health: "精神状态良好" },
  { star: "天魁", palace: "父母", general: "父母宫天魁，父亲助力大，有贵人荫庇", career: "父亲助力事业发展", wealth: "父亲有财力支持，遗产有望", marriage: "父亲对婚姻有贵人影响", health: "父亲健康状况良好" },

  // ---- 天钺 × 12宫 ----
  { star: "天钺", palace: "命宫", general: "天钺坐命，贵人运佳，女性贵人尤多，一生有庇佑", career: "事业多女性贵人提携，宜服务、人事类工作", wealth: "财运有女性贵人助财，得财顺利", marriage: "配偶有贵气，女命尤佳，能带来好运", health: "健康有逢凶化吉之力，体质较好" },
  { star: "天钺", palace: "兄弟", general: "兄弟宫天钺，姐妹有贵气，能带来好运", career: "姐妹中有贵人，可互相提携", wealth: "姐妹助力财运，有贵人带财", marriage: "姐妹对婚姻有贵人影响", health: "姐妹健康良好" },
  { star: "天钺", palace: "夫妻", general: "夫妻宫天钺，配偶有贵气，能带来好运和庇佑", career: "配偶助力事业，带来女性贵人运", wealth: "婚后因配偶得贵人财", marriage: "配偶有贵气地位，婚姻带来好运，感情和谐美满", health: "配偶健康良好" },
  { star: "天钺", palace: "子女", general: "子女宫天钺，子女有贵气，将来有出息", career: "子女将来有贵人运", wealth: "子女将来财运佳", marriage: "子女对婚姻有贵人影响", health: "子女健康良好" },
  { star: "天钺", palace: "财帛", general: "财帛宫天钺，财运有女性贵人相助", career: "宜从事有贵人助力的行业", wealth: "财运佳，女性贵人助财，得财顺利", marriage: "财运对婚姻有贵人影响", health: "财运不影响健康" },
  { star: "天钺", palace: "疾厄", general: "疾厄宫天钺，健康有逢凶化吉之力", career: "健康对事业影响小", wealth: "健康支出不大", marriage: "健康对婚姻影响小", health: "体质较好，逢凶化吉" },
  { star: "天钺", palace: "迁移", general: "迁移宫天钺，外出有女性贵人相助", career: "外出事业有贵人提携", wealth: "外地财运有贵人助", marriage: "外出遇女性贵人姻缘", health: "外出健康良好" },
  { star: "天钺", palace: "交友", general: "交友宫天钺，女性朋友中有贵人", career: "女性朋友助力事业", wealth: "因女性人脉得财", marriage: "女性朋友对婚姻有影响", health: "社交不影响健康" },
  { star: "天钺", palace: "官禄", general: "官禄宫天钺，事业有女性贵人提携", career: "事业发展顺利，女性上司助力大", wealth: "事业带来贵人财", marriage: "事业对婚姻有贵人影响", health: "工作压力不大" },
  { star: "天钺", palace: "田宅", general: "田宅宫天钺，家宅有贵气", career: "家宅环境有贵人助力", wealth: "不动产有贵人运", marriage: "家庭有贵气", health: "居住环境良好" },
  { star: "天钺", palace: "福德", general: "福德宫天钺，内心安稳，有贵人气场", career: "内心对事业有信心", wealth: "心态好贵人自然来", marriage: "内心对婚姻有庇佑感", health: "精神状态良好" },
  { star: "天钺", palace: "父母", general: "父母宫天钺，母亲助力大", career: "母亲对事业有帮助", wealth: "母亲有财力支持", marriage: "母亲对婚姻有正面影响", health: "母亲健康状况良好" },

  // ---- 禄存 × 12宫 ----
  { star: "禄存", palace: "命宫", general: "禄存坐命，财禄丰厚，一生衣食不缺，有聚财之能", career: "事业稳定，宜金融、财政、管理，禄星主财禄", wealth: "财运极佳，天生聚财，禄存守命主大富", marriage: "配偶因财运而好，婚后财运更佳，但需防羊陀夹", health: "体质较好，但需注意脾胃和代谢" },
  { star: "禄存", palace: "兄弟", general: "兄弟宫禄存，兄弟有财力，但禄存主孤，兄弟缘薄", career: "兄弟中有人财力雄厚，但关系较淡", wealth: "兄弟助力财运，但不宜合伙", marriage: "兄弟对婚姻有财力影响", health: "兄弟健康需注意脾胃" },
  { star: "禄存", palace: "夫妻", general: "夫妻宫禄存，配偶有财力，婚姻带来财富", career: "配偶助力财运，婚后事业发展有利", wealth: "婚后财运大增，配偶带来财富", marriage: "配偶有财力，婚姻稳定，但禄存主孤需防感情冷淡", health: "配偶健康需注意脾胃" },
  { star: "禄存", palace: "子女", general: "子女宫禄存，子女有财缘，将来衣食丰足", career: "子女将来事业财运佳", wealth: "子女将来财运好，教育投资回报大", marriage: "子女对婚姻有财力影响", health: "子女健康良好" },
  { star: "禄存", palace: "财帛", general: "财帛宫禄存，财运极佳，禄星入财宫主大富", career: "宜金融、财政、投资等行业", wealth: "财运极佳，禄存守财帛主一生富足，聚财有方", marriage: "财运对婚姻有稳定影响", health: "财运不影响健康" },
  { star: "禄存", palace: "疾厄", general: "疾厄宫禄存，体质较好，但需防脾胃和代谢问题", career: "健康对事业影响不大", wealth: "健康支出不大", marriage: "健康对婚姻影响小", health: "注意脾胃和代谢，防肥胖" },
  { star: "禄存", palace: "迁移", general: "迁移宫禄存，外出财运佳，在外衣食不缺", career: "外出事业发展有利，财运顺遂", wealth: "外地财运极佳，在外聚财有利", marriage: "外出遇有财力之人", health: "外出健康良好" },
  { star: "禄存", palace: "交友", general: "交友宫禄存，朋友中有财力雄厚者", career: "朋友中有财力助力事业", wealth: "因人脉得财，但不宜借贷", marriage: "朋友对婚姻有财力影响", health: "社交不影响健康" },
  { star: "禄存", palace: "官禄", general: "官禄宫禄存，事业稳定，禄星主事业财禄", career: "事业发展稳定，有禄星助力，宜管理财政", wealth: "事业带来丰厚收入，禄存守官禄主事业有成", marriage: "事业对婚姻有稳定影响", health: "工作压力不大" },
  { star: "禄存", palace: "田宅", general: "田宅宫禄存，家宅富裕，不动产丰厚", career: "家宅环境利于财运", wealth: "不动产丰厚，置产运极佳，祖产有望", marriage: "家庭富裕利于婚姻", health: "居住环境良好" },
  { star: "禄存", palace: "福德", general: "福德宫禄存，内心安稳，有福报，知足常乐", career: "内心对事业有满足感", wealth: "心态好财运自然来，知足常乐", marriage: "内心对婚姻有满足感", health: "精神状态良好" },
  { star: "禄存", palace: "父母", general: "父母宫禄存，父母有财力，得经济荫庇", career: "父母财力支持事业", wealth: "父母有财力，可继承财产", marriage: "父母对婚姻有财力影响", health: "父母健康需注意脾胃" },

  // ---- 天马 × 12宫 ----
  { star: "天马", palace: "命宫", general: "天马坐命，性格活跃，好动不安，一生多变动奔波", career: "宜从事需奔波的行业，如贸易、物流、外交、旅游", wealth: "财运波动中有利，动中求财，禄马交驰则大富", marriage: "婚姻有变动之象，宜晚婚，配偶好动", health: "身体活跃但易疲劳，注意外伤和交通安全" },
  { star: "天马", palace: "兄弟", general: "兄弟宫天马，兄弟好动，居所多变", career: "兄弟中有人从事奔波行业", wealth: "兄弟财运波动", marriage: "兄弟对婚姻有变动影响", health: "兄弟需注意交通安全" },
  { star: "天马", palace: "夫妻", general: "夫妻宫天马，配偶好动，婚姻有变动之象", career: "配偶从事奔波行业，常在外", wealth: "婚后财运波动，动中求财", marriage: "配偶好动不安，婚姻有变动，宜晚婚或找同行者", health: "配偶需注意交通安全" },
  { star: "天马", palace: "子女", general: "子女宫天马，子女好动活泼，居所多变", career: "子女将来宜从事奔波行业", wealth: "子女财运波动", marriage: "子女对婚姻有变动影响", health: "子女活泼健康，注意外伤" },
  { star: "天马", palace: "财帛", general: "财帛宫天马，财运波动，动中求财", career: "宜从事贸易、物流等流动行业", wealth: "财运波动中有利，禄马交驰则发财，忌静止不动", marriage: "财运波动影响婚姻", health: "财运不影响健康" },
  { star: "天马", palace: "疾厄", general: "疾厄宫天马，需注意交通安全和外伤", career: "健康对事业有变动影响", wealth: "健康支出主要在意外方面", marriage: "健康对婚姻有变动影响", health: "需注意交通安全、外伤，多运动但防过度" },
  { star: "天马", palace: "迁移", general: "迁移宫天马，外出运佳，一生多奔波在外", career: "外出事业发展有利，宜外地奔波", wealth: "外地财运佳，动中得财", marriage: "异地姻缘，外出遇配偶", health: "外出注意交通安全" },
  { star: "天马", palace: "交友", general: "交友宫天马，朋友多变，居所不定", career: "朋友中有奔波者，人脉广泛", wealth: "因人脉得波动财", marriage: "朋友对婚姻有变动影响", health: "社交不影响健康" },
  { star: "天马", palace: "官禄", general: "官禄宫天马，事业多变动，宜奔波型行业", career: "事业多变有冲劲，宜物流、贸易、外交", wealth: "事业带来波动收入", marriage: "事业变动影响婚姻", health: "工作奔波需注意疲劳" },
  { star: "天马", palace: "田宅", general: "田宅宫天马，家宅多变，居所不定", career: "家宅变动影响事业", wealth: "不动产多变，置产需把握时机", marriage: "家庭变动影响婚姻", health: "居住环境多变" },
  { star: "天马", palace: "福德", general: "福德宫天马，内心不安定，思虑多变", career: "内心对事业多变", wealth: "心态波动影响财运", marriage: "内心对婚姻多变", health: "精神不安定，需注意心理健康" },
  { star: "天马", palace: "父母", general: "父母宫天马，父母居所多变或常奔波", career: "父母事业多变动", wealth: "父母财运波动", marriage: "父母对婚姻有变动影响", health: "父母需注意交通安全" },

  // ---- 红鸾 × 12宫 ----
  { star: "红鸾", palace: "命宫", general: "红鸾坐命，容貌秀丽，桃花旺盛，一生多姻缘喜事", career: "宜从事与美、艺术、服务相关行业，人缘佳", wealth: "财运因桃花而得，靠人缘和魅力赚钱", marriage: "桃花旺盛，婚姻早成，配偶有魅力，夫妻恩爱", health: "健康良好，注意生殖系统和桃花病" },
  { star: "红鸾", palace: "兄弟", general: "兄弟宫红鸾，兄弟姐妹容貌好，桃花旺", career: "兄弟中有人容貌出众", wealth: "兄弟因人缘得财", marriage: "兄弟对婚姻有桃花影响", health: "兄弟健康良好" },
  { star: "红鸾", palace: "夫妻", general: "夫妻宫红鸾，配偶容貌美丽，桃花旺盛", career: "配偶人缘佳助力事业", wealth: "婚后因配偶人缘得财", marriage: "配偶容貌美丽，婚姻甜蜜，桃花旺但宜专一", health: "配偶健康良好" },
  { star: "红鸾", palace: "子女", general: "子女宫红鸾，子女容貌秀丽，桃花旺", career: "子女将来人缘佳", wealth: "子女将来因人缘得财", marriage: "子女对婚姻有桃花影响", health: "子女健康良好" },
  { star: "红鸾", palace: "财帛", general: "财帛宫红鸾，靠人缘和魅力赚钱", career: "宜从事服务、美容、公关等行业", wealth: "财运因桃花而得，靠人缘赚钱，异性助力大", marriage: "财运对婚姻有桃花影响", health: "财运不影响健康" },
  { star: "红鸾", palace: "疾厄", general: "疾厄宫红鸾，需注意生殖系统和桃花病", career: "健康对事业影响不大", wealth: "健康支出不大", marriage: "健康问题与桃花有关", health: "注意生殖系统健康，防桃花病" },
  { star: "红鸾", palace: "迁移", general: "迁移宫红鸾，外出桃花旺，异地姻缘", career: "外出人缘佳，事业发展有利", wealth: "外地因人缘得财", marriage: "异地桃花旺，外出遇姻缘", health: "外出健康良好" },
  { star: "红鸾", palace: "交友", general: "交友宫红鸾，朋友中多容貌佳者，桃花人脉广", career: "朋友中有人缘佳者助力", wealth: "因人脉得桃花财", marriage: "朋友中有桃花对象", health: "社交不影响健康" },
  { star: "红鸾", palace: "官禄", general: "官禄宫红鸾，事业因人缘而顺，宜服务行业", career: "事业发展顺利，人缘助力大", wealth: "事业带来人缘财", marriage: "事业桃花旺", health: "工作压力不大" },
  { star: "红鸾", palace: "田宅", general: "田宅宫红鸾，家宅有喜气，桃花入宅", career: "家宅环境有利人缘", wealth: "不动产有桃花色彩", marriage: "家庭有桃花喜气", health: "居住环境良好" },
  { star: "红鸾", palace: "福德", general: "福德宫红鸾，内心渴望爱情，桃花心重", career: "内心对事业有人缘追求", wealth: "心态好桃花自然来", marriage: "内心对婚姻有浪漫期待", health: "精神状态良好" },
  { star: "红鸾", palace: "父母", general: "父母宫红鸾，父母容貌好，桃花气质", career: "父母人缘佳", wealth: "父母因人缘得财", marriage: "父母对婚姻有桃花影响", health: "父母健康良好" },

  // ---- 天喜 × 12宫 ----
  { star: "天喜", palace: "命宫", general: "天喜坐命，一生多喜庆之事，性格乐观开朗，人缘佳", career: "宜从事娱乐、服务、婚庆等喜庆行业", wealth: "财运因喜庆而得，靠乐观态度吸引好运", marriage: "婚姻喜庆美满，夫妻恩爱，一生多喜事", health: "健康良好，心态乐观有助健康" },
  { star: "天喜", palace: "兄弟", general: "兄弟宫天喜，兄弟姐妹多喜事", career: "兄弟中有从事喜庆行业者", wealth: "兄弟因喜庆得财", marriage: "兄弟对婚姻有喜庆影响", health: "兄弟健康良好" },
  { star: "天喜", palace: "夫妻", general: "夫妻宫天喜，婚姻喜庆美满，配偶乐观开朗", career: "配偶从事喜庆行业", wealth: "婚后因喜庆得财", marriage: "婚姻喜庆和谐，夫妻恩爱乐观，一生多喜事", health: "配偶健康良好" },
  { star: "天喜", palace: "子女", general: "子女宫天喜，子女多喜事，性格乐观", career: "子女将来从事喜庆行业", wealth: "子女因喜庆得财", marriage: "子女对婚姻有喜庆影响", health: "子女健康良好" },
  { star: "天喜", palace: "财帛", general: "财帛宫天喜，财运因喜庆而得", career: "宜从事娱乐、服务、婚庆等行业", wealth: "财运因喜庆乐观而得，靠好运赚钱", marriage: "财运对婚姻有喜庆影响", health: "财运不影响健康" },
  { star: "天喜", palace: "疾厄", general: "疾厄宫天喜，健康良好，心态乐观有助恢复", career: "健康对事业影响小", wealth: "健康支出不大", marriage: "健康对婚姻影响小", health: "健康良好，乐观心态有助恢复" },
  { star: "天喜", palace: "迁移", general: "迁移宫天喜，外出多喜事，运气佳", career: "外出事业发展有利", wealth: "外地因喜庆得财", marriage: "外出遇喜庆姻缘", health: "外出健康良好" },
  { star: "天喜", palace: "交友", general: "交友宫天喜，朋友中多乐观开朗者", career: "朋友中有从事喜庆行业者", wealth: "因人脉得喜庆财", marriage: "朋友对婚姻有喜庆影响", health: "社交不影响健康" },
  { star: "天喜", palace: "官禄", general: "官禄宫天喜，事业多喜庆成就", career: "事业发展顺利，多喜庆之事", wealth: "事业带来喜庆收入", marriage: "事业对婚姻有喜庆影响", health: "工作压力不大" },
  { star: "天喜", palace: "田宅", general: "田宅宫天喜，家宅多喜事，家庭欢乐", career: "家宅环境有利事业", wealth: "不动产有喜庆价值", marriage: "家庭多喜事欢乐", health: "居住环境良好" },
  { star: "天喜", palace: "福德", general: "福德宫天喜，内心乐观开朗，福报深厚", career: "内心对事业有信心和乐观", wealth: "心态好财运自然来", marriage: "内心对婚姻有乐观期待", health: "精神状态极佳" },
  { star: "天喜", palace: "父母", general: "父母宫天喜，父母乐观开朗，多喜事", career: "父母对事业有乐观影响", wealth: "父母有喜庆财力", marriage: "父母对婚姻有喜庆影响", health: "父母健康良好" },

  // ---- 擎羊 × 12宫 ----
  { star: "擎羊", palace: "命宫", general: "擎羊坐命，性格刚烈冲动，易有外伤官非，刑伤之象", career: "事业多阻碍冲动，需防冲动决策，宜军警武职化解", wealth: "财运有破损之象，需防破财被骗，不宜投机", marriage: "婚姻有刑伤克害之象，夫妻争吵多，需互相包容", health: "易有外伤手术，需注意安全，防交通事故" },
  { star: "擎羊", palace: "兄弟", general: "兄弟宫擎羊，兄弟间有刑伤冲突，关系紧张", career: "兄弟间合作有冲突阻碍", wealth: "兄弟间因财争执，不宜合伙", marriage: "兄弟对婚姻有刑伤影响", health: "兄弟需注意外伤" },
  { star: "擎羊", palace: "夫妻", general: "夫妻宫擎羊，婚姻有刑伤克害之象，需防争吵", career: "配偶性格刚烈，事业受影响", wealth: "婚后财运有破损，需防因婚姻破财", marriage: "婚姻刑伤克害，夫妻争吵多，严重时有家暴风险", health: "配偶需注意外伤安全" },
  { star: "擎羊", palace: "子女", general: "子女宫擎羊，子女性格叛逆冲动，管教困难", career: "子女将来事业多波折", wealth: "子女将来财运有破损", marriage: "子女对婚姻有刑伤影响", health: "子女需注意外伤安全" },
  { star: "擎羊", palace: "财帛", general: "财帛宫擎羊，财运有破损之象，需防破财", career: "宜武职、军警等刚性行业", wealth: "财运破损，不宜投机冒险，需防被骗破财", marriage: "财运破损影响婚姻", health: "财运不影响健康" },
  { star: "擎羊", palace: "疾厄", general: "疾厄宫擎羊，易有外伤手术，需注意安全", career: "健康问题对事业有影响", wealth: "健康支出主要在外伤方面", marriage: "健康问题对婚姻有影响", health: "易有外伤手术、血光之灾，注意交通安全" },
  { star: "擎羊", palace: "迁移", general: "迁移宫擎羊，外出需防意外伤害", career: "外出事业多阻碍", wealth: "外地财运有破损", marriage: "外出婚姻有刑伤", health: "外出需注意交通安全和意外" },
  { star: "擎羊", palace: "交友", general: "交友宫擎羊，朋友间有冲突争执", career: "朋友中有阻碍事业者", wealth: "因朋友破财，不宜借贷", marriage: "朋友对婚姻有冲突影响", health: "社交不影响健康" },
  { star: "擎羊", palace: "官禄", general: "官禄宫擎羊，事业多阻碍冲动，需防冲动决策", career: "事业发展多波折，宜军警武职化解冲动", wealth: "事业收入不稳定，有破损风险", marriage: "事业冲动影响婚姻", health: "工作压力大需注意外伤" },
  { star: "擎羊", palace: "田宅", general: "田宅宫擎羊，家宅有冲突不安", career: "家宅冲突影响事业", wealth: "不动产有纠纷风险", marriage: "家庭冲突影响婚姻", health: "居住环境需注意安全" },
  { star: "擎羊", palace: "福德", general: "福德宫擎羊，内心焦躁不安，精神紧张", career: "内心焦虑影响事业决策", wealth: "心态焦躁影响财运", marriage: "内心焦躁影响婚姻", health: "精神紧张，需注意心理健康" },
  { star: "擎羊", palace: "父母", general: "父母宫擎羊，与父母关系紧张，有刑伤之象", career: "父母对事业有阻碍", wealth: "父母财运有破损", marriage: "父母对婚姻有刑伤影响", health: "父母需注意外伤安全" },

  // ---- 陀罗 × 12宫 ----
  { star: "陀罗", palace: "命宫", general: "陀罗坐命，做事拖泥带水，事情多波折延迟，慢性子", career: "事业多波折延迟，需耐心等待，不宜急躁冒进", wealth: "财运拖拉不顺，得财延迟，需防债务纠纷", marriage: "婚姻拖拉波折，难以下定决心，需防冷暴力", health: "疾病缠身难愈，需注意慢性病和骨骼问题" },
  { star: "陀罗", palace: "兄弟", general: "兄弟宫陀罗，兄弟关系拖拉，事情难决", career: "兄弟间合作拖拉不顺", wealth: "兄弟间财运拖拉，债务纠纷", marriage: "兄弟对婚姻有拖拉影响", health: "兄弟需注意慢性病" },
  { star: "陀罗", palace: "夫妻", general: "夫妻宫陀罗，婚姻拖拉波折，难以下定决心", career: "配偶做事拖拉影响事业", wealth: "婚后财运拖拉不顺", marriage: "婚姻拖拉波折，夫妻冷战，关系纠结不清", health: "配偶需注意慢性病" },
  { star: "陀罗", palace: "子女", general: "子女宫陀罗，子女性格固执拖拉", career: "子女将来事业多波折", wealth: "子女将来财运拖拉", marriage: "子女对婚姻有拖拉影响", health: "子女需注意骨骼健康" },
  { star: "陀罗", palace: "财帛", general: "财帛宫陀罗，财运拖拉不顺，得财延迟", career: "事业发展拖拉", wealth: "财运拖拉不顺，得财延迟，需防债务纠纷和拖欠", marriage: "财运拖拉影响婚姻", health: "财运不影响健康" },
  { star: "陀罗", palace: "疾厄", general: "疾厄宫陀罗，疾病缠身难愈，需注意慢性病", career: "健康问题对事业有拖延影响", wealth: "健康支出主要在慢性病", marriage: "健康问题对婚姻有拖延影响", health: "慢性病缠身难愈，注意骨骼、关节和消化系统" },
  { star: "陀罗", palace: "迁移", general: "迁移宫陀罗，外出多波折延迟", career: "外出事业多波折", wealth: "外地财运拖拉", marriage: "外出婚姻有波折", health: "外出需注意慢性病" },
  { star: "陀罗", palace: "交友", general: "交友宫陀罗，朋友关系拖拉不清", career: "朋友中有拖后腿者", wealth: "因朋友拖欠破财", marriage: "朋友对婚姻有拖拉影响", health: "社交不影响健康" },
  { star: "陀罗", palace: "官禄", general: "官禄宫陀罗，事业多波折延迟，难有突破", career: "事业发展拖拉，需耐心等待时机", wealth: "事业收入不稳定，拖延", marriage: "事业拖延影响婚姻", health: "工作压力导致慢性病" },
  { star: "陀罗", palace: "田宅", general: "田宅宫陀罗，家宅有拖拉不清之事", career: "家宅事务拖延影响事业", wealth: "不动产交易拖延", marriage: "家庭拖拉影响婚姻", health: "居住环境需注意湿气" },
  { star: "陀罗", palace: "福德", general: "福德宫陀罗，内心纠结不安，难以释怀", career: "内心纠结影响事业决策", wealth: "心态纠结影响财运", marriage: "内心纠结影响婚姻", health: "精神纠结需注意心理" },
  { star: "陀罗", palace: "父母", general: "父母宫陀罗，与父母关系拖拉复杂", career: "父母对事业有拖延影响", wealth: "父母财运拖拉", marriage: "父母对婚姻有拖拉影响", health: "父母需注意慢性病" },

  // ---- 火星 × 12宫 ----
  { star: "火星", palace: "命宫", general: "火星坐命，性急暴躁，易有火灾烫伤，冲动易怒", career: "事业急躁多变，需防冲动决策，宜武职化解", wealth: "财运急起急落，波动大，需防因冲动破财", marriage: "婚姻中急躁冲突多，需防家暴和冲动离婚", health: "需防火灾烫伤、炎症和心血管问题" },
  { star: "火星", palace: "兄弟", general: "兄弟宫火星，兄弟性格急躁，关系易冲突", career: "兄弟间合作易冲突", wealth: "兄弟间因冲动破财", marriage: "兄弟对婚姻有急躁影响", health: "兄弟需注意炎症" },
  { star: "火星", palace: "夫妻", general: "夫妻宫火星，婚姻中急躁冲突多", career: "配偶性格急躁影响事业", wealth: "婚后财运急起急落", marriage: "婚姻急躁冲突，需防家暴和冲动离婚，需互相包容", health: "配偶需注意炎症和烫伤" },
  { star: "火星", palace: "子女", general: "子女宫火星，子女性格急躁暴躁", career: "子女将来事业多波动", wealth: "子女将来财运波动大", marriage: "子女对婚姻有急躁影响", health: "子女需注意烫伤安全" },
  { star: "火星", palace: "财帛", general: "财帛宫火星，财运急起急落，波动大", career: "宜从事火属性行业", wealth: "财运急起急落，波动极大，需防因冲动破财", marriage: "财运波动影响婚姻", health: "财运不影响健康" },
  { star: "火星", palace: "疾厄", general: "疾厄宫火星，需防火灾烫伤和炎症", career: "健康问题对事业有影响", wealth: "健康支出主要在烫伤炎症", marriage: "健康问题对婚姻有影响", health: "需防火灾烫伤、炎症、心血管疾病" },
  { star: "火星", palace: "迁移", general: "迁移宫火星，外出需防火灾意外", career: "外出事业多波动", wealth: "外地财运急起急落", marriage: "外出婚姻有冲突", health: "外出需防火灾和烫伤" },
  { star: "火星", palace: "交友", general: "交友宫火星，朋友间性急易冲突", career: "朋友中有冲动阻碍事业者", wealth: "因朋友冲动破财", marriage: "朋友对婚姻有冲突影响", health: "社交不影响健康" },
  { star: "火星", palace: "官禄", general: "官禄宫火星，事业急躁多变，需防冲动", career: "事业发展急躁多变，宜武职化解冲动", wealth: "事业收入波动大", marriage: "事业冲动影响婚姻", health: "工作压力导致心血管问题" },
  { star: "火星", palace: "田宅", general: "田宅宫火星，家宅需防火灾", career: "家宅火灾影响事业", wealth: "不动产有火灾风险", marriage: "家庭冲突急躁", health: "居住环境需防火灾" },
  { star: "火星", palace: "福德", general: "福德宫火星，内心急躁焦虑，精神紧张", career: "内心焦虑影响事业决策", wealth: "心态急躁影响财运", marriage: "内心急躁影响婚姻", health: "精神焦虑需注意心理" },
  { star: "火星", palace: "父母", general: "父母宫火星，父母性格急躁", career: "父母对事业有急躁影响", wealth: "父母财运波动", marriage: "父母对婚姻有冲突影响", health: "父母需注意心血管" },

  // ---- 铃星 × 12宫 ----
  { star: "铃星", palace: "命宫", general: "铃星坐命，内心阴暗多疑，易遭阴谋暗算，闷声不响", career: "事业中需防阴谋暗算，不宜轻信他人", wealth: "财运有暗损，需防被骗和暗财流失", marriage: "婚姻中有暗流涌动，需防暗箱操作和冷暴力", health: "易有暗疾缠身，难以察觉的疾病需注意" },
  { star: "铃星", palace: "兄弟", general: "兄弟宫铃星，兄弟间有暗斗阴谋", career: "兄弟间合作需防暗算", wealth: "兄弟间有暗财纠纷", marriage: "兄弟对婚姻有暗流影响", health: "兄弟需注意暗疾" },
  { star: "铃星", palace: "夫妻", general: "夫妻宫铃星，婚姻中有暗流涌动", career: "配偶心思复杂影响事业", wealth: "婚后有暗财流失", marriage: "婚姻暗流涌动，需防暗箱操作、冷战和背叛", health: "配偶需注意暗疾" },
  { star: "铃星", palace: "子女", general: "子女宫铃星，子女内心复杂不善表达", career: "子女将来事业需防暗算", wealth: "子女将来有暗财纠纷", marriage: "子女对婚姻有暗流影响", health: "子女需注意暗疾" },
  { star: "铃星", palace: "财帛", general: "财帛宫铃星，财运有暗损，需防被骗", career: "事业需防暗算", wealth: "财运有暗损，需防被骗、暗财流失和偷窃", marriage: "暗财流失影响婚姻", health: "财运不影响健康" },
  { star: "铃星", palace: "疾厄", general: "疾厄宫铃星，易有暗疾缠身", career: "健康问题对事业有暗中影响", wealth: "健康支出主要在暗疾", marriage: "健康问题对婚姻有暗中影响", health: "易有难以察觉的暗疾，需定期体检" },
  { star: "铃星", palace: "迁移", general: "迁移宫铃星，外出需防暗算阴谋", career: "外出事业需防暗算", wealth: "外地有暗财流失", marriage: "外出婚姻有暗流", health: "外出需注意暗疾" },
  { star: "铃星", palace: "交友", general: "交友宫铃星，朋友中有暗损者", career: "朋友中有暗算事业者", wealth: "因朋友暗损破财", marriage: "朋友对婚姻有暗流影响", health: "社交不影响健康" },
  { star: "铃星", palace: "官禄", general: "官禄宫铃星，事业中需防阴谋暗算", career: "事业发展需防暗算小人", wealth: "事业有暗财流失", marriage: "事业暗流影响婚姻", health: "工作压力导致暗疾" },
  { star: "铃星", palace: "田宅", general: "田宅宫铃星，家宅有暗患，需注意隐患", career: "家宅暗患影响事业", wealth: "不动产有暗损", marriage: "家庭暗流影响婚姻", health: "居住环境有隐患" },
  { star: "铃星", palace: "福德", general: "福德宫铃星，内心阴暗多疑，精神压力大", career: "内心阴暗影响事业决策", wealth: "心态阴暗影响财运", marriage: "内心多疑影响婚姻", health: "精神压力大需注意心理" },
  { star: "铃星", palace: "父母", general: "父母宫铃星，父母有暗患隐忧", career: "父母对事业有暗中影响", wealth: "父母财运有暗损", marriage: "父母对婚姻有暗流影响", health: "父母需注意暗疾" },

  // ---- 地空 × 12宫 ----
  { star: "地空", palace: "命宫", general: "地空坐命，思维巧思创新佳，但做事空虚不实，好幻想", career: "宜从事创意、宗教、哲学等空灵行业，忌务实行业", wealth: "财运虚空，财来财去难积聚，不宜投资投机", marriage: "婚姻空虚不实，缺乏安全感，配偶感觉虚无", health: "体质虚弱，精神不振，需注意贫血和低血压" },
  { star: "地空", palace: "兄弟", general: "兄弟宫地空，兄弟缘分薄，关系淡漠", career: "兄弟间合作虚空不实", wealth: "兄弟间财运空虚", marriage: "兄弟对婚姻有空虚影响", health: "兄弟体质偏弱" },
  { star: "地空", palace: "夫妻", general: "夫妻宫地空，婚姻空虚不实，缺乏安全感", career: "配偶事业虚空不实", wealth: "婚后财运虚空，财来财去", marriage: "婚姻空虚不实，夫妻感觉疏离，需防离婚", health: "配偶体质偏弱" },
  { star: "地空", palace: "子女", general: "子女宫地空，子女缘分较薄", career: "子女将来事业虚空", wealth: "子女将来财运空虚", marriage: "子女对婚姻有空虚影响", health: "子女体质偏弱" },
  { star: "地空", palace: "财帛", general: "财帛宫地空，财运虚空，财来财去难积聚", career: "宜从事创意空灵行业", wealth: "财运虚空，财来财去，难积聚，忌投资投机", marriage: "财运空虚影响婚姻", health: "财运不影响健康" },
  { star: "地空", palace: "疾厄", general: "疾厄宫地空，体质虚弱，精神不振", career: "健康问题对事业有空虚影响", wealth: "健康支出主要在虚弱方面", marriage: "健康问题对婚姻有空虚影响", health: "体质虚弱，贫血低血压，精神不振" },
  { star: "地空", palace: "迁移", general: "迁移宫地空，外出发展虚空不实", career: "外出事业虚空", wealth: "外地财运空虚", marriage: "外出婚姻空虚", health: "外出体质偏弱" },
  { star: "地空", palace: "交友", general: "交友宫地空，朋友缘分薄，深交难", career: "朋友助力虚空", wealth: "因朋友破财，不宜借贷", marriage: "朋友对婚姻有空虚影响", health: "社交不影响健康" },
  { star: "地空", palace: "官禄", general: "官禄宫地空，事业虚空难成，需防泡沫", career: "事业发展虚空不实，宜创意宗教哲学", wealth: "事业收入空虚", marriage: "事业空虚影响婚姻", health: "工作精神不振" },
  { star: "地空", palace: "田宅", general: "田宅宫地空，家宅空虚不实", career: "家宅空虚影响事业", wealth: "不动产虚空", marriage: "家庭空虚不实", health: "居住环境空虚" },
  { star: "地空", palace: "福德", general: "福德宫地空，精神空虚，需修心养性", career: "内心空虚影响事业", wealth: "心态空虚影响财运", marriage: "内心空虚影响婚姻", health: "精神空虚需注意心理" },
  { star: "地空", palace: "父母", general: "父母宫地空，与父母缘分较薄", career: "父母对事业有空虚影响", wealth: "父母财运空虚", marriage: "父母对婚姻有空虚影响", health: "父母体质偏弱" },

  // ---- 地劫 × 12宫 ----
  { star: "地劫", palace: "命宫", general: "地劫坐命，易有意外损失，需防破财劫难，一生多波折", career: "事业多劫难波折，需防小人劫财，宜稳健发展", wealth: "财运有劫损，大破之象，需极度谨慎，防被骗被盗", marriage: "婚姻有劫难波折，需防感情被骗和背叛", health: "需防意外伤害和灾难，注意交通安全" },
  { star: "地劫", palace: "兄弟", general: "兄弟宫地劫，兄弟间有劫损之象", career: "兄弟间合作有劫难", wealth: "兄弟间因财劫损", marriage: "兄弟对婚姻有劫难影响", health: "兄弟需注意意外" },
  { star: "地劫", palace: "夫妻", general: "夫妻宫地劫，婚姻有劫难波折", career: "配偶事业有劫难", wealth: "婚后财运有劫损，需防因婚姻破财", marriage: "婚姻有劫难波折，需防感情被骗背叛和离婚", health: "配偶需注意意外" },
  { star: "地劫", palace: "子女", general: "子女宫地劫，子女有劫损之象", career: "子女将来事业有劫难", wealth: "子女将来财运有劫损", marriage: "子女对婚姻有劫难影响", health: "子女需注意意外安全" },
  { star: "地劫", palace: "财帛", general: "财帛宫地劫，财运有劫损，大破之象", career: "事业需防劫财", wealth: "财运有劫损，大破之象，需极度谨慎，防被骗被盗", marriage: "财运劫损影响婚姻", health: "财运不影响健康" },
  { star: "地劫", palace: "疾厄", general: "疾厄宫地劫，需防意外伤害和灾难", career: "健康问题对事业有劫难影响", wealth: "健康支出主要在意外方面", marriage: "健康问题对婚姻有劫难影响", health: "需防意外伤害、交通事故和灾难" },
  { star: "地劫", palace: "迁移", general: "迁移宫地劫，外出需防意外灾劫", career: "外出事业有劫难", wealth: "外地财运有劫损", marriage: "外出婚姻有劫难", health: "外出需防意外灾劫" },
  { star: "地劫", palace: "交友", general: "交友宫地劫，朋友中有劫损者", career: "朋友中有劫财者", wealth: "因朋友劫财破财，不宜借贷", marriage: "朋友对婚姻有劫难影响", health: "社交不影响健康" },
  { star: "地劫", palace: "官禄", general: "官禄宫地劫，事业有劫难波折", career: "事业发展多劫难，需防小人劫财", wealth: "事业收入有劫损", marriage: "事业劫难影响婚姻", health: "工作压力大需注意意外" },
  { star: "地劫", palace: "田宅", general: "田宅宫地劫，家宅有劫损之象，防破财", career: "家宅劫损影响事业", wealth: "不动产有劫损风险", marriage: "家庭劫损影响婚姻", health: "居住环境需注意安全" },
  { star: "地劫", palace: "福德", general: "福德宫地劫，精神有劫损，内心不安", career: "内心不安影响事业决策", wealth: "心态不安影响财运", marriage: "内心不安影响婚姻", health: "精神不安需注意心理" },
  { star: "地劫", palace: "父母", general: "父母宫地劫，父母有劫损之象", career: "父母对事业有劫难影响", wealth: "父母财运有劫损", marriage: "父母对婚姻有劫难影响", health: "父母需注意意外安全" },
];

/**
 * 查找辅星/煞星按宫位的独立断语
 *
 * @param star 星曜名
 * @param palace 宫位名
 * @returns 断语条目，若无则返回 undefined
 */
/**
 * 按辅/煞星 + 宫位取单条解读。
 *
 * @unwired 已知未接线（B4852）：紫微辅煞在面板/导出中**全量渲染**，无按宫检索入口。
 */
export function findAuxShaPalaceReading(star: string, palace: string): AuxShaPalaceReading | undefined {
  return AUX_SHA_PALACE_READINGS.find((r) => r.star === star && r.palace === palace);
}

/**
 * 查找某宫所有辅星/煞星的独立断语
 *
 * @param palace 宫位名
 * @returns 断语条目数组
 */
/**
 * 按宫位取辅煞解读列表。
 *
 * @unwired 已知未接线（B4852）：同上。
 */
export function findAuxShaReadingsByPalace(palace: string): AuxShaPalaceReading[] {
  return AUX_SHA_PALACE_READINGS.filter((r) => r.palace === palace);
}

// ============================================================================

function buildFullBookReadings(): FullBookReading[] {
  const readings: FullBookReading[] = [];
  const WIKI_URL = 'https://zh.wikisource.org/wiki/紫微斗數全書';
  const CTEXT_URL = 'https://ctext.org/wiki.pl?if=gb&res=727782&remap=gb';

  /** 核心宫位列表：骨髓赋原文覆盖度高，升级为 traditional */
  const TRADITIONAL_PALACES = new Set(['命宫', '兄弟', '夫妻', '子女', '财帛', '疾厄', '迁移', '交友', '官禄', '田宅', '福德', '父母']);

  // 十四主星 × 十二宫
  for (const star of MAIN_STARS_14) {
    const starData = MAIN_STAR_DATA[star];
    if (!starData) continue;
    for (const palace of PALACE_LIST) {
      const entry = starData[palace];
      if (!entry) continue;
      const isTraditional = TRADITIONAL_PALACES.has(palace);
      readings.push({
        star,
        palace,
        originalText: entry.orig,
        modernInterpretation: entry.modern,
        domains: { [entry.domain]: entry.modern },
        source: `《紫微斗数全书》·${star}在${palace}`,
        sourceUrl: isTraditional ? WIKI_URL : undefined,
        // B352: entry.orig 为现代自撰概断，非《全书》原文，禁止标 traditional
        sourceVerification: 'developer_note',
      });
    }
  }

  // 辅星 × 十二宫
  for (const star of AUX_STARS_6) {
    const starData = AUX_STAR_DATA[star];
    if (!starData) continue;
    for (const palace of PALACE_LIST) {
      const entry = starData[palace];
      if (!entry) continue;
      const isTraditional = TRADITIONAL_PALACES.has(palace);
      readings.push({
        star,
        palace,
        originalText: entry.orig,
        modernInterpretation: entry.modern,
        domains: { "综合": entry.modern },
        source: `《紫微斗数全书》·${star}在${palace}`,
        sourceUrl: isTraditional ? WIKI_URL : CTEXT_URL,
        // B352: entry.orig 为现代自撰概断，非《全书》原文，禁止标 traditional
        sourceVerification: 'developer_note',
      });
    }
  }

  // 煞星 × 十二宫
  for (const star of SHA_STARS_6) {
    const starData = SHA_STAR_DATA[star];
    if (!starData) continue;
    for (const palace of PALACE_LIST) {
      const entry = starData[palace];
      if (!entry) continue;
      const isTraditional = TRADITIONAL_PALACES.has(palace);
      readings.push({
        star,
        palace,
        originalText: entry.orig,
        modernInterpretation: entry.modern,
        domains: { "综合": entry.modern },
        source: `《紫微斗数全书》·${star}在${palace}`,
        sourceUrl: isTraditional ? WIKI_URL : CTEXT_URL,
        // B352: entry.orig 为现代自撰概断，非《全书》原文，禁止标 traditional
        sourceVerification: isTraditional ? 'developer_note' : 'paraphrased',
      });
    }
  }

  return readings;
}

/** 《紫微斗数全书》完整断语库 */
export const FULL_BOOK_READINGS: FullBookReading[] = buildFullBookReadings();

// ============================================================================
// 全书断语查询函数
// ============================================================================

/**
 * 查找星曜在某宫的《紫微斗数全书》断语
 *
 * @param star 星曜名
 * @param palace 宫位名
 * @returns 断语条目，若无则返回 undefined
 */
export function findFullBookReading(star: string, palace: string): FullBookReading | undefined {
  return FULL_BOOK_READINGS.find((r) => r.star === star && r.palace === palace);
}

/**
 * 查找某宫所有星曜的全书断语
 *
 * @param palace 宫位名
 * @returns 断语条目数组
 */
export function findFullBookReadingsByPalace(palace: string): FullBookReading[] {
  return FULL_BOOK_READINGS.filter((r) => r.palace === palace);
}

/**
 * 查找某星曜在十二宫的全书断语
 *
 * @param star 星曜名
 * @returns 断语条目数组
 */
export function findFullBookReadingsByStar(star: string): FullBookReading[] {
  return FULL_BOOK_READINGS.filter((r) => r.star === star);
}

/**
 * 根据命盘获取某宫的全书断语（主星 + 辅星 + 煞星）
 *
 * @param chart 命盘
 * @param palaceIndex 宫位索引
 * @returns 断语条目数组
 */
export function getPalaceFullBookReadings(chart: ZiweiChart, palaceIndex: number): FullBookReading[] {
  const palace = chart.palaces[palaceIndex];
  if (!palace) return [];

  const results: FullBookReading[] = [];
  const allStars = [...palace.mainStars, ...palace.auxStars, ...palace.shaStars];

  for (const star of allStars) {
    const reading = findFullBookReading(star, palace.name);
    if (reading) results.push(reading);
  }

  return results;
}
