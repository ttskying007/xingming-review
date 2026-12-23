/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 果老星宗格局库（30+种格局）
 * 基于《果老星宗》《天步真原》等经典古籍
 * 涵盖贵格、富格、寿格、贱格、凶格五大类
 */

import type {
  AstroChart,
  GuolaoPattern,
  GuolaoCondition,
  GuolaoCategory,
  DetectedGuolaoPattern,
  EnnYongChouNan,
  StarPosition,
} from "./types.ts";

// ── 五行属性映射 ──
const STAR_EL: Record<string, string> = {
  "木星": "木", "紫气": "木",
  "火星": "火", "太阳": "火", "罗睺": "火",
  "土星": "土", "计都": "土",
  "金星": "金",
  "水星": "水", "太阴": "水", "月孛": "水",
};

// ── 四余凶星 ──
const SIYU_MALEFICS = ["罗睺", "计都", "紫气", "月孛"];
const SIYU_TRUE_MALEFICS = ["罗睺", "计都", "月孛"];

// ══════════════════════════════════════════════
// 30+ 种果老格局定义
// ══════════════════════════════════════════════

const GUOLAO_PATTERNS: GuolaoPattern[] = [

  // ═══════════════════════════════
  // 贵格（8种）
  // ═══════════════════════════════

  {
    name: "五星朝元",
    category: "贵格",
    description: "五大行星（木火土金水）齐聚命宫三方或拱照命宫，极为罕见的尊贵格局，主大贵。",
    source: "《果老星宗》格局体系演绎（格局名未见于现有语料，条件为结构化演绎）",
    conditions: [
      { type: "palace_has_star", palace: "命宫", star: "木星" },
      { type: "palace_has_star", palace: "命宫", star: "火星" },
      { type: "palace_has_star", palace: "命宫", star: "土星" },
      { type: "palace_has_star", palace: "命宫", star: "金星" },
      { type: "palace_has_star", palace: "命宫", star: "水星" },
    ],
  },

  {
    name: "四余不侵",
    category: "贵格",
    description: "命宫三方（命/官/福）不受罗睺、计都、月孛侵扰，星盘清纯粹正，主清贵。",
    source: "《果老星宗》格局体系演绎（格局名未见于现有语料，条件为结构化演绎）",
    conditions: [
      { type: "palace_has_star", palace: "命宫", star: "罗睺", negate: true },
      { type: "palace_has_star", palace: "命宫", star: "计都", negate: true },
      { type: "palace_has_star", palace: "命宫", star: "月孛", negate: true },
      { type: "palace_has_star", palace: "官禄", star: "罗睺", negate: true },
      { type: "palace_has_star", palace: "官禄", star: "计都", negate: true },
      { type: "palace_has_star", palace: "福德", star: "罗睺", negate: true },
    ],
  },

  {
    name: "命度主得地",
    category: "贵格",
    description: "命度主星明亮（明/旺），不入陷宫，不逆行，主一生有根基、有主见、有贵人扶持。",
    source: "《果老星宗》格局体系演绎（格局名未见于现有语料，条件为结构化演绎）",
    conditions: [
      { type: "star_brightness", star: "mingDuRuler", value: "明" },
      { type: "star_retrograde", star: "mingDuRuler", negate: true },
    ],
  },

  {
    name: "恩星守命",
    category: "贵格",
    description: "恩星（生我之星）飞入命宫，主得长辈贵人扶持，一生多助力，少年得志。",
    source: "《星学大成·恩星守命必然富贵双全》（B343：语料篇题直锚）",
    conditions: [
      { type: "en_yong_chou_nan", star: "en", palace: "命宫" },
    ],
  },

  {
    name: "官禄主入命",
    category: "贵格",
    description: "官禄宫主星飞入命宫，主功名利禄自来，仕途平顺，一生有官运。",
    source: "《星学大成》（B343：语料「官禄主入命宫须添福夀永无凶」直锚）",
    conditions: [
      { type: "star_in_palace", star: "guanLuRuler", palace: "命宫" },
    ],
  },

  {
    name: "天乙临命",
    category: "贵格",
    description: "紫气（天乙贵人星）临命宫，主一生多贵人暗助，逢凶化吉。",
    source: "《果老星宗》格局体系演绎（格局名未见于现有语料，条件为结构化演绎）",
    conditions: [
      { type: "palace_has_star", palace: "命宫", star: "紫气" },
    ],
  },

  {
    name: "日月夹命",
    category: "贵格",
    description: "太阳太阴分列命宫两侧（相邻宫），阴阳双护，主大贵。",
    source: "《果老星宗·十一曜定格·日月合格》（B343：语料「日月夹命：日月夹命宫，日月夹命主」直锚）",
    conditions: [
      { type: "star_conjunction", star: "太阳", value: "adjacent_to_ming" },
      { type: "star_conjunction", star: "太阴", value: "adjacent_to_ming" },
    ],
  },

  {
    name: "印星护身",
    category: "贵格",
    description: "命度主明亮，且有生扶命度主的印星（同类五行之星）同宫或三合拱照，主有学识、得师长传承。",
    source: "《果老星宗》格局体系演绎（格局名未见于现有语料，条件为结构化演绎）",
    conditions: [
      { type: "star_brightness", star: "mingDuRuler", value: "明" },
      { type: "star_element", star: "mingDuRuler", value: "same_element_companion" },
    ],
  },

  // ═══════════════════════════════
  // 富格（7种）
  // ═══════════════════════════════

  {
    name: "财星入庙",
    category: "富格",
    description: "财帛宫主星入庙（明亮在本垣），主一生财丰裕、经商得利。",
    source: "《果老星宗》格局体系演绎（格局名未见于现有语料，条件为结构化演绎）",
    conditions: [
      { type: "star_brightness", star: "caiBoRuler", value: "明" },
      { type: "star_in_palace", star: "caiBoRuler", palace: "财帛" },
    ],
  },

  {
    name: "田宅主得地",
    category: "富格",
    description: "田宅宫主星明亮得位，主家业兴隆、不动产丰厚。",
    source: "《果老星宗》格局体系演绎（格局名未见于现有语料，条件为结构化演绎）",
    conditions: [
      { type: "star_brightness", star: "tianZhaiRuler", value: "明" },
    ],
  },

  {
    name: "金星在酉宫庙旺",
    category: "富格",
    description: "金星入酉宫（本垣），金白水清，主大富。",
    source: "《果老星宗》格局体系演绎（格局名未见于现有语料，条件为结构化演绎）",
    conditions: [
      { type: "star_in_palace", star: "金星", palace: "酉" },
      { type: "star_brightness", star: "金星", value: "明" },
    ],
  },

  {
    name: "木星入财帛宫",
    category: "富格",
    description: "木星飞入财帛宫且明亮，木为仁寿之星入财宫，主以正道致富。",
    source: "《果老星宗》格局体系演绎（格局名未见于现有语料，条件为结构化演绎）",
    conditions: [
      { type: "palace_has_star", palace: "财帛", star: "木星" },
      { type: "star_brightness", star: "木星", value: "明" },
    ],
  },

  {
    name: "禄存守财帛",
    category: "富格",
    description: "太阳（禄星）明亮守财帛宫，主正财丰厚、俸禄优渥。",
    source: "《天步真原》格局演绎（名未见于现有语料，条件为结构化演绎）",
    conditions: [
      { type: "palace_has_star", palace: "财帛", star: "太阳" },
      { type: "star_brightness", star: "太阳", value: "明" },
    ],
  },

  {
    name: "金水相涵",
    category: "富格",
    description: "金星与水星同宫或六合，金水相生，主聪慧多才，以技艺致富。",
    source: "《果老星宗·十一曜定格·五星合格》（B343：语料「金水相涵：冬生金寒水冷余时昼夜皆吉」直锚；冬生限定未实装，登记）",
    conditions: [
      { type: "star_conjunction", star: "金星", value: "conj_水星" },
    ],
  },

  {
    name: "太阴入田宅",
    category: "富格",
    description: "太阴明亮入田宅宫，主家产丰盈、置产有成。",
    source: "《果老星宗》格局体系演绎（格局名未见于现有语料，条件为结构化演绎）",
    conditions: [
      { type: "palace_has_star", palace: "田宅", star: "太阴" },
      { type: "star_brightness", star: "太阴", value: "明" },
    ],
  },

  // ═══════════════════════════════
  // 寿格（5种）
  // ═══════════════════════════════

  {
    name: "寿元星得地",
    category: "寿格",
    description: "土星（寿星）明亮、不入陷宫，主长寿。土为厚重之星，得地则寿元绵长。",
    source: "《果老星宗》格局体系演绎（格局名未见于现有语料，条件为结构化演绎）",
    conditions: [
      { type: "star_brightness", star: "土星", value: "明" },
      { type: "star_retrograde", star: "土星", negate: true },
    ],
  },

  {
    name: "命主星长寿格",
    category: "寿格",
    description: "命度主星明亮、顺行、不入疾厄宫，主先天体质强健，寿元可期。",
    source: "《果老星宗》格局体系演绎（格局名未见于现有语料，条件为结构化演绎）",
    conditions: [
      { type: "star_brightness", star: "mingDuRuler", value: "明" },
      { type: "star_retrograde", star: "mingDuRuler", negate: true },
      { type: "star_in_palace", star: "mingDuRuler", palace: "疾厄", negate: true },
    ],
  },

  {
    name: "木火通明",
    category: "寿格",
    description: "木星与火星同宫或三合，木火相生通明，主精力充沛、寿而康。",
    source: "《果老星宗·岁星交会·聿斯经》（B343：语料「火乃文明之象，与木同度，谓之木火通明」直锚；语料主文贵，归类寿格待人工校勘，登记）",
    conditions: [
      { type: "star_conjunction", star: "木星", value: "conj_火星" },
    ],
  },

  {
    name: "太阴守身",
    category: "寿格",
    description: "太阴明亮守身宫（即太阴在命宫或身宫），主心性宁静、养生有道。",
    source: "《果老星宗》格局体系演绎（格局名未见于现有语料，条件为结构化演绎）",
    conditions: [
      { type: "palace_has_star", palace: "命宫", star: "太阴" },
      { type: "star_brightness", star: "太阴", value: "明" },
    ],
  },

  {
    name: "紫气东来",
    category: "寿格",
    description: "紫气临命宫或福德宫，紫气为仁寿之星，主寿而安、晚景祥和。",
    source: "《天步真原》格局演绎（名未见于现有语料，条件为结构化演绎）",
    conditions: [
      { type: "palace_has_star", palace: "命宫", star: "紫气" },
    ],
  },

  // ═══════════════════════════════
  // 贱格（6种）
  // ═══════════════════════════════

  {
    name: "四余截路",
    category: "贱格",
    description: "罗睺、计都、月孛截断命宫三方（命/官/福被四余包围），主一生多阻滞、难出头。",
    source: "《果老星宗》格局体系演绎（格局名未见于现有语料，条件为结构化演绎）",
    conditions: [
      { type: "palace_has_star", palace: "命宫", star: "罗睺" },
      { type: "palace_has_star", palace: "官禄", star: "计都" },
    ],
  },

  {
    name: "命度主失陷",
    category: "贱格",
    description: "命度主星暗淡（暗/陷）、或逆行退气，主一生根基薄弱、缺乏主见。",
    source: "《果老星宗》格局体系演绎（格局名未见于现有语料，条件为结构化演绎）",
    conditions: [
      { type: "star_brightness", star: "mingDuRuler", value: "暗" },
    ],
  },

  {
    name: "仇星克命",
    category: "贱格",
    description: "仇星（我克之星，泄我元气）飞入命宫，主劳碌无功、付出多回报少。",
    source: "《果老星宗》格局体系演绎（格局名未见于现有语料，条件为结构化演绎）",
    conditions: [
      { type: "en_yong_chou_nan", star: "chou", palace: "命宫" },
    ],
  },

  {
    name: "难星入命",
    category: "贱格",
    description: "难星（克我之星）飞入命宫，主一生多磨难、逆境频生。",
    source: "《星学大成》（B343：语料「土埋双女火星在巳谓之难星入命」直锚；语料为火星在巳特定例，当前条件泛化为克我之星入命宫，登记）",
    conditions: [
      { type: "en_yong_chou_nan", star: "nan", palace: "命宫" },
    ],
  },

  {
    name: "命宫无主星",
    category: "贱格",
    description: "命宫内无任何七政星曜（仅有四余），主心性漂浮、随波逐流。",
    source: "《果老星宗》格局体系演绎（格局名未见于现有语料，条件为结构化演绎）",
    conditions: [
      { type: "no_star_in_palace", palace: "命宫", value: "七政" },
    ],
  },

  {
    name: "月孛犯命",
    category: "贱格",
    description: "月孛飞入命宫且与命度主形成克战关系，主心性偏激、是非缠身。",
    source: "《果老星宗》格局体系演绎（格局名未见于现有语料，条件为结构化演绎）",
    conditions: [
      { type: "palace_has_star", palace: "命宫", star: "月孛" },
      { type: "star_brightness", star: "mingDuRuler", value: "暗" },
    ],
  },

  // ═══════════════════════════════
  // 凶格（7种）
  // ═══════════════════════════════

  {
    name: "刑星入命",
    category: "凶格",
    description: "火星（刑星）逆行入命宫，主一生多刑伤、官非口舌。",
    source: "《果老星宗》格局体系演绎（格局名未见于现有语料，条件为结构化演绎）",
    conditions: [
      { type: "palace_has_star", palace: "命宫", star: "火星" },
      { type: "star_retrograde", star: "火星" },
    ],
  },

  {
    name: "囚星守身",
    category: "凶格",
    description: "土星（囚星）入身宫（太阴所在宫），主一生受困、施展不开。",
    source: "《果老星宗》格局体系演绎（格局名未见于现有语料，条件为结构化演绎）",
    conditions: [
      { type: "star_conjunction", star: "土星", value: "conj_太阴" },
    ],
  },

  {
    name: "羊刃临命",
    category: "凶格",
    description: "罗睺（羊刃之星）临命宫，主性刚易折、刀兵血光。",
    source: "《果老星宗》格局体系演绎（格局名未见于现有语料，条件为结构化演绎）",
    conditions: [
      { type: "palace_has_star", palace: "命宫", star: "罗睺" },
    ],
  },

  {
    name: "火星刑命主",
    category: "凶格",
    description: "火星与命度主对冲（180°冲），主灾厄刑伤、身体多病。",
    source: "《果老星宗》格局体系演绎（格局名未见于现有语料，条件为结构化演绎）",
    conditions: [
      { type: "star_conjunction", star: "火星", value: "clash_mingDuRuler" },
    ],
  },

  {
    name: "计都临命",
    category: "凶格",
    description: "计都飞入命宫，计都为暗曜蚀星，主暗损、小人暗算、心性阴沉。",
    source: "《星学大成》（B343：语料「计都临命照性逞才能背祖身孤立依髙」直锚）",
    conditions: [
      { type: "palace_has_star", palace: "命宫", star: "计都" },
    ],
  },

  {
    name: "火土同宫",
    category: "凶格",
    description: "火星与土星同宫，燥湿相煎，主疾病刑伤、灾厄不断。",
    source: "《果老星宗·荧惑交会·聿斯经》（B343：语料「火土同宫主性凶，夜荧昼土福偏隆。强宫得地兼行顺，万户侯封食万锺」两义直锚；昼夜/强宫条件未实装，单取凶义，登记）",
    conditions: [
      { type: "star_conjunction", star: "火星", value: "conj_土星" },
    ],
  },

  {
    name: "日月受蚀",
    category: "凶格",
    description: "太阳或太阴与罗睺/计都合相（距离≤6°），日月受掩蚀，主官禄/感情有重大损害。",
    source: "《果老星宗》格局体系演绎（格局名未见于现有语料，条件为结构化演绎）",
    conditions: [
      { type: "star_conjunction", star: "太阳", value: "eclipse" },
    ],
  },

  // ═══════════════════════════════
  // 新增果老格局（补充）
  // ═══════════════════════════════

  // ── 贵格补充 ──

  {
    name: "五星连珠",
    category: "贵格",
    description: "五星（木火土金水）在命盘三方四正内依次相连或拱照，极为罕见的贵格局，主大贵、文武全才。",
    source: "《果老星宗·灵台星格》（B343：语料「五星连珠：五星不必同宫，只得顺布，五位相续而不断者」直锚；语料不必同宫/虚拱，当前条件五星同宫属过度收敛，登记）",
    conditions: [
      { type: "palace_has_star", palace: "命宫", star: "木星" },
      { type: "palace_has_star", palace: "命宫", star: "火星" },
      { type: "palace_has_star", palace: "命宫", star: "土星" },
      { type: "palace_has_star", palace: "命宫", star: "金星" },
      { type: "palace_has_star", palace: "命宫", star: "水星" },
    ],
  },

  {
    name: "命度逢生",
    category: "贵格",
    description: "命度主星得生扶之星（印星/恩星）同宫或三合拱照，主一生得贵人扶持、逢凶化吉。",
    source: "《果老星宗》格局体系演绎（格局名未见于现有语料，条件为结构化演绎）",
    conditions: [
      { type: "star_brightness", star: "mingDuRuler", value: "明" },
      { type: "en_yong_chou_nan", star: "en", palace: "命宫" },
    ],
  },

  {
    name: "用星朝垣",
    category: "贵格",
    description: "用星（我生之星）明亮且居官禄宫或命宫，主自身才华充分发挥、事业有成。",
    source: "《果老星宗》格局体系演绎（格局名未见于现有语料，条件为结构化演绎）",
    conditions: [
      { type: "en_yong_chou_nan", star: "yong", palace: "官禄" },
    ],
  },

  {
    name: "星聚一宫",
    category: "贵格",
    description: "四颗以上七政星曜齐聚命宫或官禄宫，星力汇聚形成强势格局，主大作为。",
    source: "《果老星宗·通元赋·十二字诀》（B343：语料「会：诸星聚一宫一度也」直锚；条件为结构化演绎）",
    conditions: [
      { type: "palace_has_star", palace: "命宫", star: "木星" },
      { type: "palace_has_star", palace: "命宫", star: "金星" },
      { type: "palace_has_star", palace: "命宫", star: "水星" },
      { type: "palace_has_star", palace: "命宫", star: "火星" },
    ],
  },

  {
    name: "福德主守福德",
    category: "贵格",
    description: "福德宫主星回归本宫守护，主福泽深厚、一生安乐少忧。",
    source: "《果老星宗》格局体系演绎（格局名未见于现有语料，条件为结构化演绎）",
    conditions: [
      { type: "star_in_palace", star: "fuDeRuler", palace: "福德" },
      { type: "star_brightness", star: "fuDeRuler", value: "明" },
    ],
  },

  // ── 富格补充 ──

  {
    name: "太阳守官禄",
    category: "富格",
    description: "太阳明亮守官禄宫，主名利双收、以贵致富。",
    source: "《果老星宗》格局体系演绎（格局名未见于现有语料，条件为结构化演绎）",
    conditions: [
      { type: "palace_has_star", palace: "官禄", star: "太阳" },
      { type: "star_brightness", star: "太阳", value: "明" },
    ],
  },

  {
    name: "水木同宫文昌",
    category: "富格",
    description: "水星与木星同宫，水木相生主文昌大利，以学识才华致富。",
    source: "《果老星宗》格局体系演绎（格局名未见于现有语料，条件为结构化演绎）",
    conditions: [
      { type: "star_conjunction", star: "水星", value: "conj_木星" },
      { type: "star_brightness", star: "水星", value: "明" },
    ],
  },

  // ── 寿格补充 ──

  {
    name: "土星入垣得地",
    category: "寿格",
    description: "土星入本垣（子/丑宫）且明亮不逆行，土为厚重寿星，入垣主长寿安康。",
    source: "《果老星宗》格局体系演绎（格局名未见于现有语料，条件为结构化演绎）",
    conditions: [
      { type: "star_in_palace", star: "土星", palace: "子" },
      { type: "star_brightness", star: "土星", value: "明" },
      { type: "star_retrograde", star: "土星", negate: true },
    ],
  },

  {
    name: "命主守疾厄不陷",
    category: "寿格",
    description: "命度主星明亮守疾厄宫而不陷落，主体质强健、善养生而寿。",
    source: "《果老星宗》格局体系演绎（格局名未见于现有语料，条件为结构化演绎）",
    conditions: [
      { type: "star_in_palace", star: "mingDuRuler", palace: "疾厄" },
      { type: "star_brightness", star: "mingDuRuler", value: "明" },
    ],
  },

  // ── 贱格补充 ──

  {
    name: "孤星独立",
    category: "贱格",
    description: "命宫仅有命度主一颗七政星，且无吉曜拱照，主孤独清冷、六亲缘淡。",
    source: "《果老星宗》格局体系演绎（格局名未见于现有语料，条件为结构化演绎）",
    conditions: [
      { type: "palace_has_star", palace: "命宫", star: "罗睺", negate: true },
      { type: "palace_has_star", palace: "命宫", star: "计都", negate: true },
      { type: "star_brightness", star: "mingDuRuler", value: "暗" },
    ],
  },

  {
    name: "难星入限",
    category: "贱格",
    description: "难星（克我之星）入官禄宫或福德宫，主事业多阻力、精神受压抑。",
    source: "《果老星宗》格局体系演绎（格局名未见于现有语料，条件为结构化演绎）",
    conditions: [
      { type: "en_yong_chou_nan", star: "nan", palace: "官禄" },
    ],
  },

  // ── 凶格补充 ──

  {
    name: "四余横截",
    category: "凶格",
    description: "罗睺、计都、月孛、紫气四余星分散在命宫三方四正，截断吉星之力，主一生多波折。",
    source: "《果老星宗》格局体系演绎（格局名未见于现有语料，条件为结构化演绎）",
    conditions: [
      { type: "palace_has_star", palace: "命宫", star: "罗睺" },
      { type: "palace_has_star", palace: "官禄", star: "计都" },
      { type: "palace_has_star", palace: "福德", star: "月孛" },
    ],
  },

  {
    name: "金火相战",
    category: "凶格",
    description: "金星与火星对冲（180°），金被火克销熔，主刑伤带疾、骨肉之伤。",
    source: "《果老星宗》格局体系演绎（格局名未见于现有语料，条件为结构化演绎）",
    conditions: [
      { type: "star_conjunction", star: "金星", value: "clash_火星" },
    ],
  },

  {
    name: "水士交战",
    category: "凶格",
    description: "水星与土星同宫或对冲，土克水而塞滞，主肾疾、耳疾或智识受阻。",
    source: "《果老星宗》格局体系演绎（格局名未见于现有语料，条件为结构化演绎）",
    conditions: [
      { type: "star_conjunction", star: "水星", value: "conj_土星" },
    ],
  },

  {
    name: "日月并明受克",
    category: "凶格",
    description: "太阳太阴均明亮但均受凶曜冲克，主大起大落、官禄与感情双重受捷。",
    source: "《果老星宗》格局体系演绎（格局名未见于现有语料，条件为结构化演绎）",
    conditions: [
      { type: "star_brightness", star: "太阳", value: "明" },
      { type: "star_brightness", star: "太阴", value: "明" },
      { type: "palace_has_star", palace: "命宫", star: "罗睺" },
    ],
  },
];

/** B343：导出格局库快照供对拍测试锁（原零导出、零专测） */
export const GUOLAO_PATTERNS_PRIV: readonly GuolaoPattern[] = GUOLAO_PATTERNS;

// ══════════════════════════════════════════════
// 格局检测引擎
// ══════════════════════════════════════════════

/** 获取特定星曜在地支宫的名称 */
function getStarBranch(chart: AstroChart, starName: string): string {
  const s = chart.stars[starName];
  return s ? (s.branchPalace || s.palaceName) : "";
}

/** 检查星曜是否在指定事项宫 */
function isStarInHouse(chart: AstroChart, starName: string, house: string): boolean {
  const s = chart.stars[starName];
  if (!s) return false;
  const realHouse = house === "子女" ? "男女" : house;
  return s.derivedHouse === realHouse || s.lifePalaceName === realHouse;
}

/** 获取宫主星（按事项宫名） */
function getHouseRuler(chart: AstroChart, house: string): string {
  const realHouse = house === "子女" ? "男女" : house;
  return chart.palaces[realHouse]?.rulerStar || "";
}

/** 解析特殊星名引用 */
function resolveStarRef(chart: AstroChart, ref: string): string {
  if (ref === "mingDuRuler") return chart.mingDuRuler;
  if (ref === "mingGongRuler") return chart.mingGongRuler;
  if (ref === "shenDuRuler") return chart.shenDuRuler;
  if (ref === "shenGongRuler") return chart.shenGongRuler;
  if (ref === "guanLuRuler") return getHouseRuler(chart, "官禄");
  if (ref === "caiBoRuler") return getHouseRuler(chart, "财帛");
  if (ref === "tianZhaiRuler") return getHouseRuler(chart, "田宅");
  if (ref === "fuDeRuler") return getHouseRuler(chart, "福德");
  if (ref === "fuQiRuler") return getHouseRuler(chart, "夫妻");
  return ref;
}

/** 判断两星是否同宫 */
function areConjunct(chart: AstroChart, star1: string, star2: string): boolean {
  const b1 = getStarBranch(chart, star1);
  const b2 = getStarBranch(chart, star2);
  return b1 !== "" && b1 === b2;
}

/** 判断两星是否对冲 */
function areClashing(chart: AstroChart, star1: string, star2: string): boolean {
  const b1 = getStarBranch(chart, star1);
  const b2 = getStarBranch(chart, star2);
  if (!b1 || !b2) return false;
  const CLASH: Record<string, string> = {
    "子": "午", "丑": "未", "寅": "申", "卯": "酉", "辰": "戌", "巳": "亥",
    "午": "子", "未": "丑", "申": "寅", "酉": "卯", "戌": "辰", "亥": "巳",
  };
  return CLASH[b1] === b2;
}

/** 判断星曜是否与命宫相邻 */
function isAdjacentToMing(chart: AstroChart, starName: string): boolean {
  const starBranch = getStarBranch(chart, starName);
  const mingBranch = chart.mingGongName;
  if (!starBranch || !mingBranch) return false;
  const BRANCHES = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
  const sIdx = BRANCHES.indexOf(starBranch);
  const mIdx = BRANCHES.indexOf(mingBranch);
  if (sIdx === -1 || mIdx === -1) return false;
  const diff = Math.abs(sIdx - mIdx);
  return diff === 1 || diff === 11;
}

/** 检查日/月蚀（太阳或太阴与罗睺/计都黄经差≤6°） */
function isEclipse(chart: AstroChart): boolean {
  const sun = chart.stars["太阳"];
  const moon = chart.stars["太阴"];
  const rahu = chart.stars["罗睺"];
  const ketu = chart.stars["计都"];
  if (!sun || !moon || !rahu || !ketu) return false;

  const diff = (lon1: number, lon2: number) => {
    const d = Math.abs(lon1 - lon2) % 360;
    return d > 180 ? 360 - d : d;
  };
  return diff(sun.longitude, rahu.longitude) <= 6 ||
    diff(sun.longitude, ketu.longitude) <= 6 ||
    diff(moon.longitude, rahu.longitude) <= 6 ||
    diff(moon.longitude, ketu.longitude) <= 6;
}

/** 检查命宫是否有七政星 */
function hasRegulatorInMing(chart: AstroChart): boolean {
  const regulators = ["太阳", "太阴", "木星", "火星", "土星", "金星", "水星"];
  return regulators.some(r => isStarInHouse(chart, r, "命宫"));
}

/** 检测单个条件是否满足 */
function evaluateCondition(
  cond: GuolaoCondition,
  chart: AstroChart,
  eycn: EnnYongChouNan | undefined,
): { matched: boolean; detail: string } {
  const negate = cond.negate ?? false;
  let matched = false;
  let detail = "";

  switch (cond.type) {
    case "star_in_palace": {
      const star = resolveStarRef(chart, cond.star || "");
      const palace = cond.palace || "";
      // palace 可能是地支也可能是事项宫
      const starBranch = getStarBranch(chart, star);
      if (["子","丑","寅","卯","辰","巳","午","未","申","酉","戌","亥"].includes(palace)) {
        matched = starBranch === palace;
      } else {
        matched = isStarInHouse(chart, star, palace);
      }
      detail = `${star}${matched ? "在" : "不在"}${palace}`;
      break;
    }

    case "star_brightness": {
      const star = resolveStarRef(chart, cond.star || "");
      const s = chart.stars[star];
      const targetVal = cond.value as string;
      if (s) {
        if (targetVal === "明") matched = s.brightness === "明";
        else if (targetVal === "暗") matched = s.brightness === "暗" || s.brightness === "半";
        else matched = s.brightness === targetVal;
      }
      detail = `${star}亮度=${s?.brightness || "无"}(要求${targetVal})`;
      break;
    }

    case "star_conjunction": {
      const star1 = cond.star || "";
      const val = cond.value as string;
      if (val === "eclipse") {
        matched = isEclipse(chart);
        detail = `日月蚀检查: ${matched ? "发生蚀" : "无蚀"}`;
      } else if (val === "adjacent_to_ming") {
        matched = isAdjacentToMing(chart, star1);
        detail = `${star1}${matched ? "邻" : "不邻"}命宫`;
      } else if (val?.startsWith("conj_")) {
        const star2 = resolveStarRef(chart, val.replace("conj_", ""));
        matched = areConjunct(chart, star1, star2);
        detail = `${star1}与${star2}${matched ? "同宫" : "不同宫"}`;
      } else if (val?.startsWith("clash_")) {
        const star2 = resolveStarRef(chart, val.replace("clash_", ""));
        matched = areClashing(chart, star1, star2);
        detail = `${star1}与${star2}${matched ? "对冲" : "不对冲"}`;
      }
      break;
    }

    case "palace_has_star": {
      const palace = cond.palace || "";
      const star = cond.star || "";
      matched = isStarInHouse(chart, star, palace);
      detail = `${star}${matched ? "在" : "不在"}${palace}`;
      break;
    }

    case "no_star_in_palace": {
      const palace = cond.palace || "";
      if (cond.value === "七政") {
        matched = !hasRegulatorInMing(chart);
        if (palace !== "命宫") {
          const regulators = ["太阳", "太阴", "木星", "火星", "土星", "金星", "水星"];
          matched = !regulators.some(r => isStarInHouse(chart, r, palace));
        }
      }
      detail = `${palace}宫${matched ? "无" : "有"}七政星`;
      break;
    }

    case "star_retrograde": {
      const star = resolveStarRef(chart, cond.star || "");
      const s = chart.stars[star];
      matched = s?.isRetrograde ?? false;
      detail = `${star}${matched ? "逆行" : "顺行"}`;
      break;
    }

    case "en_yong_chou_nan": {
      const role = cond.star; // "en" | "yong" | "chou" | "nan"
      const palace = cond.palace || "命宫";
      if (eycn) {
        let targetStars: string[] = [];
        if (role === "en") targetStars = eycn.enStars;
        else if (role === "yong") targetStars = eycn.yongStars;
        else if (role === "chou") targetStars = eycn.chouStars;
        else if (role === "nan") targetStars = eycn.nanStars;
        matched = targetStars.some(s => isStarInHouse(chart, s, palace));
        detail = `${role}星${matched ? "入" : "未入"}${palace}`;
      }
      break;
    }

    case "star_element": {
      const star = resolveStarRef(chart, cond.star || "");
      const el = STAR_EL[star];
      if (cond.value === "same_element_companion" && el && eycn) {
        // 检查是否有同五行之星在命宫同宫或三合
        const companion = eycn.yongStars.find(s => s !== star && chart.stars[s]);
        if (companion) {
          matched = areConjunct(chart, star, companion);
        }
      }
      detail = `${star}五行=${el || "无"}(同元素伴星=${matched})`;
      break;
    }

    case "seasonal_strength":
    case "day_night":
      detail = `${cond.type}检查(简化)`;
      matched = true;
      break;
  }

  // 处理 negate
  if (negate) {
    matched = !matched;
    detail += "(取反)";
  }

  return { matched, detail };
}

// ══════════════════════════════════════════════
// 主函数：检测所有果老格局
// ══════════════════════════════════════════════

/**
 * 检测命盘中的果老格局
 * @param chart 星盘数据
 * @returns DetectedGuolaoPattern[]
 */
export function detectGuolaoPatterns(chart: AstroChart): DetectedGuolaoPattern[] {
  const eycn = chart.ennYongChouNan;
  const results: DetectedGuolaoPattern[] = [];

  for (const pattern of GUOLAO_PATTERNS) {
    const matchedConditions: string[] = [];
    let allMatched = true;
    let matchCount = 0;

    for (const cond of pattern.conditions) {
      const { matched, detail } = evaluateCondition(cond, chart, eycn);
      if (matched) {
        matchCount++;
        matchedConditions.push(detail);
      } else {
        // 对于 negate 类条件，"不匹配"即是满足
        if (!cond.negate) {
          allMatched = false;
        }
      }
    }

    // 格局成立 = 所有条件均通过（含 negate 逻辑）
    if (allMatched && matchCount === pattern.conditions.length) {
      // 计算置信度与分数修正
      let confidence = 0.85;
      let scoreModifier = 0;

      switch (pattern.category) {
        case "贵格": scoreModifier = 12; confidence = 0.88; break;
        case "富格": scoreModifier = 10; confidence = 0.85; break;
        case "寿格": scoreModifier = 8;  confidence = 0.82; break;
        case "贱格": scoreModifier = -10; confidence = 0.80; break;
        case "凶格": scoreModifier = -12; confidence = 0.82; break;
      }

      // 如果命度主明亮，贵格加分更多
      const mingStar = chart.stars[chart.mingDuRuler];
      if (mingStar?.brightness === "明" && (pattern.category === "贵格" || pattern.category === "富格")) {
        scoreModifier += 3;
        confidence = Math.min(0.95, confidence + 0.05);
      }

      results.push({
        pattern,
        matched: true,
        matchedConditions,
        confidence,
        scoreModifier,
      });
    }
  }

  // 按类别和置信度排序
  const categoryOrder: Record<GuolaoCategory, number> = {
    "贵格": 0, "富格": 1, "寿格": 2, "贱格": 3, "凶格": 4,
  };
  results.sort((a, b) => {
    const ca = categoryOrder[a.pattern.category];
    const cb = categoryOrder[b.pattern.category];
    if (ca !== cb) return ca - cb;
    return b.confidence - a.confidence;
  });

  return results;
}

/**
 * 汇总格局检测结果
 */
/**
 * 把果老格局汇总成一段文字。
 *
 * @unwired 已知未接线（B4852）：主链消费**结构化**格局列表（面板/导出自行排版），文字汇总无读者。
 */
export function summarizeGuolaoPatterns(patterns: DetectedGuolaoPattern[]): string {
  if (patterns.length === 0) return "未检出明显果老格局。";

  const auspicious = patterns.filter(p => ["贵格", "富格", "寿格"].includes(p.pattern.category));
  const inauspicious = patterns.filter(p => ["贱格", "凶格"].includes(p.pattern.category));

  const parts: string[] = [];
  parts.push(`共检出${patterns.length}种果老格局`);
  if (auspicious.length > 0) {
    parts.push(`吉格${auspicious.length}种（${auspicious.map(p => p.pattern.name).join("、")}）`);
  }
  if (inauspicious.length > 0) {
    parts.push(`凶格${inauspicious.length}种（${inauspicious.map(p => p.pattern.name).join("、")}）`);
  }

  return parts.join("；") + "。";
}
