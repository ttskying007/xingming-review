/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 紫微斗数格局判定系统
 *
 * 收录100+种格局，分四个等级：
 * - 上格(superior)：紫府同宫、日月并明、机月同梁等20种
 * - 中格(middle)：石中隐玉、雄宿朝元等30种
 * - 下格(inferior)：命无正曜、杀破狼无吉等20种
 * - 特殊格局(special)：马头带箭、昌贪同宫等30+种
 *
 * 格局判定基于命盘星曜分布、庙旺利陷、四化、三方四正等条件综合判断。
 */

import type { ZiweiChart, ZiweiPalace } from "./ziwei_engine.ts";
import { getPalaceByName, getStarsInSanFangSiZheng } from "./ziwei_engine.ts";
import { getSanFangSiZheng, getDuiGong } from "./ziwei_palace_config.ts";
import { BRIGHTNESS_TABLE } from "./ziwei_stars.ts";
import { NAYIN_MAP } from "../bazi/ganzhi.ts";
import { perfStart, perfEnd } from "../utils/perf_logger.ts";

// ============================================================================
// 接口定义
// ============================================================================

export type PatternLevel = "superior" | "middle" | "inferior" | "special";

export type PatternConditionType =
  | "star_in_palace"    // 星在某宫
  | "star_brightness"   // 星的亮度匹配
  | "star_combination"  // 多星同宫
  | "hua_in_palace"     // 四化在某宫
  | "no_evil"           // 某宫无煞
  | "triple_harmony"    // 三方会照
  | "has_evil"          // 某宫有煞
  | "star_in_sanfang"   // 星在命宫三方四正
  | "palace_empty"      // 某宫空宫(无主星)
  // B287 新增（《紫微斗数全书·四等诀》夹贵/夹败/朝斗诸格所需）
  | "star_any_in_palace"   // starNames 任一星在某宫（夹格：一侧任一）
  | "hua_any_in_palace"    // huaTypes 任一化星在某宫（科权禄夹命）
  | "star_any_in_sanfang"  // starNames 任一星在命宫三方四正（左右朝垣/文星朝命）
  | "hua_any_in_sanfang"   // huaTypes 任一化星在命宫三方四正（甲第登庸：权禄来朝）
  | "ming_gong_dizhi"     // 命宫地支在 dizhiList 中（仰面朝斗/对面朝斗：子午安命）
  // B2463 新增（《紫微斗数全书》第616篇 论三方加会格局·甲段）
  | "ming_star_brightness" // 命宫主星亮度：任一(all=false)或全部(all=true)主星亮度匹配
  // B2467 新增（《紫微斗数全书》第611篇 看命捷法甲段）
  | "nayin_star_state"   // 年柱纳音五行→主星状态：得地(brightnessList 任一)或贵人同宫为吉
  | "star_in_dizhi_any"  // B2472: starNames 任一星在 dizhiList 任一地支宫（昌曲巳亥阳地等）
  | "any_star_in_palace" // B2473: starNames 任一星在指定宫（左右扶持等 OR 语义）
  | "mingzhu_de_di"     // B2474: 命主星坐命+庙旺得+吉会同宫（第611篇乙段）
  | "star_de_di"        // B2478: starNames 任一星坐命+亮度得地+吉会同宫（第611篇丙段帝相/太阳/太阴）
  // B290 新增（夹格方位互换：B287 遗留修正）
  | "star_flanking"        // starNames 任一成员在目标宫两侧邻宫（兄弟+父母）各得其一，方位互换合法
  | "hua_flanking"         // huaTypes 任一化星在目标宫两侧邻宫各得其一，方位互换合法
  // B2968 新增（《紫微斗数全书·定贫贱局》L627-636 八格所需）
  | "misc_star_any_in_palace" // starNames 任一杂曜（miscStars，如空亡星天空/截空/旬空）在指定宫——getAllStarsInPalace 不含 miscStars 故独立判
  | "star_pair_same_palace"   // starNames[0] 与其余任一星同宫（跨 main/aux/sha/misc 全类别；不填 palaceName 时任意宫）
  | "sha_xian_in_palace"      // starNames（默认四杀）任一坐守指定宫且居陷位（SHA_XIAN_DIZHI 陷位表）
  // B2972 新增（《紫微斗数全书·定富局》L593-600 五格所需）
  | "sole_main_star"           // 指定宫主星恰为一颗且为 starName（他星皆无）——金灿光辉「太阳单守，命在午宫」
  | "palace_dizhi"             // 事项宫名(palaceName)的地支∈dizhiList——「太阴子宫守田宅」类宫位双重约束（dizhi 参数会短路 palaceName，故独立成条件）
  | "year_stem_ming_dizhi"     // B2981: 年干∈stemGroup 且 命宫地支∈dizhiList（女命骨髄赋 L2243 廉贞清白年干分野：甲己庚癸↔申酉亥子 / 丙辛乙戊↔寅卯巳午）
  | "misc_star_all_in_palace"; // 杂曜扩展扫描占位（kongwangAll=true 时 misc_star_any_in_palace 改全空亡系扫描）——荫印拱身「勿坐空亡」破格

export interface PatternCondition {
  type: PatternConditionType;
  starName?: string;
  palaceName?: string;        // 事项宫名(命宫/财帛...)，默认命宫
  dizhi?: string;             // 地支宫名(子/丑/寅...)
  brightness?: string[];     // 可接受的亮度等级
  combinationStars?: string[];
  huaType?: string;           // 化禄/化权/化科/化忌
  starNames?: string[];       // B287: star_any_in_palace / star_any_in_sanfang 任一匹配；B2968 star_pair_same_palace 首星+其余任一同宫
  palaceNames?: string[];     // B2968: 多宫任一（star_any_in_palace / sha_xian_in_palace 支持，「守身命」类格：身宫+命宫任一）
  huaTypes?: string[];        // B287: hua_any_in_palace / hua_any_in_sanfang 任一匹配
  dizhiList?: string[];       // B287: ming_gong_dizhi 命宫地支任一匹配
  requireMingGong?: boolean;  // 三方四正必须包含命宫(用于triple_harmony)
  allStars?: boolean;         // B2463: ming_star_brightness 命宫主星全部匹配（默认任一）
  // B2467: nayin_star_state —— 年柱纳音五行→主星映射（只收《全书》第611篇甲段原文明示两例：
  //  金→武曲（甲子乙丑海中金例）、土→巨门（乙段注「巨门属土」例），其余五行原文未明示不臆造）
  nayinStarMap?: Record<string, string>;
  brightnessList?: string[];  // 主星得地亮度（庙/旺）
  companionStars?: string[];  // 贵人同宫判定（魁钺等）
  requireEvil?: boolean;      // B2467: true 时改判凶态——主星与七杀同宫或化忌同宫（「刑忌同缠」）
  kongwangAll?: boolean;      // B2972: misc_star_any_in_palace 扫描改全空亡系四星（天空/截空/旬空/截路）任一即中——荫印拱身破格「勿坐空亡」
  stemGroup?: string[];       // B2981: year_stem_ming_dizhi 年干组（如 ['甲','己','庚','癸']）
}

export interface ZiweiPattern {
  name: string;
  level: PatternLevel;
  conditions: PatternCondition[];
  breakConditions: PatternCondition[];
  description: string;
  interpretation: string;
  source: string;
  affectedDomains: string[];
  /** 来源可信度标注：traditional=古籍传统格局, systematic_extrapolation=系统推演格局 */
  sourceVerification?: 'traditional' | 'systematic_extrapolation';
  /** 来源URL（如维基文库古籍链接） */
  sourceUrl?: string;
  /** 性别限制：仅适用于特定性别，不填则男女通用 */
  gender?: 'male' | 'female';
  /** 是否需要三方四正完整检查 */
  tripleCheck?: boolean;
  /** 三方四正中必须出现的星曜 */
  requiredTriple?: string[];
  /** 三方四正中禁忌的煞星（出现则破格） */
  forbiddenTriple?: string[];
  /** 是否使用完整检查（含三方四正+煞星过滤） */
  completeCheck?: boolean;
  /** B287: 古籍原文诗诀直录（如有），不作判定依据仅作语料留档 */
  poem?: string;
}

export interface DetectedPattern {
  name: string;
  level: PatternLevel;
  description: string;
  interpretation: string;
  source: string;
  affectedDomains: string[];
  broken: boolean;
  breakReason?: string;
  /** 来源可信度标注 */
  sourceVerification?: 'traditional' | 'systematic_extrapolation';
  /** 救应信息（破格后检查） */
  rescued?: boolean;
  rescueInfo?: PatternRescueResult;
}

// ============================================================================
// 破格救应机制（来自《斗数宣微》）
// ============================================================================

export interface PatternRescue {
  patternName: string;      // 被破的格局名
  breakCondition: string;   // 破格条件
  rescueCondition: string;  // 救应条件
  rescueEffect: string;     // 救应效果
  /** 救应检查函数 */
  checkRescue: (chart: ZiweiChart, starPosMap: StarPositionMap) => boolean;
}

export interface PatternRescueResult {
  rescueName: string;
  rescueEffect: string;
  rescuedStars: string[];
  analysis: string;
}

// ============================================================================
// 格局数据
// ============================================================================

export const ZIWEI_PATTERNS: ZiweiPattern[] = [
  // ===== 上格（20种）=====
  { name: "紫府同宫", level: "superior",
    conditions: [{ type: "star_combination", combinationStars: ["紫微", "天府"], palaceName: "命宫" }],
    breakConditions: [{ type: "has_evil", palaceName: "命宫" }],
    description: "紫微天府同守命宫",
    interpretation: "紫微帝星与天府令星同宫，得辅弼拱照则大贵，主权财兼备。语证：《全书·骨髓赋》「紫府同宫终身福厚」（wikisource）",
    source: "《紫微斗数全书》", affectedDomains: ["命格", "事业", "财运"],
    tripleCheck: true, requiredTriple: ["紫微", "天府"], forbiddenTriple: ["擎羊", "陀罗", "火星", "铃星", "地空", "地劫"], completeCheck: true },
  { name: "日月并明", level: "superior",
    conditions: [
      { type: "star_brightness", starName: "太阳", brightness: ["庙", "旺"] },
      { type: "star_brightness", starName: "太阴", brightness: ["庙", "旺"] },
    ],
    breakConditions: [{ type: "has_evil", palaceName: "命宫" }],
    description: "太阳太阴皆庙旺",
    interpretation: "日月并明，二曜辉映，主名利双收，声名远播。语证：《全书》「合方会照，即日月并明格，贵格」「论日月并明格者，财官迁移三方守照者是也」（quanshu）",
    source: "《太微赋》", affectedDomains: ["命格", "事业", "名声"],
    tripleCheck: true, requiredTriple: ["太阳", "太阴"], forbiddenTriple: ["擎羊", "陀罗", "火星", "铃星"], completeCheck: true },
  { name: "机月同梁", level: "superior",
    conditions: [{ type: "triple_harmony", combinationStars: ["天机", "太阴", "天同", "天梁"], requireMingGong: true }],
    breakConditions: [{ type: "has_evil", palaceName: "命宫" }],
    description: "天机、太阴、天同、天梁三方会照命宫",
    interpretation: "机月同梁格，主稳重谋略，宜公教文职，做事有条理。语证：《全书·骨髓赋》「机月同梁作吏人，命在寅申方论」（quanshu；wikisource 作「破军宜出外，机月同梁作吏人」）",
    source: "《紫微斗数全书》", affectedDomains: ["命格", "事业"],
    tripleCheck: true, requiredTriple: ["天机", "太阴", "天同", "天梁"], forbiddenTriple: ["擎羊", "陀罗", "火星", "铃星", "地空", "地劫"], completeCheck: true },
  { name: "府相朝垣", level: "superior",
    conditions: [
      { type: "star_in_sanfang", starName: "天府" },
      { type: "star_in_sanfang", starName: "天相" },
    ],
    breakConditions: [{ type: "has_evil", palaceName: "命宫" }],
    description: "天府天相朝照命宫",
    interpretation: "府相朝垣，天府财库与天相印星拱命，主富贵双全。语证：《全书》「府相朝垣，千锺食禄」（quanshu）",
    source: "《紫微斗数全书》", affectedDomains: ["命格", "财运", "事业"],
    tripleCheck: true, requiredTriple: ["天府", "天相"], forbiddenTriple: ["擎羊", "陀罗", "火星", "铃星", "地空", "地劫"], completeCheck: true },
  { name: "日照雷门", level: "superior",
    // B2975 判义定谳：L602「日在卯守命是也」守命义——dizhi 短路旧判「太阳在卯宫不限宫名」过宽
    conditions: [{ type: "ming_gong_dizhi", dizhiList: ["卯"] },
                 { type: "star_in_palace", starName: "太阳", palaceName: "命宫" },
                 { type: "star_brightness", starName: "太阳", brightness: ["庙"] }],
    breakConditions: [{ type: "has_evil", palaceName: "命宫" }],
    description: "太阳在卯宫(庙旺)坐命",
    interpretation: "日照雷门，旭日东升，主光明磊落，少年得志。语证：《全书》「日照雷门，子辰卯地昼」；「日照雷门，指太阳在卯」",
    source: "《诸星问答论》", affectedDomains: ["命格", "事业"],
    tripleCheck: true, forbiddenTriple: ["擎羊", "陀罗", "火星", "铃星"], completeCheck: true },
  { name: "金舆扶驾", level: "superior",
    conditions: [{ type: "star_in_palace", starName: "紫微", palaceName: "命宫" },
                 { type: "star_in_palace", starName: "左辅", palaceName: "命宫" },
                 { type: "star_in_palace", starName: "右弼", palaceName: "命宫" }],
    breakConditions: [{ type: "has_evil", palaceName: "命宫" }],
    description: "紫微坐命，左辅右弼同宫夹辅",
    interpretation: "金舆扶驾，帝星有辅弼扶持，主贵人相助，事业顺遂。语证：《全书》「金舆扶驾 紫微守命前后有」",
    source: "《太微赋》", affectedDomains: ["命格", "贵人"],
    tripleCheck: true, requiredTriple: ["紫微", "左辅", "右弼"], forbiddenTriple: ["擎羊", "陀罗", "火星", "铃星", "地空", "地劫"], completeCheck: true },
  { name: "极向离明", level: "superior",
    // B2975 判义定谳：帝星居离明位守命（骨髓赋「紫微在午」通义守命）
    conditions: [{ type: "ming_gong_dizhi", dizhiList: ["午"] },
                 { type: "star_in_palace", starName: "紫微", palaceName: "命宫" },
                 { type: "star_brightness", starName: "紫微", brightness: ["庙"] }],
    breakConditions: [{ type: "has_evil", palaceName: "命宫" }],
    description: "紫微在午宫(庙)坐命",
    interpretation: "极向离明，紫微帝星居正南离位，主大贵至尊。语证（B2975 派生）：《全书》「紫微居午无刑忌，甲丁己命至公卿」（quanshu）",
    source: "《紫微斗数全书》", affectedDomains: ["命格", "事业"],
    tripleCheck: true, forbiddenTriple: ["擎羊", "陀罗", "火星", "铃星", "地空", "地劫"], completeCheck: true },
  { name: "辅弼拱主", level: "superior",
    conditions: [{ type: "star_in_palace", starName: "紫微", palaceName: "命宫" },
                 { type: "star_in_palace", starName: "左辅", palaceName: "迁移" },
                 { type: "star_in_palace", starName: "右弼", palaceName: "迁移" }],
    breakConditions: [],
    description: "紫微坐命，左辅右弼分列命迁二宫",
    interpretation: "辅弼拱主，帝星得辅弼前后拱卫，主有贵人扶持。语证：《全书》「辅弼拱主 紫微守命二星来」",
    source: "《太微赋》", affectedDomains: ["命格", "贵人"] },
  { name: "坐贵向贵", level: "superior",
    conditions: [{ type: "star_in_palace", starName: "天魁", palaceName: "命宫" },
                 { type: "star_in_palace", starName: "天钺", palaceName: "迁移" }],
    breakConditions: [],
    description: "天魁坐命，天钺在迁移(对宫)",
    interpretation: "坐贵向贵，魁钺分列命迁，主一生贵人不断，逢凶化吉。语证：《全书》「坐贵向贵 谓魁钺在命迭相」",
    source: "《紫微斗数全书》", affectedDomains: ["命格", "贵人"] },
  { name: "三奇嘉会", level: "superior",
    conditions: [
      { type: "hua_in_palace", huaType: "化禄", palaceName: "命宫" },
      { type: "hua_in_palace", huaType: "化权", palaceName: "命宫" },
      { type: "hua_in_palace", huaType: "化科", palaceName: "命宫" },
    ],
    breakConditions: [{ type: "hua_in_palace", huaType: "化忌", palaceName: "命宫" }],
    description: "化禄、化权、化科三奇会于命宫三方",
    interpretation: "三奇嘉会，禄权科三吉化聚于命宫，主大富大贵，一生顺遂。语证：《全书》「禄权科三奇嘉会为上吉」（quanshu）",
    source: "《紫微斗数全书》", affectedDomains: ["命格", "财运", "事业", "名声"],
    tripleCheck: true, forbiddenTriple: ["擎羊", "陀罗", "火星", "铃星", "地空", "地劫"], completeCheck: true },
  { name: "天府朝垣", level: "superior",
    conditions: [{ type: "star_in_sanfang", starName: "天府" }],
    breakConditions: [{ type: "has_evil", palaceName: "命宫" }],
    description: "天府在命宫三方四正朝照",
    interpretation: "天府朝垣，财库星拱命，主一生财禄丰足（注：格局名不见于现库古籍原文，按推断格局标注）",
    source: "《太微赋》（待核）", sourceVerification: "systematic_extrapolation", affectedDomains: ["命格", "财运"],
    tripleCheck: true, requiredTriple: ["天府"], forbiddenTriple: ["擎羊", "陀罗", "地空", "地劫"], completeCheck: true },
  { name: "日月夹命", level: "superior",
    conditions: [{ type: "star_flanking", starNames: ["太阳", "太阴"], palaceName: "命宫" }],
    breakConditions: [],
    description: "太阳太阴分列命宫两侧夹命（两侧任一排列均成立，B290 方位互换修正）",
    interpretation: "日月夹命，二曜夹辅命宫，主声名显赫，光华照人。语证：《全书》「府夹命，有日月夹命，有昌曲夹命」段；《全书》「日月夹命夹财加吉曜」。B290 修正：原典未限定日居何侧，旧版硬编码太阳必在兄弟宫致反向真盘漏判，改两侧各得其一",
    source: "《紫微斗数全书》", affectedDomains: ["命格", "名声"] },
  { name: "左右同宫", level: "superior",
    conditions: [{ type: "star_combination", combinationStars: ["左辅", "右弼"], palaceName: "命宫" }],
    breakConditions: [{ type: "has_evil", palaceName: "命宫" }],
    description: "左辅右弼同在命宫",
    interpretation: "左右同宫，辅弼二星并临命宫，主得力助手多，人际和谐。语证：《全书》「左右同宫披绯衣紫，辰戌」",
    source: "《太微赋》", affectedDomains: ["命格", "贵人", "人际"],
    tripleCheck: true, requiredTriple: ["左辅", "右弼"], forbiddenTriple: ["擎羊", "陀罗", "地空", "地劫"], completeCheck: true },
  { name: "魁钺夹命", level: "superior",
    conditions: [{ type: "star_flanking", starNames: ["天魁", "天钺"], palaceName: "命宫" }],
    breakConditions: [],
    description: "天魁天钺分列命宫两侧夹命（两侧任一排列均成立，B290 方位互换修正）",
    interpretation: "魁钺夹命，贵人星夹辅命宫，主一生贵人扶持，逢凶化吉。语证：《全书》「魁钺夹命为奇格 如命安」，B290 修正：魁钺安星依年干左右顺逆，何侧居魁不定，旧版硬编码方位致漏判",
    source: "《紫微斗数全书》", affectedDomains: ["命格", "贵人"] },
  { name: "科权禄拱", level: "superior",
    conditions: [
      { type: "hua_in_palace", huaType: "化科", palaceName: "命宫" },
      { type: "hua_in_palace", huaType: "化权", palaceName: "财帛" },
      { type: "hua_in_palace", huaType: "化禄", palaceName: "官禄" },
    ],
    breakConditions: [],
    description: "化科在命、化禄在财、化权在官，三方拱照",
    interpretation: "科权禄拱命，三吉化分居命财官三宫，主名利权三得。语证：《全书》「科权禄拱，定为扳桂之高」（quanshu）；「科权禄拱名誉昭彰」（wikisource）",
    source: "《太微赋》", affectedDomains: ["命格", "事业", "财运", "名声"],
    tripleCheck: true, forbiddenTriple: ["化忌", "擎羊", "陀罗", "地空", "地劫"], completeCheck: true },
  { name: "禄马交驰", level: "superior",
    conditions: [{ type: "star_in_sanfang", starName: "禄存" },
                 { type: "star_in_sanfang", starName: "天马" }],
    breakConditions: [],
    description: "禄存与天马在命宫三方四正交会",
    interpretation: "禄马交驰，财禄与驿马交会，主在外发财，动中得利。语证：《全书》「同宫，叫禄马交驰，又叫折鞭马」",
    source: "《紫微斗数全书》", affectedDomains: ["财运", "迁移"],
    tripleCheck: true, requiredTriple: ["禄存", "天马"], forbiddenTriple: ["地空", "地劫"] },
  { name: "明珠出海", level: "superior",
    conditions: [{ type: "star_brightness", starName: "太阳", brightness: ["庙"] },
                 { type: "star_brightness", starName: "太阴", brightness: ["庙", "旺"] }],
    breakConditions: [{ type: "has_evil", palaceName: "命宫" }],
    description: "太阳庙旺、太阴庙旺，二曜辉映",
    interpretation: "明珠出海，日月皆明，光华四射，主才华出众，名扬四海（注：格局名不见于现库古籍原文，按推断格局标注）",
    source: "《诸星问答论》（待核）", sourceVerification: "systematic_extrapolation", affectedDomains: ["命格", "名声", "才华"],
    tripleCheck: true, forbiddenTriple: ["擎羊", "陀罗", "火星", "铃星", "地空", "地劫"], completeCheck: true },
  { name: "月朗天门", level: "superior",
    // B2975 判义定谳：L603「月在亥守命是也」守命义
    conditions: [{ type: "ming_gong_dizhi", dizhiList: ["亥"] },
                 { type: "star_in_palace", starName: "太阴", palaceName: "命宫" },
                 { type: "star_brightness", starName: "太阴", brightness: ["庙"] }],
    breakConditions: [{ type: "has_evil", palaceName: "命宫" }],
    description: "太阴在亥宫(庙)坐命",
    interpretation: "月朗天门，太阴居亥宫庙地，主清贵之命，才华洋溢。语证：《全书》「月朗天门于亥地，登云」；「月朗天门指太阴在亥宫」",
    source: "《紫微斗数全书》", affectedDomains: ["命格", "才华"],
    tripleCheck: true, forbiddenTriple: ["擎羊", "陀罗", "火星", "铃星", "地空", "地劫"], completeCheck: true },
  { name: "将星得地", level: "superior",
    conditions: [{ type: "star_in_palace", starName: "七杀", palaceName: "命宫" },
                 { type: "star_brightness", starName: "七杀", brightness: ["庙", "旺"] }],
    breakConditions: [{ type: "has_evil", palaceName: "命宫" }],
    description: "七杀在庙旺之地坐命",
    interpretation: "将星得地，七杀庙旺坐命，主武职显贵，有开创之力。语证：《全书》「南斗将星，遇帝为权」",
    source: "《诸星问答论》", affectedDomains: ["命格", "事业"],
    tripleCheck: true, requiredTriple: ["七杀"], forbiddenTriple: ["地空", "地劫"], completeCheck: true },
  { name: "贪武同行", level: "superior",
    conditions: [{ type: "star_combination", combinationStars: ["贪狼", "武曲"], palaceName: "命宫" },
                 { type: "star_brightness", starName: "武曲", brightness: ["庙", "旺"] }],
    breakConditions: [{ type: "has_evil", palaceName: "命宫" }],
    description: "武曲贪狼同宫坐命，武曲庙旺",
    interpretation: "贪武同行，武贪同宫得地，主文武兼备，晚年发福。语证：《全书》「贪武同行晚景边臣服」；「贪武同行在财帛宫或田」",
    source: "《紫微斗数全书》", affectedDomains: ["命格", "事业", "财运"],
    tripleCheck: true, requiredTriple: ["武曲", "贪狼"], forbiddenTriple: ["擎羊", "陀罗", "地空", "地劫"], completeCheck: true },

  // ===== 中格（30种）=====
  { name: "石中隐玉", level: "middle",
    // B2975 判义定谳：L502「命在子午逢巨门是也」双宫守命（旧只子+不限宫名双误）；L503 无庙限删 brightness
    conditions: [{ type: "ming_gong_dizhi", dizhiList: ["子", "午"] },
                 { type: "star_in_palace", starName: "巨门", palaceName: "命宫" }],
    breakConditions: [{ type: "has_evil", palaceName: "命宫" }],
    description: "巨门在子宫(旺)坐命",
    interpretation: "石中隐玉，巨门居子旺地，主内含才华，需历练方显。语证：《全书》「于身命为石中隐玉格，更会禄科」",
    source: "《紫微斗数全书》", affectedDomains: ["命格", "才华"],
    tripleCheck: true, forbiddenTriple: ["擎羊", "陀罗", "火星", "铃星", "地空", "地劫"], completeCheck: true },
  { name: "雄宿朝元", level: "middle",
    // B2975 判义定谳：L2231「廉贞申未宫无杀富贵声扬播远名 雄宿朝元格」双宫；原文限「无杀」无庙限
    conditions: [{ type: "ming_gong_dizhi", dizhiList: ["申", "未"] },
                 { type: "star_in_palace", starName: "廉贞", palaceName: "命宫" }],
    breakConditions: [{ type: "has_evil", palaceName: "命宫" }],
    description: "廉贞在申未宫坐命无杀",
    interpretation: "雄宿朝元，廉贞居申旺地，主权贵武职，刚毅果决（注：格局名不见于现库古籍原文，按推断格局标注）",
    source: "《诸星问答论》（待核）", sourceVerification: "systematic_extrapolation", affectedDomains: ["命格", "事业"],
    tripleCheck: true, forbiddenTriple: ["擎羊", "陀罗", "地空", "地劫"], completeCheck: true },
  { name: "壁合拱照", level: "middle",
    conditions: [{ type: "star_in_palace", starName: "左辅", palaceName: "迁移" },
                 { type: "star_in_palace", starName: "右弼", palaceName: "迁移" }],
    breakConditions: [],
    description: "左辅右弼在迁移宫拱照命宫",
    interpretation: "壁合拱照，辅弼二星在对宫拱命，主外出得贵，人际广泛",
    source: "《太微赋》", affectedDomains: ["命格", "贵人", "迁移"] },
  { name: "文桂文华", level: "middle",
    conditions: [{ type: "star_in_palace", starName: "文昌", palaceName: "命宫" },
                 { type: "hua_in_palace", huaType: "化科", palaceName: "命宫" }],
    breakConditions: [{ type: "has_evil", palaceName: "命宫" }],
    description: "文昌在命宫且化科",
    interpretation: "文桂文华，文昌化科坐命，主文才出众，考试顺利。语证：《全书·骨髓赋》「文桂文华九重贵显」",
    source: "《紫微斗数全书》", affectedDomains: ["命格", "学业", "名声"],
    tripleCheck: true, requiredTriple: ["文昌"], forbiddenTriple: ["擎羊", "陀罗", "火星", "铃星", "地空", "地劫"], completeCheck: true },
  // B2972 修正：《定富局》L594「财荫夹印 相守命武梁来夹是也，田宅宫亦然」——
  // 夹星=武曲+天梁（非禄存）；天相守命宫（田宅宫亦然=事项宫扩展，本格主断守命）；两侧邻宫各得其一（方位互换合法）。
  // 旧版「禄存在兄弟宫单侧夹」星与方位双误（星象红线：禄存永不同七杀、武曲天相永不同宫——旧判义在真盘上几乎不可触发）。
  { name: "财荫夹印", level: "middle",
    conditions: [{ type: "star_flanking", starNames: ["武曲", "天梁"], palaceName: "命宫" },
                 { type: "star_in_palace", starName: "天相", palaceName: "命宫" }],
    breakConditions: [],
    description: "《定富局》：相守命武梁来夹是也，田宅宫亦然",
    interpretation: "财荫夹印，天相守命（田宅宫亦然），武曲天梁二曜来夹——武曲正财、天梁荫星，财荫相扶夹辅印星，主财运亨通，有贵人提携。※B2972 安星几何定谳：武曲=紫微-4、天相=天府+4=8-Z，邻宫{7-Z,9-Z}，2Z=11/13 无整数解→武曲不入天相邻宫，本格字面判义在安星体系下恒不可成（14976 真盘 0 中），古籍理论格保留语证，遇之即贵不入实操统计。语证：《全书》「财荫夹印 相守命武梁来夹」",
    poem: "相守命武梁来夹是也，田宅宫亦然",
    source: "《紫微斗数全书·定富局》", sourceVerification: "traditional", affectedDomains: ["财运", "命格"] },
  // B2972 正名+判义修正：《定富局》L598 原文作「日月照璧」（璧=璧垣，田宅家业之象；旧名「照壁」形近致误）。
  // 判义：「日月临田宅宫」=坐守（star_in_palace），非三方会照——旧版 star_in_sanfang 判义过宽；「喜居墓库」原文劝语非必要件，不设硬条件（辰戌丑未加成留 interpretation 表述）。
  { name: "日月照璧", level: "middle",
    conditions: [{ type: "star_in_palace", starName: "太阳", palaceName: "田宅" },
                 { type: "star_in_palace", starName: "太阴", palaceName: "田宅" }],
    breakConditions: [],
    description: "《定富局》：日月临田宅宫是也，喜居墓库",
    interpretation: "日月照璧，日月临田宅宫，主家业丰厚，不动产多；喜居墓库（辰戌丑未），库藏更实。语证：《全书》「日月照璧 日月临田宅宫」",
    poem: "日月临田宅宫是也，喜居墓库",
    source: "《紫微斗数全书·定富局》", sourceVerification: "traditional", affectedDomains: ["田宅", "财运"] },
  // ── B2972《定富局》四新增格（wikisource L595-597/599） ──
  { name: "日月夹财", level: "middle",
    conditions: [{ type: "star_flanking", starNames: ["太阳", "太阴"], palaceName: "命宫" },
                 { type: "star_in_palace", starName: "武曲", palaceName: "命宫" }],
    breakConditions: [],
    description: "《定富局》：武守命日月来夹是也，财帛宫亦然",
    interpretation: "日月夹财，武曲守命（财帛宫亦然），太阳太阴二曜来夹——日月生财之曜夹守财星，主财源广进，名利兼收。语证：《全书》「日月夹财，不权则富」「日月夹财，其富何疑」",
    poem: "武守命日月来夹是也，财帛宫亦然",
    source: "《紫微斗数全书·定富局》", sourceVerification: "traditional", affectedDomains: ["财运", "命格"] },
  { name: "财禄夹马", level: "middle",
    conditions: [{ type: "star_flanking", starNames: ["武曲", "禄存"], palaceName: "命宫" },
                 { type: "star_in_palace", starName: "天马", palaceName: "命宫" }],
    breakConditions: [],
    description: "《定富局》：马守命武禄来夹是也，逢生旺尤妙",
    interpretation: "财禄夹马，天马守命（财帛宫亦然），武曲禄存来夹——财星禄星夹守动星，主动中得财，逢生旺尤妙。语证：《全书》「财禄夹马 马守命武禄来」",
    poem: "马守命武禄来夹是也，逢生旺尤妙",
    source: "《紫微斗数全书·定富局》", sourceVerification: "traditional", affectedDomains: ["财运", "命格"] },
  { name: "荫印拱身", level: "middle",
    conditions: [{ type: "star_in_palace", starName: "天梁", palaceName: "身宫" },
                 { type: "star_in_palace", starName: "天相", palaceName: "身宫" },
                 { type: "misc_star_any_in_palace", kongwangAll: true, palaceName: "身宫" }],
    breakConditions: [],
    description: "《定富局》：身临田宅梁相拱冲是也，勿坐空亡",
    interpretation: "荫印拱身，身宫临田宅（身宫恒在田宅线四景内）而天梁天相同宫拱卫——荫星印星护身，主身家两旺；勿坐空亡，空亡则荫印无力。※B2972 安星几何定谳：天梁=天府+5与天相=天府+4差恒 1，三方四正两宫差∈{0,2,4,6,8,10}不含 1→梁相永不同宫不同三方，本格字面判义恒不可成（14976 真盘 0 中），古籍理论格保留语证；身宫恒在命夫财迁官福六景不入田宅，原文「身临田宅」取象非宫位实指。语证：《全书》「荫印拱身 身临田宅梁相拱」",
    poem: "身临田宅梁相拱冲是也，勿坐空亡",
    source: "《紫微斗数全书·定富局》", sourceVerification: "traditional", affectedDomains: ["财运", "田宅", "身命"] },
  { name: "金灿光辉", level: "middle",
    conditions: [{ type: "star_in_palace", starName: "太阳", dizhi: "午", palaceName: "命宫" },
                 { type: "sole_main_star", starName: "太阳", palaceName: "命宫" }],
    breakConditions: [],
    description: "《定富局》：太阳单守，命在午宫是也",
    interpretation: "金灿光辉，太阳独守午宫命——日丽中天金光灿烂，主富贵声名，为人磊落光明。语证：《全书》「金灿光辉 太阳单守」",
    poem: "太阳单守，命在午宫是也",
    source: "《紫微斗数全书·定富局》", sourceVerification: "traditional", affectedDomains: ["命格", "财运", "事业"] },
  // ================= B2974《定贵局》八格（wikisource L600-627 逐条） =================
  { name: "月生沧海", level: "middle",
    conditions: [{ type: "star_in_palace", starName: "太阴", palaceName: "田宅" },
                 { type: "palace_dizhi", palaceName: "田宅", dizhiList: ["子"] }],
    breakConditions: [],
    description: "《定贵局》：月生沧海，月在子宫守田宅是也",
    interpretation: "月生沧海，太阴入子宫守田宅——子为水乡月色涵波，月之庙地（太阴子午卯皆庙，子宫最旺），主田宅丰厚家业殷实。※「又名月朗天门」：月朗天门=亥宫守命（月朗天门已在录），同名异位互补\n※别名考 另有「月在子宫守命」读本（子宫守命按月朗天门同类取义），本实装取原文明示「守田宅」。语证：《全书》「月生沧海 月在子宫守」",
    poem: "月在子宫守田宅是也",
    source: "《紫微斗数全书·定贵局》", sourceVerification: "traditional", affectedDomains: ["命格", "田宅", "财运"] },
  { name: "财印夹禄", level: "middle",
    conditions: [{ type: "star_in_palace", starName: "禄存", palaceName: "命宫" },
                 { type: "star_flanking", starNames: ["天梁", "天相"], palaceName: "命宫" }],
    breakConditions: [],
    description: "《定贵局》：禄守命梁相来夹是也，入财亦然",
    interpretation: "财印夹禄，禄存守命而天梁（荫=财）天相（印）来夹，主爵禄双美贵人扶持，「入财亦然」（财帛宫同论）\n※安星几何定谳：天梁=天府+5、天相=天府+4，宫差恒 1；夹位两邻宫差恒 2——梁相永不夹同一宫（43632+ 盘经验+推演无解），与富局荫印拱身同源（梁相永不同宫不同三方），古籍理论格保留语证，遇之即贵不入实操统计",
    poem: "禄守命梁相来夹是也，入财亦然",
    source: "《紫微斗数全书·定贵局》", sourceVerification: "traditional", affectedDomains: ["命格", "财运", "事业"] },
  { name: "禄马佩印", level: "middle",
    conditions: [{ type: "star_pair_same_palace", starNames: ["禄存", "天相"], palaceName: "命宫" },
                 { type: "star_in_palace", starName: "天马", palaceName: "迁移" }],
    breakConditions: [],
    description: "《定贵局》：马前有禄印星同宫是也",
    interpretation: "禄马佩印，天马前一宫有禄存与印星（天相）同宫——禄印随马主驿马奔驰而有爵禄印信随身，动中得贵。※安星几何定谳：天相=天府+4，禄存在天相前一位（L-1）→禄存=天府+3=巨门位；天马禄存奇偶律又限壬子年巳酉丑三合→仅癸年巳酉丑（紫微巳盘）可达，实装取马命宫（迁对）而非原文泛宫，严口径待真盘验证后放宽。语证：《全书》「禄马佩印 马前有禄印」",
    poem: "马前有禄印星同宫是也",
    source: "《紫微斗数全书·定贵局》", sourceVerification: "traditional", affectedDomains: ["命格", "迁移", "事业"] },
  { name: "贪火相逢", level: "middle",
    conditions: [{ type: "star_combination", combinationStars: ["贪狼", "火星"], palaceName: "命宫" },
                 { type: "ming_star_brightness", brightness: ["庙", "旺"] }],
    breakConditions: [],
    description: "《定贵局》：谓二星守命同居庙旺是也（贪狼火星同宫入贵局版，庙旺限）",
    interpretation: "贪火相逢，贪狼火星同守命宫且居庙旺——火贪相制相成，主突发异贵武功荣身，与富局火贪格（不拘庙旺）同源而此取贵义重庙旺限定，陷地不取。语证：《全书》「贪火相逢 谓二星守命同」",  
    poem: "谓二星守命同居庙旺是也",
    source: "《紫微斗数全书·定贵局》", sourceVerification: "traditional", affectedDomains: ["命格", "事业"] },
  { name: "武曲守垣", level: "middle",
    conditions: [{ type: "ming_gong_dizhi", dizhiList: ["卯"] },
                 { type: "star_in_palace", starName: "武曲", palaceName: "命宫" }],
    breakConditions: [],
    description: "《定贵局》：武守命卯宫是也，余不是",
    interpretation: "武曲守垣，武曲坐命卯宫——武曲金星入卯木地，金克木为财垣得用，主武职荣身财赋有声；原文「余不是」明示唯卯宫取，他宫不在此格。语证：《全书》「武曲守垣 武守命卯宫是」",  
    poem: "武守命卯宫是也，余不是",
    source: "《紫微斗数全书·定贵局》", sourceVerification: "traditional", affectedDomains: ["命格", "事业", "财运"] },
  { name: "权禄生逢", level: "middle",
    conditions: [{ type: "hua_in_palace", huaType: "化禄", palaceName: "命宫" },
                 { type: "hua_in_palace", huaType: "化权", palaceName: "命宫" },
                 { type: "ming_star_brightness", brightness: ["庙", "旺"] }],
    breakConditions: [],
    description: "《定贵局》：二星守命庙旺是也，陷不是",
    interpretation: "权禄生逢，化权化禄二吉守命同宫且居庙旺——权禄交拱主禄权双美仕途顺遂；原文「陷不是」明示陷宫不取。※几何定谳：禄权同宫须同干双化同星或双主星同宫受双化（丁戊壬干禄权分属两星须同宫），真盘可达性经探针验证。语证：《全书》「权禄生逢 二星守命庙旺」",
    poem: "二星守命庙旺是也，陷不是",
    source: "《紫微斗数全书·定贵局》", sourceVerification: "traditional", affectedDomains: ["命格", "事业"] },
  { name: "羊刃入庙", level: "middle",
    conditions: [{ type: "star_in_palace", starName: "擎羊", palaceName: "命宫" },
                 { type: "ming_gong_dizhi", dizhiList: ["辰", "戌", "丑", "未"] },
                 { type: "star_any_in_sanfang", starNames: ["天魁", "天钺", "左辅", "右弼", "文昌", "文曲"] }],
    breakConditions: [],
    description: "《定贵局》：辰戍丑未守命遇吉是也（擎羊四墓守命+会吉）",
    interpretation: "羊刃入庙，擎羊守命于辰戍丑未四墓库（羊入庙地）且三方四正遇吉星——羊刃入库威力受制反主威权，武职荣身；「遇吉」为要件，无吉不取。语证：《全书》「羊刃入庙 辰戍丑未守命」",  
    poem: "辰戍丑未守命遇吉是也",
    source: "《紫微斗数全书·定贵局》", sourceVerification: "traditional", affectedDomains: ["命格", "事业"] },
  { name: "文星暗拱", level: "middle",
    conditions: [{ type: "star_any_in_sanfang", starNames: ["文昌", "文曲"] }],
    breakConditions: [{ type: "star_any_in_palace", starNames: ["文昌", "文曲"], palaceName: "命宫" },
                      { type: "star_any_in_palace", starNames: ["文昌", "文曲"], palaceName: "兄弟" },
                      { type: "star_any_in_palace", starNames: ["文昌", "文曲"], palaceName: "父母" }],
    description: "《定贵局》：见前批注（骨髓赋：文星暗拱贾谊允矣登科）",
    interpretation: "文星暗拱，昌曲拱照命宫而不直接坐守——文星暗助主科名暗成，如贾谊年少登朝。※判义登记：「暗拱」严格义（三合照而不入命宫坐守）由 breakConditions 前置排除坐守态（与昌曲夹命/文星拱命并列三分口径：夹命=两侧邻宫/拱命=三方会/暗拱=会而不坐不夹）。语证：《全书》「文星暗拱贾谊允矣登科」「文星暗拱 见前批注」",
    poem: "文星暗拱贾谊允矣登科（骨髓赋）",
    source: "《紫微斗数全书·定贵局》", sourceVerification: "traditional", affectedDomains: ["命格", "学业", "事业"] },
  { name: "丹墀桂墀", level: "middle",
    conditions: [{ type: "star_brightness", starName: "太阳", brightness: ["庙", "旺"] },
                 { type: "star_brightness", starName: "太阴", brightness: ["利", "平"] }],
    breakConditions: [],
    description: "太阳庙旺、太阴利平，二曜有强弱之分",
    interpretation: "丹墀桂墀，日明月暗，主以才干取胜，非以虚名得利。语证：《骨髓赋》「丹墀桂墀早遂青云之志」",
    source: "《太微赋》", affectedDomains: ["命格", "事业"],
    tripleCheck: true, requiredTriple: ["太阳", "太阴"], forbiddenTriple: ["擎羊", "陀罗", "地空", "地劫"] },
  { name: "财官双美", level: "middle",
    conditions: [{ type: "star_brightness", starName: "天府", brightness: ["庙", "旺"] },
                 { type: "star_brightness", starName: "天相", brightness: ["庙", "旺"] }],
    breakConditions: [],
    description: "天府天相皆庙旺，财帛官禄皆吉",
    interpretation: "财官双美，财星与印星皆得地，主财官两旺。语证：《全书》「宫安命，财官双美，福非小可」",
    source: "《紫微斗数全书》", affectedDomains: ["财运", "事业"],
    tripleCheck: true, requiredTriple: ["天府", "天相"], forbiddenTriple: ["擎羊", "陀罗", "地空", "地劫"] },
  { name: "科明暗禄", level: "middle",
    conditions: [{ type: "hua_in_palace", huaType: "化科", palaceName: "命宫" },
                 { type: "hua_in_palace", huaType: "化禄", palaceName: "财帛" }],
    breakConditions: [],
    description: "化科在命、化禄在财",
    interpretation: "科明暗禄，名与利各有所归，主名利双收。语证：《全书》「科明暗禄 见前批注」",
    source: "《太微赋》", affectedDomains: ["名声", "财运"],
    tripleCheck: true, forbiddenTriple: ["化忌", "地空", "地劫"] },
  { name: "阳梁昌禄", level: "middle",
    conditions: [{ type: "star_in_sanfang", starName: "太阳" },
                 { type: "star_in_sanfang", starName: "天梁" },
                 { type: "star_in_sanfang", starName: "文昌" },
                 { type: "hua_in_palace", huaType: "化禄", palaceName: "命宫" }],
    breakConditions: [],
    description: "太阳、天梁、文昌在命三方，且有化禄",
    interpretation: "阳梁昌禄，四吉汇合，主考试登科，文职显达。语证：《全书》「阳梁昌禄格，利于学业」",
    source: "《紫微斗数全书》", affectedDomains: ["学业", "事业"],
    tripleCheck: true, requiredTriple: ["太阳", "天梁", "文昌"], forbiddenTriple: ["擎羊", "陀罗", "地空", "地劫"], completeCheck: true },
  { name: "机梁加会", level: "middle",
    conditions: [{ type: "star_in_sanfang", starName: "天机" },
                 { type: "star_in_sanfang", starName: "天梁" }],
    breakConditions: [{ type: "has_evil", palaceName: "命宫" }],
    description: "天机天梁在命宫三方会照",
    interpretation: "机梁加会，善谋略，有宗教缘，宜学术研究",
    source: "《太微赋》", affectedDomains: ["命格", "学业"],
    tripleCheck: true, requiredTriple: ["天机", "天梁"], forbiddenTriple: ["擎羊", "陀罗", "地空", "地劫"], completeCheck: true },
  { name: "杀破狼格(会吉)", level: "middle",
    conditions: [{ type: "triple_harmony", combinationStars: ["七杀", "破军", "贪狼"], requireMingGong: true },
                 { type: "no_evil", palaceName: "命宫" }],
    breakConditions: [],
    description: "七杀破军贪狼三方会照，命宫无煞",
    interpretation: "杀破狼会吉，主开创进取，波澜壮阔，事业有成。语证：《全书》「只恐三方杀破狼」",
    source: "《紫微斗数全书》", affectedDomains: ["命格", "事业"],
    tripleCheck: true, requiredTriple: ["七杀", "破军", "贪狼"], forbiddenTriple: ["擎羊", "陀罗", "火星", "铃星", "地空", "地劫"] },
  { name: "紫杀同宫", level: "middle",
    conditions: [{ type: "star_combination", combinationStars: ["紫微", "七杀"], palaceName: "命宫" }],
    breakConditions: [{ type: "has_evil", palaceName: "命宫" }],
    description: "紫微七杀同宫坐命",
    interpretation: "紫杀同宫，帝星与将星同宫，主权贵武职，开创有力",
    source: "《诸星问答论》", affectedDomains: ["命格", "事业"] },
  { name: "廉贞清白", level: "middle",
    conditions: [{ type: "star_in_palace", starName: "廉贞", palaceName: "命宫" },
                 { type: "star_brightness", starName: "廉贞", brightness: ["庙", "旺"] },
                 { type: "no_evil", palaceName: "命宫" }],
    breakConditions: [],
    description: "廉贞庙旺坐命，无煞星",
    interpretation: "廉贞清白，廉贞得地无煞，主清廉正直，品格高尚。语证：《全书》「廉贞清白能相守」",
    source: "《紫微斗数全书》", affectedDomains: ["命格", "品德"],
    tripleCheck: true, requiredTriple: ["廉贞"], forbiddenTriple: ["擎羊", "陀罗", "火星", "铃星", "地空", "地劫"], completeCheck: true },
  { name: "巨门化权", level: "middle",
    conditions: [{ type: "star_in_palace", starName: "巨门", palaceName: "命宫" },
                 { type: "hua_in_palace", huaType: "化权", palaceName: "命宫" }],
    breakConditions: [{ type: "has_evil", palaceName: "命宫" }],
    description: "巨门坐命且化权",
    interpretation: "巨门化权，口才了得，以言得权，宜律师、演说",
    source: "《太微赋》", affectedDomains: ["命格", "事业"] },
  { name: "天同化权", level: "middle",
    conditions: [{ type: "star_in_palace", starName: "天同", palaceName: "命宫" },
                 { type: "hua_in_palace", huaType: "化权", palaceName: "命宫" }],
    breakConditions: [],
    description: "天同坐命且化权",
    interpretation: "天同化权，福星化权，主享福中有权，安逸中得贵",
    source: "《太微赋》", affectedDomains: ["命格", "福气"] },
  { name: "武贪格", level: "middle",
    conditions: [{ type: "star_combination", combinationStars: ["武曲", "贪狼"], palaceName: "命宫" }],
    breakConditions: [{ type: "has_evil", palaceName: "命宫" }],
    description: "武曲贪狼同宫坐命",
    interpretation: "武贪同行格，主文武兼备，晚年发福，需历练。语证：《全书》「权星此遇武贪临，作事求谋尽」",
    source: "《紫微斗数全书》", affectedDomains: ["命格", "财运"] },
  { name: "铃昌陀武", level: "inferior",
    conditions: [{ type: "star_in_palace", starName: "武曲", palaceName: "命宫" },
                 { type: "star_in_palace", starName: "铃星", palaceName: "命宫" },
                 { type: "star_in_palace", starName: "陀罗", palaceName: "命宫" },
                 { type: "star_in_palace", starName: "文昌", palaceName: "命宫" }],
    breakConditions: [],
    description: "武曲、铃星、陀罗、文昌同宫（语料作「铃昌罗武」，罗即陀罗）",
    interpretation:
      "语证：《全书·骨髓赋》zw_gsf_073「铃昌罗武限至投河」（wikisource L440）。" +
      "「限至投河」谓**限运逢之**方显凶险——本命四星同宫为结构性预警，不硬判生死结局。" +
      "旧述「主因财被劫、需防破财」系误植（因财被劫属武曲会同羊劫域 B2761），已更正。",
    source: "《紫微斗数全书·骨髓赋》zw_gsf_073（语料作铃昌罗武）", affectedDomains: ["灾厄", "命格"] },
  { name: "天乙拱命", level: "middle",
    conditions: [{ type: "star_in_sanfang", starName: "天魁" },
                 { type: "star_in_sanfang", starName: "天钺" }],
    breakConditions: [],
    description: "天魁天钺在命宫三方四正拱命",
    interpretation: "天乙拱命，魁钺拱命，主贵人不断，逢凶化吉。语证：《全书》「天乙贵人众所钦，命逢金带福弥深」",
    source: "《太微赋》", affectedDomains: ["贵人", "命格"],
    tripleCheck: true, requiredTriple: ["天魁", "天钺"], forbiddenTriple: ["地空", "地劫"] },
  { name: "文星拱命", level: "middle",
    conditions: [{ type: "star_in_sanfang", starName: "文昌" },
                 { type: "star_in_sanfang", starName: "文曲" }],
    breakConditions: [{ type: "has_evil", palaceName: "命宫" }],
    description: "文昌文曲在命宫三方拱命",
    interpretation: "文星拱命，主文才出众，学业有成，宜文职（注：格局名不见于现库古籍原文，按推断格局标注）",
    source: "《紫微斗数全书》（待核）", sourceVerification: "systematic_extrapolation", affectedDomains: ["学业", "才华"],
    tripleCheck: true, requiredTriple: ["文昌", "文曲"], forbiddenTriple: ["擎羊", "陀罗", "火星", "铃星", "地空", "地劫"], completeCheck: true },
  { name: "日月同临", level: "middle",
    conditions: [{ type: "star_combination", combinationStars: ["太阳", "太阴"], palaceName: "命宫" }],
    breakConditions: [{ type: "has_evil", palaceName: "命宫" }],
    description: "太阳太阴同宫坐命",
    interpretation: "日月同临，二曜同宫，主阴阳调和，刚柔并济。语证：《全书》「日月同临官居侯伯」",
    source: "《诸星问答论》", affectedDomains: ["命格"] },
  { name: "君臣庆会", level: "middle",
    conditions: [{ type: "star_in_palace", starName: "紫微", palaceName: "命宫" },
                 { type: "star_in_sanfang", starName: "左辅" },
                 { type: "star_in_sanfang", starName: "右弼" }],
    breakConditions: [{ type: "has_evil", palaceName: "命宫" }],
    description: "紫微坐命，左辅右弼在三方拱照",
    interpretation: "君臣庆会，帝星有辅弼朝拜，主得人心，团队和谐。语证：《全书》「君臣庆会，材擅经邦」",
    source: "《太微赋》", affectedDomains: ["命格", "贵人", "人际"],
    tripleCheck: true, requiredTriple: ["紫微", "左辅", "右弼"], forbiddenTriple: ["擎羊", "陀罗", "火星", "铃星", "地空", "地劫"], completeCheck: true },
  { name: "廉贞七杀", level: "middle",
    conditions: [{ type: "star_combination", combinationStars: ["廉贞", "七杀"], palaceName: "命宫" }],
    breakConditions: [{ type: "has_evil", palaceName: "命宫" }],
    description: "廉贞七杀同宫坐命",
    interpretation: "贞杀同宫，主权力欲强，武职显贵，需防冲动",
    source: "《诸星问答论》", affectedDomains: ["命格", "事业"] },
  { name: "武曲七杀", level: "middle",
    conditions: [{ type: "star_combination", combinationStars: ["武曲", "七杀"], palaceName: "命宫" }],
    breakConditions: [{ type: "has_evil", palaceName: "命宫" }],
    description: "武曲七杀同宫坐命",
    interpretation: "武杀同宫，主刚毅果断，宜军警武职，有开创力",
    source: "《紫微斗数全书》", affectedDomains: ["命格", "事业"] },
  { name: "紫微破军", level: "middle",
    conditions: [{ type: "star_combination", combinationStars: ["紫微", "破军"], palaceName: "命宫" }],
    breakConditions: [{ type: "has_evil", palaceName: "命宫" }],
    description: "紫微破军同宫坐命",
    interpretation: "紫破同宫，帝星与叛逆星同宫，主起伏大，需经历波折方成。语证：《全书》「紫破坐命或者官禄宫有管理」",
    source: "《诸星问答论》", affectedDomains: ["命格", "事业"] },
  { name: "日月反背(会吉)", level: "middle",
    conditions: [{ type: "star_in_palace", starName: "太阳", palaceName: "命宫" },
                 { type: "star_brightness", starName: "太阳", brightness: ["陷"] },
                 { type: "no_evil", palaceName: "命宫" }],
    breakConditions: [],
    description: "太阳落陷坐命，但无煞星",
    interpretation: "日月反背会吉，虽先天不足，但后天努力可成",
    source: "《太微赋》", affectedDomains: ["命格"] },

  // ===== 下格（20种）=====
  { name: "命无正曜", level: "inferior",
    conditions: [{ type: "palace_empty", palaceName: "命宫" }],
    breakConditions: [],
    description: "命宫无十四主星",
    interpretation: "命无正曜，命宫无主星，性格不定，需借对宫星曜判断。语证：《全书》「命无正曜，夭折孤贫。吉有凶星，美玉瑕玷」",
    source: "《紫微斗数全书》", affectedDomains: ["命格"] },
  { name: "杀破狼格(无吉)", level: "inferior",
    conditions: [{ type: "triple_harmony", combinationStars: ["七杀", "破军", "贪狼"], requireMingGong: true },
                 { type: "has_evil", palaceName: "命宫" }],
    breakConditions: [],
    description: "杀破狼三方会照，命宫有煞无吉",
    interpretation: "杀破狼无吉，主一生波折起伏大，多变动不安",
    source: "《紫微斗数全书》", affectedDomains: ["命格", "事业"] },
  { name: "火铃夹命", level: "inferior",
    conditions: [{ type: "star_flanking", starNames: ["火星", "铃星"], palaceName: "命宫" },
                 { type: "hua_in_palace", huaType: "化忌", palaceName: "命宫" }],
    breakConditions: [],
    description: "火星铃星分列命宫两侧夹命（任一排列），且命宫化忌",
    interpretation: "火铃夹命，两煞夹命，主急躁冲动，易有意外灾祸。B287 修正：《全书·四等诀》原文「如有兼化忌又兼此三夹者为之夹败」——夹败三夹（劫空/火铃/羊陀）均须兼化忌，旧版无化忌条件系过度判凶，现补化忌要件。B290 修正：火铃分列两侧任一排列均成立，旧版硬编码方位致漏判。语证：《全书》「火铃夹命为败局」",
    source: "《紫微斗数全书·四等诀》",
    poem: "夹败羊陀尚可强，空劫铃星火又伤。凶殺更兼逢化忌，孤寒刑克受灾殃。",
    affectedDomains: ["命格", "灾厄"] },
  { name: "羊陀夹忌", level: "inferior",
    conditions: [{ type: "star_flanking", starNames: ["擎羊", "陀罗"], palaceName: "命宫" },
                 { type: "hua_in_palace", huaType: "化忌", palaceName: "命宫" }],
    breakConditions: [],
    description: "擎羊陀罗分列命宫两侧夹命（任一排列），且命宫化忌",
    interpretation: "羊陀夹忌，煞星夹忌，主大凶之象，诸事不顺。语证：《全书》「羊陀夹忌为败局」",
    source: "《紫微斗数全书》", affectedDomains: ["命格", "灾厄"] },
  { name: "马头带剑", level: "inferior",
    // B2975 判义定谳：L2133「羊陀居午位」=擎羊居午宫（星位义，不须守命）；dizhi 短路下 palaceName:命宫 参数无效且误导，移除
    conditions: [{ type: "star_in_palace", starName: "擎羊", dizhi: "午" }],
    breakConditions: [],
    description: "擎羊在午宫坐命",
    interpretation: "马头带剑，擎羊居午，主刑伤灾祸，性格刚烈。语证：《全书》「马头带剑，吉多勿论」",
    source: "《紫微斗数全书》", affectedDomains: ["命格", "灾厄"] },
  { name: "巨门化忌", level: "inferior",
    conditions: [{ type: "star_in_palace", starName: "巨门", palaceName: "命宫" },
                 { type: "hua_in_palace", huaType: "化忌", palaceName: "命宫" }],
    breakConditions: [],
    description: "巨门坐命且化忌",
    interpretation: "巨门化忌，口舌是非多，易招怨恨，需慎言。语证：《全书》「巨门化忌在身宫，命宫，疾厄宫」",
    source: "《太微赋》", affectedDomains: ["命格", "人际"] },
  { name: "廉贞化忌", level: "inferior",
    conditions: [{ type: "star_in_palace", starName: "廉贞", palaceName: "命宫" },
                 { type: "hua_in_palace", huaType: "化忌", palaceName: "命宫" }],
    breakConditions: [],
    description: "廉贞坐命且化忌",
    interpretation: "廉贞化忌，主官非牢狱，感情不顺，需防法务纠纷",
    source: "《紫微斗数全书》", affectedDomains: ["命格", "官非", "感情"] },
  { name: "天机巳亥", level: "inferior",
    conditions: [{ type: "star_in_palace", starName: "天机", palaceName: "命宫" },
                 { type: "star_brightness", starName: "天机", brightness: ["陷", "平"] }],
    breakConditions: [],
    description: "天机在巳亥宫(陷)坐命",
    interpretation: "天机巳亥，天机落陷，主多思多虑，浮荡不定",
    source: "《诸星问答论》", affectedDomains: ["命格"] },
  { name: "日月反背", level: "inferior",
    conditions: [{ type: "star_in_palace", starName: "太阳", palaceName: "命宫" },
                 { type: "star_brightness", starName: "太阳", brightness: ["陷"] },
                 { type: "has_evil", palaceName: "命宫" }],
    breakConditions: [],
    description: "太阳落陷坐命，且有煞星",
    interpretation: "日月反背，日星落陷有煞，主一生劳碌，付出多收获少。语证：《全书》「日月反背，指太阳在戌」",
    source: "《紫微斗数全书》", affectedDomains: ["命格", "事业"] },
  { name: "梁马飘荡", level: "inferior",
    conditions: [{ type: "star_in_sanfang", starName: "天梁" },
                 { type: "star_in_sanfang", starName: "天马" },
                 { type: "has_evil", palaceName: "命宫" }],
    breakConditions: [],
    description: "天梁天马在命三方，命宫有煞",
    interpretation: "梁马飘荡，主四处漂泊，居所不定",
    source: "《太微赋》", affectedDomains: ["命格", "迁移"] },
  { name: "命里逢空", level: "inferior",
    conditions: [{ type: "star_in_palace", starName: "地空", palaceName: "命宫" },
                 { type: "star_in_palace", starName: "地劫", palaceName: "命宫" }],
    breakConditions: [],
    description: "地空地劫同在命宫",
    interpretation: "命里逢空，空劫入命，主精神空虚，钱财聚散无常。语证：《全书》「命里逢空不飘流即主疾苦」",
    source: "《紫微斗数全书》", affectedDomains: ["命格", "财运"] },
  { name: "文星遇煞", level: "inferior",
    conditions: [{ type: "star_in_palace", starName: "文昌", palaceName: "命宫" },
                 { type: "has_evil", palaceName: "命宫" }],
    breakConditions: [],
    description: "文昌在命宫，且有煞星",
    interpretation: "文星遇煞，文才受煞，主聪明反被聪明误，考试不利",
    source: "《太微赋》", affectedDomains: ["学业", "命格"] },
  { name: "科星煞凑", level: "inferior",
    conditions: [{ type: "hua_in_palace", huaType: "化科", palaceName: "命宫" },
                 { type: "has_evil", palaceName: "命宫" }],
    breakConditions: [],
    description: "化科在命宫，但有煞星同宫",
    interpretation:
      "《全书·禄权科》：科名陷于凶神，苗而不秀，如日戌月卯，化科陷地，或又加羊陀劫空（quanshu L5411）；" +
      "「苗而不秀科名陷于凶神」亦见 wikisource L406 同义句。化科遇煞主虚名虚利、名不副实。" +
      "语证归属更正：旧标《太微赋》有误，实出《紫微斗数全书·禄权科》篇。",
    source: "《紫微斗数全书·禄权科》（科名陷于凶神，苗而不秀）", affectedDomains: ["名声", "命格"] },
  { name: "风流彩杖", level: "inferior",
    conditions: [{ type: "star_in_palace", starName: "贪狼", palaceName: "命宫" },
                 { type: "star_in_palace", starName: "擎羊", palaceName: "命宫" }],
    breakConditions: [],
    description: "贪狼与擎羊同在命宫",
    interpretation: "风流彩杖，桃花遇刑，主因色招灾，感情波折",
    source: "《紫微斗数全书》", affectedDomains: ["感情", "灾厄"] },
  { name: "桃花滚浪", level: "inferior",
    conditions: [{ type: "star_in_palace", starName: "贪狼", palaceName: "命宫" },
                 { type: "star_in_palace", starName: "红鸾", palaceName: "命宫" },
                 { type: "has_evil", palaceName: "命宫" }],
    breakConditions: [],
    description: "贪狼红鸾在命宫且有煞（「滚浪」泛滥义，煞为本库判例加重条件）",
    interpretation:
      "语证：《全书》「红鸾与贪狼同宫则男女品行不端」（quanshu L1370）。" +
      "本格取「滚浪」泛滥义，判例加「命宫有煞」为加重条件；原句无煞字——无煞版不另立格（B3336 诚实登记）。" +
      "主沉溺酒色、荒废正业。名号「桃花滚浪」借兰台妙选语（lantai_miaoxuan L391），非紫微本库逐字。",
    source: "《紫微斗数全书》（红鸾与贪狼同宫则男女品行不端）", affectedDomains: ["感情", "命格"] },
  { name: "刑囚夹印", level: "inferior",
    conditions: [{ type: "star_in_palace", starName: "天相", palaceName: "命宫" },
                 { type: "star_in_palace", starName: "擎羊", palaceName: "兄弟" },
                 { type: "star_in_palace", starName: "廉贞", palaceName: "父母" }],
    breakConditions: [],
    description: "天相坐命，擎羊廉贞夹命",
    interpretation: "刑囚夹印，刑星囚星夹印星，主官非诉讼，易遭冤屈。语证：《全书》「刑囚夹印，刑杖惟司」／「刑囚夹印 天刑廉贞同临身命」",
    source: "《紫微斗数全书》", affectedDomains: ["官非", "命格"] },
  { name: "武曲化忌", level: "inferior",
    conditions: [{ type: "star_in_palace", starName: "武曲", palaceName: "命宫" },
                 { type: "hua_in_palace", huaType: "化忌", palaceName: "命宫" }],
    breakConditions: [],
    description: "武曲坐命且化忌",
    interpretation: "武曲化忌，主财务困难，钱财纠纷，需防破财",
    source: "《太微赋》", affectedDomains: ["财运", "命格"] },
  { name: "太阴化忌", level: "inferior",
    conditions: [{ type: "star_in_palace", starName: "太阴", palaceName: "命宫" },
                 { type: "hua_in_palace", huaType: "化忌", palaceName: "命宫" }],
    breakConditions: [],
    description: "太阴坐命且化忌",
    interpretation: "太阴化忌，主感情不顺，女性亲属有灾，暗中进行之事不利",
    source: "《紫微斗数全书》", affectedDomains: ["感情", "命格"] },
  { name: "贪狼化忌", level: "inferior",
    conditions: [{ type: "star_in_palace", starName: "贪狼", palaceName: "命宫" },
                 { type: "hua_in_palace", huaType: "化忌", palaceName: "命宫" }],
    breakConditions: [],
    description: "贪狼坐命且化忌",
    interpretation: "贪狼化忌，主感情纠葛，欲望难遂，需修身养性",
    source: "《太微赋》", affectedDomains: ["感情", "命格"] },
  { name: "天机化忌", level: "inferior",
    conditions: [{ type: "star_in_palace", starName: "天机", palaceName: "命宫" },
                 { type: "hua_in_palace", huaType: "化忌", palaceName: "命宫" }],
    breakConditions: [],
    description: "天机坐命且化忌",
    interpretation: "天机化忌，主思虑过度，神经衰弱，多疑多虑",
    source: "《太微赋》", affectedDomains: ["命格", "健康"] },

  // ===== 特殊格局（30+种）=====
  { name: "马头带箭", level: "special",
    conditions: [{ type: "star_combination", combinationStars: ["七杀", "擎羊"], palaceName: "命宫" },
                 { type: "star_in_palace", starName: "七杀", dizhi: "午", palaceName: "命宫" }],
    breakConditions: [],
    description: "七杀擎羊同在午宫坐命",
    interpretation: "马头带箭，七杀擎羊居午，主在外征战有功，武职大贵。语证：《全书》「马头带箭，镇卫边疆」",
    source: "《紫微斗数全书》", affectedDomains: ["命格", "事业"] },
  { name: "昌贪同宫", level: "special",
    conditions: [{ type: "star_combination", combinationStars: ["文昌", "贪狼"], palaceName: "命宫" }],
    breakConditions: [],
    description: "文昌贪狼同宫坐命",
    interpretation: "昌贪同宫，主才华与欲望并存，宜艺术、演艺。语证：《全书·骨髓赋》「昌贪居命粉骨碎尸」——原句为凶断（昌贪同宫主刑伤夭折），本格现行释义取才艺中性义与之**并存**，未据原句改判；两说差异登记待裁定（B3378）",
    source: "《诸星问答论》", affectedDomains: ["才华", "命格"] },
  { name: "月同遇煞", level: "special",
    conditions: [{ type: "star_combination", combinationStars: ["太阴", "天同"], palaceName: "命宫" },
                 { type: "has_evil", palaceName: "命宫" }],
    breakConditions: [],
    description: "太阴天同同宫坐命，且有煞星",
    interpretation: "月同遇煞，福星遇煞，主感情波折，内心纠结",
    source: "《太微赋》", affectedDomains: ["感情", "命格"] },
  { name: "天梁振纲", level: "special",
    conditions: [{ type: "star_in_palace", starName: "天梁", palaceName: "命宫" },
                 { type: "star_brightness", starName: "天梁", brightness: ["庙", "旺"] }],
    breakConditions: [],
    description: "天梁庙旺坐命（名号不见现库紫微语料，判据为通义派生）",
    interpretation:
      "名号不见现库紫微语料（B3336 审计定谳）——判据「天梁庙旺坐命」为通义派生；" +
      "最近语证：「天梁文曲居庙旺，位至台纲」（quanshu L4265）、「天梁庙午守命局，化禄清高贵莫当」（quanshu L6218）。" +
      "旧断「主正直有威，宜法律、医学」为现代引申，不作古籍断语。",
    source: "《紫微斗数全书》（名号待核；近证天梁文曲居庙旺位至台纲）", affectedDomains: ["命格", "事业"] },
  { name: "贞杀同宫", level: "special",
    conditions: [{ type: "star_combination", combinationStars: ["廉贞", "七杀"], palaceName: "命宫" }],
    breakConditions: [],
    description: "廉贞七杀同宫坐命",
    interpretation: "贞杀同宫，主权力欲强，宜军警，需防冲动行事",
    source: "《诸星问答论》", affectedDomains: ["命格", "事业"] },
  { name: "紫微天府在寅", level: "special",
    conditions: [{ type: "star_combination", combinationStars: ["紫微", "天府"], palaceName: "命宫" },
                 { type: "star_in_palace", starName: "紫微", dizhi: "寅", palaceName: "命宫" }],
    breakConditions: [{ type: "has_evil", palaceName: "命宫" }],
    description: "紫微天府同在寅宫坐命",
    interpretation: "紫府在寅，帝星令星居寅，主权财两得，富贵双全。语证：《全书》「紫府同宫谓之扶舆马」／「紫府同宫在寅申加天马」",
    source: "《紫微斗数全书》", affectedDomains: ["命格", "财运"] },
  { name: "紫微天府在申", level: "special",
    conditions: [{ type: "star_combination", combinationStars: ["紫微", "天府"], palaceName: "命宫" },
                 { type: "star_in_palace", starName: "紫微", dizhi: "申", palaceName: "命宫" }],
    breakConditions: [{ type: "has_evil", palaceName: "命宫" }],
    description: "紫微天府同在申宫坐命",
    interpretation: "紫府在申，帝星令星居申，主权财两得，晚年大贵。语证：《全书》「紫府同宫在寅申加天马」",
    source: "《紫微斗数全书》", affectedDomains: ["命格", "财运"] },
  { name: "机巨同临", level: "special",
    conditions: [{ type: "star_combination", combinationStars: ["天机", "巨门"], palaceName: "命宫" }],
    breakConditions: [{ type: "has_evil", palaceName: "命宫" }],
    description: "天机巨门同宫坐命",
    interpretation: "机巨同临，智慧与口才并具，宜学术、辩论",
    source: "《诸星问答论》", affectedDomains: ["命格", "才华"] },
  // ===== B3188 机巨行限歌四格（【论立命行限宫歌】巨门族 @76745，B3184 同垣段查重 MISS 补装闭环）=====
  // 原文：「巨机居卯乙辛己丙至公卿  不贵即富，甲人平常何也，因甲禄到寅卯宫有擎羊破格耳。」
  // 安星律探针定谳（B3188 全盘扫描）：机巨同宫仅卯/酉二宫可达；卯宫年干实测={庚,辛,壬}+乙丙己（样本内）；甲年命卯擎羊在卯实证（1990-1-4-11）。
  // 「巨机丑未为下格」：机巨同宫安星律不可能在丑未（同宫仅卯酉）——实机不可达，照录登记不装（B3156 口径）。
  // 「巨门陀罗必生异痣」「巨门辰宫化忌辛人命遇反为奇」= 身体特征/巨门单星亮度段，非机巨组合域，登记不装。
  { name: "巨机居卯", level: "superior",
    conditions: [
      { type: "star_combination", combinationStars: ["天机", "巨门"], palaceName: "命宫" },
      { type: "year_stem_ming_dizhi", stemGroup: ["乙", "辛", "己", "丙"], dizhiList: ["卯"] },
    ],
    breakConditions: [],
    description: "机巨同宫坐命卯，乙辛己丙年生人",
    interpretation: "「巨机居卯乙辛己丙至公卿——不贵即富」（行限宫歌）。机巨同宫坐命卯，乙辛己丙四年干生人主贵显至公卿，纵不贵亦富。原文仅以甲人擎羊破格为限（另立下格），故不挂通杀破格面。语证：《全书》「巨机居卯，乙辛己丙至」",
    source: "《紫微斗数全书·论立命行限宫歌》", affectedDomains: ["命格", "才华"], sourceVerification: "traditional" },
  { name: "巨机居卯甲人破格", level: "inferior",
    conditions: [
      { type: "star_combination", combinationStars: ["天机", "巨门"], palaceName: "命宫" },
      { type: "year_stem_ming_dizhi", stemGroup: ["甲"], dizhiList: ["卯"] },
      { type: "star_in_palace", starName: "擎羊", palaceName: "命宫" },
    ],
    breakConditions: [],
    description: "机巨坐命卯而甲年生人，禄到寅卯宫擎羊破格",
    interpretation: "「甲人平常何也，因甲禄到寅卯宫有擎羊破格耳」（行限宫歌）。甲禄在寅、禄前一位卯即擎羊安星位，甲年机巨坐命卯必带擎羊破贵格，故平常不为公卿",
    source: "《紫微斗数全书·论立命行限宫歌》", affectedDomains: ["命格"], sourceVerification: "traditional" },
  { name: "巨机酉上化吉不终", level: "inferior",
    conditions: [
      { type: "star_combination", combinationStars: ["天机", "巨门"], palaceName: "命宫" },
      { type: "ming_gong_dizhi", dizhiList: ["酉"] },
      { type: "hua_any_in_palace", huaTypes: ["化禄", "化权", "化科"], palaceName: "命宫" },
    ],
    breakConditions: [],
    description: "机巨坐命酉而有吉化入命，纵有财官也不终",
    interpretation: "「巨机酉上化吉者纵有财官也不终——如值孤贫多有寿，巨富即夭亡」（行限宫歌）。机巨在酉本为陷地劣宫，纵命宫得吉化（禄权科）亦主财官不能善终；孤贫者反多寿，巨富者恐夭。「若太岁在迁移宫财官化禄」为流年域，登记不装（B3156 口径）",
    source: "《紫微斗数全书·论立命行限宫歌》", affectedDomains: ["命格", "财运"], sourceVerification: "traditional" },
  { name: "巨机酉上加化忌尤凶", level: "inferior",
    conditions: [
      { type: "star_combination", combinationStars: ["天机", "巨门"], palaceName: "命宫" },
      { type: "ming_gong_dizhi", dizhiList: ["酉"] },
      { type: "hua_in_palace", huaType: "化忌", palaceName: "命宫" },
    ],
    breakConditions: [],
    description: "机巨坐命酉而化忌入命，尤凶",
    interpretation: "「加化忌尤凶」（行限宫歌）。机巨坐命酉再逢化忌入命，凶上加凶。安星律注：戊年天机化忌，机巨在酉必带化忌（探针实证 1984-1-19-5），故此面与酉宫机巨天然高度耦合",
    source: "《紫微斗数全书·论立命行限宫歌》", affectedDomains: ["命格"], sourceVerification: "traditional" },
  { name: "日月同行", level: "special",
    conditions: [{ type: "star_combination", combinationStars: ["太阳", "太阴"], palaceName: "命宫" }],
    breakConditions: [],
    description: "太阳太阴同宫坐命",
    interpretation: "日月同行，阴阳同宫，主性格矛盾，刚柔交替",
    source: "《诸星问答论》", affectedDomains: ["命格"] },
  { name: "武破同临", level: "special",
    conditions: [{ type: "star_combination", combinationStars: ["武曲", "破军"], palaceName: "命宫" }],
    breakConditions: [],
    description: "武曲破军同宫坐命",
    interpretation: "武破同临，主财源波动，须经历破败后重建。语证：《全书》「天相之星武破同，羊陀火铃更为凶」",
    source: "《诸星问答论》", affectedDomains: ["财运", "命格"] },
  { name: "廉府同临", level: "special",
    conditions: [{ type: "star_combination", combinationStars: ["廉贞", "天府"], palaceName: "命宫" }],
    breakConditions: [{ type: "has_evil", palaceName: "命宫" }],
    description: "廉贞天府同宫坐命",
    interpretation: "廉府同临，主公私分明，宜财金、行政（注：格局名不见于现库古籍原文，按推断格局标注）",
    source: "《诸星问答论》（待核）", sourceVerification: "systematic_extrapolation", affectedDomains: ["命格", "财运"] },
  { name: "贪狼化禄", level: "special",
    conditions: [{ type: "star_in_palace", starName: "贪狼", palaceName: "命宫" },
                 { type: "hua_in_palace", huaType: "化禄", palaceName: "命宫" }],
    breakConditions: [{ type: "has_evil", palaceName: "命宫" }],
    description: "贪狼坐命且化禄",
    interpretation: "贪狼化禄，主桃花得财，社交广泛，人缘好。语证：《全书》「贪狼化禄居四墓，纵然遇吉」",
    source: "《太微赋》", affectedDomains: ["财运", "人际"] },
  { name: "武曲化禄", level: "special",
    conditions: [{ type: "star_in_palace", starName: "武曲", palaceName: "命宫" },
                 { type: "hua_in_palace", huaType: "化禄", palaceName: "命宫" }],
    breakConditions: [],
    description: "武曲坐命且化禄",
    interpretation: "武曲化禄，主财源广进，经商得利，财星得禄。语证：《全书》「己年生人武曲化禄，以贵论」",
    source: "《太微赋》", affectedDomains: ["财运"] },
  { name: "太阳化禄", level: "special",
    conditions: [{ type: "star_in_palace", starName: "太阳", palaceName: "命宫" },
                 { type: "hua_in_palace", huaType: "化禄", palaceName: "命宫" }],
    breakConditions: [],
    description: "太阳坐命且化禄",
    interpretation: "太阳化禄，主名声显赫，社交得财，男命尤吉。语证：《全书》「命太阳化禄在午宫，合此格」",
    source: "《太微赋》", affectedDomains: ["名声", "财运"] },
  { name: "太阴化禄", level: "special",
    conditions: [{ type: "star_in_palace", starName: "太阴", palaceName: "命宫" },
                 { type: "hua_in_palace", huaType: "化禄", palaceName: "命宫" }],
    breakConditions: [],
    description: "太阴坐命且化禄",
    interpretation: "太阴化禄，主暗财、田宅财，女命尤吉。语证：《全书》「丁年生人太阴化禄」",
    source: "《太微赋》", affectedDomains: ["财运", "田宅"] },
  { name: "天梁化禄", level: "special",
    conditions: [{ type: "star_in_palace", starName: "天梁", palaceName: "命宫" },
                 { type: "hua_in_palace", huaType: "化禄", palaceName: "命宫" }],
    breakConditions: [],
    description: "天梁坐命且化禄",
    interpretation: "天梁化禄，主逢凶化吉，因祸得福，贵人提携。语证：《全书》「天梁化禄，乐善好施」",
    source: "《太微赋》", affectedDomains: ["福气", "贵人"] },
  { name: "破军化禄", level: "special",
    conditions: [{ type: "star_in_palace", starName: "破军", palaceName: "命宫" },
                 { type: "hua_in_palace", huaType: "化禄", palaceName: "命宫" }],
    breakConditions: [],
    description: "破军坐命且化禄",
    interpretation: "破军化禄，主破旧立新后得财，变动中有机遇。语证：《全书》「破军化禄则跌宕起伏」",
    source: "《太微赋》", affectedDomains: ["财运", "事业"] },
  { name: "天同化禄", level: "special",
    conditions: [{ type: "star_in_palace", starName: "天同", palaceName: "命宫" },
                 { type: "hua_in_palace", huaType: "化禄", palaceName: "命宫" }],
    breakConditions: [],
    description: "天同坐命且化禄",
    interpretation: "天同化禄，主福禄双全，安享人生，生活富足",
    source: "《太微赋》", affectedDomains: ["福气", "财运"] },
  { name: "紫微化科", level: "special",
    conditions: [{ type: "star_in_palace", starName: "紫微", palaceName: "命宫" },
                 { type: "hua_in_palace", huaType: "化科", palaceName: "命宫" }],
    breakConditions: [],
    description: "紫微坐命且化科",
    interpretation: "紫微化科，主名声显赫，学术有成，帝星得科名",
    source: "《太微赋》", affectedDomains: ["名声", "学业"] },
  { name: "天府化科", level: "special",
    conditions: [{ type: "star_in_palace", starName: "天府", palaceName: "命宫" },
                 { type: "hua_in_palace", huaType: "化科", palaceName: "命宫" }],
    breakConditions: [],
    description: "天府坐命且化科",
    interpretation: "天府化科，主财名两得，在金融、财政领域有名（注：天府化科非正統四化表（乙干太阴化科/天府无四化），派别变体无古籍明文，按推断格局标注）",
    source: "《太微赋》（待核）", sourceVerification: "systematic_extrapolation", affectedDomains: ["财运", "名声"] },
  { name: "左辅化科", level: "special",
    conditions: [{ type: "star_in_palace", starName: "左辅", palaceName: "命宫" },
                 { type: "hua_in_palace", huaType: "化科", palaceName: "命宫" }],
    breakConditions: [],
    description: "左辅坐命且化科",
    interpretation: "左辅化科，主有才干，得人助，宜辅佐之职（注：左辅化科非正統四化表，派别变体无古籍明文，按推断格局标注）",
    source: "《太微赋》（待核）", sourceVerification: "systematic_extrapolation", affectedDomains: ["贵人", "事业"] },
  { name: "右弼化科", level: "special",
    conditions: [{ type: "star_in_palace", starName: "右弼", palaceName: "命宫" },
                 { type: "hua_in_palace", huaType: "化科", palaceName: "命宫" }],
    breakConditions: [],
    description: "右弼坐命且化科",
    interpretation: "右弼化科，主文才好，人缘佳，善于协调（注：右弼化科非正統四化表，派别变体无古籍明文，按推断格局标注）",
    source: "《太微赋》（待核）", sourceVerification: "systematic_extrapolation", affectedDomains: ["人际", "才华"] },
  { name: "文昌化忌", level: "special",
    conditions: [{ type: "star_in_palace", starName: "文昌", palaceName: "命宫" },
                 { type: "hua_in_palace", huaType: "化忌", palaceName: "命宫" }],
    breakConditions: [],
    description: "文昌坐命且化忌",
    interpretation: "文昌化忌，主学业受阻，文书纠纷，需注意考试失误",
    source: "《太微赋》", affectedDomains: ["学业", "官非"] },
  { name: "文曲化忌", level: "special",
    conditions: [{ type: "star_in_palace", starName: "文曲", palaceName: "命宫" },
                 { type: "hua_in_palace", huaType: "化忌", palaceName: "命宫" }],
    breakConditions: [],
    description: "文曲坐命且化忌",
    interpretation: "文曲化忌，主感情纠纷，口舌是非，文书有误",
    source: "《太微赋》", affectedDomains: ["感情", "官非"] },
  { name: "七杀化权", level: "special",
    conditions: [{ type: "star_in_palace", starName: "七杀", palaceName: "命宫" },
                 { type: "hua_in_palace", huaType: "化权", palaceName: "命宫" }],
    breakConditions: [],
    description: "七杀坐命且化权",
    interpretation: "七杀化权，主权力大增，武职显贵，权倾一方",
    source: "《太微赋》", affectedDomains: ["事业", "权力"] },
  { name: "破军化权", level: "special",
    conditions: [{ type: "star_in_palace", starName: "破军", palaceName: "命宫" },
                 { type: "hua_in_palace", huaType: "化权", palaceName: "命宫" }],
    breakConditions: [],
    description: "破军坐命且化权",
    interpretation: "破军化权，主开创有功，变动中掌权，先破后立",
    source: "《太微赋》", affectedDomains: ["事业", "权力"] },
  { name: "天梁化权", level: "special",
    conditions: [{ type: "star_in_palace", starName: "天梁", palaceName: "命宫" },
                 { type: "hua_in_palace", huaType: "化权", palaceName: "命宫" }],
    breakConditions: [],
    description: "天梁坐命且化权",
    interpretation: "天梁化权，主正直有权，宜法律、监察之职",
    source: "《太微赋》", affectedDomains: ["事业", "权力"] },
  { name: "巨门化科", level: "special",
    conditions: [{ type: "star_in_palace", starName: "巨门", palaceName: "命宫" },
                 { type: "hua_in_palace", huaType: "化科", palaceName: "命宫" }],
    breakConditions: [],
    description: "巨门坐命且化科",
    interpretation: "巨门化科，主以口才得名，宜演说、教学",
    source: "《太微赋》", affectedDomains: ["名声", "才华"] },
  { name: "太阳化权", level: "special",
    conditions: [{ type: "star_in_palace", starName: "太阳", palaceName: "命宫" },
                 { type: "hua_in_palace", huaType: "化权", palaceName: "命宫" }],
    breakConditions: [],
    description: "太阳坐命且化权",
    interpretation: "太阳化权，主刚毅有威，领导力强，男命尤吉",
    source: "《太微赋》", affectedDomains: ["事业", "权力"] },
  { name: "太阴化权", level: "special",
    conditions: [{ type: "star_in_palace", starName: "太阴", palaceName: "命宫" },
                 { type: "hua_in_palace", huaType: "化权", palaceName: "命宫" }],
    breakConditions: [],
    description: "太阴坐命且化权",
    interpretation: "太阴化权，主女性掌权，田宅丰盈，女命大吉",
    source: "《太微赋》", affectedDomains: ["事业", "田宅"] },
  { name: "天同化科", level: "special",
    conditions: [{ type: "star_in_palace", starName: "天同", palaceName: "命宫" },
                 { type: "hua_in_palace", huaType: "化科", palaceName: "命宫" }],
    breakConditions: [],
    description: "天同坐命且化科",
    interpretation: "天同化科，主温和有才，文艺有成，生活雅致",
    source: "《太微赋》", affectedDomains: ["才华", "名声"] },
  { name: "天机化禄", level: "special",
    conditions: [{ type: "star_in_palace", starName: "天机", palaceName: "命宫" },
                 { type: "hua_in_palace", huaType: "化禄", palaceName: "命宫" }],
    breakConditions: [],
    description: "天机坐命且化禄",
    interpretation: "天机化禄，主智慧生财，策划得利，宜智业",
    source: "《太微赋》", affectedDomains: ["财运", "才华"] },
  { name: "天机化权", level: "special",
    conditions: [{ type: "star_in_palace", starName: "天机", palaceName: "命宫" },
                 { type: "hua_in_palace", huaType: "化权", palaceName: "命宫" }],
    breakConditions: [],
    description: "天机坐命且化权",
    interpretation: "天机化权，主谋略得权，策划力强，宜参谋之职",
    source: "《太微赋》", affectedDomains: ["事业", "权力"] },
  { name: "天机化科", level: "special",
    conditions: [{ type: "star_in_palace", starName: "天机", palaceName: "命宫" },
                 { type: "hua_in_palace", huaType: "化科", palaceName: "命宫" }],
    breakConditions: [],
    description: "天机坐命且化科",
    interpretation: "天机化科，主学术有成，心思细腻，宜研究",
    source: "《太微赋》", affectedDomains: ["学业", "才华"] },

  // ===== 女命专用格局 =====
  { name: "府相朝垣女命", level: "superior",
    gender: "female",
    conditions: [
      { type: "star_in_sanfang", starName: "天府" },
      { type: "star_in_sanfang", starName: "天相" },
    ],
    breakConditions: [{ type: "has_evil", palaceName: "命宫" }],
    description: "女命府相之星拱照命宫",
    interpretation: "语证：「府相之星女命躔，必当子贵与夫贤」（女命骨髓赋原文）。府相之星女命缠，必当子贵与夫贤。女命得天府财库与天相印星拱照，主子贵夫贤，家庭和睦，一生富贵安享",
    source: "《紫微斗数全书·女命骨髓赋》", sourceVerification: "traditional", affectedDomains: ["命格", "婚姻", "子女"],
    tripleCheck: true, requiredTriple: ["天府", "天相"], forbiddenTriple: ["擎羊", "陀罗", "火星", "铃星", "地空", "地劫"], completeCheck: true },
  { name: "机月同梁女命", level: "superior",
    gender: "female",
    conditions: [{ type: "triple_harmony", combinationStars: ["天机", "太阴", "天同", "天梁"], requireMingGong: true }],
    breakConditions: [{ type: "has_evil", palaceName: "命宫" }],
    description: "女命机月同梁三方会照",
    interpretation: "女命机月同梁，主贤淑有才，做事有条理，宜文职公教，婚姻美满，夫妻和谐（B224 注：女命骨髓赋库中无此组合逐字明文，按女命章义理推断标注）",
    source: "《紫微斗数全书》（女命章组合义理引申，逐字未见待核）", sourceVerification: "systematic_extrapolation", affectedDomains: ["命格", "事业", "婚姻"],
    tripleCheck: true, requiredTriple: ["天机", "太阴", "天同", "天梁"], forbiddenTriple: ["擎羊", "陀罗", "火星", "铃星", "地空", "地劫"], completeCheck: true },
  { name: "紫微天府女命", level: "superior",
    gender: "female",
    conditions: [{ type: "star_combination", combinationStars: ["紫微", "天府"], palaceName: "命宫" }],
    breakConditions: [{ type: "has_evil", palaceName: "命宫" }],
    description: "女命紫微天府同宫坐命",
    interpretation: "语证：「紫府巳亥相互辅，左右扶持福必生」（女命骨髓赋原文）。女命紫府同宫，帝星令星并临，主尊贵有福气，夫贵子荣，一生安享富贵，但需防过于强势影响婚姻和谐",
    source: "《紫微斗数全书·女命骨髓赋》", sourceVerification: "traditional", affectedDomains: ["命格", "婚姻", "事业"],
    tripleCheck: true, requiredTriple: ["紫微", "天府"], forbiddenTriple: ["擎羊", "陀罗", "火星", "铃星", "地空", "地劫"], completeCheck: true },
  { name: "太阳落陷女命克夫", level: "inferior",
    gender: "female",
    conditions: [{ type: "star_in_palace", starName: "太阳", palaceName: "命宫" },
                 { type: "star_brightness", starName: "太阳", brightness: ["陷"] }],
    breakConditions: [],
    description: "女命太阳落陷坐命",
    interpretation: "女命太阳落陷，主克夫之象，配偶体弱或事业不顺，婚姻多波折。太阳为夫星，落陷则夫缘薄弱，宜晚婚或找年长配偶（B224 注：女命骨髓赋库中无此组合逐字明文，按女命章义理推断标注）",
    source: "《诸星问答论》（女命章组合义理引申，逐字未见待核）", sourceVerification: "systematic_extrapolation", affectedDomains: ["命格", "婚姻"] },
  { name: "武曲孤克女命", level: "inferior",
    gender: "female",
    conditions: [{ type: "star_in_palace", starName: "武曲", palaceName: "命宫" },
                 { type: "star_brightness", starName: "武曲", brightness: ["庙", "旺", "平"] }],
    breakConditions: [{ type: "star_in_palace", starName: "红鸾", palaceName: "命宫" }],
    description: "女命武曲坐命，性格刚毅孤克",
    interpretation: "语证：「武曲之宿为寡宿。破军一曜性难明」（女命骨髓赋原文）。女命武曲坐命，主性格刚毅果决，有男子之风，财运虽佳但婚姻多波折。武曲孤寡之星，女命逢之宜晚婚，需修柔和之德，方得婚姻美满",
    source: "《紫微斗数全书·女命骨髓赋》", sourceVerification: "traditional", affectedDomains: ["命格", "婚姻", "财运"],
    tripleCheck: true, forbiddenTriple: ["擎羊", "陀罗", "火星", "铃星"] },
  { name: "太阴庙旺女命", level: "superior",
    gender: "female",
    conditions: [{ type: "star_in_palace", starName: "太阴", palaceName: "命宫" },
                 { type: "star_brightness", starName: "太阴", brightness: ["庙", "旺"] }],
    breakConditions: [{ type: "has_evil", palaceName: "命宫" }],
    description: "女命太阴庙旺坐命",
    interpretation: "语证：「太阴入庙有光辉……更得禄存相凑合，旺夫益子受恩光」（女命骨髓赋原文）。女命太阴庙旺，主温柔贤淑，旺夫益子，田宅丰厚，一生安稳。太阴为女命之本星，庙旺则坤德全，配偶得益，子女孝顺",
    source: "《紫微斗数全书·女命骨髓赋》", sourceVerification: "traditional", affectedDomains: ["命格", "婚姻", "田宅"],
    tripleCheck: true, forbiddenTriple: ["擎羊", "陀罗", "火星", "铃星", "地空", "地劫"], completeCheck: true },
  { name: "女命七杀夫宫", level: "inferior",
    gender: "female",
    conditions: [{ type: "star_in_palace", starName: "七杀", palaceName: "夫妻" }],
    breakConditions: [{ type: "star_in_palace", starName: "天魁", palaceName: "夫妻" }],
    description: "女命七杀在夫妻宫",
    interpretation: "语证：「女命先看身命吉凶，如贪狼七杀擎羊则不美」（女命骨髓赋原文）。女命七杀入夫妻宫，主配偶刚强暴烈，婚姻多波折刑伤。宜晚婚、找年长或性格温和者，需互相包容，否则难白头偕老",
    source: "《紫微斗数全书·女命骨髓赋》", sourceVerification: "traditional", affectedDomains: ["婚姻", "命格"] },
  { name: "女命红鸾天喜", level: "middle",
    gender: "female",
    conditions: [{ type: "star_in_palace", starName: "红鸾", palaceName: "命宫" },
                 { type: "star_in_palace", starName: "天喜", palaceName: "迁移" }],
    breakConditions: [{ type: "has_evil", palaceName: "命宫" }],
    description: "女命红鸾坐命，天喜在对宫",
    interpretation: "女命红鸾天喜对照，主容貌美丽，婚姻早成，夫妻恩爱。但需防桃花过旺，宜专心经营婚姻（B224 注：女命骨髓赋库中无此组合逐字明文，按女命章义理推断标注）",
    source: "《紫微斗数全书》（女命章组合义理引申，逐字未见待核）", sourceVerification: "systematic_extrapolation", affectedDomains: ["婚姻", "容貌"] },
  { name: "贞烈贤淑格", level: "superior",
    gender: "female",
    conditions: [{ type: "star_in_palace", starName: "天梁", palaceName: "命宫" },
                 { type: "star_brightness", starName: "天梁", brightness: ["庙", "旺"] },
                 { type: "no_evil", palaceName: "命宫" }],
    breakConditions: [],
    description: "女命天梁庙旺坐命，无煞曜冲破",
    interpretation: "女命天梁庙旺坐命，主贞烈贤淑，品行端正，夫荣子贵。天梁为荫星，女命逢之得长辈提携，婚姻稳定，一生清贵（B224 注：女命骨髓赋库中无此组合逐字明文，按女命章义理推断标注）",
    source: "《紫微斗数全书》（女命章组合义理引申，逐字未见待核）", sourceVerification: "systematic_extrapolation", affectedDomains: ["命格", "婚姻", "品德"],
    tripleCheck: true, forbiddenTriple: ["擎羊", "陀罗", "火星", "铃星", "地空", "地劫"], completeCheck: true },
  { name: "旺夫益子格", level: "superior",
    gender: "female",
    conditions: [{ type: "star_in_palace", starName: "紫微", palaceName: "命宫" },
                 { type: "star_in_sanfang", starName: "左辅" },
                 { type: "star_in_sanfang", starName: "右弼" }],
    breakConditions: [{ type: "has_evil", palaceName: "命宫" }],
    description: "女命紫微坐命，辅弼拱照，旺夫益子",
    interpretation: "语证：「端正紫微太阳星，早遇贤夫性可凭……更得禄存相凑合，旺夫益子受恩光」（女命骨髓赋原文）。女命紫微坐命得辅弼拱照，主尊贵有威，能旺夫益子，家庭圆满。帝星坐命有辅弼相扶，配偶得益，子女成器，一生荣华",
    source: "《紫微斗数全书·女命骨髓赋》", sourceVerification: "traditional", affectedDomains: ["命格", "婚姻", "子女"],
    tripleCheck: true, requiredTriple: ["紫微", "左辅", "右弼"], forbiddenTriple: ["擎羊", "陀罗", "火星", "铃星", "地空", "地劫"], completeCheck: true },
  { name: "女命桃花犯主", level: "inferior",
    gender: "female",
    conditions: [{ type: "star_in_palace", starName: "贪狼", palaceName: "命宫" },
                 { type: "star_in_palace", starName: "廉贞", palaceName: "命宫" }],
    breakConditions: [{ type: "star_in_palace", starName: "天魁", palaceName: "命宫" }],
    description: "女命贪狼廉贞同宫坐命",
    interpretation: "女命贪狼廉贞同宫，主桃花极旺，感情多波折，易陷入情感纠纷。宜晚婚，修身养性，否则婚姻难稳，需防第三者介入（B224 注：女命骨髓赋库中无此组合逐字明文，按女命章义理推断标注）",
    source: "《诸星问答论》（女命章组合义理引申，逐字未见待核）", sourceVerification: "systematic_extrapolation", affectedDomains: ["感情", "命格"] },
  { name: "女命禄存守命", level: "middle",
    gender: "female",
    conditions: [{ type: "star_in_palace", starName: "禄存", palaceName: "命宫" },
                 { type: "no_evil", palaceName: "命宫" }],
    breakConditions: [],
    description: "女命禄存坐命，无煞星",
    interpretation: "语证：「禄存厚重多衣食……更得禄存相凑合，旺夫益子受恩光」（女命骨髓赋原文）。女命禄存守命，主一生衣食丰足，财运佳，配偶经济条件好。禄存为财星，女命得之旺夫益家，婚姻物质基础稳固",
    source: "《紫微斗数全书·女命骨髓赋》", sourceVerification: "traditional", affectedDomains: ["财运", "婚姻"] },
  { name: "女命破军夫宫", level: "inferior",
    gender: "female",
    conditions: [{ type: "star_in_palace", starName: "破军", palaceName: "夫妻" }],
    breakConditions: [{ type: "star_in_palace", starName: "化科", palaceName: "夫妻" }],
    description: "女命破军在夫妻宫",
    interpretation: "女命破军入夫妻宫，主配偶性格刚烈，婚姻多变动波折，先破后成。宜晚婚或找经历过波折者，互相体谅方可白头（B224 注：女命骨髓赋库中无此组合逐字明文，按女命章义理推断标注）",
    source: "《诸星问答论》（女命章组合义理引申，逐字未见待核）", sourceVerification: "systematic_extrapolation", affectedDomains: ["婚姻", "命格"] },
  { name: "女命文昌文曲", level: "middle",
    gender: "female",
    conditions: [{ type: "star_in_palace", starName: "文昌", palaceName: "命宫" },
                 { type: "star_in_palace", starName: "文曲", palaceName: "命宫" }],
    breakConditions: [{ type: "has_evil", palaceName: "命宫" }],
    description: "女命文昌文曲同宫坐命",
    interpretation: "语证：「文昌文曲最荣华，值此须生富贵家」（女命骨髓赋原文）。女命昌曲同宫，主才学出众，文艺精通，容貌秀丽。但桃花亦旺，需专心学业事业，勿为感情所困，宜配文雅之士",
    source: "《紫微斗数全书·女命骨髓赋》", sourceVerification: "traditional", affectedDomains: ["才华", "学业", "容貌"] },
  { name: "女命天同太阴", level: "middle",
    gender: "female",
    conditions: [{ type: "star_combination", combinationStars: ["天同", "太阴"], palaceName: "命宫" },
                 { type: "star_brightness", starName: "太阴", brightness: ["庙", "旺"] }],
    breakConditions: [{ type: "has_evil", palaceName: "命宫" }],
    description: "女命天同太阴同宫坐命，太阴庙旺",
    interpretation: "语证：「廉贞清白能相守，更有天同理亦然」（女命骨髓赋原文）。女命天同太阴同宫，主温柔贤淑，福气深厚，生活安逸。太阴庙旺同天同福星，一生享乐，配偶体贴，家庭和美",
    source: "《紫微斗数全书·女命骨髓赋》", sourceVerification: "traditional", affectedDomains: ["命格", "福气", "婚姻"],
    tripleCheck: true, forbiddenTriple: ["擎羊", "陀罗", "火星", "铃星", "地空", "地劫"] },
  { name: "女命巨门夫宫", level: "inferior",
    gender: "female",
    conditions: [{ type: "star_in_palace", starName: "巨门", palaceName: "夫妻" },
                 { type: "has_evil", palaceName: "夫妻" }],
    breakConditions: [{ type: "star_in_palace", starName: "化禄", palaceName: "夫妻" }],
    description: "女命巨门在夫妻宫且有煞",
    interpretation: "女命巨门入夫妻宫有煞，主配偶口舌是非多，夫妻口角争执频繁。宜配年长或性格温和者，双方多沟通包容，否则婚姻难稳（B224 注：女命骨髓赋库中无此组合逐字明文，按女命章义理推断标注）",
    source: "《诸星问答论》（女命章组合义理引申，逐字未见待核）", sourceVerification: "systematic_extrapolation", affectedDomains: ["婚姻", "命格"] },
  { name: "女命紫微天相", level: "superior",
    gender: "female",
    conditions: [{ type: "star_combination", combinationStars: ["紫微", "天相"], palaceName: "命宫" }],
    breakConditions: [{ type: "has_evil", palaceName: "命宫" }],
    description: "女命紫微天相同宫坐命",
    interpretation: "女命紫微天相同宫，帝星配印星，主聪慧有谋略，品格高尚，夫贵子荣。紫微有夭相相辅，一生贵人不断，家庭和睦，社会地位高（B224 注：女命骨髓赋库中无此组合逐字明文，按女命章义理推断标注）",
    source: "《紫微斗数全书》（女命章组合义理引申，逐字未见待核）", sourceVerification: "systematic_extrapolation", affectedDomains: ["命格", "婚姻", "事业"],
    tripleCheck: true, requiredTriple: ["紫微", "天相"], forbiddenTriple: ["擎羊", "陀罗", "火星", "铃星", "地空", "地劫"], completeCheck: true },
  { name: "女命廉贞守命", level: "middle",
    gender: "female",
    conditions: [{ type: "star_in_palace", starName: "廉贞", palaceName: "命宫" }],
    breakConditions: [{ type: "has_evil", palaceName: "命宫" }],
    description: "女命廉贞守命宫，性格刚烈",
    interpretation: "语证：「廉贞清白能相守，更有天同理亦然」（女命骨髓赋原文）。女命廉贞守命，主性格刚烈果断，事业心强，感情专一但多波折。廉贞为囚星，女命逢之宜修身养性，配年长或性格温和之配偶，婚姻方可和谐稳定",
    source: "《紫微斗数全书·女命骨髓赋》", sourceVerification: "traditional", affectedDomains: ["命格", "感情", "事业"] },
  // ===== B2981 廉贞清白女命年干分野（女命骨髓赋 L2243 原文逐字实装，B2975 诚实登记差距二期闭环）=====
  // 原文：「女人甲己庚癸安命申酉亥子宫，丙辛乙戊安命寅卯巳午是也，若辰戌丑未反贱」
  // 几何冲突两案并列（红线 4：字面与安星几何冲突时两案并列诚实登记）——
  // 案 A（主案，本三格）：原文为「廉贞清白」专属年干分野，不限廉贞同宫——安命宫位即判（清白=此安命法本身）。
  //   与主篇义（廉贞命宫庙旺无杀=廉贞清白通用格）并列共存。
  // 案 B（保守限制版）：须廉贞同宫——但 BRIGHTNESS_TABLE 廉贞六宫=寅庙/子平/申利/未利/卯利/亥陷，
  //   案 B 下「甲己庚癸廉贞坐命庙旺」恒不可达（申利/亥陷/子平），几何上原文庙旺义不自洽，故不实装（登记）。
  { name: "女命廉贞清白安命", level: "superior",
    gender: "female",
    conditions: [
      { type: "year_stem_ming_dizhi", stemGroup: ["甲", "己", "庚", "癸"], dizhiList: ["申", "酉", "亥", "子"] },
    ],
    breakConditions: [],
    description: "女命甲己庚癸年安命申酉亥子（廉贞清白分野甲组）",
    interpretation: "「廉贞清白能相守——女人甲己庚癸安命申酉亥子宫」（女命骨髓赋 L2243 原文）。甲己庚癸四年干之女安命申酉亥子四宫，为廉贞清白之分野，主性情清白端正，品格高尚，婚姻和顺。B2981 注：本格为安命位分野义（案 A），与主篇廉贞庙旺无杀义（廉贞清白格）并存；辰戌丑未安命者反贱另立下格",
    source: "《紫微斗数全书·女命骨髓赋》L2243", sourceVerification: "traditional", affectedDomains: ["命格", "品德", "婚姻"],
    tripleCheck: true, forbiddenTriple: ["擎羊", "陀罗", "火星", "铃星", "地空", "地劫"], completeCheck: true },
  { name: "女命廉贞清白安命乙组", level: "superior",
    gender: "female",
    conditions: [
      { type: "year_stem_ming_dizhi", stemGroup: ["丙", "辛", "乙", "戊"], dizhiList: ["寅", "卯", "巳", "午"] },
    ],
    breakConditions: [],
    description: "女命丙辛乙戊年安命寅卯巳午（廉贞清白分野乙组）",
    interpretation: "「丙辛乙戊安命寅卯巳午是也」（女命骨髓赋 L2243 原文）。丙辛乙戊四年干之女安命寅卯巳午四宫，同属廉贞清白之分野，主性情清白端正，品格高尚，婚姻和顺。B2981 注：与甲组同为案 A 安命位分野义；两案并列登记见女命廉贞清白安命格注",
    source: "《紫微斗数全书·女命骨髓赋》L2243", sourceVerification: "traditional", affectedDomains: ["命格", "品德", "婚姻"],
    tripleCheck: true, forbiddenTriple: ["擎羊", "陀罗", "火星", "铃星", "地空", "地劫"], completeCheck: true },
  { name: "女命廉贞清白反局", level: "inferior",
    gender: "female",
    conditions: [
      { type: "year_stem_ming_dizhi", stemGroup: ["甲", "己", "庚", "癸", "丙", "辛", "乙", "戊"], dizhiList: ["辰", "戌", "丑", "未"] },
    ],
    breakConditions: [],
    description: "女命八干年安命辰戌丑未（廉贞清白分野反入贱局，现代适配名「反局」）",
    interpretation: "语证：「若辰戌丑未反贱」（女命骨髓赋 L2243 原文）。八干年干之女安命辰戌丑未四墓库宫，为廉贞清白分野之外反局（原文「反贱」照录引文），主早年劳碌、婚缘多磨，宜修身积德晚婚可解。B2981 注：原文仅举八干（丁壬二干未列分野亦未列反贱——原文未明示不臆造，丁壬女命不判本族三格）",
    source: "《紫微斗数全书·女命骨髓赋》L2243", sourceVerification: "traditional", affectedDomains: ["命格", "婚姻"] },
  { name: "女命贪狼居陷地", level: "inferior",
    gender: "female",
    conditions: [{ type: "star_in_palace", starName: "贪狼", palaceName: "命宫" },
                 { type: "star_brightness", starName: "贪狼", brightness: ["陷"] }],
    breakConditions: [{ type: "star_in_palace", starName: "天魁", palaceName: "命宫" }],
    description: "女命贪狼落陷坐命",
    interpretation: "女命贪狼居陷地，主桃花泛滥，欲望难遂，感情多波折。贪狼落陷则正气不足，易沉迷酒色，宜修身养性，晚婚为宜，否则婚姻难稳（B224 注：女命骨髓赋库中无此组合逐字明文，按女命章义理推断标注）",
    source: "《紫微斗数全书》（女命章组合义理引申，逐字未见待核）", affectedDomains: ["命格", "感情"],
    sourceVerification: "systematic_extrapolation",
    tripleCheck: true, forbiddenTriple: ["擎羊", "陀罗", "火星", "铃星"] },
  { name: "女命天相右弼福临", level: "superior",
    gender: "female",
    conditions: [{ type: "star_in_palace", starName: "天相", palaceName: "命宫" },
                 { type: "star_in_palace", starName: "右弼", palaceName: "命宫" }],
    breakConditions: [{ type: "has_evil", palaceName: "命宫" }],
    description: "女命天相右弼同宫坐命",
    interpretation: "女命天相右弼福临，主福厚贤淑，贵人相助，婚姻美满。天相印星得右弼辅佐，品格端正，夫贵子荣，一生安享清福，宜文职公教（B224 注：女命骨髓赋库中无此组合逐字明文，按女命章义理推断标注）",
    source: "《紫微斗数全书》（女命章组合义理引申，逐字未见待核）", affectedDomains: ["命格", "婚姻", "贵人"],
    sourceVerification: "systematic_extrapolation",
    tripleCheck: true, requiredTriple: ["天相", "右弼"], forbiddenTriple: ["擎羊", "陀罗", "火星", "铃星", "地空", "地劫"], completeCheck: true },
  { name: "女命七杀寅申坐命(寅)", level: "middle",
    gender: "female",
    conditions: [{ type: "star_in_palace", starName: "七杀", dizhi: "寅", palaceName: "命宫" }],
    breakConditions: [{ type: "star_in_palace", starName: "天魁", palaceName: "命宫" }],
    description: "女命七杀在寅宫坐命",
    interpretation: "「七杀沉吟福不荣……女命先看身命吉凶，如贪狼七杀擎羊则不美」（女命骨髓赋原文）。女命七杀寅宫坐命，主性格刚毅孤克，婚姻多波折。七杀为将星，女命逢之有男子之风，宜晚婚或配年长温和者，需修身柔和之德，方得婚姻圆满",
    source: "《紫微斗数全书·女命骨髓赋》", affectedDomains: ["命格", "婚姻"],
    sourceVerification: "traditional",
    tripleCheck: true, forbiddenTriple: ["擎羊", "陀罗", "地空", "地劫"] },
  { name: "女命七杀寅申坐命(申)", level: "middle",
    gender: "female",
    conditions: [{ type: "star_in_palace", starName: "七杀", dizhi: "申", palaceName: "命宫" }],
    breakConditions: [{ type: "star_in_palace", starName: "天魁", palaceName: "命宫" }],
    description: "女命七杀在申宫坐命",
    interpretation: "「七杀沉吟福不荣……女命先看身命吉凶，如贪狼七杀擎羊则不美」（女命骨髓赋原文）。女命七杀申宫坐命，主性格刚毅孤克，婚姻多波折。七杀为将星，女命逢之有男子之风，宜晚婚或配年长温和者，需修身柔和之德，方得婚姻圆满",
    source: "《紫微斗数全书·女命骨髓赋》", affectedDomains: ["命格", "婚姻"],
    sourceVerification: "traditional",
    tripleCheck: true, forbiddenTriple: ["擎羊", "陀罗", "地空", "地劫"] },
  // ============================================================================
  // B287：《紫微斗数全书·四等诀》格局章落表（quanshu @81705 起，17 格中 12 新增；
  // 日月并明/日照雷门/月朗天门/府相朝垣/石中隐玉 5 格原有不重录）
  // 原文：论夹贵格者有六……皆为夹贵格不贵即当大富；论夹败格者有三……
  // ============================================================================
  { name: "紫府夹命", level: "superior",
    conditions: [{ type: "star_any_in_palace", starNames: ["紫微", "天府"], palaceName: "兄弟" },
                 { type: "star_any_in_palace", starNames: ["紫微", "天府"], palaceName: "父母" }],
    breakConditions: [],
    description: "紫微或天府分列命宫两侧（兄弟/父母宫）夹命",
    interpretation: "夹贵格之一：紫府夹命，帝座财库夹辅命宫，不贵即当大富。原文六夹贵（紫府/日月/昌曲/魁钺/左右/科权禄）之一，旧库仅有日月/魁钺两夹，B287 补全。语证：《全书》「紫府夹命为贵格」",
    source: "《紫微斗数全书·四等诀》",
    poem: "夹名有六少人知，紫府科权昌曲宜。夹月夹日谁能遇，魁钺左右主贵奇。",
    affectedDomains: ["命格", "事业", "财运"] },
  { name: "昌曲夹命", level: "superior",
    conditions: [{ type: "star_any_in_palace", starNames: ["文昌", "文曲"], palaceName: "兄弟" },
                 { type: "star_any_in_palace", starNames: ["文昌", "文曲"], palaceName: "父母" }],
    breakConditions: [],
    description: "文昌文曲分列命宫两侧夹命",
    interpretation: "夹贵格之一：昌曲夹命，文星夹辅，主科名显达，不贵即当大富。语证：《全书》「昌曲夹命最为奇」",
    source: "《紫微斗数全书·四等诀》", affectedDomains: ["命格", "学业", "名声"] },
  { name: "左右夹命", level: "superior",
    conditions: [{ type: "star_any_in_palace", starNames: ["左辅", "右弼"], palaceName: "兄弟" },
                 { type: "star_any_in_palace", starNames: ["左辅", "右弼"], palaceName: "父母" }],
    breakConditions: [],
    description: "左辅右弼分列命宫两侧夹命",
    interpretation: "夹贵格之一：左右夹命，辅弼夹辅，主贵人提携，不贵即当大富。语证：《全书》「左右夹命为贵格」",
    source: "《紫微斗数全书·四等诀》", affectedDomains: ["命格", "贵人"] },
  { name: "科权禄夹命", level: "superior",
    conditions: [{ type: "hua_any_in_palace", huaTypes: ["化科", "化权", "化禄"], palaceName: "兄弟" },
                 { type: "hua_any_in_palace", huaTypes: ["化科", "化权", "化禄"], palaceName: "父母" }],
    breakConditions: [],
    description: "化科/化权/化禄分列命宫两侧（兄弟/父母宫各得其一）夹命",
    interpretation: "夹贵格之一：科权禄夹命，三吉化夹辅命宫，不贵即当大富。原文六夹贵至此补全。语证：《全书》「有科权禄夹命，皆为夹贵格」",
    source: "《紫微斗数全书·四等诀》", affectedDomains: ["命格", "事业", "名声"] },
  { name: "劫空夹命", level: "inferior",
    conditions: [{ type: "star_any_in_palace", starNames: ["地空", "地劫"], palaceName: "兄弟" },
                 { type: "star_any_in_palace", starNames: ["地空", "地劫"], palaceName: "父母" },
                 { type: "hua_in_palace", huaType: "化忌", palaceName: "命宫" }],
    breakConditions: [],
    description: "地空地劫分列命宫两侧夹命，且命宫化忌（原文：兼化忌方为夹败）",
    interpretation: "夹败格之一：原文「如有兼化忌又兼此三夹者为之夹败」——劫空夹命须兼化忌方为夹败，非见夹即败。语证：《全书》「劫空夹命为败局」",
    source: "《紫微斗数全书·四等诀》",
    poem: "夹败羊陀尚可强，空劫铃星火又伤。凶殺更兼逢化忌，孤寒刑克受灾殃。",
    affectedDomains: ["命格", "财运"] },
  { name: "羊陀夹命败格", level: "inferior",
    conditions: [{ type: "star_flanking", starNames: ["擎羊", "陀罗"], palaceName: "命宫" },
                 { type: "hua_in_palace", huaType: "化忌", palaceName: "命宫" }],
    breakConditions: [{ type: "star_in_palace", starName: "禄存", palaceName: "命宫" }],
    description: "擎羊陀罗分列命宫两侧夹命（任一排列）且命宫化忌为夹败；命坐禄存兼吉星反吉（破格条件）",
    interpretation: "夹败格之一：原文「惟禄存在命庙旺兼有吉星而羊陀夹者亦吉」——禄存永被羊陀相夹（安星法），故羊陀夹命本身非败，兼化忌方败；禄存坐命庙旺有吉反吉。与旧库羊陀夹忌互参。语证：《全书》「有羊陀夹命，如有兼化忌又兼此三夹者为之夹败」",
    source: "《紫微斗数全书·四等诀》",
    poem: "夹败羊陀尚可强，空劫铃星火又伤。凶殺更兼逢化忌，孤寒刑克受灾殃。",
    affectedDomains: ["命格", "灾厄"] },
  { name: "紫府加会", level: "superior",
    conditions: [{ type: "star_in_sanfang", starName: "紫微" },
                 { type: "star_in_sanfang", starName: "天府" }],
    breakConditions: [{ type: "has_evil", palaceName: "命宫" }],
    description: "紫微天府三合照身命（原文：天枢天库位居一品之荣，又得暗禄逢迎）",
    interpretation: "语证：四等诀原文：紫府加会格，三合照身命是也，天枢天库位居一品之荣，又得暗禄逢迎，富贵双全之命",
    source: "《紫微斗数全书·四等诀》",
    poem: "天枢天库逢，位登一品荣。活禄并迎禄，照命至三公。",
    affectedDomains: ["命格", "事业"], tripleCheck: true, forbiddenTriple: ["擎羊", "陀罗", "火星", "铃星"] },
  { name: "仰面朝斗", level: "superior",
    conditions: [{ type: "ming_gong_dizhi", dizhiList: ["子", "午"] },
                 { type: "star_in_sanfang", starName: "紫微" }],
    breakConditions: [{ type: "has_evil", palaceName: "命宫" }],
    description: "子午宫安命，紫微帝座照命（原文：子午宫安命者是也）",
    interpretation: "语证：四等诀原文：论仰面朝斗格，子午宫安命者是也。紫微为帝座，命坐子午得紫微科禄迎照，一生顺遂权贵荣",
    source: "《紫微斗数全书·四等诀》",
    poem: "紫微帝座是尊星，照处还需科禄迎。仰面或朝垣局内，一生顺遂权贵荣。",
    affectedDomains: ["命格", "事业"], tripleCheck: true, forbiddenTriple: ["擎羊", "陀罗", "地空", "地劫"] },
  { name: "甲第登庸", level: "superior",
    conditions: [{ type: "hua_in_palace", huaType: "化科", palaceName: "命宫" },
                 { type: "hua_any_in_sanfang", huaTypes: ["化权", "化禄"] }],
    breakConditions: [],
    description: "科星在命，权星或禄来朝（命宫三方四正）",
    interpretation: "语证：四等诀原文：论甲第登庸格，科星在命权星或禄来朝是也。主科甲功名，金榜题名",
    source: "《紫微斗数全书·四等诀》",
    poem: "命宫三合及游行，不陷科名始吉亨。身命禄随科甲第，断然金榜占魁名。",
    affectedDomains: ["命格", "学业", "名声"] },
  { name: "对面朝斗", level: "superior",
    conditions: [{ type: "ming_gong_dizhi", dizhiList: ["子", "午"] },
                 { type: "star_in_palace", starName: "禄存", palaceName: "迁移" }],
    breakConditions: [],
    description: "子午宫逢禄存（命坐子或午，禄存在对面迁移宫）",
    interpretation: "语证：四等诀原文：论对面朝斗格，子午宫逢禄存是也。禄存对面在迁移，德合穹壤人敬重，双全富贵福稀奇",
    source: "《紫微斗数全书·四等诀》",
    poem: "禄存对面在迁移，子午逢之利禄宜。德合穹壤人敬重，双全富贵福稀奇。",
    affectedDomains: ["命格", "财运"] },
  { name: "科权禄主格", level: "superior",
    conditions: [{ type: "hua_in_palace", huaType: "化禄", palaceName: "命宫" },
                 { type: "hua_any_in_sanfang", huaTypes: ["化权"] }],
    breakConditions: [],
    description: "禄权在命三方会照（原文禄权周勃命中逢）",
    interpretation: "语证：四等诀原文：禄权周勃命中逢，入相王朝替圣功。迎合权星兼吉曜，魏魏富贵列三公。禄权二化命宫三方会照，主大贵",
    source: "《紫微斗数全书·四等诀》",
    poem: "禄权周勃命中逢，入相王朝替圣功。迎合权星兼吉曜，魏魏富贵列三公。",
    affectedDomains: ["命格", "事业"] },
  { name: "左右朝垣格", level: "superior",
    conditions: [{ type: "star_any_in_sanfang", starNames: ["左辅", "右弼"] }],
    breakConditions: [{ type: "has_evil", palaceName: "命宫" }],
    description: "左辅右弼在命宫三方四正朝照",
    interpretation: "语证：四等诀原文：论左右朝垣格——天星左右最高明，若在三方禄为兴。武职高登应显佐，文人名誉列公卿",
    source: "《紫微斗数全书·四等诀》",
    poem: "天星左右最高明，若在三方禄为兴。武职高登应显佐，文人名誉列公卿。",
    affectedDomains: ["命格", "事业", "贵人"] },
  { name: "兼文武格", level: "middle",
    conditions: [{ type: "star_any_in_palace", starNames: ["文曲", "武曲"], palaceName: "命宫" },
                 { type: "star_any_in_palace", starNames: ["文曲", "武曲"], palaceName: "身宫" }],
    breakConditions: [],
    description: "文曲武曲分踞身命二宫（原文：文曲武曲在身命是也）",
    interpretation: "语证：四等诀原文：论兼文武格，文曲武曲在身命是也。格名文武少人知，遇此须生富贵家，更值命宫无殺破，滔滔荣显是英雄",
    source: "《紫微斗数全书·四等诀》",
    poem: "格名文武少人知，遇此须生富贵家。更值命宫无殺破，滔滔荣显是英雄。",
    affectedDomains: ["命格", "事业"] },
  { name: "文星朝命格", level: "middle",
    conditions: [{ type: "star_in_sanfang", starName: "文昌" },
                 { type: "star_in_sanfang", starName: "文曲" }],
    breakConditions: [{ type: "has_evil", palaceName: "命宫" }],
    description: "文昌文曲三方拱照命宫",
    interpretation: "语证：四等诀原文：论文星朝命格——文昌文曲最荣华，值此须生富贵家。更得三方祥曜拱，却如锦上又添花。与旧库文星拱命（B223 无锚降级）同名异条，本条以四等诀原文为锚",
    source: "《紫微斗数全书·四等诀》",
    poem: "文昌文曲最荣华，值此须生富贵家。更得三方祥曜拱，却如锦上又添花。",
    affectedDomains: ["命格", "学业", "名声"] },
  { name: "火贵格", level: "special",
    conditions: [{ type: "star_in_sanfang", starName: "贪狼" },
                 { type: "star_any_in_sanfang", starNames: ["火星"] }],
    breakConditions: [],
    description: "贪狼遇火三合照身命（火贪重同宫，此格重三合照）",
    interpretation: "语证：四等诀原文：论贪狼遇火名为火贵格，三合照身命是也。火遇贪狼照命宫，封侯食禄是英雄；三方若然无凶殺，到老应知福寿隆。与火贪格同源互补",
    source: "《紫微斗数全书·四等诀》",
    poem: "火遇贪狼照命宫，封侯食禄是英雄。三方若然无凶殺，到老应知福寿隆。",
    affectedDomains: ["命格", "事业", "财运"] },
  // ===== B2463：《紫微斗数全书》第616篇「论三方加会格局」甲段 =====
  { name: "三方吉化全美", level: "superior",
    conditions: [
      { type: "ming_star_brightness", brightness: ["庙", "旺"] },
      { type: "hua_any_in_sanfang", huaTypes: ["化禄", "化权", "化科"] },
    ],
    breakConditions: [{ type: "has_evil", palaceName: "命宫" }],
    description: "命宫主星庙旺，三方四正会禄权科吉化",
    interpretation: "语证：第616篇原文：凡人安命便看本宫主星庙地，更看三方有何吉化则全美。命星庙旺得三方吉化会照，若无煞星冲破，主一生顺遂，富贵可期",
    source: "《紫微斗数全书·论三方加会格局》",
    affectedDomains: ["命格", "事业", "财运"] },
  { name: "命陷煞凑带疾", level: "inferior",
    conditions: [
      { type: "ming_star_brightness", brightness: ["陷"] },
      { type: "star_any_in_sanfang", starNames: ["擎羊", "陀罗", "火星", "铃星", "地空", "地劫"] },
    ],
    breakConditions: [],
    description: "命星落陷，三方四正又羊陀火铃空劫加临冲守",
    interpretation: "语证：第616篇原文：如命星在陷，又羊陀火忌、空劫加临冲守必带疾。凡看疾厄宫有煞者，从小带疾——命陷煞凑，主根基薄弱，多病灾阻滞，为下局论断",
    source: "《紫微斗数全书·论三方加会格局》",
    affectedDomains: ["命格", "健康"] },
  // ===== B2467：《紫微斗数全书》第611篇「看命捷法」甲段（纳音主星）=====
  { name: "纳音主星得地", level: "middle",
    conditions: [
      { type: "nayin_star_state",
        nayinStarMap: { "金": "武曲", "土": "巨门" },
        brightnessList: ["庙", "旺", "得"],
        companionStars: ["天魁", "天钺"] },
    ],
    breakConditions: [],
    description: "本命纳音所属星（金→武曲/土→巨门）在生旺得地之乡或贵人同宫",
    interpretation: "语证：第611篇甲段原文：看命先看本命纳音所属何星，如甲子乙丑海中金，即以金星为主，乃看武曲属金在何宫分，以辨祸福。若在生旺之乡，或在贵人之位与官禄同宫，便为吉论。主根基得禄，祸福可依本星宫分细断",
    source: "《紫微斗数全书·看命捷法》甲段",
    affectedDomains: ["命格", "根基"] },
  { name: "纳音主星刑忌", level: "inferior",
    conditions: [
      { type: "nayin_star_state",
        nayinStarMap: { "金": "武曲", "土": "巨门" },
        requireEvil: true },
    ],
    // 救应主星随纳音五行动态变化（金武曲/土巨门），静态 break 条件无法表达，诚实留空
    breakConditions: [],
    description: "纳音所属星失陷（生旺之乡不居、贵人位不临）",
    interpretation: "语证：第611篇甲段原文：若与七杀刑忌同缠，乃为下等之论。纳音主星失陷无救，主根基薄弱，纵有好运亦难久持，宜以余星参详",
    source: "《紫微斗数全书·看命捷法》甲段",
    affectedDomains: ["命格", "根基"] },
  // ===== B2472：《紫微斗数全书》第616篇「论三方加会格局」戊段 =====
  { name: "禄朝垣", level: "superior",
    conditions: [{ type: "star_in_palace", starName: "禄存", palaceName: "命宫" }],
    breakConditions: [{ type: "has_evil", palaceName: "命宫" }],
    description: "禄存坐命宫（如甲禄到寅，甲生人安命寅）",
    interpretation: "语证：《全书》第616篇戊段「禄朝垣，如甲禄到寅」。禄存守命无煞冲破，主财禄丰足，一生稳厚，遇吉增强",
    source: "《紫微斗数全书·论三方加会格局》戊段",
    affectedDomains: ["命格", "财运"] },
  { name: "昌曲阳地", level: "middle",
    conditions: [{ type: "star_in_dizhi_any", starNames: ["文昌", "文曲"], dizhiList: ["巳", "亥"] }],
    breakConditions: [],
    description: "文昌或文曲居于巳亥阳地",
    interpretation: "语证：《全书》第616篇戊段「此论文昌文曲于巳亥为阳地，不贵即富」。昌曲居阳地，主聪明显达，纵不得贵亦得富",
    source: "《紫微斗数全书·论三方加会格局》戊段",
    affectedDomains: ["学业", "财运"] },
  { name: "巳亥紫府相加会", level: "superior",
    conditions: [{ type: "ming_gong_dizhi", dizhiList: ["巳", "亥"] },
                 { type: "star_in_sanfang", starName: "紫微" },
                 { type: "star_in_sanfang", starName: "天府" },
                 { type: "any_star_in_palace", starNames: ["左辅", "右弼"], palaceName: "命宫" }],
    breakConditions: [{ type: "has_evil", palaceName: "命宫" }],
    description: "命居巳亥，紫微天府三方加会，左右扶持",
    interpretation: "语证：第616篇戊段歌诀原文：巳亥紫府相加会，左右扶持福不轻；更加化吉为全美，富贵双全到终生。紫府会照命宫再得辅弼同宫，主福厚贵显，若再逢化禄化权化科则全美",
    source: "《紫微斗数全书·论三方加会格局》戊段歌诀",
    affectedDomains: ["命格", "贵显"] },
  { name: "贪居巳亥昌曲", level: "inferior",
    conditions: [{ type: "ming_gong_dizhi", dizhiList: ["巳", "亥"] },
                 { type: "star_in_palace", starName: "贪狼", palaceName: "命宫" },
                 { type: "any_star_in_palace", starNames: ["文昌", "文曲"], palaceName: "命宫" }],
    breakConditions: [],
    description: "贪狼居巳亥遇昌曲同宫",
    interpretation: "语证：第616篇戊段原文：此贪居巳亥遇昌曲，虽富贵不久。贪狼桃花之地遇昌曲才秀，主有富贵而难持久，须防盛极而衰",
    source: "《紫微斗数全书·论三方加会格局》戊段",
    affectedDomains: ["命格", "持久"] },
  { name: "命主得地", level: "middle",
    conditions: [{ type: "mingzhu_de_di", brightnessList: ["庙", "旺", "得"] }],
    breakConditions: [{ type: "has_evil", palaceName: "命宫" }],
    description: "命主星坐命得地不陷更逢吉会",
    interpretation: "语证：《全书》第611篇乙段「先以命主为紧，身主为次」。命主星（按命宫地支起）坐命生旺之乡再逢魁钺辅弼昌曲，主根基稳固吉论",
    source: "《紫微斗数全书·看命捷法》乙段",
    affectedDomains: ["命格", "根基"] },
  { name: "帝相得地", level: "middle",
    conditions: [{ type: "star_de_di", starNames: ["紫微", "天府"], brightnessList: ["庙", "旺", "得"] }],
    breakConditions: [{ type: "has_evil", palaceName: "命宫" }],
    description: "紫微天府坐命得地更逢吉会",
    interpretation: "语证：《全书》第611篇丙段「紫微帝相得地如何」。若帝星失陷，则看令星武曲得地何如，方可论富贵。帝相得地坐命且吉会，论富贵有据",
    source: "《紫微斗数全书·看命捷法》丙段",
    affectedDomains: ["命格", "富贵"] },
  { name: "太阳得度", level: "middle",
    conditions: [{ type: "star_de_di", starNames: ["太阳"], brightnessList: ["庙", "旺", "得"] }],
    breakConditions: [{ type: "has_evil", palaceName: "命宫" }],
    description: "太阳坐命得度主贵更逢吉会",
    interpretation: "语证：《全书》第611篇丙段「其贵者先看太阳得度」。太阳主贵，得度坐命且吉会论贵",
    source: "《紫微斗数全书·看命捷法》丙段",
    affectedDomains: ["命格", "贵显"] },
  { name: "太阴庙旺", level: "middle",
    conditions: [{ type: "star_de_di", starNames: ["太阴"], brightnessList: ["庙", "旺"] }],
    breakConditions: [{ type: "has_evil", palaceName: "命宫" }],
    description: "太阴坐命庙旺主富更逢吉会",
    interpretation: "语证：《全书》第611篇丙段「其富者则看太阴庙陷」。太阴主富，庙旺坐命且吉会论富；陷地不为富论",
    source: "《紫微斗数全书·看命捷法》丙段",
    affectedDomains: ["命格", "富足"] },
  // ===== B2968：《紫微斗数全书·定贫贱局》八格（wikisource L627-636，逐格原文直录） =====
  // 防重声明：「日月藏辉」与既有「日月反背」格互补——反背=太阳单坐命陷+煞；藏辉=日月双陷+巨暗会命，各装各句不重复。
  { name: "生不逢时", level: "inferior",
    conditions: [{ type: "star_in_palace", starName: "廉贞", palaceName: "命宫" },
                 { type: "misc_star_any_in_palace", starNames: ["天空", "截空", "旬空"], palaceName: "命宫" }],
    breakConditions: [],
    description: "廉贞坐命而命宫逢空亡星",
    interpretation: "语证：《定贫贱局》原文：命坐空亡逢廉贞是也。廉贞囚星坐命已主辛劳，再逢天空截空旬空空亡凑命，志与时违，谋为多阻，主生不逢时",
    poem: "命坐空亡逢廉贞是也",
    source: "《紫微斗数全书·定贫贱局》", sourceVerification: "traditional", affectedDomains: ["命格", "际遇"] },
  { name: "禄逢两杀", level: "inferior",
    conditions: [{ type: "star_combination", combinationStars: ["禄存", "地空", "地劫"], palaceName: "命宫" }],
    breakConditions: [],
    description: "禄存坐命与地空地劫两杀同宫",
    interpretation: "语证：《定贫贱局》「禄坐空亡又逢空劫杀星是也」。禄存为爵禄之星，坐命本主财禄，然与地空地劫两杀同宫，禄逢空劫如财入空门，主得而复失，聚散无常",
    poem: "禄坐空亡又逢空劫杀星是也",
    source: "《紫微斗数全书·定贫贱局》", sourceVerification: "traditional", affectedDomains: ["命格", "财运"] },
  { name: "马落空亡", level: "inferior",
    conditions: [{ type: "star_pair_same_palace", starNames: ["天马", "天空", "截空", "旬空"] }],
    breakConditions: [],
    description: "天马与空亡星同宫（不限宫位）",
    interpretation: "语证：《定贫贱局》「马既落亡虽禄冲会无用」。天马遇空亡同宫，马落空亡，纵有禄存冲会亦无用，主奔波动荡，劳而无功",
    poem: "马既落亡虽禄冲会无用主奔波",
    source: "《紫微斗数全书·定贫贱局》", sourceVerification: "traditional", affectedDomains: ["命格", "迁移"] },
  { name: "日月藏辉", level: "inferior",
    conditions: [{ type: "star_brightness", starName: "太阳", brightness: ["陷"] },
                 { type: "star_brightness", starName: "太阴", brightness: ["陷"] },
                 { type: "star_in_sanfang", starName: "巨门" }],
    breakConditions: [],
    description: "太阳太阴皆落陷又逢巨门暗星会命",
    interpretation: "语证：《定贫贱局》「日月反背又逢巨暗是也」。日月双陷失辉，又逢巨门暗星会照，主晦滞不明，作事多疑少成。防重：与既有「日月反背」格（太阳单坐命陷+煞）互补",
    poem: "日月反背又逢巨暗是也",
    source: "《紫微斗数全书·定贫贱局》", sourceVerification: "traditional", affectedDomains: ["命格", "际遇"] },
  { name: "财与囚仇", level: "inferior",
    // 安星规律：武曲（紫微+4）与廉贞（紫微-4）永不同宫且不相隔 4/6 宫——「同守身命」唯一义=分守身宫命宫二宫
    conditions: [{ type: "star_any_in_palace", starNames: ["武曲"], palaceNames: ["命宫", "身宫"] },
                 { type: "star_any_in_palace", starNames: ["廉贞"], palaceNames: ["命宫", "身宫"] }],
    breakConditions: [],
    description: "武曲廉贞分守身命二宫（财被囚仇）",
    interpretation: "语证：《定贫贱局》「武贞同守身命是也」。武曲财星与廉贞囚星分守身命，财被囚仇，主为财所困，贪多必失。安星注：武曲廉贞永不同宫（紫微±4 宫），「同守身命」即一守命一守身，故以身命二宫任踞判定",
    poem: "武贞同守身命是也",
    source: "《紫微斗数全书·定贫贱局》", sourceVerification: "traditional", affectedDomains: ["命格", "财运"] },
  { name: "一生孤贫", level: "inferior",
    conditions: [{ type: "star_in_palace", starName: "破军", palaceName: "命宫" },
                 { type: "star_brightness", starName: "破军", brightness: ["陷"] }],
    breakConditions: [],
    description: "破军坐命落陷（卯酉宫）",
    interpretation: "语证：《定贫贱局》「谓破守命星陷地是也」。破军耗星坐命而居陷地（卯酉），破耗不全，主一生孤贫，六亲无靠，作事进退不宁",
    poem: "谓破守命星陷地是也",
    source: "《紫微斗数全书·定贫贱局》", sourceVerification: "traditional", affectedDomains: ["命格", "财运"] },
  { name: "君子在野", level: "inferior",
    conditions: [{ type: "sha_xian_in_palace", starNames: ["擎羊", "陀罗", "火星", "铃星"], palaceNames: ["命宫", "身宫"] }],
    breakConditions: [],
    description: "四杀任一坐守身宫或命宫且居陷位",
    interpretation: "语证：《定贫贱局》原文：谓四杀守身命而言临陷地是也。擎羊陷子午卯酉、陀罗陷寅申巳亥、火铃陷申子辰，四杀守身命临陷，小人得势君子在野，主时运不济多阻（身命二宫任踞）",
    poem: "谓四杀守身命而言临陷地是也",
    source: "《紫微斗数全书·定贫贱局》", sourceVerification: "traditional", affectedDomains: ["命格", "际遇"] },
  { name: "两重华盖", level: "inferior",
    conditions: [{ type: "star_in_palace", starName: "禄存", palaceName: "命宫" },
                 { type: "hua_in_palace", huaType: "化禄", palaceName: "命宫" },
                 { type: "star_any_in_palace", starNames: ["地空", "地劫", "天空"], palaceName: "命宫" }],
    breakConditions: [],
    description: "禄存化禄双禄坐命又遇空劫",
    interpretation: "语证：《定贫贱局》「谓禄存化禄坐命遇空劫是也」。禄存化禄两重华盖临命，本主财禄双美，然遇地空地劫天空，双禄逢空，华盖盖头，主财来财去终归虚花",
    poem: "谓禄存化禄坐命遇空劫是也",
    source: "《紫微斗数全书·定贫贱局》", sourceVerification: "traditional", affectedDomains: ["命格", "财运"] },
];

// ============================================================================
// 破格救应规则（10种核心格局，来自《斗数宣微》）
// 格局被破后检查是否有救应条件，救应成功则凶减
// ============================================================================

const RESCUE_RULES: PatternRescue[] = [
  {
    patternName: '火铃夹命',
    breakCondition: '火星铃星夹命宫',
    rescueCondition: '禄存同宫或会照',
    rescueEffect: '凶减七成',
    checkRescue: (chart, map) => {
      const mingIdx = chart.mingGong;
      return isStarInPalaceFast(map, '禄存', mingIdx)
        || getSanFangSiZheng(mingIdx).some(i => isStarInPalaceFast(map, '禄存', i));
    },
  },
  {
    patternName: '羊陀夹忌',
    breakCondition: '擎羊陀罗夹化忌',
    rescueCondition: '天府同宫',
    rescueEffect: '忌减六成',
    checkRescue: (chart, map) => isStarInPalaceFast(map, '天府', chart.mingGong),
  },
  {
    patternName: '空劫夹命',
    breakCondition: '地空地劫夹命宫',
    rescueCondition: '紫微或天府同宫',
    rescueEffect: '凶减五成',
    checkRescue: (chart, map) =>
      isStarInPalaceFast(map, '紫微', chart.mingGong)
      || isStarInPalaceFast(map, '天府', chart.mingGong),
  },
  {
    patternName: '命里逢空',
    breakCondition: '地空地劫同在命宫',
    rescueCondition: '禄存或化禄同宫',
    rescueEffect: '空减四成',
    checkRescue: (chart, map) =>
      isStarInPalaceFast(map, '禄存', chart.mingGong)
      || chart.palaces[chart.mingGong].sihua.includes('化禄'),
  },
  {
    patternName: '日月反背',
    breakCondition: '太阳落陷坐命且有煞',
    rescueCondition: '化禄或化权同宫',
    rescueEffect: '凶减四成',
    checkRescue: (chart, _map) => {
      const mingSihua = chart.palaces[chart.mingGong].sihua;
      return mingSihua.includes('化禄') || mingSihua.includes('化权');
    },
  },
  {
    patternName: '巨门化忌',
    breakCondition: '巨门坐命且化忌',
    rescueCondition: '文昌化科或文曲化科同宫',
    rescueEffect: '忌减三成',
    checkRescue: (chart, map) => {
      const mingIdx = chart.mingGong;
      return (isStarInPalaceFast(map, '文昌', mingIdx) || isStarInPalaceFast(map, '文曲', mingIdx))
        && chart.palaces[mingIdx].sihua.includes('化科');
    },
  },
  {
    patternName: '廉贞化忌',
    breakCondition: '廉贞坐命且化忌',
    rescueCondition: '天府或天相同宫',
    rescueEffect: '忌减五成',
    checkRescue: (chart, map) =>
      isStarInPalaceFast(map, '天府', chart.mingGong)
      || isStarInPalaceFast(map, '天相', chart.mingGong),
  },
  {
    patternName: '武曲化忌',
    breakCondition: '武曲坐命且化忌',
    rescueCondition: '禄存同宫或贪狼化禄',
    rescueEffect: '忌减四成',
    checkRescue: (chart, map) =>
      isStarInPalaceFast(map, '禄存', chart.mingGong)
      || (isStarInPalaceFast(map, '贪狼', chart.mingGong)
          && chart.palaces[chart.mingGong].sihua.includes('化禄')),
  },
  {
    patternName: '刑囚夹印',
    breakCondition: '擎羊廉贞夹天相',
    rescueCondition: '紫微同宫或禄存会照',
    rescueEffect: '凶减五成',
    checkRescue: (chart, map) =>
      isStarInPalaceFast(map, '紫微', chart.mingGong)
      || isStarInPalaceFast(map, '禄存', chart.mingGong),
  },
  {
    patternName: '风流彩杖',
    breakCondition: '贪狼擎羊同宫',
    rescueCondition: '化禄或化权同宫',
    rescueEffect: '凶减三成',
    checkRescue: (chart, _map) => {
      const mingSihua = chart.palaces[chart.mingGong].sihua;
      return mingSihua.includes('化禄') || mingSihua.includes('化权');
    },
  },
  {
    patternName: '桃花滚浪',
    breakCondition: '贪狼红鸾在命宫且有煞',
    rescueCondition: '化科或左辅右弼同宫',
    rescueEffect: '凶减四成',
    checkRescue: (chart, map) => {
      const mingIdx = chart.mingGong;
      return chart.palaces[mingIdx].sihua.includes('化科')
        || isStarInPalaceFast(map, '左辅', mingIdx)
        || isStarInPalaceFast(map, '右弼', mingIdx);
    },
  },
  {
    patternName: '梁马飘荡',
    breakCondition: '天梁天马在命三方且命宫有煞',
    rescueCondition: '禄存同宫或化禄在命',
    rescueEffect: '凶减三成',
    checkRescue: (chart, map) =>
      isStarInPalaceFast(map, '禄存', chart.mingGong)
      || chart.palaces[chart.mingGong].sihua.includes('化禄'),
  },
  {
    patternName: '天机化忌',
    breakCondition: '天机坐命且化忌',
    rescueCondition: '天梁同宫（天机天梁同宫解忌）',
    rescueEffect: '忌减五成',
    checkRescue: (chart, map) => isStarInPalaceFast(map, '天梁', chart.mingGong),
  },
  {
    patternName: '太阴化忌',
    breakCondition: '太阴坐命且化忌',
    rescueCondition: '太阳庙旺会照或禄存同宫',
    rescueEffect: '忌减四成',
    checkRescue: (chart, map) => {
      const mingIdx = chart.mingGong;
      if (isStarInPalaceFast(map, '禄存', mingIdx)) return true;
      const sanfang = getSanFangSiZheng(mingIdx);
      return sanfang.some(i =>
        isStarInPalaceFast(map, '太阳', i)
        && (BRIGHTNESS_TABLE['太阳']?.[i] === '庙' || BRIGHTNESS_TABLE['太阳']?.[i] === '旺')
      );
    },
  },
  {
    patternName: '贪狼化忌',
    breakCondition: '贪狼坐命且化忌',
    rescueCondition: '火星或铃星同宫（火贪/贪铃解忌）',
    rescueEffect: '忌减三成',
    checkRescue: (chart, map) =>
      isStarInPalaceFast(map, '火星', chart.mingGong)
      || isStarInPalaceFast(map, '铃星', chart.mingGong),
  },
];

/**
 * 检查破格格局是否有救应
 * @param patternName 格局名
 * @param chart 命盘
 * @param starPosMap 星曜位置索引
 * @returns 救应结果，未找到规则则返回null
 */
function checkPatternRescue(
  patternName: string,
  chart: ZiweiChart,
  starPosMap: StarPositionMap,
): PatternRescueResult | null {
  const rule = RESCUE_RULES.find(r => r.patternName === patternName);
  if (!rule) return null;
  const rescued = rule.checkRescue(chart, starPosMap);
  if (!rescued) return null;
  // 收集救应星曜
  const mingIdx = chart.mingGong;
  const rescuedStars: string[] = [];
  const candidates = ['禄存', '天府', '紫微', '天相', '文昌', '文曲', '左辅', '右弼', '天梁', '贪狼', '火星', '铃星', '太阳', '太阴'];
  for (const star of candidates) {
    if (isStarInPalaceFast(starPosMap, star, mingIdx)) {
      rescuedStars.push(star);
    }
  }
  return {
    rescueName: `${rule.rescueCondition}`,
    rescueEffect: rule.rescueEffect,
    rescuedStars,
    analysis: `《斗数宣微》救应：${rule.patternName}被破后，${rule.rescueCondition}，${rule.rescueEffect}`,
  };
}

/** 获取某宫位中所有星曜 */
function getAllStarsInPalace(palace: ZiweiPalace): string[] {
  return [...palace.mainStars, ...palace.auxStars, ...palace.shaStars];
}

/** 检查某星是否在某宫 */
function isStarInPalace(palace: ZiweiPalace, starName: string): boolean {
  return getAllStarsInPalace(palace).includes(starName);
}

/** 星曜位置索引：星名 → 宫位索引列表（同一星可能出现在多个宫位） */
type StarPositionMap = Map<string, number[]>;

/** 构建星曜位置索引，避免每次格局检测都遍历所有宫位 */
function buildStarPositionMap(chart: ZiweiChart): StarPositionMap {
  const map = new Map<string, number[]>();
  for (let i = 0; i < 12; i++) {
    const stars = getAllStarsInPalace(chart.palaces[i]);
    for (const star of stars) {
      const arr = map.get(star);
      if (arr) arr.push(i);
      else map.set(star, [i]);
    }
  }
  return map;
}

/** 通过索引快速检查某星是否在某宫 */
function isStarInPalaceFast(starPosMap: StarPositionMap, starName: string, palaceIdx: number): boolean {
  const positions = starPosMap.get(starName);
  return positions ? positions.includes(palaceIdx) : false;
}

/** 通过索引获取某星所在的所有宫位索引 */
function getStarPalaceIndices(starPosMap: StarPositionMap, starName: string): number[] {
  return starPosMap.get(starName) ?? [];
}

/** 根据条件获取目标宫位索引列表 */
/** B2968：《紫微斗数全书·诸星同垣》四杀陷位表（wikisource L2285-2305：擎羊陷子午卯酉/陀罗陷寅申巳亥/火铃陷申子辰） */
const SHA_XIAN_DIZHI: Record<string, string[]> = {
  "擎羊": ["子", "午", "卯", "酉"],
  "陀罗": ["寅", "申", "巳", "亥"],
  "火星": ["申", "子", "辰"],
  "铃星": ["申", "子", "辰"],
};

function getTargetPalaceIndices(chart: ZiweiChart, palaceName?: string, dizhi?: string): number[] {
  // 优先按地支查找
  if (dizhi) {
    for (let i = 0; i < 12; i++) {
      if (chart.palaces[i].dizhi === dizhi) return [i];
    }
  }
  // 按事项宫名查找
  const name = palaceName || "命宫";
  if (name === "命宫三方" || name === "命三方") {
    return getSanFangSiZheng(chart.mingGong);
  }
  // B287: 身宫支持（身宫为地支宫索引而非事项宫名，兼文武格等身命格所需）
  if (name === "身宫") return [chart.shenGong];
  const palace = getPalaceByName(chart, name);
  if (palace) return [palace.index];
  return [];
}

/** 检查单个条件是否满足 */
export function checkCondition(chart: ZiweiChart, cond: PatternCondition, starPosMap?: StarPositionMap): boolean {
  const map = starPosMap;
  switch (cond.type) {
    case "star_in_palace": {
      const indices = getTargetPalaceIndices(chart, cond.palaceName, cond.dizhi);
      if (cond.starName && map) {
        return indices.some((idx) => isStarInPalaceFast(map, cond.starName!, idx));
      }
      if (cond.starName) {
        return indices.some((idx) => isStarInPalace(chart.palaces[idx], cond.starName!));
      }
      return false;
    }
    case "star_in_sanfang": {
      const sanfang = getSanFangSiZheng(chart.mingGong);
      if (cond.starName && map) {
        return sanfang.some((idx) => isStarInPalaceFast(map, cond.starName!, idx));
      }
      if (cond.starName) {
        return sanfang.some((idx) => isStarInPalace(chart.palaces[idx], cond.starName!));
      }
      return false;
    }
    case "star_brightness": {
      if (!cond.starName) return false;
      // 通过索引快速查找星曜所在宫位
      if (map) {
        const palaceIndices = getStarPalaceIndices(map, cond.starName);
        for (const i of palaceIndices) {
          const brightness = BRIGHTNESS_TABLE[cond.starName]?.[i] || "平";
          if (cond.brightness && cond.brightness.includes(brightness)) return true;
        }
        return false;
      }
      // 回退到遍历
      for (let i = 0; i < 12; i++) {
        if (isStarInPalace(chart.palaces[i], cond.starName)) {
          const brightness = BRIGHTNESS_TABLE[cond.starName]?.[i] || "平";
          if (cond.brightness && cond.brightness.includes(brightness)) return true;
        }
      }
      return false;
    }
    case "star_combination": {
      if (!cond.combinationStars || cond.combinationStars.length < 2) return false;
      const firstStar = cond.combinationStars[0];
      // 通过索引找到第一颗星所在宫位
      const candidateIndices = map ? getStarPalaceIndices(map, firstStar) : [];
      if (map && candidateIndices.length > 0) {
        for (const i of candidateIndices) {
          const allInSame = cond.combinationStars.every((star) =>
            isStarInPalaceFast(map, star, i)
          );
          if (allInSame) {
            if (cond.palaceName) {
              const targetIndices = getTargetPalaceIndices(chart, cond.palaceName, cond.dizhi);
              if (!targetIndices.includes(i)) continue;
            }
            if (cond.dizhi && chart.palaces[i].dizhi !== cond.dizhi) continue;
            return true;
          }
        }
        return false;
      }
      // 回退到遍历
      for (let i = 0; i < 12; i++) {
        if (isStarInPalace(chart.palaces[i], firstStar)) {
          const allInSame = cond.combinationStars.every((star) =>
            isStarInPalace(chart.palaces[i], star)
          );
          if (allInSame) {
            if (cond.palaceName) {
              const targetIndices = getTargetPalaceIndices(chart, cond.palaceName, cond.dizhi);
              if (!targetIndices.includes(i)) continue;
            }
            if (cond.dizhi) {
              if (chart.palaces[i].dizhi !== cond.dizhi) continue;
            }
            return true;
          }
        }
      }
      return false;
    }
    case "hua_in_palace": {
      if (!cond.huaType) return false;
      const indices = getTargetPalaceIndices(chart, cond.palaceName, cond.dizhi);
      return indices.some((idx) => chart.palaces[idx].sihua.includes(cond.huaType!));
    }
    case "no_evil": {
      const indices = getTargetPalaceIndices(chart, cond.palaceName, cond.dizhi);
      return indices.some((idx) => chart.palaces[idx].shaStars.length === 0);
    }
    case "has_evil": {
      const indices = getTargetPalaceIndices(chart, cond.palaceName, cond.dizhi);
      return indices.some((idx) => chart.palaces[idx].shaStars.length > 0);
    }
    case "triple_harmony": {
      if (!cond.combinationStars || cond.combinationStars.length < 2) return false;
      for (let base = 0; base < 12; base++) {
        const sanfang = [base, (base + 4) % 12, (base + 8) % 12];
        const allStarsInSanfang = map
          ? cond.combinationStars.every((star) =>
              sanfang.some((idx) => isStarInPalaceFast(map, star, idx))
            )
          : cond.combinationStars.every((star) =>
              sanfang.some((idx) => isStarInPalace(chart.palaces[idx], star))
            );
        if (allStarsInSanfang) {
          if (cond.requireMingGong && !sanfang.includes(chart.mingGong)) continue;
          return true;
        }
      }
      return false;
    }
    case "palace_empty": {
      const indices = getTargetPalaceIndices(chart, cond.palaceName, cond.dizhi);
      return indices.some((idx) => chart.palaces[idx].mainStars.length === 0);
    }
    // ===== B287 新增条件类型（《四等诀》夹贵/夹败/朝斗诸格） =====
    case "star_any_in_palace": {
      if (!cond.starNames || cond.starNames.length === 0) return false;
      // B2968: palaceNames 多宫任一（守身命类格），否则单宫 palaceName
      const idxList = cond.palaceNames
        ? cond.palaceNames.flatMap((n) => getTargetPalaceIndices(chart, n, undefined))
        : getTargetPalaceIndices(chart, cond.palaceName, cond.dizhi);
      return idxList.some((idx) =>
        cond.starNames!.some((star) =>
          map ? isStarInPalaceFast(map, star, idx) : isStarInPalace(chart.palaces[idx], star)
        )
      );
    }
    // ===== B2968 新增条件类型（《定贫贱局》L627-636 八格） =====
    case "palace_dizhi": {
      // B2974: 事项宫的地支约束（palace_dizhi 田宅∈[子] 等）；不与 star_in_palace 的 dizhi 参数混用
      if (!cond.palaceName || !cond.dizhiList || cond.dizhiList.length === 0) return false;
      const idx = getTargetPalaceIndices(chart, cond.palaceName, undefined);
      return idx.some((i) => cond.dizhiList!.includes(chart.palaces[i].dizhi));
    }
    case "misc_star_any_in_palace": {
      // 杂曜扫描：空亡星（天空/截空/旬空）∈ miscStars（ziwei_misc_stars.ts L375-377 type:"kongwang"），
      // getAllStarsInPalace 只汇 main/aux/sha 三类，故杂曜须独立判。
      // B2972：kongwangAll=true 时空亡系四星（+截路 L377-378 type:"kongwang"）全表扫描任一即中——荫印拱身破格「勿坐空亡」。
      const indices = getTargetPalaceIndices(chart, cond.palaceName, cond.dizhi);
      const cands = cond.kongwangAll ? ["天空", "截空", "旬空", "截路"] : cond.starNames;
      if (!cands || cands.length === 0) return false;
      return indices.some((idx) => cands.some((s) => chart.palaces[idx].miscStars.includes(s)));
    }
    case "sole_main_star": {
      // B2972 金灿光辉「太阳单守，命在午宫」：指定宫主星数组恰为一颗且即 starName（辅煞杂曜不论，原文只限「单守」主星）
      if (!cond.starName) return false;
      const indices = getTargetPalaceIndices(chart, cond.palaceName, cond.dizhi);
      return indices.some((idx) => {
        const p = chart.palaces[idx];
        return p.mainStars.length === 1 && p.mainStars[0] === cond.starName;
      });
    }
    case "star_pair_same_palace": {
      // 双星同宫（全类别）：starNames[0] 与其余任一星同处一宫；不填 palaceName 时任意宫（马落空亡「马既落亡」不限宫位）
      if (!cond.starNames || cond.starNames.length < 2) return false;
      const [head, ...others] = cond.starNames;
      const indices = getTargetPalaceIndices(chart, cond.palaceName, cond.dizhi);
      const targets = indices.length > 0 ? indices : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
      return targets.some((idx) => {
        const p = chart.palaces[idx];
        const all = [...p.mainStars, ...p.auxStars, ...p.shaStars, ...p.miscStars];
        return all.includes(head) && others.some((s) => all.includes(s));
      });
    }
    case "sha_xian_in_palace": {
      // 四杀坐守指定宫且居陷位（星在宫 + 该星在该宫地支为陷位，两条件须同宫成立）；B2968 支持 palaceNames 多宫（守身命）
      if (!cond.starNames || cond.starNames.length === 0) return false;
      const indices = cond.palaceNames
        ? cond.palaceNames.flatMap((n) => getTargetPalaceIndices(chart, n, undefined))
        : getTargetPalaceIndices(chart, cond.palaceName, cond.dizhi);
      return indices.some((idx) =>
        cond.starNames!.some((s) => {
          const inPalace = map ? isStarInPalaceFast(map, s, idx) : isStarInPalace(chart.palaces[idx], s);
          if (!inPalace) return false;
          const xian = SHA_XIAN_DIZHI[s];
          return xian ? xian.includes(chart.palaces[idx].dizhi) : false;
        })
      );
    }
    case "hua_any_in_palace": {
      if (!cond.huaTypes || cond.huaTypes.length === 0) return false;
      const indices = getTargetPalaceIndices(chart, cond.palaceName, cond.dizhi);
      return indices.some((idx) => cond.huaTypes!.some((h) => chart.palaces[idx].sihua.includes(h)));
    }
    // ===== B290 新增条件类型（夹格方位互换） =====
    // 原典「X Y 夹命」未限定何星居何侧（太阳在父母、太阴在兄弟同为夹命），
    // 旧版 star_in_palace 固定「A 在兄弟、B 在父母」硬编码方位致漏判，B290 改两侧各得其一。
    case "star_flanking": {
      if (!cond.starNames || cond.starNames.length < 2) return false;
      const indices = getTargetPalaceIndices(chart, cond.palaceName, cond.dizhi);
      if (indices.length !== 1) return false;
      const target = indices[0];
      const sides = [(target + 11) % 12, (target + 1) % 12]; // 兄弟=P-1、父母=P+1（B229 逆布）
      const sideHas = (idx: number) =>
        cond.starNames!.some((s) =>
          map ? isStarInPalaceFast(map, s, idx) : isStarInPalace(chart.palaces[idx], s)
        );
      return sideHas(sides[0]) && sideHas(sides[1]);
    }
    case "hua_flanking": {
      if (!cond.huaTypes || cond.huaTypes.length < 2) return false;
      const indices = getTargetPalaceIndices(chart, cond.palaceName, cond.dizhi);
      if (indices.length !== 1) return false;
      const target = indices[0];
      const sides = [(target + 11) % 12, (target + 1) % 12];
      const sideHas = (idx: number) => cond.huaTypes!.some((h) => chart.palaces[idx].sihua.includes(h));
      return sideHas(sides[0]) && sideHas(sides[1]);
    }
    case "star_any_in_sanfang": {
      if (!cond.starNames || cond.starNames.length === 0) return false;
      const sanfang = getSanFangSiZheng(chart.mingGong);
      return cond.starNames!.some((star) =>
        sanfang.some((idx) =>
          map ? isStarInPalaceFast(map, star, idx) : isStarInPalace(chart.palaces[idx], star)
        )
      );
    }
    case "hua_any_in_sanfang": {
      if (!cond.huaTypes || cond.huaTypes.length === 0) return false;
      const sanfang = getSanFangSiZheng(chart.mingGong);
      return sanfang.some((idx) => cond.huaTypes!.some((h) => chart.palaces[idx].sihua.includes(h)));
    }
    case "ming_gong_dizhi": {
      if (!cond.dizhiList || cond.dizhiList.length === 0) return false;
      return cond.dizhiList.includes(chart.palaces[chart.mingGong].dizhi);
    }
    case "ming_star_brightness": {
      // B2463（《紫微斗数全书》第616篇）：命宫主星亮度匹配
      // 「凡人安命便看本宫主星庙地」/「命星在陷」——主星亮度为格局第一判据
      const ming = chart.palaces[chart.mingGong];
      const mains = ming.mainStars ?? [];
      if (mains.length === 0) return false; // 空宫不判（命无正曜另有格局）
      const matched = mains.filter((s) => {
        const br = BRIGHTNESS_TABLE[s]?.[chart.mingGong] || "平";
        return cond.brightness?.includes(br) ?? false;
      });
      return cond.allStars ? matched.length === mains.length : matched.length > 0;
    }
    case "nayin_star_state": {
      // B2467（《紫微斗数全书》第611篇 看命捷法甲段）：
      // 「看命先看本命纳音所属何星，如甲子乙丑海中金，即以金星为主，乃看武曲属金在何宫分，
      //   以辨祸福……若在生旺之乡，或在贵人之位与官禄同宫，便为吉论。
      //   若与七杀刑忌同缠，乃为下等之论。」
      // 乙段注「巨门属土」补土→巨门映射；其余五行原文本段未明示，不臆造。
      if (!chart.yearGanzhi) return false;
      const nayin = NAYIN_MAP[chart.yearGanzhi];
      if (!nayin) return false;
      const wx = nayin.slice(-1); // 纳音名末字=五行（金木水火土）
      const starName = cond.nayinStarMap?.[wx];
      if (!starName) return false; // 该五行无原文明示映射→不判（诚实缺省）
      // 主星所在宫
      const idx = chart.palaces.findIndex((p) => (p.mainStars ?? []).includes(starName));
      if (idx < 0) return false;
      const palace = chart.palaces[idx];
      const br = BRIGHTNESS_TABLE[starName]?.[idx] || "平";
      const deDi = cond.brightnessList?.includes(br) ?? false;
      const stars = [...(palace.mainStars ?? []), ...palace.auxStars, ...palace.shaStars, ...palace.miscStars];
      if (cond.requireEvil) {
        // 甲段原文：「若与七杀刑忌同缠，乃为下等之论」——七杀同宫或化忌同宫
        const hasQisha = stars.includes('七杀');
        const hasJi = palace.sihua.includes('化忌');
        return hasQisha || hasJi;
      }
      const hasGuiRen = (cond.companionStars ?? []).some((s) => stars.includes(s));
      return deDi || hasGuiRen;
    }
    case "star_in_dizhi_any": {
      // B2472（《紫微斗数全书》第616篇戊段）：「文昌文曲于巳亥为阳地，不贵即富」
      // starNames 任一星（含辅星——文昌文曲属 auxStars）位于 dizhiList 任一地支宫
      const names = cond.starNames ?? [];
      const dizhis = cond.dizhiList ?? [];
      if (names.length === 0 || dizhis.length === 0) return false;
      return chart.palaces.some((p) => {
        if (!dizhis.includes(p.dizhi)) return false;
        const all = [...p.mainStars, ...p.auxStars, ...p.shaStars, ...p.miscStars];
        return names.some((s) => all.includes(s));
      });
    }
    case "any_star_in_palace": {
      // B2473：starNames 任一星位于指定事项宫（OR 语义；左右扶持=左辅或右弼同宫）
      const names = cond.starNames ?? [];
      if (names.length === 0) return false;
      const idxs = getTargetPalaceIndices(chart, cond.palaceName ?? "命宫", cond.dizhi);
      return idxs.some((idx) => {
        const p = chart.palaces[idx];
        const all = [...(p.mainStars ?? []), ...(p.auxStars ?? []), ...(p.shaStars ?? []), ...(p.miscStars ?? [])];
        return names.some((s) => all.includes(s));
      });
    }
    case "mingzhu_de_di": {
      // B2474（《紫微斗数全书》第611篇乙段）：「先以命主为紧……若得地不陷，更有吉会则为吉」
      // 命主星（引擎 mingzhuStar，按命宫地支起）坐命宫，亮度在 brightnessList（生旺乡）
      // 且命宫有吉会（魁钺辅弼昌曲任一同宫）
      const mz = chart.mingzhuStar;
      if (!mz) return false;
      const mp = chart.palaces[chart.mingGong];
      const all = [...(mp.mainStars ?? []), ...(mp.auxStars ?? []), ...(mp.shaStars ?? []), ...(mp.miscStars ?? [])];
      if (!all.includes(mz)) return false;
      const br = BRIGHTNESS_TABLE[mz]?.[chart.mingGong] || "平";
      const deDi = (cond.brightnessList ?? ["庙", "旺", "得"]).includes(br);
      const lucky = ["天魁", "天钺", "左辅", "右弼", "文昌", "文曲"];
      const hasLucky = lucky.some((s) => all.includes(s));
      return deDi && hasLucky;
    }
    case "year_stem_ming_dizhi": {
      // B2981（女命骨髄赋 L2243）：「女人甲己庚癸安命申酉亥子宫，丙辛乙戊安命寅卯巳午是也」
      // 字面义=年干组×命宫地支组配对（安命=命宫地支）；年干取 chart.yearGanzhi 首字
      if (!cond.stemGroup || cond.stemGroup.length === 0 || !cond.dizhiList || cond.dizhiList.length === 0) return false;
      if (!chart.yearGanzhi) return false; // 年干缺失不判（诚实缺省）
      const stem = chart.yearGanzhi[0];
      if (!cond.stemGroup.includes(stem)) return false;
      return cond.dizhiList.includes(chart.palaces[chart.mingGong].dizhi);
    }
    case "star_de_di": {
      // B2478（《紫微斗数全书》第611篇丙段）：「次看紫微帝相得地如何……
      // 其贵者先看太阳得度，其富者则看太阴庙陷」。starNames 任一主星坐命宫，
      // 亮度在 brightnessList（得地）且命宫有吉会（魁钺辅弼昌曲任一同宫）；
      // 与 mingzhu_de_di 同构，只是星由条件指定（帝相/太阳/太阴）
      const names = cond.starNames ?? [];
      if (names.length === 0) return false;
      const mp = chart.palaces[chart.mingGong];
      const all = [...(mp.mainStars ?? []), ...(mp.auxStars ?? []), ...(mp.shaStars ?? []), ...(mp.miscStars ?? [])];
      const hit = names.find((n) => all.includes(n));
      if (!hit) return false;
      const br = BRIGHTNESS_TABLE[hit]?.[chart.mingGong] || "平";
      const deDi = (cond.brightnessList ?? ["庙", "旺", "得"]).includes(br);
      const lucky = ["天魁", "天钺", "左辅", "右弼", "文昌", "文曲"];
      const hasLucky = lucky.some((s) => all.includes(s));
      return deDi && hasLucky;
    }
    default:
      return false;
  }
}

// ============================================================================
// 格局来源可信度分类
// ============================================================================

/**
 * 传统古籍格局白名单（约30个经典格局）
 * 来源：《紫微斗数全书》《太微赋》《骨髓赋》《诸星问答论》等古籍
 */
const TRADITIONAL_PATTERN_WHITELIST: string[] = [
  // 上格（经典古格）
  '紫府同宫', '日月并明', '机月同梁', '府相朝垣', '日照雷门',
  '金舆扶驾', '极向离明', '辅弼拱主', '坐贵向贵', '三奇嘉会',
  '天府朝垣', '日月夹命', '左右同宫', '魁钺夹命', '科权禄拱',
  '禄马交驰', '明珠出海', '月朗天门', '将星得地', '贪武同行',
  // 中格（经典古格）
  '石中隐玉', '雄宿朝元', '壁合拱照', '文桂文华', '财荫夹印',
  '日月照璧', '丹墀桂墀', '财官双美', '科明暗禄', '阳梁昌禄',
  // B2972 富局五格（《紫微斗数全书·定富局》L593-600；财荫夹印/日月照璧已在上行）
  '日月夹财', '财禄夹马', '荫印拱身', '金灿光辉',
  // 贵局八格（《紫微斗数全书·定贵局》L600-627）
  '月生沧海', '财印夹禄', '禄马佩印', '贪火相逢', '武曲守垣', '权禄生逢', '羊刃入庙', '文星暗拱',
  '机梁加会', '杀破狼格(会吉)', '紫杀同宫', '廉贞清白', '巨门化权',
  '天同化权', '武贪格', '铃昌陀武', '火贪格', '天乙拱命',
  '文星拱命', '日月同临', '君臣庆会', '廉贞七杀', '武曲七杀',
  '紫微破军', '贪铃格', '日月反背(会吉)',
  // B2467 第611篇看命捷法
  '纳音主星得地', '纳音主星刑忌',
  // B2472 第616篇戊段
  '禄朝垣', '昌曲阳地',
  // B2473 第616篇戊段歌诀
  '巳亥紫府相加会', '贪居巳亥昌曲',
  // B2474 第611篇乙段
  '命主得地',
  // B2478 第611篇丙段
  '帝相得地', '太阳得度', '太阴庙旺',
  // 下格（经典古格）
  '命无正曜', '杀破狼格(无吉)', '火铃夹命', '羊陀夹忌', '马头带剑',
  '巨门化忌', '廉贞化忌', '天机巳亥', '日月反背', '梁马飘荡',
  '命里逢空', '文星遇煞', '科星煞凑', '风流彩杖', '桃花滚浪',
  '刑囚夹印', '武曲化忌', '太阴化忌', '贪狼化忌', '天机化忌',
  // 特殊格局（经典古格）
  '马头带箭', '昌贪同宫', '月同遇煞', '天梁振纲', '贞杀同宫',
  // B287：《紫微斗数全书·四等诀》格局章（quanshu @81705 起逐格有锚）
  '紫府夹命', '昌曲夹命', '左右夹命', '科权禄夹命', '劫空夹命',
  '紫府加会', '仰面朝斗', '对面朝斗', '甲第登庸', '科权禄主格',
  '左右朝垣格', '兼文武格', '文星朝命格', '火贵格',
  '紫微天府在寅', '紫微天府在申', '机巨同临', '日月同行', '武破同临',
  '廉府同临',
  // 女命传统古格
  '贞烈贤淑格', '旺夫益子格',
  // B2463：《紫微斗数全书》第616篇「论三方加会格局」（quanshu 逐篇有据）
  '三方吉化全美', '命陷煞凑带疾',
  // B2968：《紫微斗数全书·定贫贱局》八格（wikisource L627-636）
  '生不逢时', '禄逢两杀', '马落空亡', '日月藏辉', '财与囚仇', '一生孤贫', '君子在野', '两重华盖',
];

/** 传统白名单集合（用于快速查找） */
const TRADITIONAL_PATTERN_SET = new Set(TRADITIONAL_PATTERN_WHITELIST);

/**
 * 根据格局名称判定来源可信度
 * - traditional：白名单内的传统古籍格局
 * - systematic_extrapolation：白名单外的系统化推演格局（单星四化变体、女命专用衍生等）
 *
 * B223 语料复核（补库《太微赋》《骨髓赋》后全库 grep）仍无锚点的 8 格：
 * 天府朝垣/明珠出海/雄宿朝元/文星拱命/廉府同临/天府化科/左辅化科/右弼化科——
 * 原 source 声明无法在现库原文中验证，无论白名单归属一律强制降级
 * systematic_extrapolation（红线 4：无据即标注，不删除功能）。
 */
export const UNVERIFIED_PATTERN_SET = new Set([
  '天府朝垣', '明珠出海', '雄宿朝元', '文星拱命',
  '廉府同临', '天府化科', '左辅化科', '右弼化科',
  // B224: 女命章组合义理引申格（女命骨髓赋逐字未见）
  '机月同梁女命', '太阳落陷女命克夫', '女命红鸾天喜', '贞烈贤淑格',
  '女命桃花犯主', '女命破军夫宫', '女命巨门夫宫', '女命紫微天相',
  '女命贪狼居陷地', '女命天相右弼福临',
  // B3336：格名不见现库紫微语料，判据为通义派生（审计定谳）
  '天梁振纲',
]);

export function classifyPatternSourceVerification(name: string): 'traditional' | 'systematic_extrapolation' {
  if (UNVERIFIED_PATTERN_SET.has(name)) return 'systematic_extrapolation';
  if (TRADITIONAL_PATTERN_SET.has(name)) return 'traditional';
  return 'systematic_extrapolation';
}

// ============================================================================
// 格局检测主函数
// ============================================================================

/** 三方四正检查用煞星全集 */
const ALL_SHA_STARS = ["擎羊", "陀罗", "火星", "铃星", "地空", "地劫"];

/** 检查指定星曜列表中是否包含任一煞星 */
function hasShaStarInList(stars: string[]): boolean {
  return stars.some(s => ALL_SHA_STARS.includes(s));
}

/** 获取命宫三方四正内所有星曜（含主星、辅星、煞星） */
function getSanFangSiZhengAllStars(chart: ZiweiChart): string[] {
  const indices = getSanFangSiZheng(chart.mingGong);
  const allStars: string[] = [];
  for (const idx of indices) {
    const p = chart.palaces[idx];
    if (p) {
      allStars.push(...p.mainStars, ...p.auxStars, ...p.shaStars);
    }
  }
  return allStars;
}

/** 检查三方四正内是否包含指定的所有星曜 */
function checkRequiredTriple(chart: ZiweiChart, required: string[]): boolean {
  const allStars = getSanFangSiZhengAllStars(chart);
  return required.every(star => allStars.includes(star));
}

/** 检查三方四正内是否存在禁忌煞星 */
function checkForbiddenTriple(chart: ZiweiChart, forbidden: string[]): boolean {
  const allStars = getSanFangSiZhengAllStars(chart);
  return forbidden.some(star => allStars.includes(star));
}

/**
 * 检测命盘中所有成立的格局
 *
 * @param chart 紫微斗数命盘
 * @returns 检测到的格局列表
 */
export function detectPatterns(chart: ZiweiChart, gender?: 'male' | 'female'): DetectedPattern[] {
  const results: DetectedPattern[] = [];

  // 性别推导：优先使用传入参数，否则从 chart.gender 读取
  const effectiveGender = gender ?? chart.gender;

  // 构建星曜位置索引（一次性构建，所有格局检测共用）
  perfStart('[perf] 紫微格局检测');
  const starPosMap = buildStarPositionMap(chart);

  // 预计算命宫三方四正全部星曜（供精化格局使用）
  const sanfangAllStars = getSanFangSiZhengAllStars(chart);
  const sanfangHasSha = hasShaStarInList(sanfangAllStars);

  /** 构建格局结果并检查救应 */
  const buildResult = (pattern: ZiweiPattern, broken: boolean, breakReason?: string): DetectedPattern => {
    const result: DetectedPattern = {
      name: pattern.name,
      level: pattern.level,
      description: pattern.description,
      interpretation: pattern.interpretation,
      source: pattern.source,
      affectedDomains: pattern.affectedDomains,
      broken,
      breakReason,
      sourceVerification: pattern.sourceVerification ?? classifyPatternSourceVerification(pattern.name),
    };
    // 破格时检查救应
    if (broken) {
      const rescueResult = checkPatternRescue(pattern.name, chart, starPosMap);
      if (rescueResult) {
        result.rescued = true;
        result.rescueInfo = rescueResult;
      }
    }
    return result;
  };

  for (const pattern of ZIWEI_PATTERNS) {
    // 性别过滤：若格局有性别限制且与传入性别不匹配则跳过
    if (pattern.gender && effectiveGender && pattern.gender !== effectiveGender) continue;

    // 检查所有条件是否满足
    const conditionsMet = pattern.conditions.every((cond) => checkCondition(chart, cond, starPosMap));
    if (!conditionsMet) continue;

    // === 增强三方四正检查 ===
    if (pattern.completeCheck || pattern.tripleCheck) {
      // 检查 requiredTriple：三方四正中必须包含的星曜
      if (pattern.requiredTriple && pattern.requiredTriple.length > 0) {
        if (!checkRequiredTriple(chart, pattern.requiredTriple)) continue;
      }
      // 检查 forbiddenTriple：三方四正中禁忌的煞星
      if (pattern.forbiddenTriple && pattern.forbiddenTriple.length > 0) {
        if (checkForbiddenTriple(chart, pattern.forbiddenTriple)) {
          // forbiddenTriple触发 → 破格 + 救应检查
          const breakReason = `三方四正煞星冲破：${pattern.forbiddenTriple.filter(s => sanfangAllStars.includes(s)).join("、")}`;
          results.push(buildResult(pattern, true, breakReason));
          continue;
        }
      }
      // completeCheck模式额外检查：三方四正整体无煞
      if (pattern.completeCheck && !pattern.forbiddenTriple && sanfangHasSha) {
        results.push(buildResult(pattern, true, "三方四正有煞星冲破"));
        continue;
      }
    }

    // 检查破格条件
    let broken = false;
    let breakReason: string | undefined;
    for (const breakCond of pattern.breakConditions) {
      if (checkCondition(chart, breakCond, starPosMap)) {
        broken = true;
        breakReason = `破格条件触发：${breakCond.type}`;
        break;
      }
    }

    results.push(buildResult(pattern, broken, breakReason));
  }

  // ── B3324 巨机同宫格（手工分级，DSL 无法按宫支分断）──────────────────────────
  // 语证（《紫微斗数全书》L4940-4957）：
  //  L4940「巨机居卯，乙辛己丙至公卿，不贵即富，甲人平常，何也？因甲禄到寅，卯宫有擎羊破格耳。」
  //  L4941「巨机酉上化吉者，纵有财官也不终，如值孤贫多有寿，巨富即夭亡，加化忌尤凶。」
  //  L4943「巨机丑未为下格。」
  //  L4949「女命巨机于卯酉，虽富贵不免淫佚，陷地下贱。」
  {
    const ming = getPalaceByName(chart, "命宫");
    const zhi = ming?.dizhi ?? "";
    const hasJuji = !!ming && ming.mainStars.includes("巨门") && ming.mainStars.includes("天机");
    if (hasJuji && ["卯", "酉", "丑", "未"].includes(zhi)) {
      const yearGan = (chart.yearGanzhi ?? "")[0];
      const jiStar = chart.sihua?.ji;
      const huaJiInMing = !!jiStar && ming.mainStars.includes(jiStar);
      const yangRenInMing = [...ming.shaStars, ...ming.auxStars, ...ming.miscStars].includes("擎羊");
      const female = effectiveGender === "female";
      const femaleNote = female && ["卯", "酉"].includes(zhi)
        ? "；女命巨机于卯酉：虽富贵不免淫佚，陷地下贱（原书断语照录，仅作提示）"
        : "";
      if (zhi === "卯") {
        const noble = ["乙", "辛", "己", "丙"].includes(yearGan);
        const jiaBreak = yearGan === "甲";
        results.push({
          name: "巨机同宫（卯）",
          level: noble ? "superior" : jiaBreak ? "middle" : "middle",
          description: noble
            ? "巨门天机同宫坐命于卯——乙辛己丙年「至公卿，不贵即富」"
            : jiaBreak
              ? "巨门天机同宫坐命于卯——甲年「甲人平常」（甲禄到寅，卯宫擎羊破格）"
              : "巨门天机同宫坐命于卯（原文仅列乙辛己丙与甲年，余干不判吉凶）",
          interpretation: noble
            ? "巨机居卯，乙辛己丙至公卿，不贵即富" + femaleNote
            : jiaBreak
              ? "甲人平常：因甲禄到寅，卯宫擎羊破格" + (yangRenInMing ? "（命宫实见擎羊，破格成立）" : "（命宫未见擎羊，存疑照录）") + femaleNote
              : "原文未列此年干，仅按同宫结构照录，不判吉凶" + femaleNote,
          source: "《紫微斗数全书》",
          affectedDomains: ["命格", "事业", "财富"],
          broken: jiaBreak && yangRenInMing,
          ...(jiaBreak && yangRenInMing ? { breakReason: "甲年擎羊坐命卯宫（甲禄到寅，卯宫擎羊破格）" } : {}),
        });
      } else if (zhi === "酉") {
        results.push({
          name: "巨机同宫（酉）",
          level: "middle",
          description: "巨门天机同宫坐命于酉——「化吉者纵有财官也不终」，加化忌尤凶",
          interpretation:
            "巨机酉上：纵有财官也不终；值孤贫多有寿，巨富即夭亡"
            + (huaJiInMing ? "；命宫见化忌——加化忌尤凶" : "")
            + femaleNote,
          source: "《紫微斗数全书》",
          affectedDomains: ["命格", "财富", "寿元"],
          broken: huaJiInMing,
          ...(huaJiInMing ? { breakReason: "命宫见化忌（原书：加化忌尤凶）" } : {}),
        });
      } else {
        results.push({
          name: "巨机同宫（丑未）",
          level: "inferior",
          description: "巨门天机同宫坐命于丑/未——原书「巨机丑未为下格」",
          interpretation: "巨机丑未为下格" + femaleNote,
          source: "《紫微斗数全书》",
          affectedDomains: ["命格"],
          broken: false,
        });
      }
    }
  }

  // ── B3329 巨日/阳梁昌禄/梁马飘荡/日月同宫（手工分级；语证 L4950/L4273/L4276/L507/L5536）──
  {
    const ming = getPalaceByName(chart, "命宫");
    const mingZhi = ming?.dizhi ?? "";
    const starsInMing = ming ? [...ming.mainStars, ...ming.auxStars, ...ming.miscStars] : [];
    const sanfang = sanfangAllStars;
    const hasInMing = (n: string) => starsInMing.includes(n);
    const hasInSanfang = (n: string) => sanfang.includes(n);

    // ① 巨日同宫格（L4950）：巨门太阳在寅/申守命；寅=太阳将升「先食禄后名」，申=「先声名后食禄」
    if (hasInMing("巨门") && hasInMing("太阳") && ["寅", "申"].includes(mingZhi)) {
      results.push({
        name: `巨日同宫（${mingZhi}）`,
        level: "superior",
        description:
          mingZhi === "寅"
            ? "巨门太阳同宫守命于寅——太阳将升，先食禄后驰名"
            : "巨门太阳同宫守命于申——太阳将升未升，先取声名后食禄",
        interpretation:
          "巨日同宫格（原书以「驰名与食禄先后」类比）：寅宫因太阳即将升起可直接食禄后有名气；申宫太阳在升起之前须先做筹备，故当先取声名后食禄",
        source: "《紫微斗数全书》",
        affectedDomains: ["命格", "事业", "财富"],
        broken: false,
      });
    }

    // ② 阳梁昌禄格（L4273）：天梁+太阳+文昌+禄存 会命（三方四正）
    if (hasInMing("天梁") && hasInSanfang("太阳") && hasInSanfang("文昌") && hasInSanfang("禄存")) {
      results.push({
        name: "阳梁昌禄",
        level: "superior",
        description: "天梁太阳文昌禄存会命——利于学业（并非都是学习好）",
        interpretation: "阳梁昌禄格，利于学业；原书明言「但并非都是学习好」，属有利条件非保证",
        source: "《紫微斗数全书》",
        affectedDomains: ["命格", "学业"],
        broken: false,
      });
    }

    // ③ 梁马飘荡格（L4276）：天梁+天马 会命——多走动，并非凶格
    if (hasInMing("天梁") && hasInSanfang("天马")) {
      results.push({
        name: "梁马飘荡",
        level: "middle",
        description: "天梁天马会命——多走动，并非凶格",
        interpretation: "梁马飘荡格：主多走动；原书明言「并不是凶格，甚至可吉，现代交通便利」",
        source: "《紫微斗数全书》",
        affectedDomains: ["命格", "迁移"],
        broken: false,
      });
    }

    // ④ 日月同宫格（L507/L5536）：日月同宫于丑未守命——三方吉星或四化则格局很高；
    //    不能十全十美（始终有一星落陷），受煞影响较大；「日月同宫会命身，男儿受职至公卿」
    if (hasInMing("太阳") && hasInMing("太阴") && ["丑", "未"].includes(mingZhi)) {
      const auspicious = ["左辅", "右弼", "文昌", "文曲", "天魁", "天钺", "禄存"];
      const hasAux = auspicious.some((n) => hasInSanfang(n));
      const hasSihua = (ming?.sihua ?? []).length > 0;
      const shaInMing = (ming?.shaStars ?? []).length > 0;
      const strong = hasAux || hasSihua;
      results.push({
        name: `日月同宫（${mingZhi}）`,
        level: strong ? "superior" : "middle",
        description: strong
          ? "太阳太阴同宫守命于丑未，三方见吉星或四化——格局很高"
          : "太阳太阴同宫守命于丑未——不能十全十美（始终有一星落陷）",
        interpretation:
          "日月同宫格（原书）：三方要有吉星或四化，格局很高；日月同宫不能十全十美，始终有一星落陷，同时受煞星影响较大。又「日月同宫会命身，男儿受职至公卿」"
          + (shaInMing ? "；本盘命宫见煞，受煞影响须审" : ""),
        source: "《紫微斗数全书》",
        affectedDomains: ["命格", "事业"],
        broken: shaInMing && !strong,
        ...(shaInMing && !strong ? { breakReason: "日月同宫且命宫见煞、三方无吉星四化（原书：受煞星影响较大）" } : {}),
      });
    }
  }

  // ── B3330 明禄暗禄 / 权禄逢迎（手工分级；语证 L5344/L5355/L5567/L5406/L5420）──
  {
    const ming = getPalaceByName(chart, "命宫");
    const liuhe: Record<string, string> = {
      子: "丑", 丑: "子", 寅: "亥", 亥: "寅", 卯: "戌", 戌: "卯",
      辰: "酉", 酉: "辰", 巳: "申", 申: "巳", 午: "未", 未: "午",
    };
    /** 星所在宫（主星/辅星/杂曜任一） */
    const palaceOfStar = (name: string) =>
      chart.palaces.find((p) => p.mainStars.includes(name) || p.auxStars.includes(name) || p.miscStars.includes(name)) ?? null;
    const lucunPalace = palaceOfStar("禄存");
    const huaLuStar = chart.sihua?.lu ?? "";
    const huaLuPalace = huaLuStar ? palaceOfStar(huaLuStar) : null;
    const mingSanfang = ming
      ? [0, 4, 8, 6].map((off) => chart.palaces[(chart.palaces.findIndex((p) => p.name === "命宫") + off) % 12])
      : [];
    const sanfangZhis = mingSanfang.map((p) => p?.dizhi).filter(Boolean) as string[];

    // ① 明禄暗禄格：禄存与化禄分守六合宫（L5355）；或「禄存逢禄主，三合照命，在命宫尤妙」（L5567）
    if (lucunPalace && huaLuPalace) {
      const sixHarmony = liuhe[lucunPalace.dizhi] === huaLuPalace.dizhi;
      const huaLuInMing = huaLuPalace.name === "命宫";
      const lucunInSanfang = sanfangZhis.includes(lucunPalace.dizhi);
      if (sixHarmony || (huaLuInMing && lucunInSanfang)) {
        results.push({
          name: "明禄暗禄",
          level: "superior",
          description: sixHarmony
            ? `禄存（${lucunPalace.dizhi}）与化禄${huaLuStar}（${huaLuPalace.dizhi}）分守六合宫——明禄暗禄，位至公卿`
            : `化禄${huaLuStar}守命、禄存（${lucunPalace.dizhi}）三合照命——禄存逢禄主，在命宫尤妙（明禄暗禄）`,
          interpretation: "明禄暗禄位至公卿（原书：禄存与化禄分守在六合宫叫明禄暗禄；禄存逢禄主三合照命，在命宫尤妙）",
          source: "《紫微斗数全书》",
          affectedDomains: ["命格", "财富", "地位"],
          broken: false,
        });
      }
    }

    // ② 权禄逢迎格：命宫化科 + 权/禄逢迎（L5406「科命权朝登庸甲第，或权或禄全更佳」；
    //    L5420「命宫化科……迁移宫化权增加地位，化禄也吉」）
    if (ming) {
      const keStar = chart.sihua?.ke ?? "";
      const quanStar = chart.sihua?.quan ?? "";
      const mingHasKe = (keStar && ming.mainStars.includes(keStar)) || (ming.sihua ?? []).includes("化科");
      const duiPalace = chart.palaces[(chart.palaces.findIndex((p) => p.name === "命宫") + 6) % 12];
      const quanInDui = !!quanStar && (!!duiPalace && (duiPalace.mainStars.includes(quanStar)));
      const luInDui = !!huaLuStar && (!!duiPalace && duiPalace.mainStars.includes(huaLuStar));
      const quanOrLuInSanfang = !!quanStar && sanfangAllStars.includes(quanStar) || !!huaLuStar && sanfangAllStars.includes(huaLuStar);
      if (mingHasKe && (quanInDui || luInDui || quanOrLuInSanfang)) {
        const best = quanInDui && luInDui ? "（权禄双逢）" : "";
        results.push({
          name: "权禄逢迎",
          level: quanInDui || luInDui ? "superior" : "middle",
          description: `命宫化科，${quanInDui ? "迁移宫化权" : luInDui ? "迁移宫化禄" : "三方见权/禄"}——科命权朝，登庸甲第${best}`,
          interpretation: "权禄逢迎格：科命权朝登庸甲第，或权或禄全更佳（原书：命宫化科增加声名，迁移宫化权增加地位，化禄也吉）",
          source: "《紫微斗数全书》",
          affectedDomains: ["命格", "学业", "官禄"],
          broken: false,
        });
      }
    }
  }

  // ── B3333 贪铃格换锚（《全书》铃星卷一歌曰 L357 三面；旧「暗中有成/偏财可得」无逐字锚点降为附注）──
  {
    const mingIdx = chart.palaces.findIndex((p) => p.name === "命宫");
    const ming = mingIdx >= 0 ? chart.palaces[mingIdx] : null;
    const shaAll = ming ? [...(ming.shaStars ?? []), ...(ming.miscStars ?? [])] : [];
    if (ming && ming.mainStars.includes("贪狼") && shaAll.includes("铃星")) {
      // 诚实口径：铃星庙旺平陷表语料仅存表头（列值残缺，quanshu L5213 段），
      // 本格「庙地/陷地」以贪狼亮度为代理判据（贪狼亮度表 authoritative）。
      const bright = BRIGHTNESS_TABLE["贪狼"]?.[mingIdx] ?? "平";
      const miao = ["庙", "旺"].includes(bright);
      const xian = ["陷", "不"].includes(bright);
      const yangTuo = ["擎羊", "陀罗"].filter((s) => shaAll.includes(s));
      const verdict = miao
        ? "庙地财官贵，指日立边庭"
        : xian
          ? "陷地主孤贫"
          : "平得之地，边庭之贵减等而暗财可取";
      results.push({
        name: "贪铃格",
        level: miao ? "superior" : "middle",
        broken: xian,
        breakReason: xian ? `贪狼居${bright}（陷地）——陷地主孤贫` : undefined,
        description: `命宫贪狼与铃星同宫，贪狼居${bright}——${verdict}${yangTuo.length ? `；兼${yangTuo.join("、")}凑合，其刑大不清，孤单并弃祖、残伤带疾` : ""}`,
        interpretation:
          "《全书》铃星歌曰：若与贪狼会，指日立边庭，庙地财官贵，陷地主孤贫；羊陀若凑合，其刑大不清，孤单并弃祖，残伤带疾人。" +
          "原库旧表述「暗中有成、偏财可得、防感情纠纷」在现库语料无逐字锚点，保留为附注不作判据。" +
          "诚实口径：铃星庙旺平陷表语料仅存表头（列值残缺），本格庙陷取贪狼亮度为代理判据。",
        source: "《紫微斗数全书》铃星卷一歌曰（wikisource L357）",
        affectedDomains: ["命格", "财富", "事业"],
      });
    }
  }

  // ── B3334 火贪格换锚（《全书》火星卷一歌曰 wikisource L346-350；旧「爆发横财/暴起暴落」无逐字锚点降为异系附注）──
  {
    const mingIdx = chart.palaces.findIndex((p) => p.name === "命宫");
    const ming = mingIdx >= 0 ? chart.palaces[mingIdx] : null;
    const shaAll = ming ? [...(ming.shaStars ?? []), ...(ming.miscStars ?? [])] : [];
    if (ming && ming.mainStars.includes("贪狼") && shaAll.includes("火星")) {
      // 诚实口径：火星庙旺平陷表语料仅存表头（quanshu L5176 列值残缺）；
      // 《骨髓赋》zw_gsf_017「贪狼火星居庙旺，名镇诸邦」亦指二星庙旺，故庙陷取贪狼亮度代理。
      const bright = BRIGHTNESS_TABLE["贪狼"]?.[mingIdx] ?? "平";
      const miao = ["庙", "旺"].includes(bright);
      const xian = ["陷", "不"].includes(bright);
      // 三方无杀破：只扫三合两宫+对宫（自身宫不算「三方杀破」，与 B3151 流年口径一致）
      const sfIdx = [4, 8, 6].map((off) => (mingIdx + off) % 12);
      const shaPo = ["擎羊", "陀罗", "火星", "铃星", "地空", "地劫"].filter((s) =>
        sfIdx.some((i) => [
          ...((chart.palaces[i] as { shaStars?: string[] }).shaStars ?? []),
          ...((chart.palaces[i] as { miscStars?: string[] }).miscStars ?? []),
        ].includes(s)),
      );
      results.push({
        name: "火贪格",
        level: miao ? "superior" : "middle",
        broken: false,
        description: `命宫贪狼与火星同宫，贪狼居${bright}——${
          miao ? "旺地贵无伦，封侯居上将，勋业着边庭" : xian ? "陷地贵气减等（歌曰仅言旺地贵无伦，未言陷地吉凶，不硬判破格）" : "贵气待运而发"
        }${shaPo.length === 0 ? "；三方无杀破，中年后始兴" : `；三方见${shaPo.join("、")}，晚成之象受挠`}`,
        interpretation:
          "《全书》火星歌曰：若得贪狼会，旺地贵无伦，封侯居上将，勋业着边庭；三方无杀破，中年后始兴。" +
          "《骨髓赋》同源：贪狼火星居庙旺，名镇诸邦。" +
          "旧述「主爆发横财，暴起暴落」属火贪横发俗说（ziwei_combinations 财域取象），在火星歌曰无逐字锚点，保留为附注不作判据。" +
          "与定贵局「贪火相逢」（庙旺限）同源分层：本格为歌曰全段（含平陷与三方杀破两面）。" +
          "诚实口径：火星庙旺平陷表语料仅存表头（列值残缺），本格庙陷取贪狼亮度为代理判据。",
        source: "《紫微斗数全书》火星卷一歌曰（wikisource L346-350）",
        affectedDomains: ["命格", "事业", "财富"],
      });
    }
  }

  perfEnd('[perf] 紫微格局检测');
  return results;
}

/**
 * 按等级分类检测结果
 */
export function detectPatternsByLevel(chart: ZiweiChart, gender?: 'male' | 'female'): Record<PatternLevel, DetectedPattern[]> {
  const detected = detectPatterns(chart, gender);
  return {
    superior: detected.filter((p) => p.level === "superior"),
    middle: detected.filter((p) => p.level === "middle"),
    inferior: detected.filter((p) => p.level === "inferior"),
    special: detected.filter((p) => p.level === "special"),
  };
}

/**
 * 获取格局检测摘要
 */
export function getPatternSummary(chart: ZiweiChart, gender?: 'male' | 'female'): string {
  const byLevel = detectPatternsByLevel(chart, gender);
  const superior = byLevel.superior.filter((p) => !p.broken);
  const middle = byLevel.middle.filter((p) => !p.broken);
  const inferior = byLevel.inferior;
  const special = byLevel.special;

  const parts: string[] = [];
  if (superior.length > 0) {
    parts.push(`上格${superior.length}个：${superior.map((p) => p.name).join("、")}`);
  }
  if (middle.length > 0) {
    parts.push(`中格${middle.length}个：${middle.map((p) => p.name).join("、")}`);
  }
  if (inferior.length > 0) {
    parts.push(`下格${inferior.length}个：${inferior.map((p) => p.name).join("、")}`);
  }
  if (special.length > 0) {
    parts.push(`特殊格局${special.length}个：${special.map((p) => p.name).join("、")}`);
  }

  return parts.length > 0 ? parts.join("；") : "未检测到明显格局";
}

/** B287: 按名取格局条目（测试与审计用） */
export function getPatternByName(name: string): ZiweiPattern | undefined {
  return ZIWEI_PATTERNS.find((pt) => pt.name === name);
}
