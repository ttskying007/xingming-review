/**
 * 七政四余规则库大幅扩充 — 扩展规则定义
 * 包含：恩用仇难判定规则、星曜在各宫吉凶、星曜交会、格局成破、领域增强
 */
import { RuleDefinition } from './types';

// ─── 常量 ───
const ALL_STARS = ["太阳","太阴","木星","火星","土星","金星","水星","罗睺","计都","紫气","月孛"];
const SEVEN_GOVS = ["太阳","太阴","木星","火星","土星","金星","水星"];
const FOUR_SURPLUS = ["罗睺","计都","紫气","月孛"];
const ALL_PALACES = ["命宫","财帛","兄弟","田宅","男女","奴仆","迁移","疾厄","官禄","相貌","福德","夫妻"];

const ASPECT_MAP: Record<string,string> = {
  "命宫":"综合","财帛":"财运","兄弟":"兄弟","田宅":"田宅","男女":"子女",
  "奴仆":"交友","迁移":"迁移","疾厄":"健康","官禄":"事业","相貌":"家庭","福德":"福德","夫妻":"夫妻"
};

const PALACE_CH: Record<string,string> = {
  "命宫":"命宫","财帛":"财帛宫","兄弟":"兄弟宫","田宅":"田宅宫","男女":"男女宫",
  "奴仆":"奴仆宫","迁移":"迁移宫","疾厄":"疾厄宫","官禄":"官禄宫","相貌":"相貌宫","福德":"福德宫","夫妻":"夫妻宫"
};

// ─── 辅助工厂函数 ───
let _rid = 201;
function nextId(prefix: string): string { return `${prefix}_${String(_rid++).padStart(3,'0')}`; }

function starPalaceRule(
  id: string, star: string, palace: string,
  score: number, aspect: string,
  originalText: string, modernExplanation: string,
  chapter = "星曜落宫（开发者扩展）"
): RuleDefinition {
  return {
    ruleId: id, chapter, originalText, normalizedText: modernExplanation,
    modernExplanation,
    conditionSchema: { type: "house_domain", domain: palace, check: "star_in_domain", star },
    effectSchema: { scoreDelta: score, confidenceBase: 78 + Math.min(Math.abs(score), 12), aspect },
    conflictRules: [], overrideRules: [],
    sourceVerification: "systematic_extrapolation", canScore: true, domain: [aspect]
  };
}

function conjRule(
  id: string, s1: string, s2: string, pattern: string,
  score: number, aspect: string,
  originalText: string, modernExplanation: string,
  chapter = "星曜交会（开发者扩展）"
): RuleDefinition {
  return {
    ruleId: id, chapter, originalText, normalizedText: modernExplanation,
    modernExplanation,
    conditionSchema: { type: "aspect_pattern", pattern, stars: [s1, s2] },
    effectSchema: { scoreDelta: score, confidenceBase: 76 + Math.min(Math.abs(score), 14), aspect },
    conflictRules: [], overrideRules: [],
    sourceVerification: "inferred", canScore: true, domain: [aspect]
  };
}

function annualRule(
  id: string, check: string, domain: string, score: number, aspect: string,
  originalText: string, modernExplanation: string,
  chapter = "流年断事（开发者扩展）"
): RuleDefinition {
  return {
    ruleId: id, chapter, originalText, normalizedText: modernExplanation,
    modernExplanation,
    conditionSchema: { type: "annual_trigger", check, domain: domain !== "综合" ? domain : undefined },
    effectSchema: { scoreDelta: score, confidenceBase: 78 + Math.min(Math.abs(score), 12), aspect },
    conflictRules: [], overrideRules: [],
    sourceVerification: "inferred", canScore: true, domain: [aspect]
  };
}

function patternRule(
  id: string, pattern: string, stars: string[], target: string | undefined,
  score: number, aspect: string,
  originalText: string, modernExplanation: string,
  chapter = "格局成破（开发者扩展）"
): RuleDefinition {
  return {
    ruleId: id, chapter, originalText, normalizedText: modernExplanation,
    modernExplanation,
    conditionSchema: { type: "aspect_pattern", pattern, stars, ...(target ? { target } : {}) },
    effectSchema: { scoreDelta: score, confidenceBase: 80 + Math.min(Math.abs(score), 10), aspect },
    conflictRules: [], overrideRules: [],
    sourceVerification: "inferred", canScore: true, domain: [aspect]
  };
}

// 恩用仇难已通过 getEnnYongChouNanModifier 修正系数正确实现，无需独立规则

// ================================================================
// 第二部分：星曜在各宫的吉凶规则（132条 = 11星×12宫）
// ================================================================

// [星名, 宫名, 分数, 原文, 解释]
type SP = [string, string, number, string, string];

const STAR_PALACE_DATA: SP[] = [];

// 太阳入12宫
const SUN_DATA: [string, number, string, string][] = [
  ["命宫", 10, "太阳入命宫主贵", "太阳守命光明磊落志向远大一生名显"],
  ["财帛", 8, "太阳入财帛宫财运亨通", "太阳守财位光明正大得财声名远播"],
  ["兄弟", 5, "太阳入兄弟宫兄弟和睦", "太阳照兄弟手足情深光明互助"],
  ["田宅", 7, "太阳入田宅宫家宅光明", "太阳守田宅祖业有光家道昌隆"],
  ["男女", 9, "太阳入男女宫子女出众", "太阳照子女嗣英俊有为前程光明"],
  ["奴仆", 4, "太阳入奴仆宫仆从得力", "太阳临奴仆部下忠心听命行事"],
  ["迁移", 6, "太阳入迁移宫利于远行", "太阳照迁移出行光明异地有成"],
  ["疾厄", -5, "太阳入疾厄宫防首疾目患", "太阳临疾厄火气上炎防头痛目疾"],
  ["官禄", 12, "太阳入官禄宫仕途光明", "太阳守官禄位高权重声名显赫"],
  ["相貌", 8, "太阳入相貌宫得父荫", "太阳照相貌得长辈提携仪表堂堂"],
  ["福德", 7, "太阳入福德宫心志高远", "太阳临福德内心光明磊落胸怀大志"],
  ["夫妻", 6, "太阳入夫妻宫配偶明朗", "太阳照夫妻配偶性格开朗婚姻光明"],
];
SUN_DATA.forEach(([p,s,o,e]) => STAR_PALACE_DATA.push(["太阳",p,s,o,e]));

// 太阴入12宫
const MOON_DATA: [string, number, string, string][] = [
  ["命宫", 8, "太阴入命宫主富", "太阴守命心性温润柔和一生多福"],
  ["财帛", 10, "太阴入财帛宫暗财丰盛", "太阴守财位善于积蓄暗财丰厚"],
  ["兄弟", 6, "太阴入兄弟宫姊妹情深", "太阴照兄弟姊妹和睦相互扶持"],
  ["田宅", 12, "太阴入田宅宫置产丰厚", "太阴守田宅房产丰隆安居乐业"],
  ["男女", 8, "太阴入男女宫子女孝顺", "太阴照子女女儿出众孝顺温婉"],
  ["奴仆", 5, "太阴入奴仆宫阴人助力", "太阴临奴仆女性仆从得力"],
  ["迁移", 5, "太阴入迁移宫夜行有利", "太阴照迁移利于夜间出行"],
  ["疾厄", -4, "太阴入疾厄宫防阴亏之恙", "太阴临疾厄阴气偏重防阴虚寒症"],
  ["官禄", 7, "太阴入官禄宫内职得权", "太阴守官禄宜内职掌事幕后掌权"],
  ["相貌", 9, "太阴入相貌宫母荫深厚", "太阴照相貌得母亲庇佑容貌清秀"],
  ["福德", 10, "太阴入福德宫安享清福", "太阴临福德内心安宁晚年享福"],
  ["夫妻", 11, "太阴入夫妻宫妻贤夫安", "太阴照夫妻配偶贤惠家庭和睦"],
];
MOON_DATA.forEach(([p,s,o,e]) => STAR_PALACE_DATA.push(["太阴",p,s,o,e]));

// 木星入12宫
const JUP_DATA: [string, number, string, string][] = [
  ["命宫", 12, "木星入命宫主仁寿", "岁星守命仁慈宽厚寿高福大"],
  ["财帛", 9, "木星入财帛宫财源广进", "岁星守财位正道得财丰盈有余"],
  ["兄弟", 8, "木星入兄弟宫兄弟仁义", "岁星照兄弟手足仁义互助友爱"],
  ["田宅", 7, "木星入田宅宫家业兴旺", "岁星守田宅家道兴隆林木有产"],
  ["男女", 10, "木星入男女宫子女才俊", "岁星照子女后代贤能学业有成"],
  ["奴仆", 5, "木星入奴仆宫忠仆相助", "岁星临奴仆部下忠诚可靠"],
  ["迁移", 7, "木星入迁移宫利于求学", "岁星照迁移出行求学有利"],
  ["疾厄", -3, "木星入疾厄宫防肝胆之疾", "岁星临疾厄木气过盛防肝胆郁结"],
  ["官禄", 14, "木星入官禄宫大贵", "岁星守官禄文职高迁掌管教化"],
  ["相貌", 7, "木星入相貌宫长辈仁厚", "岁星照相貌得长辈仁德庇佑"],
  ["福德", 15, "木星入福德宫百福并臻", "岁星临福德福泽深厚安享遐龄"],
  ["夫妻", 8, "木星入夫妻宫配偶仁厚", "岁星照夫妻配偶宽厚婚姻吉"],
];
JUP_DATA.forEach(([p,s,o,e]) => STAR_PALACE_DATA.push(["木星",p,s,o,e]));

// 火星入12宫
const MAR_DATA: [string, number, string, string][] = [
  ["命宫", -5, "火星入命宫性刚烈", "荧惑守命性格刚烈急躁宜修身"],
  ["财帛", -6, "火星入财帛宫财来财去", "荧惑守财位耗散急速来去无常"],
  ["兄弟", -7, "火星入兄弟宫兄弟失和", "荧惑照兄弟口舌纷争手足不睦"],
  ["田宅", -5, "火星入田宅宫宅运不宁", "荧惑守田宅家宅不安防火烛之灾"],
  ["男女", -6, "火星入男女宫子女顽劣", "荧惑照子女后代叛逆管教需严"],
  ["奴仆", -4, "火星入奴仆宫仆从叛逆", "荧惑临奴仆部下不服多有反心"],
  ["迁移", -3, "火星入迁移宫出行有险", "荧惑照迁移旅途防意外火险"],
  ["疾厄", -12, "火星入疾厄宫多招燥疾", "荧惑临疾厄火热燥烈防炎症血光"],
  ["官禄", -4, "火星入官禄宫仕途多阻", "荧惑守官禄急躁冒进仕途受挫"],
  ["相貌", -5, "火星入相貌宫与父有隙", "荧惑照相貌与长辈关系紧张"],
  ["福德", -8, "火星入福德宫心烦不安", "荧惑临福德内心焦躁难得安宁"],
  ["夫妻", -9, "火星入夫妻宫夫妻反目", "荧惑照夫妻争吵不休感情破裂"],
];
MAR_DATA.forEach(([p,s,o,e]) => STAR_PALACE_DATA.push(["火星",p,s,o,e]));

// 土星入12宫
const SAT_DATA: [string, number, string, string][] = [
  ["命宫", -3, "土星入命宫性沉稳", "填星守命敦厚踏实但行动迟缓"],
  ["财帛", 8, "土星入财帛宫财源来迟但稳", "填星守财位聚财虽慢中晚年丰厚"],
  ["兄弟", -5, "土星入兄弟宫兄弟缘薄", "填星照兄弟手足缘浅各自为政"],
  ["田宅", 10, "土星入田宅宫基业稳固", "填星守田宅不动产丰厚基业长青"],
  ["男女", -4, "土星入男女宫子女迟得", "填星照子女得子较晚但稳重"],
  ["奴仆", -3, "土星入奴仆宫仆从迟钝", "填星临奴仆部下虽忠但效率低"],
  ["迁移", -5, "土星入迁移宫出行多阻", "填星照迁移旅途阻滞延误多"],
  ["疾厄", -6, "土星入疾厄宫防脾胃之疾", "填星临疾厄土气壅滞防脾胃湿重"],
  ["官禄", 5, "土星入官禄宫稳步高升", "填星守官禄升迁虽慢根基扎实"],
  ["相貌", -4, "土星入相貌宫长辈严厉", "填星照相貌父辈管教严格"],
  ["福德", -3, "土星入福德宫思虑过重", "填星临福德忧虑多心思沉重"],
  ["夫妻", -4, "土星入夫妻宫婚姻沉闷", "填星照夫妻感情淡漠缺乏情趣"],
];
SAT_DATA.forEach(([p,s,o,e]) => STAR_PALACE_DATA.push(["土星",p,s,o,e]));

// 金星入12宫
const VEN_DATA: [string, number, string, string][] = [
  ["命宫", 10, "金星入命宫容貌俊雅", "太白守命气度优雅多才多艺"],
  ["财帛", 12, "金星入财帛宫金银满仓", "太白守财位金玉满堂财源茂盛"],
  ["兄弟", 6, "金星入兄弟宫兄弟情深", "太白照兄弟手足情深义重"],
  ["田宅", 7, "金星入田宅宫宅第华美", "太白守田宅居所精美不动产佳"],
  ["男女", 8, "金星入男女宫子女秀美", "太白照子女后代容貌出众"],
  ["奴仆", 5, "金星入奴仆宫人缘极佳", "太白临奴仆人缘好桃花旺"],
  ["迁移", 6, "金星入迁移宫出行愉悦", "太白照迁移旅途愉快有艳遇"],
  ["疾厄", -3, "金星入疾厄宫防肺金之疾", "太白临疾厄金气过盛防肺疾骨伤"],
  ["官禄", 8, "金星入官禄宫因贵得官", "太白守官禄因才貌得贵人提拔"],
  ["相貌", 9, "金星入相貌宫貌美如花", "太白照相貌容貌出众气质不凡"],
  ["福德", 7, "金星入福德宫享乐安逸", "太白临福德喜好享受内心愉悦"],
  ["夫妻", 14, "金星入夫妻宫琴瑟和谐", "太白照夫妻琴瑟和鸣白头偕老"],
];
VEN_DATA.forEach(([p,s,o,e]) => STAR_PALACE_DATA.push(["金星",p,s,o,e]));

// 水星入12宫
const MER_DATA: [string, number, string, string][] = [
  ["命宫", 12, "水星入命宫聪明多智", "辰星守命智商过人才思敏捷"],
  ["财帛", 9, "水星入财帛宫偏财广进", "辰星守财位灵动机巧偏财极佳"],
  ["兄弟", 6, "水星入兄弟宫兄弟聪慧", "辰星照兄弟手足聪明善辩"],
  ["田宅", 5, "水星入田宅宫近水之宅", "辰星守田宅宅近水源文气聚"],
  ["男女", 7, "水星入男女宫子女聪颖", "辰星照子女后代聪慧学业佳"],
  ["奴仆", 5, "水星入奴仆宫智囊相助", "辰星临奴仆幕僚智囊出谋"],
  ["迁移", 8, "水星入迁移宫利于商贾", "辰星照迁移出行经商有利"],
  ["疾厄", -4, "水星入疾厄宫防肾水之疾", "辰星临疾厄水气偏重防肾寒之症"],
  ["官禄", 10, "水星入官禄宫文职显达", "辰星守官禄文书卓越掌管文印"],
  ["相貌", 6, "水星入相貌宫父母有文", "辰星照相貌得父母文化熏陶"],
  ["福德", 8, "福德有水星文思泉涌", "辰星临福德思维活跃好学不倦"],
  ["夫妻", 5, "水星入夫妻宫配偶聪慧", "辰星照夫妻配偶才思敏捷善沟通"],
];
MER_DATA.forEach(([p,s,o,e]) => STAR_PALACE_DATA.push(["水星",p,s,o,e]));

// 罗睺入12宫
const RAHU_DATA: [string, number, string, string][] = [
  ["命宫", -10, "罗睺入命宫多刑克", "罗睺守命性格偏激一生多波折"],
  ["财帛", -7, "罗睺入财帛宫暗耗钱财", "罗睺守财位暗中破财防诈"],
  ["兄弟", -6, "罗睺入兄弟宫兄弟有灾", "罗睺照兄弟手足有灾厄"],
  ["田宅", -5, "罗睺入田宅宫宅有异象", "罗睺守田宅家宅不安有怪事"],
  ["男女", -8, "罗睺入男女宫子女有忧", "罗睺照子女子嗣多忧患"],
  ["奴仆", -6, "罗睺入奴仆宫犯小人", "罗睺临奴仆小人暗害"],
  ["迁移", 5, "罗睺入迁移宫利于动中求", "罗睺照迁移驿马动远行有获"],
  ["疾厄", -11, "罗睺入疾厄宫防暗疾", "罗睺临疾厄暗病缠身防肿瘤"],
  ["官禄", -5, "罗睺入官禄宫仕途多暗", "罗睺守官禄暗中被阻仕途坎坷"],
  ["相貌", -7, "罗睺入相貌宫与父缘薄", "罗睺照相貌克父或与长辈不睦"],
  ["福德", -8, "罗睺入福德宫心神不宁", "罗睺临福德执念深重难得解脱"],
  ["夫妻", -9, "罗睺入夫妻宫婚有暗变", "罗睺照夫妻感情暗生裂痕"],
];
RAHU_DATA.forEach(([p,s,o,e]) => STAR_PALACE_DATA.push(["罗睺",p,s,o,e]));

// 计都入12宫
const KETU_DATA: [string, number, string, string][] = [
  ["命宫", -8, "计都入命宫孤高清傲", "计都守命性情孤僻高傲独立"],
  ["财帛", -5, "计都入财帛宫财路狭窄", "计都守财位财运不佳宜守不宜攻"],
  ["兄弟", -7, "计都入兄弟宫兄弟离散", "计都照兄弟手足离散难聚"],
  ["田宅", -4, "计都入田宅宫宅运衰退", "计都守田宅家道渐衰宜守旧"],
  ["男女", -10, "计都入男女宫求子艰难", "计都照子女求嗣多阻宜晚得"],
  ["奴仆", -5, "计都入奴仆宫孤军奋战", "计都临奴仆无人相助独行"],
  ["迁移", -6, "计都入迁移宫出行不利", "计都照迁移旅途多阻碍"],
  ["疾厄", -9, "计都入疾厄宫防慢性顽疾", "计都临疾厄慢性病缠绵难愈"],
  ["官禄", -6, "计都入官禄宫仕途孤冷", "计都守官禄无人提携孤掌难鸣"],
  ["相貌", -6, "计都入相貌宫与母缘薄", "计都照相貌克母或与女性长辈疏"],
  ["福德", -7, "计都入福德宫孤独清修", "计都临福德宜清修不喜热闹"],
  ["夫妻", -8, "计都入夫妻宫婚有隔阂", "计都照夫妻感情冷淡有隔阂"],
];
KETU_DATA.forEach(([p,s,o,e]) => STAR_PALACE_DATA.push(["计都",p,s,o,e]));

// 紫气入12宫
const ZIQI_DATA: [string, number, string, string][] = [
  ["命宫", 8, "紫气入命宫仁慈高雅", "紫气守命为人仁慈好善一生清雅"],
  ["财帛", 5, "紫气入财帛宫淡泊名利", "紫气守财位不重钱财清高自守"],
  ["兄弟", 6, "紫气入兄弟宫兄弟和睦", "紫气照兄弟手足和善互帮"],
  ["田宅", 7, "紫气入田宅宫宅有瑞气", "紫气守田宅家宅吉祥安康"],
  ["男女", 8, "紫气入男女宫子女有德", "紫气照子女后代品行端正"],
  ["奴仆", 4, "紫气入奴仆宫善人相助", "紫气临奴仆善缘人助力"],
  ["迁移", 6, "紫气入迁移宫出行平安", "紫气照迁移出行有贵人护佑"],
  ["疾厄", 5, "紫气入疾厄宫逢凶化吉", "紫气临疾厄体质虽弱逢凶化吉"],
  ["官禄", 7, "紫气入官禄宫清贵之官", "紫气守官禄清贵不贪位高权重"],
  ["相貌", 7, "紫气入相貌宫父母慈善", "紫气照相貌双亲慈爱家教好"],
  ["福德", 14, "紫气入福德宫福报深厚", "紫气临福德一生福报自来"],
  ["夫妻", 7, "紫气入夫妻宫配偶高雅", "紫气照夫妻配偶品行高尚"],
];
ZIQI_DATA.forEach(([p,s,o,e]) => STAR_PALACE_DATA.push(["紫气",p,s,o,e]));

// 月孛入12宫
const YUEBO_DATA: [string, number, string, string][] = [
  ["命宫", -7, "月孛入命宫桃花泛滥", "月孛守命情欲偏重桃花纠缠"],
  ["财帛", -6, "月孛入财帛宫因色破财", "月孛守财位因桃花色情耗财"],
  ["兄弟", -5, "月孛入兄弟宫兄弟淫乱", "月孛照兄弟手足品行不端"],
  ["田宅", -4, "月孛入田宅宫宅中不靖", "月孛守田宅家中多淫乱之事"],
  ["男女", -8, "月孛入男女宫子女情劫", "月孛照子女后代感情多波折"],
  ["奴仆", -6, "月孛入奴仆宫色情是非", "月孛临奴仆因仆从生色情纠纷"],
  ["迁移", -3, "月孛入迁移宫出行有艳", "月孛照迁移旅途桃花缠身"],
  ["疾厄", -10, "月孛入疾厄宫防花柳暗疾", "月孛临疾厄防性病下焦之疾"],
  ["官禄", -5, "月孛入官禄宫因色失官", "月孛守官禄因桃色事件失位"],
  ["相貌", -4, "月孛入相貌宫父母有暗", "月孛照相貌父母感情有暗疾"],
  ["福德", -6, "月孛入福德宫心念不正", "月孛临福德邪念多心神不宁"],
  ["夫妻", -11, "月孛入夫妻宫婚有外遇", "月孛照夫妻防第三者介入"],
];
YUEBO_DATA.forEach(([p,s,o,e]) => STAR_PALACE_DATA.push(["月孛",p,s,o,e]));

const starPalaceRules: RuleDefinition[] = STAR_PALACE_DATA.map(([star, palace, score, orig, expl]) =>
  starPalaceRule(nextId("SP"), star, palace, score, ASPECT_MAP[palace], orig, expl)
);

// ================================================================
// 第三部分：星曜交会吉凶规则（~44条）
// ================================================================

// 七政两两合相 (21条)
const CONJ_DATA: [string, string, number, string, string][] = [
  ["太阳","太阴", 5, "日月合相朔望之象", "日月同宫新开始或圆满对立阴阳交汇"],
  ["太阳","木星", 12, "日木合相光辉灿烂", "太阳与木星同宫大吉大利贵人高照"],
  ["太阳","火星", -6, "日火合相烈日当空", "太阳与火星同宫火气过旺防暴躁冲动"],
  ["太阳","土星", -4, "日土合相光辉受制", "太阳与土星同宫光明受阻事业有压"],
  ["太阳","金星", 8, "日金合相光彩照人", "太阳与金星同宫仪表出众声名远播"],
  ["太阳","水星", 6, "日水合相文明之象", "太阳与水星同宫文采斐然思维敏捷"],
  ["太阴","木星", 10, "月木合相清辉吉庆", "太阴与木星同宫吉庆有余福泽深"],
  ["太阴","火星", -8, "月火合相急躁不宁", "太阴与火星同宫水火冲激心浮气躁"],
  ["太阴","土星", -5, "月土合相阴郁沉闷", "太阴与土星同宫情绪压抑多忧"],
  ["太阴","金星", 9, "月金合相温柔美丽", "太阴与金星同宫温柔婉约魅力出众"],
  ["太阴","水星", 5, "月水合相灵敏感性", "太阴与水星同宫心思细密敏感多情"],
  ["木星","火星", 3, "木火合相通明之象", "木星与火星同宫木火通明才华横溢"],
  ["木星","土星", -3, "木土合相木气受克", "木星与土星同宫仁厚被压制志向难展"],
  ["木星","金星", 10, "木金合相仁义双全", "木星与金星同宫才艺出众名利双收"],
  ["木星","水星", 8, "木水合相文昌显达", "木星与水星同宫文采飞扬科名有望"],
  ["火星","土星", -10, "火土合相凶煞交并", "火星与土星同宫凶煞叠加重灾大病"],
  ["火星","金星", -7, "火金合相销熔带疾", "火星与金星同宫金被火克防伤疾"],
  ["火星","水星", -5, "火水合相冷热交激", "火星与水星同宫水火不容多动荡"],
  ["土星","金星", -2, "土金合相迟滞有得", "土星与金星同宫虽迟缓终有收获"],
  ["土星","水星", 3, "土水合相敦厚灵智", "土星与水星同宫文采与稳重兼具"],
  ["金星","水星", 8, "金水合相金白水清", "金星与水星同宫金白水清聪明绝顶"],
];

// 七政与四余交会 (14条精选)
const CONJ_SURPLUS: [string, string, number, string, string][] = [
  ["太阳","罗睺", -12, "日罗合相太阳被蚀", "太阳与罗睺同宫日蚀掩光凶"],
  ["太阳","计都", -10, "日计合相光辉暗淡", "太阳与计都同宫日气受损"],
  ["太阴","罗睺", -11, "月罗合相太阴被蚀", "太阴与罗睺同宫月蚀凶"],
  ["太阴","计都", -9, "月计合相清辉受损", "太阴与计都同宫月光暗淡"],
  ["木星","紫气", 14, "木紫合相双木成林", "木星与紫气同宫木气旺盛大吉"],
  ["火星","月孛", -12, "火孛合相烈火焚身", "火星与月孛同宫火势猛烈大凶"],
  ["土星","计都", -10, "土计合相双凶并临", "土星与计都同宫凶气叠加"],
  ["金星","紫气", 10, "金紫合相金玉满堂", "金星与紫气同宫贵气盈门"],
  ["水星","月孛", -5, "水孛合相浊水横流", "水星与月孛同宫水浊不清防暗疾"],
  ["太阳","紫气", 8, "日紫合相光明正大", "太阳与紫气同宫光辉普照"],
  ["太阴","月孛", -7, "月孛合相阴气过盛", "太阴与月孛同宫情欲偏重"],
  ["火星","罗睺", -13, "火罗合相烈焰焚天", "火星与罗睺同宫火势凶猛大凶"],
  ["木星","月孛", -4, "木孛合相木气被污", "木星与月孛同宫仁德受损"],
  ["金星","月孛", -6, "金孛合相金被色污", "金星与月孛同宫因色损财"],
];

const conjRules: RuleDefinition[] = [
  ...CONJ_DATA.map(([s1,s2,s,o,e]) => conjRule(nextId("ASP"), s1, s2, "conjunction", s, "综合", o, e)),
  ...CONJ_SURPLUS.map(([s1,s2,s,o,e]) => conjRule(nextId("ASP"), s1, s2, "conjunction", s, "综合", o, e)),
];

// 主要冲相对冲 (9条)
const CLASH_DATA: [string, string, number, string, string][] = [
  ["太阳","太阴", -3, "日月对冲望月之冲", "太阳与太阴对冲阴阳激荡内心矛盾"],
  ["太阳","火星", -8, "日火对冲烈焰冲霄", "太阳与火星对冲火气冲天防大灾"],
  ["太阳","土星", -5, "日土对冲光辉受阻", "太阳与土星对冲事业受重压"],
  ["太阴","火星", -7, "月火对冲水火不容", "太阴与火星对冲情绪激烈波动"],
  ["木星","土星", -6, "木土对冲仁信交争", "木星与土星对冲志向矛盾难抉择"],
  ["木星","火星", -4, "木火对冲木助火势", "木星与火星对冲才华被急躁消耗"],
  ["火星","金星", -9, "火金对冲销熔折损", "火星与金星对冲金被火克重伤疾"],
  ["金星","水星", -2, "金水对冲金沉水底", "金星与水星对冲才思受阻"],
  ["土星","火星", -10, "土火对冲燥烈崩裂", "土星与火星对冲大凶防重大灾厄"],
];

const clashRules: RuleDefinition[] = CLASH_DATA.map(([s1,s2,s,o,e]) =>
  conjRule(nextId("CLASH"), s1, s2, "clash", s, "综合", o, e)
);

// ================================================================
// 第四部分：格局成破规则（30条）
// ================================================================

const PATTERN_RULES_DATA: {
  pattern: string; stars: string[]; target?: string;
  score: number; aspect: string; orig: string; expl: string;
}[] = [
  // 贵格
  { pattern: "trine", stars: ["太阳","太阴","命宫"], score: 25, aspect: "综合",
    orig: "日月拱照命宫清气汇聚多福", expl: "日月三方拱照命宫大吉大贵格局" },
  { pattern: "sandwich", stars: ["太阳","太阴"], target: "命宫", score: 28, aspect: "事业",
    orig: "日月夹命一生清贵", expl: "太阳太阴夹辅命宫一生地位清高" },
  { pattern: "sandwich", stars: ["木星","金星"], target: "命宫", score: 22, aspect: "综合",
    orig: "金木夹命仁义双全", expl: "木星金星夹辅命宫仁义兼备富贵双全" },
  { pattern: "trine", stars: ["木星","金星","水星"], score: 20, aspect: "事业",
    orig: "木金水三合大贵格", expl: "木金水三方会合才艺出众名利双收" },
  { pattern: "conjunction", stars: ["太阳","木星"], score: 18, aspect: "事业",
    orig: "日木同宫光辉灿烂", expl: "太阳木星同宫大吉大利前程远大" },
  { pattern: "trine", stars: ["太阳","火星","命宫"], score: 15, aspect: "事业",
    orig: "木火通明格才华横溢", expl: "木星火星与命宫三合木火通明" },
  { pattern: "conjunction", stars: ["金星","水星"], score: 14, aspect: "综合",
    orig: "金水相生金白水清", expl: "金星水星同宫金白水清聪明绝顶" },
  { pattern: "sandwich", stars: ["罗睺","计都"], target: "命宫", score: -20, aspect: "综合",
    orig: "罗计夹命身心不安", expl: "罗睺计都夹命宫凶煞缠身多灾" },
  { pattern: "sandwich", stars: ["火星","土星"], target: "命宫", score: -18, aspect: "健康",
    orig: "火土夹命凶煞当头", expl: "火星土星夹命宫凶气笼罩一生多困" },
  // 富格
  { pattern: "conjunction", stars: ["金星","太阴"], score: 16, aspect: "财运",
    orig: "金月同宫富格", expl: "金星太阴同宫主富积蓄丰厚" },
  { pattern: "trine", stars: ["金星","太阴","命宫"], score: 18, aspect: "财运",
    orig: "金月拱命富甲一方", expl: "金星太阴三方拱照命宫大富之格" },
  { pattern: "conjunction", stars: ["太阳","太阴"], score: 5, aspect: "综合",
    orig: "日月同宫朔望交感", expl: "日月同宫阴阳交汇新局或圆满" },
  // 寿格
  { pattern: "conjunction", stars: ["木星","紫气"], score: 16, aspect: "健康",
    orig: "木紫同宫寿格", expl: "木星紫气同宫木气旺盛主寿" },
  { pattern: "trine", stars: ["木星","太阴","命宫"], score: 14, aspect: "健康",
    orig: "木月拱命寿元绵长", expl: "木星太阴三方拱命主寿高体健" },
  // 凶格
  { pattern: "conjunction", stars: ["火星","罗睺"], score: -22, aspect: "健康",
    orig: "火罗同宫大凶格", expl: "火星罗睺同宫凶煞叠加大灾之格" },
  { pattern: "conjunction", stars: ["土星","计都"], score: -18, aspect: "综合",
    orig: "土计同宫暗煞格", expl: "土星计都同宫暗中凶煞缠身" },
  { pattern: "conjunction", stars: ["火星","月孛"], score: -20, aspect: "健康",
    orig: "火孛同宫烈火格", expl: "火星月孛同宫火势凶猛大凶" },
  { pattern: "sandwich", stars: ["火星","月孛"], target: "身宫", score: -25, aspect: "健康",
    orig: "火孛夹身四余截路", expl: "火星月孛夹身宫四余截路大凶格" },
  { pattern: "sandwich", stars: ["罗睺","计都"], target: "身宫", score: -22, aspect: "健康",
    orig: "罗计夹身孤劫格", expl: "罗睺计都夹身宫主孤独劫难" },
  { pattern: "conjunction", stars: ["火星","土星"], score: -15, aspect: "健康",
    orig: "火土同宫燥烈格", expl: "火星土星同宫燥烈交加防重疾" },
  // 杂格
  { pattern: "trine", stars: ["太阳","金星","火星"], score: 10, aspect: "事业",
    orig: "日金火三合威权格", expl: "太阳金星火星三方会合主权势" },
  { pattern: "conjunction", stars: ["太阳","土星"], score: -8, aspect: "事业",
    orig: "日土同宫光辉受制", expl: "太阳土星同宫光明受阻压抑" },
  { pattern: "trine", stars: ["太阴","金星","木星"], score: 16, aspect: "夫妻",
    orig: "月金木三合桃花格", expl: "太阴金星木星三方会合主风流韵事" },
  { pattern: "conjunction", stars: ["太阴","火星"], score: -8, aspect: "健康",
    orig: "月火同宫阴火交激", expl: "太阴火星同宫水火不容心躁不宁" },
  { pattern: "sandwich", stars: ["木星","水星"], target: "官禄", score: 15, aspect: "事业",
    orig: "木水夹官禄文昌格", expl: "木星水星夹官禄宫主文职显达" },
  { pattern: "trine", stars: ["木星","太阳","命宫"], score: 20, aspect: "综合",
    orig: "日木拱命五星朝元", expl: "太阳木星与命宫三合五星朝元大贵格" },
  { pattern: "conjunction", stars: ["罗睺","月孛"], score: -16, aspect: "综合",
    orig: "罗孛同宫余煞交侵", expl: "罗睺月孛同宫余煞交汇多灾" },
  { pattern: "sandwich", stars: ["紫气","木星"], target: "福德", score: 18, aspect: "福德",
    orig: "紫木夹福德福格", expl: "紫气木星夹福德宫福泽绵长" },
  { pattern: "conjunction", stars: ["计都","月孛"], score: -14, aspect: "综合",
    orig: "计孛同宫暗余交并", expl: "计都月孛同宫暗余煞重多晦" },
  { pattern: "trine", stars: ["太阳","太阴","木星"], score: 24, aspect: "综合",
    orig: "日月木三合大贵格", expl: "太阳太阴木星三方会合为最上贵格" },
];

const formationRules: RuleDefinition[] = PATTERN_RULES_DATA.map(p =>
  patternRule(nextId("PAT"), p.pattern, p.stars, p.target, p.score, p.aspect, p.orig, p.expl)
);

// ================================================================
// 第五部分：领域映射增强规则（50+条）
// 确保10大领域（家庭/婚姻/爱情/财富/官运/兄弟/父母/子女/健康/迁移）
// ================================================================

const DOMAIN_ENHANCE_DATA: {
  star: string; check: string; domain: string; score: number; aspect: string;
  orig: string; expl: string;
}[] = [
  // 家庭/田宅
  { star: "太阳", check: "malefic_in_domain", domain: "田宅", score: -10, aspect: "家庭",
    orig: "流年凶星犯田宅家宅不宁", expl: "流年凶曜侵入田宅宫家宅不安防搬迁" },
  { star: "太阴", check: "benefic_in_domain", domain: "田宅", score: 12, aspect: "家庭",
    orig: "流年吉星照田宅家运昌隆", expl: "流年吉曜照临田宅宫家宅兴旺" },
  { star: "火星", check: "tai_sui_in_domain", domain: "田宅", score: 8, aspect: "家庭",
    orig: "岁临田宅引动变迁", expl: "流年太岁入田宅宫引发房产变动" },
  // 婚姻/夫妻
  { star: "金星", check: "benefic_in_domain", domain: "夫妻", score: 14, aspect: "夫妻",
    orig: "流年吉星照夫妻婚姻美满", expl: "流年吉曜入夫妻宫感情和睦" },
  { star: "火星", check: "malefic_in_domain", domain: "夫妻", score: -12, aspect: "夫妻",
    orig: "流年凶星犯夫妻刑冲反侧", expl: "流年凶曜入夫妻宫感情起波折" },
  { star: "太阴", check: "tai_sui_in_domain", domain: "夫妻", score: 6, aspect: "夫妻",
    orig: "岁临夫妻引动姻缘", expl: "太岁入夫妻宫引动感情变化" },
  // 财富/财帛
  { star: "木星", check: "benefic_in_domain", domain: "财帛", score: 14, aspect: "财运",
    orig: "吉星照财帛天财富临", expl: "流年吉星照临财帛宫进财有望" },
  { star: "土星", check: "malefic_in_domain", domain: "财帛", score: -10, aspect: "财运",
    orig: "凶星犯财帛破财之象", expl: "流年凶曜入财帛宫防破财" },
  { star: "太阳", check: "tai_sui_in_domain", domain: "财帛", score: 10, aspect: "财运",
    orig: "岁临财帛引动财源", expl: "太岁入财帛宫引动财运变化" },
  // 官运/官禄
  { star: "木星", check: "benefic_in_domain", domain: "官禄", score: 15, aspect: "事业",
    orig: "吉星照官禄仕途通达", expl: "流年吉曜入官禄宫升迁有望" },
  { star: "火星", check: "malefic_in_domain", domain: "官禄", score: -12, aspect: "事业",
    orig: "凶星犯官禄仕途受阻", expl: "流年凶曜入官禄宫事业遇阻" },
  { star: "太阳", check: "tai_sui_in_domain", domain: "官禄", score: 8, aspect: "事业",
    orig: "岁临官禄引动事业", expl: "太岁入官禄宫引动事业变化" },
  // 兄弟
  { star: "木星", check: "benefic_in_domain", domain: "兄弟", score: 10, aspect: "兄弟",
    orig: "吉星照兄弟手足和睦", expl: "流年吉曜入兄弟宫手足关系和谐" },
  { star: "火星", check: "malefic_in_domain", domain: "兄弟", score: -10, aspect: "兄弟",
    orig: "凶星犯兄弟手足反目", expl: "流年凶曜入兄弟宫手足纷争" },
  // 父母/相貌
  { star: "太阳", check: "benefic_in_domain", domain: "相貌", score: 12, aspect: "家庭",
    orig: "吉星照相貌父母康泰", expl: "流年吉曜入相貌宫双亲安康" },
  { star: "火星", check: "malefic_in_domain", domain: "相貌", score: -11, aspect: "家庭",
    orig: "凶星犯相貌父母有忧", expl: "流年凶曜入相貌宫父母健康堪忧" },
  { star: "太阴", check: "tai_sui_in_domain", domain: "相貌", score: 6, aspect: "家庭",
    orig: "岁临相貌引动亲缘", expl: "太岁入相貌宫引动与父母互动" },
  // 子女/男女
  { star: "木星", check: "benefic_in_domain", domain: "男女", score: 13, aspect: "子女",
    orig: "吉星照男女子息兴旺", expl: "流年吉曜入男女宫子女缘佳" },
  { star: "火星", check: "malefic_in_domain", domain: "男女", score: -12, aspect: "子女",
    orig: "流火犯男女防流产", expl: "流年火星入男女宫防孕育风险" },
  // 健康/疾厄
  { star: "木星", check: "benefic_in_domain", domain: "疾厄", score: 12, aspect: "健康",
    orig: "吉星照疾厄体健少病", expl: "流年吉曜入疾厄宫身心健康" },
  { star: "火星", check: "malefic_in_domain", domain: "疾厄", score: -14, aspect: "健康",
    orig: "凶星犯疾厄防燥烈之疾", expl: "流年凶曜入疾厄宫防伤病" },
  { star: "土星", check: "malefic_in_domain", domain: "疾厄", score: -11, aspect: "健康",
    orig: "土星犯疾厄防慢性顽疾", expl: "流年土星入疾厄宫防慢性病" },
  { star: "太阳", check: "tai_sui_in_domain", domain: "疾厄", score: 5, aspect: "健康",
    orig: "岁临疾厄引动健康", expl: "太岁入疾厄宫引动健康变化" },
  // 迁移
  { star: "木星", check: "benefic_in_domain", domain: "迁移", score: 11, aspect: "迁移",
    orig: "吉星照迁移出行顺遂", expl: "流年吉曜入迁移宫出行有利" },
  { star: "火星", check: "malefic_in_domain", domain: "迁移", score: -10, aspect: "迁移",
    orig: "凶星犯迁移出行多险", expl: "流年凶曜入迁移宫旅途多阻" },
  { star: "太阳", check: "tai_sui_in_domain", domain: "迁移", score: 7, aspect: "迁移",
    orig: "岁临迁移驿马星动", expl: "太岁入迁移宫主出行变动" },
  // 太岁冲照各领域
  { star: "", check: "tai_sui_clash_natal_body_life", domain: "", score: -8, aspect: "综合",
    orig: "太岁冲身命动荡不安", expl: "流年太岁对冲命宫或身宫运势波动" },
  { star: "", check: "tai_sui_on_life_palace", domain: "", score: -5, aspect: "综合",
    orig: "太岁叠命宫本命年", expl: "流年太岁叠命宫本命年宜守静" },
  // 行限各领域
  { star: "", check: "limit_in_strong_state", domain: "", score: 12, aspect: "综合",
    orig: "限逢生扶枯木逢春", expl: "大限宫主星庙旺得位运势上扬" },
  { star: "", check: "limit_in_weak_state", domain: "", score: -10, aspect: "综合",
    orig: "限逢休囚多生坎坷", expl: "大限宫主星暗淡或逆行运势低迷" },
  // 爱情专属
  { star: "金星", check: "star_in_domain", domain: "夫妻", score: 10, aspect: "夫妻",
    orig: "金星居夫妻琴瑟和谐", expl: "金星守护夫妻宫婚姻和谐美满" },
  { star: "火星", check: "star_in_domain", domain: "夫妻", score: -8, aspect: "夫妻",
    orig: "火星居夫妻争吵不休", expl: "火星入夫妻宫口舌纷争不断" },
  { star: "太阴", check: "star_in_domain", domain: "夫妻", score: 9, aspect: "夫妻",
    orig: "太阴居夫妻温柔贤淑", expl: "太阴入夫妻宫配偶温柔体贴" },
  // 官禄专属增强
  { star: "太阳", check: "star_in_domain", domain: "官禄", score: 11, aspect: "事业",
    orig: "太阳居官禄光明正大", expl: "太阳入官禄宫仕途光明位高权重" },
  { star: "土星", check: "star_in_domain", domain: "官禄", score: 3, aspect: "事业",
    orig: "土星居官禄稳步上升", expl: "土星入官禄宫虽慢但稳健晋升" },
  { star: "火星", check: "star_in_domain", domain: "官禄", score: -7, aspect: "事业",
    orig: "火星居官禄急躁冒进", expl: "火星入官禄宫急躁导致失误" },
  // 田宅专属增强
  { star: "太阴", check: "star_in_domain", domain: "田宅", score: 12, aspect: "田宅",
    orig: "太阴居田宅置产丰厚", expl: "太阴入田宅宫房产丰隆安居" },
  { star: "土星", check: "star_in_domain", domain: "田宅", score: 10, aspect: "田宅",
    orig: "土星居田宅基业稳固", expl: "土星入田宅宫不动产基业坚实" },
  { star: "火星", check: "star_in_domain", domain: "田宅", score: -6, aspect: "田宅",
    orig: "火星居田宅宅运不宁", expl: "火星入田宅宫家宅不安防火灾" },
  // 福德专属
  { star: "木星", check: "star_in_domain", domain: "福德", score: 15, aspect: "福德",
    orig: "木星守福德百福并臻", expl: "木星入福德宫福泽深厚一生安享" },
  { star: "太阴", check: "star_in_domain", domain: "福德", score: 10, aspect: "福德",
    orig: "太阴守福德安享清福", expl: "太阴入福德宫内心安宁享清福" },
  { star: "火星", check: "star_in_domain", domain: "福德", score: -8, aspect: "福德",
    orig: "火星守福德心烦意乱", expl: "火星入福德宫焦躁不安难得宁静" },
];

const domainEnhanceRules: RuleDefinition[] = DOMAIN_ENHANCE_DATA.map(d => {
  if (d.check === "star_in_domain" && d.star) {
    return starPalaceRule(nextId("DOM"), d.star, d.domain, d.score, d.aspect, d.orig, d.expl, "卷十二·领域增强");
  }
  return annualRule(nextId("DOM"), d.check, d.domain, d.score, d.aspect, d.orig, d.expl, "卷十二·领域增强");
});

// ================================================================
// 汇总导出
// ================================================================

export const EXPANSION_RULES: RuleDefinition[] = [
  ...starPalaceRules,  // ~132
  ...conjRules,    // ~35
  ...clashRules,   // ~9
  ...formationRules,   // ~30
  ...domainEnhanceRules, // ~50
];
