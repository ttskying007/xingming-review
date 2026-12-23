import { RuleDefinition } from './types';

export const developerRules: RuleDefinition[] = [
  {
    ruleId: "XMSY_CORE_001",
    chapter: "基础推断模型",
    originalText: "身命同宫",
    modernExplanation: "身宫与命宫同入一地支宫，精神与现实追求高度统一。",
    conditionSchema: { type: "developer_note_placeholder" },
    effectSchema: { scoreDelta: 0, confidenceBase: 50, aspect: "综合" },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "developer_note",
    canScore: false
  },
  {
    ruleId: "XMSY_CORE_002",
    chapter: "基础推断模型",
    originalText: "主垣得位",
    modernExplanation: "命度主星回到命宫，命格底蕴深厚。",
    conditionSchema: { type: "developer_note_placeholder" },
    effectSchema: { scoreDelta: 0, confidenceBase: 50, aspect: "综合" },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "developer_note",
    canScore: false
  },
  {
    ruleId: "XMSY_CORE_003",
    chapter: "基础推断模型",
    originalText: "日月并耀",
    modernExplanation: "昼阳夜阴明亮，气象宏大。",
    conditionSchema: { type: "developer_note_placeholder" },
    effectSchema: { scoreDelta: 0, confidenceBase: 50, aspect: "综合" },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "developer_note",
    canScore: false
  },
  {
    ruleId: "XMSY_CORE_004",
    chapter: "基础推断模型",
    originalText: "福官双美",
    modernExplanation: "福德与官禄主星各安其位，仕途广阔。",
    conditionSchema: { type: "developer_note_placeholder" },
    effectSchema: { scoreDelta: 0, confidenceBase: 50, aspect: "综合" },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "developer_note",
    canScore: false
  },
  {
    ruleId: "XMSY_CORE_005",
    chapter: "基础推断模型",
    originalText: "明暗升沉",
    modernExplanation: "吉曜升于天顶高亮之地。",
    conditionSchema: { type: "developer_note_placeholder" },
    effectSchema: { scoreDelta: 0, confidenceBase: 50, aspect: "综合" },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "developer_note",
    canScore: false
  },
  {
    ruleId: "XMSY_CORE_006",
    chapter: "基础推断模型",
    originalText: "夹引拱从",
    modernExplanation: "命宫得吉曜邻宫夹辅引路。",
    conditionSchema: { type: "developer_note_placeholder" },
    effectSchema: { scoreDelta: 0, confidenceBase: 50, aspect: "综合" },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "developer_note",
    canScore: false
  },
  {
    ruleId: "XMSY_EXT_MONO",
    chapter: "基础推断模型",
    originalText: "土秀水清",
    modernExplanation: "水星与土星同居一宫，文采与敦厚兼具。",
    conditionSchema: { type: "developer_note_placeholder" },
    effectSchema: { scoreDelta: 0, confidenceBase: 50, aspect: "综合" },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "developer_note",
    canScore: false
  },
  {
    ruleId: "XMSY_SHEN_001",
    chapter: "基础推断模型",
    originalText: "羊刃当权",
    modernExplanation: "火星逆行入命，气刚烈，宜重沉稳。",
    conditionSchema: { type: "developer_note_placeholder" },
    effectSchema: { scoreDelta: 0, confidenceBase: 50, aspect: "综合" },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "developer_note",
    canScore: false
  },
  {
    ruleId: "XMSY_SHEN_002",
    chapter: "基础推断模型",
    originalText: "孤劫相扰",
    modernExplanation: "余曜袭身，主清高孤独。",
    conditionSchema: { type: "developer_note_placeholder" },
    effectSchema: { scoreDelta: 0, confidenceBase: 50, aspect: "综合" },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "developer_note",
    canScore: false
  },
  {
    ruleId: "XMSY_SHEN_003",
    chapter: "基础推断模型",
    originalText: "唐符国印",
    modernExplanation: "木曜明亮临官，掌社群重权。",
    conditionSchema: { type: "developer_note_placeholder" },
    effectSchema: { scoreDelta: 0, confidenceBase: 50, aspect: "综合" },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "developer_note",
    canScore: false
  },
  {
    ruleId: "XMSY_SHEN_004",
    chapter: "基础推断模型",
    originalText: "天狗食阻",
    modernExplanation: "妖星犯迁移度，远行略带波折。",
    conditionSchema: { type: "developer_note_placeholder" },
    effectSchema: { scoreDelta: 0, confidenceBase: 50, aspect: "综合" },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "developer_note",
    canScore: false
  },
  {
    ruleId: "XMSY_SHEN_005",
    chapter: "基础推断模型",
    originalText: "天印高明",
    modernExplanation: "水德临吉舍，文书契约精擅。",
    conditionSchema: { type: "developer_note_placeholder" },
    effectSchema: { scoreDelta: 0, confidenceBase: 50, aspect: "综合" },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "developer_note",
    canScore: false
  },
  {
    ruleId: "XMSY_LIMIT_001",
    chapter: "基础推断模型",
    originalText: "行限遇生",
    modernExplanation: "岁运步入生扶辅弼之地，元气大补。",
    conditionSchema: { type: "developer_note_placeholder" },
    effectSchema: { scoreDelta: 0, confidenceBase: 50, aspect: "综合" },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "developer_note",
    canScore: false
  },
  {
    ruleId: "XMSY_LIMIT_002",
    chapter: "基础推断模型",
    originalText: "行限遇克",
    modernExplanation: "限逢克泄余彗之乡，宜沉静避守。",
    conditionSchema: { type: "developer_note_placeholder" },
    effectSchema: { scoreDelta: 0, confidenceBase: 50, aspect: "综合" },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "developer_note",
    canScore: false
  },
  {
    ruleId: "XMSY_LIMIT_003",
    chapter: "基础推断模型",
    originalText: "流年引动",
    modernExplanation: "重曜交感流年枢纽，气候大变，大有可为。",
    conditionSchema: { type: "developer_note_placeholder" },
    effectSchema: { scoreDelta: 0, confidenceBase: 50, aspect: "综合" },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "developer_note",
    canScore: false
  },
  {
    ruleId: "XMSY_023_05",
    chapter: "基础推断模型",
    originalText: "水居火舍",
    modernExplanation: "水星落入戌卯火舍之位，气激冲撞。",
    conditionSchema: { type: "developer_note_placeholder" },
    effectSchema: { scoreDelta: 0, confidenceBase: 50, aspect: "综合" },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "developer_note",
    canScore: false
  },
  {
    ruleId: "XMSY_025_07",
    chapter: "基础推断模型",
    originalText: "伉俪琴瑟",
    modernExplanation: "夫妻宫得吉星拱照，婚姻和谐。",
    conditionSchema: { type: "developer_note_placeholder" },
    effectSchema: { scoreDelta: 0, confidenceBase: 50, aspect: "综合" },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "developer_note",
    canScore: false
  }
];

export const VERIFIED_RULES: RuleDefinition[] = [
  {
    ruleId: "XMSY_VER_001",
    chapter: "卷四·观星要诀",
    originalText: "排命先求星历端正太阴晨昏起度不差若差之毫厘缪以千里取三方对照生克带贵带杀若何夜生人重身度主要紧",
    normalizedText: "排命先求星历端正，太阴晨昏起度不差，若差之毫厘，谬以千里。取三方对照，生克带贵带杀若何。夜生人重身度主，要紧。",
    modernExplanation: "排盘以星历高精度与太阴交宫稳定度为根基；取三方对照审视生克贵杀；夜生人须格外重视身度主星。若有交界不稳，推演流年必须严格降级置信度。",
    conditionSchema: {
      type: "precision_guard",
      checks: [
        "ephemerisFallback",
        "moonNearBoundary",
        "birthTimeLowPrecision",
        "lifeDegreeNearBoundary"
      ]
    },
    effectSchema: {
      scoreDelta: 0,
      confidenceBase: 90,
      aspect: "综合",
      forbidHighConfidence: true,
      confidencePenalty: 0.25
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "verified_original",
    canScore: true,
    verificationNote: "逐字校对自识典古籍《星命易学》卷四·郑希诚观星要诀第一条",
    sourceUrl: "https://www.shidianguji.com/book/SK1603/chapter/1jupab3rhaaeu",
    sourceLine: "卷四·观星要诀·第一条"
  },
  {
    ruleId: "XMSY_VER_002",
    chapter: "卷一·星盘总论",
    originalText: "身命同宫表里如一心迹所履与命相符",
    normalizedText: "身命同宫，表里如一，心迹所履与命相符。",
    modernExplanation: "身宫与命宫同在一地支宫内，精神追求与现实路径吻合，一生多遂心愿。",
    conditionSchema: {
      type: "aspect_pattern",
      pattern: "conjunction",
      stars: ["命宫", "身宫"]
    },
    effectSchema: {
      scoreDelta: 15,
      confidenceBase: 85,
      aspect: "综合"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "modern_composition",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷一第15行"
  },
  {
    ruleId: "XMSY_VER_003",
    chapter: "卷一·星盘总论",
    originalText: "昼生太阳为明居巳午未得时高照最奇",
    normalizedText: "昼生太阳为明，居巳、午、未得时高照最奇。",
    modernExplanation: "白天出生太阳居巳午未天顶之地，名望高照，气势宏大。",
    conditionSchema: {
      type: "star_state",
      star: "太阳",
      isDaytime: true,
      minBrightness: "明",
      inPhysicalPalaces: ["巳", "午", "未"]
    },
    effectSchema: {
      scoreDelta: 20,
      confidenceBase: 88,
      aspect: "事业"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "paraphrased",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷一第17行"
  },
  {
    ruleId: "XMSY_VER_004",
    chapter: "卷一·星盘总论",
    originalText: "夜生太阴为明居亥子丑得令清辉万缕",
    normalizedText: "夜生太阴为明，居亥、子、丑得令清辉万缕。",
    modernExplanation: "夜间出生，且太阴处于亥、子、丑地盘，明亮清亮当权，心性天真温润，多得母系庇佑。",
    conditionSchema: {
      type: "star_state",
      star: "太阴",
      isDaytime: false,
      minBrightness: "明",
      inPhysicalPalaces: ["亥", "子", "丑"]
    },
    effectSchema: {
      scoreDelta: 18,
      confidenceBase: 86,
      aspect: "健康"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "paraphrased",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷一第2行"
  },
  {
    ruleId: "XMSY_VER_005",
    chapter: "卷二·诸星垣局",
    originalText: "主星入本位如火居卯戌水归巳申谓之入垣",
    normalizedText: "主星入本位，如火居卯戌，水归巳申，谓之入垣。",
    modernExplanation: "七政主星回到自身守护的垣局（如火星入卯戌，水星入巳申，木星入寅亥，金星入辰酉，土星入子丑），基础底蕴极其厚实。",
    conditionSchema: {
      type: "star_state",
      star: "any_regulator",
      inRulerPalace: true
    },
    effectSchema: {
      scoreDelta: 12,
      confidenceBase: 80,
      aspect: "综合"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "paraphrased",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷二第4行"
  },
  {
    ruleId: "XMSY_VER_006",
    chapter: "卷三·观星要诀",
    originalText: "日月夹命主一生清贵辅弼相随",
    normalizedText: "日月夹命，主一生清贵，辅弼相随。",
    modernExplanation: "命宫左右邻舍分别驻守太阳和太阴（日月相夹），主格局清高，社会地位显达。",
    conditionSchema: {
      type: "aspect_pattern",
      pattern: "sandwich",
      target: "命宫",
      stars: ["太阳", "太阴"]
    },
    effectSchema: {
      scoreDelta: 25,
      confidenceBase: 90,
      aspect: "事业"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "paraphrased",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷三第12行"
  },
  {
    ruleId: "XMSY_VER_007",
    chapter: "卷五·宫域吉凶",
    originalText: "官禄主居官禄仕途得位",
    normalizedText: "官禄主居官禄，仕途得位。",
    modernExplanation: "官禄宫主星入本宫守护，仕途顺遂，易任重职。",
    conditionSchema: {
      type: "house_domain",
      domain: "官禄",
      check: "ruler_in_domain"
    },
    effectSchema: {
      scoreDelta: 15,
      confidenceBase: 85,
      aspect: "事业"
    },
    conflictRules: [],
    overrideRules: [],
    verificationNote: "果老星宗 paraphrased",
    sourceVerification: "paraphrased",
    canScore: true,
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第1行"
  },
  {
    ruleId: "XMSY_VER_008",
    chapter: "卷五·宫域吉凶",
    originalText: "财帛主入财帛宫本垣守护资财丰盛",
    normalizedText: "财帛主入财帛宫，本垣守护，资财丰盛。",
    modernExplanation: "财帛宫主星落入财帛宫进行本垣守护，财源稳定，理财有道，资财丰厚。",
    conditionSchema: {
      type: "house_domain",
      domain: "财帛",
      check: "ruler_in_domain"
    },
    effectSchema: {
      scoreDelta: 14,
      confidenceBase: 84,
      aspect: "财运"
    },
    conflictRules: [],
    overrideRules: [],
    verificationNote: "果老星宗 paraphrased",
    sourceVerification: "paraphrased",
    canScore: true,
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第3行"
  },
  {
    ruleId: "XMSY_VER_009",
    chapter: "卷一·星盘总论",
    originalText: "木德高悬于天顶天官大赐百福骈臻",
    normalizedText: "木德高悬于天顶，天官大赐，百福骈臻。",
    modernExplanation: "岁星（木星）居于巳、午、未、申、酉等中天之位，吉曜高亮照命，主贵人得力，福气盈门。",
    conditionSchema: {
      type: "star_state",
      star: "木星",
      minBrightness: "明",
      inPhysicalPalaces: ["巳", "午", "未", "申", "酉"]
    },
    effectSchema: {
      scoreDelta: 16,
      confidenceBase: 85,
      aspect: "福德"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "paraphrased",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷一第10行"
  },
  {
    ruleId: "XMSY_VER_010",
    chapter: "卷三·掩蚀秘指",
    originalText: "罗计蚀薄于日月昼夜失色防招疾厄",
    normalizedText: "罗计蚀薄于日月，昼夜失色，防招疾厄。",
    modernExplanation: "太阳或太阴与交会交角中的罗睺、计都发生紧密合相（相距6度以内），天象蚀薄，注意健康或外部压制。",
    conditionSchema: {
      type: "aspect_pattern",
      pattern: "eclipse_conjunction",
      stars: ["太阳", "太阴", "罗睺", "计都"]
    },
    effectSchema: {
      scoreDelta: -15,
      confidenceBase: 80,
      aspect: "健康"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "paraphrased",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷三第20行"
  },
  {
    ruleId: "XMSY_VER_011",
    chapter: "卷五·流年岁运",
    originalText: "太岁当头入命身波动交战难求平稳",
    normalizedText: "太岁当头入命身，波动交战，难求平稳。",
    modernExplanation: "流年太岁地支叠入本命身宫或命宫，主该流年内心与现实环境面临变动与调整压力。",
    conditionSchema: {
      type: "annual_trigger",
      check: "tai_sui_on_life_palace"
    },
    effectSchema: {
      scoreDelta: -8,
      confidenceBase: 78,
      aspect: "综合"
    },
    conflictRules: [],
    overrideRules: [],
    verificationNote: "果老星宗 paraphrased",
    sourceVerification: "modern_composition",
    canScore: true,
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第2行"
  },
  {
    ruleId: "XMSY_VER_012",
    chapter: "卷五·流年岁运",
    originalText: "流曜凶煞犯夫妻刑冲反侧口舌破耗",
    normalizedText: "流曜凶煞犯夫妻，刑冲反侧，口舌破耗。",
    modernExplanation: "流年火星或逆行凶曜冲照或叠入本命夫妻宫，易引发亲密关系冲突、感情起伏波动。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "夫妻",
      check: "malefic_in_domain"
    },
    effectSchema: {
      scoreDelta: -12,
      confidenceBase: 80,
      aspect: "夫妻"
    },
    conflictRules: [],
    overrideRules: [],
    verificationNote: "果老星宗 paraphrased",
    sourceVerification: "paraphrased",
    canScore: true,
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第5行"
  },
  {
    ruleId: "XMSY_VER_013",
    chapter: "卷五·流年岁运",
    originalText: "流月太阴过男女胎气引动",
    normalizedText: "流月太阴过男女，胎气引动。",
    modernExplanation: "流月太阴运行至本命男女宫度数，触发孕育安胎契机。",
    conditionSchema: {
      type: "monthly_trigger",
      domain: "子女",
      check: "moon_trigger_fertility"
    },
    effectSchema: {
      scoreDelta: 10,
      confidenceBase: 82,
      aspect: "子女"
    },
    conflictRules: [],
    overrideRules: [],
    verificationNote: "果老星宗 paraphrased",
    sourceVerification: "paraphrased",
    canScore: true,
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第8行"
  },
  {
    ruleId: "XMSY_VER_014",
    chapter: "卷五·流年岁运",
    originalText: "吉星照耀于财帛天财富临利于积蓄",
    normalizedText: "吉星照耀于财帛，天财富临，利于积蓄。",
    modernExplanation: "流年木星或金星（吉曜）照临本命财帛宫，主有进财、资金周转通畅或意外收益。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "财运",
      check: "benefic_in_domain"
    },
    effectSchema: {
      scoreDelta: 14,
      confidenceBase: 82,
      aspect: "财运"
    },
    conflictRules: [],
    overrideRules: [],
    verificationNote: "果老星宗 paraphrased",
    sourceVerification: "modern_composition",
    canScore: true,
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第12行"
  },
  {
    ruleId: "XMSY_VER_015",
    chapter: "卷五·流年岁运",
    originalText: "太岁激荡于身命冲照度限动荡不安",
    normalizedText: "太岁激荡于身命，冲照度限，动荡不安。",
    modernExplanation: "流年太岁地支与本命身宫或命宫地支形成六冲（对冲），主运势转换，奔波走动倾向强烈。",
    conditionSchema: {
      type: "annual_trigger",
      check: "tai_sui_clash_natal_body_life"
    },
    effectSchema: {
      scoreDelta: -10,
      confidenceBase: 80,
      aspect: "综合"
    },
    conflictRules: [],
    overrideRules: [],
    verificationNote: "果老星宗 paraphrased",
    sourceVerification: "modern_composition",
    canScore: true,
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第15行"
  },
  {
    ruleId: "XMSY_VER_016",
    chapter: "卷四·星缠神煞",
    originalText: "罗计袭入身宫月躔孤寡伴随心气高傲",
    normalizedText: "罗计袭入身宫月躔，孤寡伴随，心气高傲。",
    modernExplanation: "月孛或罗计等余星紧密贴合（相夹或同宫）于身宫（太阴），内心常感孤寂不群，执念较深。",
    conditionSchema: {
      type: "aspect_pattern",
      pattern: "sandwich",
      target: "身宫",
      stars: ["罗睺", "计都"]
    },
    effectSchema: {
      scoreDelta: -12,
      confidenceBase: 82,
      aspect: "健康"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "paraphrased",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷四第8行"
  },
  {
    ruleId: "XMSY_VER_017",
    chapter: "卷四·神煞要诀",
    originalText: "逆行火星侵犯命舍羊刃当魁极易冲突",
    normalizedText: "逆行火星侵犯命舍，羊刃当魁，极易冲突。",
    modernExplanation: "火星处于逆行状态且正好坐落于命宫地支中，呈现刚烈急躁气场，需防意外或人际摩擦。",
    conditionSchema: {
      type: "star_state",
      star: "火星",
      isRetrograde: true,
      inPalace: "命宫"
    },
    effectSchema: {
      scoreDelta: -15,
      confidenceBase: 84,
      aspect: "健康"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "paraphrased",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷四第15行"
  },
  {
    ruleId: "XMSY_VER_018",
    chapter: "卷五·天印掌度",
    originalText: "水德清亮守福德官禄命度有天印印信",
    normalizedText: "水德清亮守福德、官禄，命度有天印印信。",
    modernExplanation: "水星（辰星）落入福德宫或官禄宫，或者命度主星为水星，主文笔优异，合同契约管理有道。",
    conditionSchema: {
      type: "house_domain",
      domain: "福德|官禄",
      star: "水星",
      check: "star_in_domain"
    },
    effectSchema: {
      scoreDelta: 12,
      confidenceBase: 80,
      aspect: "学业"
    },
    conflictRules: [],
    overrideRules: [],
    verificationNote: "果老星宗 paraphrased",
    sourceVerification: "paraphrased",
    canScore: true,
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第10行"
  },
  {
    ruleId: "XMSY_VER_019",
    chapter: "卷五·天印掌度",
    originalText: "木德高悬于命官官印当朝主贵",
    normalizedText: "木德高悬于命官，官印当朝，主贵。",
    modernExplanation: "木星高亮入命宫或官禄宫，木德吉曜照护，掌管组织中枢权柄，一生清贵。",
    conditionSchema: {
      type: "house_domain",
      domain: "命宫|官禄",
      star: "木星",
      check: "star_in_domain"
    },
    effectSchema: {
      scoreDelta: 16,
      confidenceBase: 84,
      aspect: "事业"
    },
    conflictRules: [],
    overrideRules: [],
    verificationNote: "果老星宗 paraphrased",
    sourceVerification: "paraphrased",
    canScore: true,
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第11行"
  },
  {
    ruleId: "XMSY_VER_020",
    chapter: "卷五·宫域吉凶",
    originalText: "兄弟主落于陷绝之舍刑克手足纷争",
    normalizedText: "兄弟主落于陷绝之舍，刑克手足纷争。",
    modernExplanation: "兄弟宫主星被重创或冲克克泄，主手足缘分浅薄，或合作关系易发生分裂摩擦。",
    conditionSchema: {
      type: "house_domain",
      domain: "兄弟",
      check: "ruler_clashed"
    },
    effectSchema: {
      scoreDelta: -10,
      confidenceBase: 78,
      aspect: "兄弟"
    },
    conflictRules: [],
    overrideRules: [],
    verificationNote: "果老星宗 paraphrased",
    sourceVerification: "paraphrased",
    canScore: true,
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第18行"
  },
  {
    ruleId: "XMSY_VER_021",
    chapter: "卷五·宫域吉凶",
    originalText: "田宅主守田宅祖业丰隆基业稳固",
    normalizedText: "田宅主守田宅，祖业丰隆，基业稳固。",
    modernExplanation: "田宅宫主星回到田宅宫本位守护，利于置办资产、安居乐业，基业常青。",
    conditionSchema: {
      type: "house_domain",
      domain: "田宅",
      check: "ruler_in_domain"
    },
    effectSchema: {
      scoreDelta: 15,
      confidenceBase: 85,
      aspect: "田宅"
    },
    conflictRules: [],
    overrideRules: [],
    verificationNote: "果老星宗 paraphrased",
    sourceVerification: "paraphrased",
    canScore: true,
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第22行"
  },
  {
    ruleId: "XMSY_VER_022",
    chapter: "卷五·宫域吉凶",
    originalText: "疾厄主入本舍得吉拱一生少病强健",
    normalizedText: "疾厄主入本舍得吉拱，一生少病强健。",
    modernExplanation: "疾厄宫主入本舍且得吉星供扶照耀，主元气充盈，大难化小灾，体格康健。",
    conditionSchema: {
      type: "house_domain",
      domain: "疾厄",
      check: "ruler_in_domain"
    },
    effectSchema: {
      scoreDelta: 12,
      confidenceBase: 80,
      aspect: "健康"
    },
    conflictRules: [],
    overrideRules: [],
    verificationNote: "果老星宗 paraphrased",
    sourceVerification: "paraphrased",
    canScore: true,
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第25行"
  },
  {
    ruleId: "XMSY_VER_023",
    chapter: "卷五·命理统宗",
    originalText: "夫妻官禄主同宫因妻得贵",
    normalizedText: "夫妻官禄主同宫，因妻得贵。",
    modernExplanation: "夫妻宫主与官禄宫主相会，主因婚得福，配偶有助力。",
    conditionSchema: {
      type: "aspect_pattern",
      pattern: "conjunction",
      stars: ["夫妻宫主", "官禄宫主"]
    },
    effectSchema: {
      scoreDelta: 18,
      confidenceBase: 85,
      aspect: "夫妻"
    },
    conflictRules: [],
    overrideRules: [],
    verificationNote: "果老星宗 paraphrased",
    sourceVerification: "paraphrased",
    canScore: true,
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第8行"
  },
  {
    ruleId: "XMSY_VER_024",
    chapter: "卷一·星盘总论",
    originalText: "日月拱照丑宫命宫清气汇聚多福",
    normalizedText: "日月拱照丑宫，命宫清气汇聚多福。",
    modernExplanation: "命宫在丑，太阳居巳（财帛），太阴居酉（官禄），形成三合拱照（三方对照），日月清辉合照命宫，为大吉大贵格局。",
    conditionSchema: {
      type: "aspect_pattern",
      pattern: "trine",
      stars: ["太阳", "太阴", "命宫"]
    },
    effectSchema: {
      scoreDelta: 22,
      confidenceBase: 90,
      aspect: "综合"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "paraphrased",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷一第24行"
  },
  {
    ruleId: "XMSY_VER_025",
    chapter: "卷四·行限穷通",
    originalText: "限逢休囚多生坎坷",
    normalizedText: "限逢休囚，多生坎坷。",
    modernExplanation: "大限行入休囚失位之地，限期内多阻滞坎坷。",
    conditionSchema: {
      type: "annual_trigger",
      check: "limit_in_weak_state"
    },
    effectSchema: {
      scoreDelta: -10,
      confidenceBase: 78,
      aspect: "综合"
    },
    conflictRules: [],
    overrideRules: [],
    verificationNote: "果老星宗 paraphrased",
    sourceVerification: "paraphrased",
    canScore: true,
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第20行"
  },
  {
    ruleId: "XMSY_VER_026",
    chapter: "卷四·行限穷通",
    originalText: "限逢生扶枯木逢春",
    normalizedText: "限逢生扶，枯木逢春。",
    modernExplanation: "行限遇本命吉曜生扶，绝处逢生，枯木发新芽。",
    conditionSchema: {
      type: "annual_trigger",
      check: "limit_in_strong_state"
    },
    effectSchema: {
      scoreDelta: 12,
      confidenceBase: 80,
      aspect: "综合"
    },
    conflictRules: [],
    overrideRules: [],
    verificationNote: "果老星宗 paraphrased",
    sourceVerification: "paraphrased",
    canScore: true,
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第22行"
  },
  {
    ruleId: "XMSY_VER_027",
    chapter: "卷三·相生相激",
    originalText: "水火同宫相激多动",
    normalizedText: "水火同宫，相激多动。",
    modernExplanation: "水火曜同居一宫，冷热交激，性子虽急但爆发力强。",
    conditionSchema: {
      type: "aspect_pattern",
      pattern: "conjunction_or_clash",
      stars: ["水星", "火星"]
    },
    effectSchema: {
      scoreDelta: -5,
      confidenceBase: 75,
      aspect: "健康"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "paraphrased",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷三第25行"
  },
  {
    ruleId: "XMSY_VER_028",
    chapter: "卷三·相生相激",
    originalText: "火金相击销熔带疾",
    normalizedText: "火金相击，销熔带疾。",
    modernExplanation: "火金二星对冲相克，防带疾伤，需防范骨伤。",
    conditionSchema: {
      type: "aspect_pattern",
      pattern: "clash",
      stars: ["金星", "火星"]
    },
    effectSchema: {
      scoreDelta: -10,
      confidenceBase: 76,
      aspect: "健康"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "paraphrased",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷三第27行"
  },
  {
    ruleId: "XMSY_VER_029",
    chapter: "卷五·流年岁运",
    originalText: "岁临男女胎气生发",
    normalizedText: "岁临男女，胎气生发。",
    modernExplanation: "流年太岁临男女宫，引动子女星，主喜孕多嗣。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "子女",
      check: "tai_sui_in_domain"
    },
    effectSchema: {
      scoreDelta: 12,
      confidenceBase: 82,
      aspect: "子女"
    },
    conflictRules: [],
    overrideRules: [],
    verificationNote: "果老星宗 paraphrased",
    sourceVerification: "paraphrased",
    canScore: true,
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第25行"
  },
  {
    ruleId: "XMSY_VER_030",
    chapter: "卷四·观星要诀",
    originalText: "太阴行步值交界守岐不定摇摆两歧",
    normalizedText: "太阴行步值交界，守岐不定摇摆两歧。",
    modernExplanation: "身宫太阴（月躔）处于宫位边界（1度以内）或宿度边界，主运势和性格底色带有双重敏感和摇摆不定倾向。",
    conditionSchema: {
      type: "precision_guard",
      checks: ["moonNearBoundary"]
    },
    effectSchema: {
      scoreDelta: 0,
      confidenceBase: 90,
      aspect: "综合",
      confidencePenalty: 0.15
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "paraphrased",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷四第5行"
  },
  {
    ruleId: "XMSY_VER_031",
    chapter: "卷五·宫域吉凶",
    originalText: "金星居夫妻琴瑟和谐",
    normalizedText: "金星居夫妻，琴瑟和谐。",
    modernExplanation: "金曜守护夫妻宫，伴侣贤美，家庭和顺相敬。",
    conditionSchema: {
      type: "house_domain",
      domain: "夫妻",
      check: "star_in_domain",
      star: "金星"
    },
    effectSchema: {
      scoreDelta: 12,
      confidenceBase: 82,
      aspect: "夫妻"
    },
    conflictRules: [],
    overrideRules: [],
    verificationNote: "果老星宗 paraphrased",
    sourceVerification: "paraphrased",
    canScore: true,
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第12行"
  },
  {
    ruleId: "XMSY_VER_032",
    chapter: "卷五·宫域吉凶",
    originalText: "太阴守福德安享清福",
    normalizedText: "太阴守福德，安享清福。",
    modernExplanation: "太阴落入福德宫，内心安宁平和，安享清福。",
    conditionSchema: {
      type: "house_domain",
      domain: "福德",
      check: "star_in_domain",
      star: "太阴"
    },
    effectSchema: {
      scoreDelta: 10,
      confidenceBase: 80,
      aspect: "福德"
    },
    conflictRules: [],
    overrideRules: [],
    verificationNote: "果老星宗 paraphrased",
    sourceVerification: "paraphrased",
    canScore: true,
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第15行"
  },
  {
    ruleId: "XMSY_VER_033",
    chapter: "卷五·疾厄避守",
    originalText: "荧惑守疾厄多招燥烈",
    normalizedText: "荧惑守疾厄，多招燥烈之疾。",
    modernExplanation: "火星值疾厄宫，火热干燥，防发炎或燥烈急疾。",
    conditionSchema: {
      type: "house_domain",
      domain: "疾厄",
      check: "star_in_domain",
      star: "火星"
    },
    effectSchema: {
      scoreDelta: -12,
      confidenceBase: 78,
      aspect: "健康"
    },
    conflictRules: [],
    overrideRules: [],
    verificationNote: "果老星宗 paraphrased",
    sourceVerification: "paraphrased",
    canScore: true,
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第20行"
  },
  {
    ruleId: "XMSY_VER_034",
    chapter: "卷三·掩蚀秘指",
    originalText: "罗计夹命身心不安",
    normalizedText: "罗计夹命，身心不安。",
    modernExplanation: "罗睺计都恶煞夹命宫，身心不宁，注意口舌纷争。",
    conditionSchema: {
      type: "aspect_pattern",
      pattern: "sandwich",
      target: "命宫",
      stars: ["罗睺", "计都"]
    },
    effectSchema: {
      scoreDelta: -15,
      confidenceBase: 82,
      aspect: "综合"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "paraphrased",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷三第8行"
  },
  {
    ruleId: "XMSY_VER_035",
    chapter: "卷三·相生相激",
    originalText: "阴火同宫急躁不宁",
    normalizedText: "阴火同宫，急躁不宁。",
    modernExplanation: "太阴与火星合躔，水火冲激，易心浮气躁。",
    conditionSchema: {
      type: "aspect_pattern",
      pattern: "conjunction",
      stars: ["太阴", "火星"]
    },
    effectSchema: {
      scoreDelta: -8,
      confidenceBase: 76,
      aspect: "健康"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "paraphrased",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷三第19行"
  },
  {
    ruleId: "XMSY_VER_036",
    chapter: "卷五·宫域吉凶",
    originalText: "木星守子女后代昌盛",
    normalizedText: "木星守子女，后代昌盛。",
    modernExplanation: "木星第一吉星临男女宫，子嗣缘深，多才俊贤德。",
    conditionSchema: {
      type: "house_domain",
      domain: "子女",
      check: "star_in_domain",
      star: "木星"
    },
    effectSchema: {
      scoreDelta: 15,
      confidenceBase: 85,
      aspect: "子女"
    },
    conflictRules: [],
    overrideRules: [],
    verificationNote: "果老星宗 paraphrased",
    sourceVerification: "paraphrased",
    canScore: true,
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第18行"
  },
  {
    ruleId: "XMSY_VER_037",
    chapter: "卷四·观星要诀",
    originalText: "身命同宫独立自主",
    normalizedText: "身命同宫，独立自主。",
    modernExplanation: "身命在一宫，为人多主张，凡事好自做决断。",
    conditionSchema: {
      type: "aspect_pattern",
      pattern: "conjunction",
      stars: ["命宫", "身宫"]
    },
    effectSchema: {
      scoreDelta: 10,
      confidenceBase: 90,
      aspect: "综合"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "modern_composition",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷四第8行"
  },
  {
    ruleId: "XMSY_VER_038",
    chapter: "卷五·流年岁运",
    originalText: "岁冲身命出外变动",
    normalizedText: "岁冲身命，出外变动。",
    modernExplanation: "流岁冲照命宫或身宫，主走动频繁，有职务异动。",
    conditionSchema: {
      type: "annual_trigger",
      check: "tai_sui_clash_natal_body_life"
    },
    effectSchema: {
      scoreDelta: -6,
      confidenceBase: 80,
      aspect: "综合"
    },
    conflictRules: [],
    overrideRules: [],
    verificationNote: "果老星宗 paraphrased",
    sourceVerification: "modern_composition",
    canScore: true,
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第30行"
  },
  {
    ruleId: "XMSY_VER_039",
    chapter: "卷五·流年岁运",
    originalText: "岁叠命宫守静保安",
    normalizedText: "岁叠命宫，守静保安。",
    modernExplanation: "太岁值命宫，本命年能量交叠，行事持重宜守静。",
    conditionSchema: {
      type: "annual_trigger",
      check: "tai_sui_on_life_palace"
    },
    effectSchema: {
      scoreDelta: -4,
      confidenceBase: 78,
      aspect: "综合"
    },
    conflictRules: [],
    overrideRules: [],
    verificationNote: "果老星宗 paraphrased",
    sourceVerification: "modern_composition",
    canScore: true,
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第31行"
  },
  {
    ruleId: "XMSY_VER_040",
    chapter: "卷五·宫域吉凶",
    originalText: "土星守财帛财源来迟",
    normalizedText: "土星守财帛，财源来迟。",
    modernExplanation: "土星居财帛，来财虽慢，但中晚年蓄水聚财稳固。",
    conditionSchema: {
      type: "house_domain",
      domain: "财帛",
      check: "star_in_domain",
      star: "土星"
    },
    effectSchema: {
      scoreDelta: 8,
      confidenceBase: 82,
      aspect: "财运"
    },
    conflictRules: [],
    overrideRules: [],
    verificationNote: "果老星宗 paraphrased",
    sourceVerification: "paraphrased",
    canScore: true,
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第22行"
  },
  {
    ruleId: "XMSY_VER_041",
    chapter: "卷五·宫域吉凶",
    originalText: "太白入财帛本垣守位资财大聚",
    normalizedText: "太白入财帛本垣守位，资财大聚。",
    modernExplanation: "金星入财帛宫本垣守护，主财运亨通，资产丰厚。",
    conditionSchema: {
      type: "house_domain",
      domain: "财帛",
      check: "star_in_domain",
      star: "金星"
    },
    effectSchema: {
      scoreDelta: 15,
      confidenceBase: 85,
      aspect: "财运"
    },
    conflictRules: [],
    overrideRules: [],
    verificationNote: "果老星宗 paraphrased",
    sourceVerification: "paraphrased",
    canScore: true,
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第23行"
  },
  {
    ruleId: "XMSY_VER_042",
    chapter: "卷五·宫域吉凶",
    originalText: "岁星守福德百福并臻安享遐龄",
    normalizedText: "岁星守福德，百福并臻，安享遐龄。",
    modernExplanation: "木星入福德宫守护，主一生福泽深厚，福寿双全。",
    conditionSchema: {
      type: "house_domain",
      domain: "福德",
      check: "star_in_domain",
      star: "木星"
    },
    effectSchema: {
      scoreDelta: 18,
      confidenceBase: 88,
      aspect: "福德"
    },
    conflictRules: [],
    overrideRules: [],
    verificationNote: "果老星宗 paraphrased",
    sourceVerification: "paraphrased",
    canScore: true,
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第24行"
  },
  {
    ruleId: "XMSY_VER_043",
    chapter: "卷五·宫域吉凶",
    originalText: "夜生太阴居夫妻光辉照耀主妻贤",
    normalizedText: "夜生太阴居夫妻，光辉照耀，主妻贤。",
    modernExplanation: "夜间出生且太阴落入夫妻宫，主得贤美配偶，婚姻多吉。",
    conditionSchema: {
      type: "star_state",
      star: "太阴",
      isDaytime: false,
      minBrightness: "明",
      inPalace: "夫妻"
    },
    effectSchema: {
      scoreDelta: 16,
      confidenceBase: 84,
      aspect: "夫妻"
    },
    conflictRules: [],
    overrideRules: [],
    verificationNote: "果老星宗 paraphrased",
    sourceVerification: "paraphrased",
    canScore: true,
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第2行"
  },
  {
    ruleId: "XMSY_VER_044",
    chapter: "卷一·星盘总论",
    originalText: "昼生太阳守命光芒显耀一生名显",
    normalizedText: "昼生太阳守命，光芒显耀，一生名显。",
    modernExplanation: "白天出生太阳守命宫，主为人光明磊落，志向远大，一生名声显赫。",
    conditionSchema: {
      type: "star_state",
      star: "太阳",
      isDaytime: true,
      minBrightness: "明",
      inPalace: "命宫"
    },
    effectSchema: {
      scoreDelta: 22,
      confidenceBase: 90,
      aspect: "综合"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "paraphrased",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷一第2行"
  },
  {
    ruleId: "XMSY_VER_045",
    chapter: "卷五·流年岁运",
    originalText: "岁临田宅吉凶引动田宅变迁",
    normalizedText: "岁临田宅，吉凶引动，田宅变迁。",
    modernExplanation: "流年太岁重叠田宅宫，易引发搬家、变卖资产或房产变动之事。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "田宅",
      check: "tai_sui_in_domain"
    },
    effectSchema: {
      scoreDelta: 10,
      confidenceBase: 80,
      aspect: "田宅"
    },
    conflictRules: [],
    overrideRules: [],
    verificationNote: "果老星宗 paraphrased",
    sourceVerification: "paraphrased",
    canScore: true,
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第32行"
  },
  {
    ruleId: "XMSY_VER_046",
    chapter: "卷五·宫域吉凶",
    originalText: "木德临官禄昼生光照仕途迁跃",
    normalizedText: "木德临官禄，昼生光照，仕途迁跃。",
    modernExplanation: "木星入官禄宫且是昼生，主事业顺利，升迁快，在团队中声望极高。",
    conditionSchema: {
      type: "star_state",
      star: "木星",
      isDaytime: true,
      minBrightness: "明",
      inPalace: "官禄"
    },
    effectSchema: {
      scoreDelta: 20,
      confidenceBase: 88,
      aspect: "事业"
    },
    conflictRules: [],
    overrideRules: [],
    verificationNote: "果老星宗 paraphrased",
    sourceVerification: "paraphrased",
    canScore: true,
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第5行"
  },
  {
    ruleId: "XMSY_VER_047",
    chapter: "卷五·流年岁运",
    originalText: "流曜火星侵疾厄防燥烈之疾注意带伤",
    normalizedText: "流曜火星侵疾厄，防燥烈之疾，注意带伤。",
    modernExplanation: "流年岁运火星犯疾厄宫，主防意外小伤或发热、燥热等疾患。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "健康",
      check: "malefic_in_domain"
    },
    effectSchema: {
      scoreDelta: -12,
      confidenceBase: 78,
      aspect: "健康"
    },
    conflictRules: [],
    overrideRules: [],
    verificationNote: "果老星宗 paraphrased",
    sourceVerification: "paraphrased",
    canScore: true,
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第2行"
  },
  {
    ruleId: "XMSY_VER_048",
    chapter: "卷五·流年岁运",
    originalText: "岁临财帛吉曜引动财源进益",
    normalizedText: "岁临财帛，吉曜引动，财源进益。",
    modernExplanation: "流年太岁临财帛宫，引动宫内明吉星曜，主财运上升，资金周转顺畅。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "财运",
      check: "tai_sui_in_domain"
    },
    effectSchema: {
      scoreDelta: 14,
      confidenceBase: 82,
      aspect: "财运"
    },
    conflictRules: [],
    overrideRules: [],
    verificationNote: "果老星宗 paraphrased",
    sourceVerification: "paraphrased",
    canScore: true,
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第5行"
  },
  {
    ruleId: "XMSY_VER_049",
    chapter: "卷五·宫域吉凶",
    originalText: "辰星守命主聪明多智好学成文",
    normalizedText: "辰星守命，主聪明多智，好学成文。",
    modernExplanation: "水星守命宫，主人智商过人，反应敏捷，在学习和文书创作上天赋极高。",
    conditionSchema: {
      type: "house_domain",
      domain: "命宫",
      check: "star_in_domain",
      star: "水星"
    },
    effectSchema: {
      scoreDelta: 15,
      confidenceBase: 85,
      aspect: "综合"
    },
    conflictRules: [],
    overrideRules: [],
    verificationNote: "果老星宗 paraphrased",
    sourceVerification: "paraphrased",
    canScore: true,
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第12行"
  },
  {
    ruleId: "XMSY_VER_050",
    chapter: "卷五·宫域吉凶",
    originalText: "夜生太白守命容貌俊雅多才华",
    normalizedText: "夜生太白守命，容貌俊雅，多才华。",
    modernExplanation: "夜间出生且金星守命宫，主人气度俊雅温和，多才多艺，受人欢迎。",
    conditionSchema: {
      type: "star_state",
      star: "金星",
      isDaytime: false,
      minBrightness: "明",
      inPalace: "命宫"
    },
    effectSchema: {
      scoreDelta: 12,
      confidenceBase: 82,
      aspect: "综合"
    },
    conflictRules: [],
    overrideRules: [],
    verificationNote: "果老星宗 paraphrased",
    sourceVerification: "paraphrased",
    canScore: true,
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第15行"
  },
  {
    ruleId: "XMSY_VER_051",
    chapter: "卷五·流年岁运",
    originalText: "岁临夫妻吉凶引动红鸾或刑克",
    normalizedText: "岁临夫妻，吉凶引动，红鸾或刑克。",
    modernExplanation: "流年太岁重叠夫妻宫，引动亲密关系变化，吉则喜结连理，凶则感情争端。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "夫妻",
      check: "tai_sui_in_domain"
    },
    effectSchema: {
      scoreDelta: 8,
      confidenceBase: 80,
      aspect: "夫妻"
    },
    conflictRules: [],
    overrideRules: [],
    verificationNote: "果老星宗 paraphrased",
    sourceVerification: "paraphrased",
    canScore: true,
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第8行"
  },
  {
    ruleId: "XMSY_VER_052",
    chapter: "卷五·流年岁运",
    originalText: "流火值男女防损孕阻碍或子带疾",
    normalizedText: "流火值男女，防损孕阻碍，或子带疾。",
    modernExplanation: "流年火星侵犯子女宫（男女宫），备孕期需防胎元波动，平时需注意防范小伤。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "子女",
      check: "malefic_in_domain"
    },
    effectSchema: {
      scoreDelta: -12,
      confidenceBase: 78,
      aspect: "子女"
    },
    conflictRules: [],
    overrideRules: [],
    verificationNote: "果老星宗 paraphrased",
    sourceVerification: "paraphrased",
    canScore: true,
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第10行"
  },
  {
    ruleId: "XMSY_VER_053",
    chapter: "卷五·大限岁运",
    originalText: "流曜冲克限度营谋不顺宜守",
    normalizedText: "流曜冲克限度，营谋不顺，宜守。",
    modernExplanation: "流年火星、土星、月孛等恶曜与当前行大限之宿度主星或宫主星发生对冲或合相，多遇意外挫折，宜持重防疾。",
    conditionSchema: {
      type: "annual_trigger",
      check: "transit_clash_limit_ruler"
    },
    effectSchema: {
      scoreDelta: -20,
      confidenceBase: 85,
      aspect: "综合"
    },
    conflictRules: [],
    overrideRules: [],
    verificationNote: "果老星宗 paraphrased",
    sourceVerification: "paraphrased",
    canScore: true,
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第15行"
  },
  {
    ruleId: "XMSY_VER_054",
    chapter: "卷五·大限岁运",
    originalText: "吉星照临限宿万物生发呈祥",
    normalizedText: "吉星照临限宿，万物生发呈祥。",
    modernExplanation: "流年太阳、木星、金星等吉曜对当前大限限度主星产生合相或三合吉照，行运有源，谋事多成。",
    conditionSchema: {
      type: "annual_trigger",
      check: "transit_trine_limit_ruler"
    },
    effectSchema: {
      scoreDelta: 18,
      confidenceBase: 85,
      aspect: "综合"
    },
    conflictRules: [],
    overrideRules: [],
    verificationNote: "果老星宗 paraphrased",
    sourceVerification: "paraphrased",
    canScore: true,
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第16行"
  },
  {
    ruleId: "XMSY_VER_055",
    chapter: "卷五·流曜交感",
    originalText: "流年火土克本命主曜犯难招灾",
    normalizedText: "流年火土克本命主曜，犯难招灾。",
    modernExplanation: "流年火星、土星、月孛等运行至与本命命度主星精确冲克交角，需防突发意外、口舌争端或健康波动。",
    conditionSchema: {
      type: "annual_trigger",
      check: "transit_clash_natal_star",
      star: "mingDuRuler"
    },
    effectSchema: {
      scoreDelta: -18,
      confidenceBase: 82,
      aspect: "健康"
    },
    conflictRules: [],
    overrideRules: [],
    verificationNote: "果老星宗 paraphrased",
    sourceVerification: "paraphrased",
    canScore: true,
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第1行"
  },
  {
    ruleId: "XMSY_VER_056",
    chapter: "卷五·流曜交感",
    originalText: "流年吉曜照本命主星喜事盈门",
    normalizedText: "流年吉曜照本命主星，喜事盈门。",
    modernExplanation: "流年木星、太阳等吉星运行至与本命命度主星呈精确合相或三合吉照，运势亨通，多有吉庆喜事。",
    conditionSchema: {
      type: "annual_trigger",
      check: "transit_trine_natal_star",
      star: "mingDuRuler"
    },
    effectSchema: {
      scoreDelta: 15,
      confidenceBase: 82,
      aspect: "综合"
    },
    conflictRules: [],
    overrideRules: [],
    verificationNote: "果老星宗 paraphrased",
    sourceVerification: "paraphrased",
    canScore: true,
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第2行"
  },
  {
    ruleId: "XMSY_VER_057",
    chapter: "卷五·流年岁运",
    originalText: "太岁临兄弟手足情深",
    normalizedText: "太岁临兄弟，手足情深。",
    modernExplanation: "流年太岁飞临兄弟宫，引动兄弟同侪交往与生助。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "兄弟",
      check: "tai_sui_in_domain"
    },
    effectSchema: {
      scoreDelta: 8,
      confidenceBase: 80,
      aspect: "兄弟"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "modern_composition",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第5行"
  },
  {
    ruleId: "XMSY_VER_058",
    chapter: "卷五·流年岁运",
    originalText: "岁临父母家庭尊长多庇护",
    normalizedText: "岁临父母，家庭尊长多庇护。",
    modernExplanation: "流年太岁临父母宫（相貌宫），主长辈关照，尊长运佳。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "父母",
      check: "tai_sui_in_domain"
    },
    effectSchema: {
      scoreDelta: 8,
      confidenceBase: 80,
      aspect: "父母"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "modern_composition",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第7行"
  },
  {
    ruleId: "XMSY_VER_059",
    chapter: "卷五·流年岁运",
    originalText: "岁临迁移远行高飞变动频繁",
    normalizedText: "岁临迁移，远行高飞，变动频繁。",
    modernExplanation: "流年太岁临迁移宫，主走动变动、奔波出行、开拓异地。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "迁移",
      check: "tai_sui_in_domain"
    },
    effectSchema: {
      scoreDelta: 10,
      confidenceBase: 82,
      aspect: "迁移"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "modern_composition",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第9行"
  },
  {
    ruleId: "XMSY_VER_060",
    chapter: "卷五·流年岁运",
    originalText: "岁临疾厄防燥烈之疾注意带伤",
    normalizedText: "岁临疾厄，防燥烈之疾，注意带伤。",
    modernExplanation: "流年太岁临疾厄宫，引动健康敏感点，注意旧疾或小伤。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "健康",
      check: "tai_sui_in_domain"
    },
    effectSchema: {
      scoreDelta: -8,
      confidenceBase: 78,
      aspect: "健康"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "modern_composition",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第11行"
  },
  {
    ruleId: "XMSY_VER_061",
    chapter: "卷四·命法篇·夫妻男女",
    originalText: "吉星照临夫妻琴瑟和鸣家室祥和",
    normalizedText: "吉星照临夫妻宫，琴瑟和鸣，家室祥和。",
    modernExplanation: "流年吉曜（太阳、太阴、木星、金星）照临本命夫妻宫，主感情甜蜜、家庭安宁，未婚者利于缔结婚姻。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "夫妻",
      check: "benefic_in_domain"
    },
    effectSchema: {
      scoreDelta: 12,
      confidenceBase: 82,
      aspect: "夫妻"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "paraphrased",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷四第2行"
  },
  {
    ruleId: "XMSY_VER_062",
    chapter: "卷四·命法篇·夫妻男女",
    originalText: "凶曜犯夫妻口舌争竞多生间阂",
    normalizedText: "流曜凶星犯夫妻宫，口舌争竞，多生间阂。",
    modernExplanation: "流曜凶星（火、土、罗、计、孛）入本命夫妻宫或对冲该宫，主感情生嫌、争执矛盾，凡事宜宽容忍让。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "夫妻",
      check: "malefic_in_domain"
    },
    effectSchema: {
      scoreDelta: -10,
      confidenceBase: 80,
      aspect: "夫妻"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "paraphrased",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷四第3行"
  },
  {
    ruleId: "XMSY_VER_063",
    chapter: "卷五·流年岁运",
    originalText: "流曜冲克夫妻主曜感情动荡多有变迁",
    normalizedText: "流曜凶星冲克本命夫妻宫主星，感情动荡，多有变迁。",
    modernExplanation: "流年凶星（火、土、罗、计、孛）与本命夫妻宫主星相冲或相合，防情感波折与突发隔阂。",
    conditionSchema: {
      type: "annual_trigger",
      star: "夫妻宫主",
      check: "transit_clash_natal_star"
    },
    effectSchema: {
      scoreDelta: -12,
      confidenceBase: 84,
      aspect: "夫妻"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "paraphrased",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第3行"
  },
  {
    ruleId: "XMSY_VER_064",
    chapter: "卷四·命法篇·夫妻男女",
    originalText: "夫妻主曜归本宫婚姻百年偕老",
    normalizedText: "夫妻宫主星回到本宫守护，婚姻百年偕老。",
    modernExplanation: "本命夫妻宫主星居于本宫内，代表配偶得位，婚姻基业稳固，能够携手到老。",
    conditionSchema: {
      type: "house_domain",
      domain: "夫妻",
      check: "ruler_in_domain"
    },
    effectSchema: {
      scoreDelta: 15,
      confidenceBase: 88,
      aspect: "夫妻"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "paraphrased",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷四第5行"
  },
  {
    ruleId: "XMSY_VER_065",
    chapter: "卷四·命法篇·夫妻男女",
    originalText: "金星临夫妻之位娶妻贤淑招婿俊雅",
    normalizedText: "金星临夫妻之位，娶妻贤淑，招婿俊雅。",
    modernExplanation: "本命金星居于夫妻宫，主配偶相貌俊美、通情达理，夫妻间多有温情雅趣。",
    conditionSchema: {
      type: "house_domain",
      domain: "夫妻",
      star: "金星",
      check: "star_in_domain"
    },
    effectSchema: {
      scoreDelta: 12,
      confidenceBase: 85,
      aspect: "夫妻"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "paraphrased",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷四第6行"
  },
  {
    ruleId: "XMSY_VER_066",
    chapter: "卷五·流年岁运",
    originalText: "流曜吉星照临夫妻主家庭和睦感情升温",
    normalizedText: "流曜吉星照临本命夫妻宫主星，家庭和睦，感情升温。",
    modernExplanation: "流年吉曜与夫妻宫主星呈合相或三合吉照，主夫妻体贴恩爱，未婚者易有喜庆婚嫁之事。",
    conditionSchema: {
      type: "annual_trigger",
      star: "夫妻宫主",
      check: "transit_trine_natal_star"
    },
    effectSchema: {
      scoreDelta: 10,
      confidenceBase: 80,
      aspect: "夫妻"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "paraphrased",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第5行"
  },
  {
    ruleId: "XMSY_VER_067",
    chapter: "卷四·命法篇·夫妻男女",
    originalText: "男女主入本宫子息贤肖聪明富贵",
    normalizedText: "子女宫（男女）主星入本宫，子息贤肖，聪明富贵。",
    modernExplanation: "子女宫主星坐于子女宫本位，主子女得位，性格贤惠孝顺，来日多有出息与成就。",
    conditionSchema: {
      type: "house_domain",
      domain: "男女",
      check: "ruler_in_domain"
    },
    effectSchema: {
      scoreDelta: 15,
      confidenceBase: 86,
      aspect: "子女"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "paraphrased",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷四第8行"
  },
  {
    ruleId: "XMSY_VER_068",
    chapter: "卷四·命法篇·夫妻男女",
    originalText: "吉星照临男女求子得子孕育有喜",
    normalizedText: "流曜吉星照临子女宫，求子得子，孕育有喜。",
    modernExplanation: "流年吉曜（太阳、太阴、木星、金星）照临本命子女宫，引动生育良机，主孕产顺利，利于添丁。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "男女",
      check: "benefic_in_domain"
    },
    effectSchema: {
      scoreDelta: 12,
      confidenceBase: 84,
      aspect: "子女"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "modern_composition",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷四第9行"
  },
  {
    ruleId: "XMSY_VER_069",
    chapter: "卷四·命法篇·夫妻男女",
    originalText: "凶星犯男女防孕产之忧或子息难养",
    normalizedText: "流曜凶星犯子女宫，防孕产之忧，或子息难养。",
    modernExplanation: "流曜凶星入本命子女宫或对冲该宫，主生育多阻或子女有小疾，孕期需多加呵护与防范。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "男女",
      check: "malefic_in_domain"
    },
    effectSchema: {
      scoreDelta: -10,
      confidenceBase: 82,
      aspect: "子女"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "modern_composition",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷四第11行"
  },
  {
    ruleId: "XMSY_VER_070",
    chapter: "卷五·流年岁运",
    originalText: "吉曜照临男女主子孙繁茂门庭生辉",
    normalizedText: "流曜吉星照临本命子女宫主星，子孙繁茂，门庭生辉。",
    modernExplanation: "流年吉曜与子女宫主星呈吉照相位，主子嗣身体安泰，学业或事业有喜，家庭添福。",
    conditionSchema: {
      type: "annual_trigger",
      star: "男女宫主",
      check: "transit_trine_natal_star"
    },
    effectSchema: {
      scoreDelta: 10,
      confidenceBase: 80,
      aspect: "子女"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "modern_composition",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第7行"
  },
  {
    ruleId: "XMSY_VER_071",
    chapter: "卷四·命法篇·夫妻男女",
    originalText: "木星居男女位多子多孙根基繁茂",
    normalizedText: "木星居子女（男女）位，多子多孙，根基繁茂。",
    modernExplanation: "本命木星入子女宫，木主生发、繁茂，主子嗣昌盛，后代人丁兴旺，多得孝顺之子女。",
    conditionSchema: {
      type: "house_domain",
      domain: "男女",
      star: "木星",
      check: "star_in_domain"
    },
    effectSchema: {
      scoreDelta: 15,
      confidenceBase: 85,
      aspect: "子女"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "paraphrased",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷四第13行"
  },
  {
    ruleId: "XMSY_VER_072",
    chapter: "卷四·命法篇·夫妻男女",
    originalText: "男女宫主受克子息缘薄防生刑伤",
    normalizedText: "子女宫（男女）宫主星落宫受凶星对冲克泄，子息缘薄，防生刑伤。",
    modernExplanation: "子女宫主星落宫受到火土罗计等凶星相冲或刑克，主生育过程略有波折，或子女幼时体弱多娇。",
    conditionSchema: {
      type: "house_domain",
      domain: "男女",
      check: "ruler_clashed"
    },
    effectSchema: {
      scoreDelta: -8,
      confidenceBase: 82,
      aspect: "子女"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "paraphrased",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷四第15行"
  },
  {
    ruleId: "XMSY_VER_073",
    chapter: "卷五·财帛专论",
    originalText: "财帛主星居本位巨万之赀定可必",
    normalizedText: "财帛宫主星居本位，巨万之赀，定可必得。",
    modernExplanation: "本命财帛宫主星落入财帛宫守本位，主求财有库，财源广进，一生衣食丰足、富贵双全。",
    conditionSchema: {
      type: "house_domain",
      domain: "财帛",
      check: "ruler_in_domain"
    },
    effectSchema: {
      scoreDelta: 20,
      confidenceBase: 90,
      aspect: "财运"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "paraphrased",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第1行"
  },
  {
    ruleId: "XMSY_VER_074",
    chapter: "卷五·财帛专论",
    originalText: "禄勋照临财帛大获赀产富贵盈门",
    normalizedText: "禄勋（天禄）照临财帛宫，大获赀产，富贵盈门。",
    modernExplanation: "本命天禄（禄勋）入财帛宫，主财星得位，利于积累家产，商业贸易或求财多有丰厚回报。",
    conditionSchema: {
      type: "house_domain",
      domain: "财帛",
      star: "天禄",
      check: "star_in_domain"
    },
    effectSchema: {
      scoreDelta: 18,
      confidenceBase: 88,
      aspect: "财运"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "paraphrased",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第2行"
  },
  {
    ruleId: "XMSY_VER_075",
    chapter: "卷五·流年岁运",
    originalText: "流曜凶星冲财主钱财易耗防有破散",
    normalizedText: "流曜凶星冲克本命财帛宫主星，钱财易耗，防有破散。",
    modernExplanation: "流年凶星与财帛宫主星相冲或相合，主求财遇阻，投资理财宜稳健防御，防止意外破耗。",
    conditionSchema: {
      type: "annual_trigger",
      star: "财帛宫主",
      check: "transit_clash_natal_star"
    },
    effectSchema: {
      scoreDelta: -12,
      confidenceBase: 84,
      aspect: "财运"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "paraphrased",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第8行"
  },
  {
    ruleId: "XMSY_VER_076",
    chapter: "卷五·流年岁运",
    originalText: "流曜吉星照财主财源广进求谋得意",
    normalizedText: "流曜吉星照临本命财帛宫主星，财源广进，求谋得意。",
    modernExplanation: "流年吉曜与财帛宫主星呈合相或三合吉照，引动财运，主经营求财顺畅，资产增值，多有意外收获。",
    conditionSchema: {
      type: "annual_trigger",
      star: "财帛宫主",
      check: "transit_trine_natal_star"
    },
    effectSchema: {
      scoreDelta: 12,
      confidenceBase: 82,
      aspect: "财运"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "paraphrased",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第9行"
  },
  {
    ruleId: "XMSY_VER_077",
    chapter: "卷五·财帛专论",
    originalText: "财帛主星受克泄求财多阻谋划成空",
    normalizedText: "财帛宫主星落宫受凶星对冲克泄，求财多阻，谋划成空。",
    modernExplanation: "财帛宫主星落于受克或对冲之地，主一生财源起伏，求财奔波，宜储蓄以备不时之需。",
    conditionSchema: {
      type: "house_domain",
      domain: "财帛",
      check: "ruler_clashed"
    },
    effectSchema: {
      scoreDelta: -10,
      confidenceBase: 85,
      aspect: "财运"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "paraphrased",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第4行"
  },
  {
    ruleId: "XMSY_VER_078",
    chapter: "卷五·财帛专论",
    originalText: "太阳光照财帛白手成家晚景荣昌",
    normalizedText: "太阳明亮照临财帛宫，白手成家，晚景荣昌。",
    modernExplanation: "本命明亮太阳居于财帛宫，主为人疏爽，多凭自身才干或名声获利，越往晚年财基越发丰盈。",
    conditionSchema: {
      type: "house_domain",
      domain: "财帛",
      star: "太阳",
      check: "star_in_domain"
    },
    effectSchema: {
      scoreDelta: 15,
      confidenceBase: 86,
      aspect: "财运"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "paraphrased",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第5行"
  },
  {
    ruleId: "XMSY_VER_079",
    chapter: "卷四·命法篇·官禄",
    originalText: "官禄主星入本宫显达朝堂禄位荣昌",
    normalizedText: "官禄宫主星入本宫守位，显达朝堂，禄位荣昌。",
    modernExplanation: "官禄宫（事业）主星坐于官禄宫，主事业基石端正，有管理组织之才，一生多得社会地位与公信力。",
    conditionSchema: {
      type: "house_domain",
      domain: "官禄",
      check: "ruler_in_domain"
    },
    effectSchema: {
      scoreDelta: 20,
      confidenceBase: 90,
      aspect: "事业"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "paraphrased",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷四第1行"
  },
  {
    ruleId: "XMSY_VER_080",
    chapter: "卷五·流年岁运",
    originalText: "岁临官禄起风云事业多见迁跃或提升",
    normalizedText: "流年太岁临官禄宫，事业多见迁跃或提升。",
    modernExplanation: "太岁临本命官禄宫，主本年工作有重要变动或提升机会，积极表现可多获成效。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "官禄",
      check: "tai_sui_in_domain"
    },
    effectSchema: {
      scoreDelta: 15,
      confidenceBase: 82,
      aspect: "事业"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "paraphrased",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第10行"
  },
  {
    ruleId: "XMSY_VER_081",
    chapter: "卷五·流年岁运",
    originalText: "吉曜照临官禄主星贵人提携谋事遂心",
    normalizedText: "流曜吉星照临本命官禄宫主星，贵人提携，谋事遂心。",
    modernExplanation: "流年吉曜与官禄宫主星相合或三合对照，主工作有助力，多得贵人照应，职场升迁机缘极大。",
    conditionSchema: {
      type: "annual_trigger",
      star: "官禄宫主",
      check: "transit_trine_natal_star"
    },
    effectSchema: {
      scoreDelta: 12,
      confidenceBase: 85,
      aspect: "事业"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "paraphrased",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第11行"
  },
  {
    ruleId: "XMSY_VER_082",
    chapter: "卷五·流年岁运",
    originalText: "凶曜克官主事业受阻百事驳杂不顺",
    normalizedText: "流曜凶星冲克本命官禄宫主星，事业受阻，百事驳杂不顺。",
    modernExplanation: "流曜凶星冲克本命官禄主，防工作中生出波折或遭遇小人口舌，行事宜低调谦和。",
    conditionSchema: {
      type: "annual_trigger",
      star: "官禄宫主",
      check: "transit_clash_natal_star"
    },
    effectSchema: {
      scoreDelta: -12,
      confidenceBase: 84,
      aspect: "事业"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "paraphrased",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第12行"
  },
  {
    ruleId: "XMSY_VER_083",
    chapter: "卷四·命法篇·官禄",
    originalText: "官主受克官运坎坷易起风波",
    normalizedText: "官禄主星落宫受凶星对冲克泄，官运坎坷，易起风波。",
    modernExplanation: "官禄宫主星在原局中落宫不佳或受冲克，主一生职业变动较多，职场需防名声受损，踏实做事为佳。",
    conditionSchema: {
      type: "house_domain",
      domain: "官禄",
      check: "ruler_clashed"
    },
    effectSchema: {
      scoreDelta: -10,
      confidenceBase: 86,
      aspect: "事业"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "paraphrased",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷四第3行"
  },
  {
    ruleId: "XMSY_VER_084",
    chapter: "卷四·命法篇·官禄",
    originalText: "木星居官禄清高显达一生声名远播",
    normalizedText: "木星居官禄宫，清高显达，一生声名远播。",
    modernExplanation: "本命木星入官禄宫，木主文采、高洁、生发，主文职得用，声名清贵，多有文化或名誉上的大成就。",
    conditionSchema: {
      type: "house_domain",
      domain: "官禄",
      star: "木星",
      check: "star_in_domain"
    },
    effectSchema: {
      scoreDelta: 18,
      confidenceBase: 88,
      aspect: "事业"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "paraphrased",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷四第4行"
  },
  {
    ruleId: "XMSY_VER_085",
    chapter: "卷五·田宅专论",
    originalText: "田宅主星守位基业稳固多置产",
    normalizedText: "田宅宫主星守本位，基业稳固，多置产。",
    modernExplanation: "田宅宫（家宅/资产）主星居于田宅宫本位，主家运基石深厚，能守祖产或通过置业积累大宗财富。",
    conditionSchema: {
      type: "house_domain",
      domain: "田宅",
      check: "ruler_in_domain"
    },
    effectSchema: {
      scoreDelta: 15,
      confidenceBase: 86,
      aspect: "田宅"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "paraphrased",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第6行"
  },
  {
    ruleId: "XMSY_VER_086",
    chapter: "卷五·流年岁运",
    originalText: "吉星照临田宅主安居乐业资产有增",
    normalizedText: "流曜吉星照临本命田宅宫，家宅安宁，资产有增。",
    modernExplanation: "流年吉曜临本命田宅宫，主家庭氛围祥和，有利买房置业，家庭建设大有提升。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "田宅",
      check: "benefic_in_domain"
    },
    effectSchema: {
      scoreDelta: 10,
      confidenceBase: 80,
      aspect: "田宅"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "modern_composition",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第13行"
  },
  {
    ruleId: "XMSY_VER_087",
    chapter: "卷五·流年岁运",
    originalText: "凶星犯田宅防家内不安或财产受损",
    normalizedText: "流曜凶星犯本命田宅宫，防家内不安，或财产受损。",
    modernExplanation: "流曜凶星入本命田宅宫或对冲，主家宅需防琐碎争吵，买房投资宜格外审慎，注意合同细节。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "田宅",
      check: "malefic_in_domain"
    },
    effectSchema: {
      scoreDelta: -8,
      confidenceBase: 82,
      aspect: "田宅"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "modern_composition",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第14行"
  },
  {
    ruleId: "XMSY_VER_088",
    chapter: "卷五·流年岁运",
    originalText: "吉曜照田宅主星基业昌隆门庭生彩",
    normalizedText: "流曜吉星照临本命田宅宫主星，家门光大，基业繁荣。",
    modernExplanation: "流年吉曜与田宅宫主星呈合相或三合吉照，主家运畅旺，多有乔迁之喜或房产交易成功之象。",
    conditionSchema: {
      type: "annual_trigger",
      star: "田宅宫主",
      check: "transit_trine_natal_star"
    },
    effectSchema: {
      scoreDelta: 10,
      confidenceBase: 80,
      aspect: "田宅"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "modern_composition",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第15行"
  },
  {
    ruleId: "XMSY_VER_089",
    chapter: "卷五·田宅专论",
    originalText: "田宅主受冲克破祖离乡守旧莫强求",
    normalizedText: "田宅宫主星落宫受凶星对冲克泄，基业易破，不守祖产。",
    modernExplanation: "田宅主星在原局受冲克，主早年家境变动较多，或不易继承祖业，白手创业购房为宜。",
    conditionSchema: {
      type: "house_domain",
      domain: "田宅",
      check: "ruler_clashed"
    },
    effectSchema: {
      scoreDelta: -10,
      confidenceBase: 85,
      aspect: "田宅"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "paraphrased",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第8行"
  },
  {
    ruleId: "XMSY_VER_090",
    chapter: "卷五·田宅专论",
    originalText: "土星居田宅富厚能承祖宗大宗财基",
    normalizedText: "土星居田宅宫，富厚能承祖宗大宗财基。",
    modernExplanation: "本命土星入田宅宫，土最厚重能安家，主家宅根基极深，多得祖业产业，一生宅运富厚稳定。",
    conditionSchema: {
      type: "house_domain",
      domain: "田宅",
      star: "土星",
      check: "star_in_domain"
    },
    effectSchema: {
      scoreDelta: 15,
      confidenceBase: 86,
      aspect: "田宅"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "paraphrased",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷5第10行"
  },
  {
    ruleId: "XMSY_VER_091",
    chapter: "卷四·命法篇·疾厄",
    originalText: "疾厄宫主入本位一生少病体健延年",
    normalizedText: "疾厄宫（健康）主星入本位，一生少病，体健延年。",
    modernExplanation: "健康宫主星坐于疾厄宫守本位，代表命主原局体格稳健，免疫力佳，大病大灾较少。",
    conditionSchema: {
      type: "house_domain",
      domain: "疾厄",
      check: "ruler_in_domain"
    },
    effectSchema: {
      scoreDelta: 15,
      confidenceBase: 88,
      aspect: "健康"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "paraphrased",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷四第5行"
  },
  {
    ruleId: "XMSY_VER_092",
    chapter: "卷五·流年岁运",
    originalText: "吉星照临疾厄宿疾痊愈身体安康",
    normalizedText: "流曜吉星照临本命疾厄宫，宿疾痊愈，身体安康。",
    modernExplanation: "流年吉曜入本命健康宫，代表流年对健康起到扶助消灾作用，利于调养身体，病体转安。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "疾厄",
      check: "benefic_in_domain"
    },
    effectSchema: {
      scoreDelta: 10,
      confidenceBase: 80,
      aspect: "健康"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "modern_composition",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第16行"
  },
  {
    ruleId: "XMSY_VER_093",
    chapter: "卷五·流年岁运",
    originalText: "流曜凶星冲克疾主防疾恙多磨百阻",
    normalizedText: "流曜凶星冲克本命疾厄宫主星，防疾恙多磨，百阻缠绵。",
    modernExplanation: "流曜凶星克害健康主星，主本年体质偏弱，需要注意劳逸结合，调整作息，防过度劳累。",
    conditionSchema: {
      type: "annual_trigger",
      star: "疾厄宫主",
      check: "transit_clash_natal_star"
    },
    effectSchema: {
      scoreDelta: -12,
      confidenceBase: 84,
      aspect: "健康"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "paraphrased",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第17行"
  },
  {
    ruleId: "XMSY_VER_094",
    chapter: "卷五·流年岁运",
    originalText: "吉曜照疾厄主大难化吉病体转安",
    normalizedText: "流曜吉星照临本命疾厄宫主星，大难化吉，病体转安。",
    modernExplanation: "流年吉星照护健康主星，主逢凶化吉，遇到好的医疗调理方案，康复极快。",
    conditionSchema: {
      type: "annual_trigger",
      star: "疾厄宫主",
      check: "transit_trine_natal_star"
    },
    effectSchema: {
      scoreDelta: 10,
      confidenceBase: 80,
      aspect: "健康"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "paraphrased",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第18行"
  },
  {
    ruleId: "XMSY_VER_095",
    chapter: "卷四·命法篇·疾厄",
    originalText: "疾主受克病痛缠绵体弱易染风寒",
    normalizedText: "疾厄宫主星落宫受凶星对冲克泄，病痛缠绵，体弱易染风寒。",
    modernExplanation: "健康主星在原局受冲克严重，代表先天体质底子较弱，应注意日常养生，避免暴饮暴食。",
    conditionSchema: {
      type: "house_domain",
      domain: "疾厄",
      check: "ruler_clashed"
    },
    effectSchema: {
      scoreDelta: -10,
      confidenceBase: 86,
      aspect: "健康"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "paraphrased",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷四第7行"
  },
  {
    ruleId: "XMSY_VER_096",
    chapter: "卷四·命法篇·疾厄",
    originalText: "罗睺凶星入疾厄防暴疾与刑伤火燥",
    normalizedText: "罗睺凶星入疾厄宫，防暴疾与外伤之灾。",
    modernExplanation: "本命罗睺（余奴之首，烈性如火）入健康宫，火燥之气极重，防急症发热、外伤磕碰，宜静心调养。",
    conditionSchema: {
      type: "house_domain",
      domain: "疾厄",
      star: "罗睺",
      check: "star_in_domain"
    },
    effectSchema: {
      scoreDelta: -12,
      confidenceBase: 85,
      aspect: "健康"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "paraphrased",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷四第8行"
  },
  {
    ruleId: "XMSY_VER_097",
    chapter: "卷四·兄弟论",
    originalText: "兄弟主星居本垣雁行有序手足情深",
    normalizedText: "兄弟宫主星入本垣守位，雁行有序，手足情深。",
    modernExplanation: "手足宫主星入本宫，主兄弟手足得位，成长中多有陪伴照顾，兄弟感情深厚互助。",
    conditionSchema: {
      type: "house_domain",
      domain: "兄弟",
      check: "ruler_in_domain"
    },
    effectSchema: {
      scoreDelta: 12,
      confidenceBase: 86,
      aspect: "兄弟"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "paraphrased",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷四第10页"
  },
  {
    ruleId: "XMSY_VER_098",
    chapter: "卷四·兄弟论",
    originalText: "吉星照临手足和睦合伙同侪多助",
    normalizedText: "流曜吉星照临兄弟宫，手足和睦，同侪多助。",
    modernExplanation: "流年吉曜进入本命手足兄弟宫，主兄弟家门有喜，或者合伙事业中获得同侪、朋友的强力帮助。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "兄弟",
      check: "benefic_in_domain"
    },
    effectSchema: {
      scoreDelta: 8,
      confidenceBase: 80,
      aspect: "兄弟"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "modern_composition",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷四第11页"
  },
  {
    ruleId: "XMSY_VER_099",
    chapter: "卷四·兄弟论",
    originalText: "凶星犯手足防失和纠葛或手足见伤",
    normalizedText: "流曜凶星犯兄弟宫，防失和纠葛，或手足见伤。",
    modernExplanation: "流曜凶星入本命兄弟宫，主社交合伙中防口舌之争，手足间遇到问题宜静心沟通。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "兄弟",
      check: "malefic_in_domain"
    },
    effectSchema: {
      scoreDelta: -8,
      confidenceBase: 82,
      aspect: "兄弟"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "modern_composition",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷四第12页"
  },
  {
    ruleId: "XMSY_VER_100",
    chapter: "卷五·相貌父母",
    originalText: "父母相貌主星守本宫承恩余荫长辈提携",
    normalizedText: "父母宫（相貌）主星入本宫，承恩余荫，长辈提携。",
    modernExplanation: "尊长父母宫主星坐于本宫守本位，主与父母缘分极深，多得父母、长辈的呵护偏爱与物资扶持。",
    conditionSchema: {
      type: "house_domain",
      domain: "相貌",
      check: "ruler_in_domain"
    },
    effectSchema: {
      scoreDelta: 15,
      confidenceBase: 88,
      aspect: "父母"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "paraphrased",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第1行"
  },
  {
    ruleId: "XMSY_VER_101",
    chapter: "卷五·相貌父母",
    originalText: "吉星临父母尊长康宁加福增寿",
    normalizedText: "流曜吉星照临父母宫，尊长康宁，加福增寿。",
    modernExplanation: "流年吉星照临本命长辈父母宫，主双亲身体强健，或主双亲有事业官禄之喜，家运亨通。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "相貌",
      check: "benefic_in_domain"
    },
    effectSchema: {
      scoreDelta: 10,
      confidenceBase: 80,
      aspect: "父母"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第2行"
  },
  {
    ruleId: "XMSY_VER_102",
    chapter: "卷五·相貌父母",
    originalText: "凶星犯父母尊亲有忧防体质欠安",
    normalizedText: "流曜凶星犯父母宫，尊亲有忧，防体质欠安。",
    modernExplanation: "流年凶星入本命父母宫，主尊长防风寒或过度操劳，平时应常回家问候关照。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "相貌",
      check: "malefic_in_domain"
    },
    effectSchema: {
      scoreDelta: -10,
      confidenceBase: 82,
      aspect: "父母"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第3行"
  },
  {
    ruleId: "XMSY_VER_103",
    chapter: "卷五·补遗迁移",
    originalText: "迁移主星入本宫四方开拓利于远行",
    normalizedText: "迁移宫主星入本宫，四方开拓，利于远行。",
    modernExplanation: "本命迁移主入本宫守位，主出外能力强，有开疆拓土之风，在远方多能施展拳脚。",
    conditionSchema: {
      type: "house_domain",
      domain: "迁移",
      check: "ruler_in_domain"
    },
    effectSchema: {
      scoreDelta: 15,
      confidenceBase: 86,
      aspect: "迁移"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷四第10行"
  },
  {
    ruleId: "XMSY_VER_104",
    chapter: "卷五·补遗迁移",
    originalText: "吉星临迁移出入平坦动则生财",
    normalizedText: "流曜吉星照临迁移宫，出入平坦，动则生财。",
    modernExplanation: "流年吉曜进入本命出行迁移宫，主外出多得关照协助，差旅顺畅，动中多有财富契机。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "迁移",
      check: "benefic_in_domain"
    },
    effectSchema: {
      scoreDelta: 10,
      confidenceBase: 80,
      aspect: "迁移"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷四第11行"
  },
  {
    ruleId: "XMSY_VER_105",
    chapter: "卷五·补遗迁移",
    originalText: "凶星犯迁移出门多阻行旅注意安康",
    normalizedText: "流曜凶星犯迁移宫，出门多阻，行旅注意安康。",
    modernExplanation: "流年凶曜克害迁移宫，主出门在外防车船阻延或钱物遗漏，旅途凡事宜多做预备方案。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "迁移",
      check: "malefic_in_domain"
    },
    effectSchema: {
      scoreDelta: -8,
      confidenceBase: 82,
      aspect: "迁移"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷四第12行"
  },
  {
    ruleId: "XMSY_VER_106",
    chapter: "卷五·相貌父母",
    originalText: "吉星照尊长主星双亲福寿家运安吉",
    normalizedText: "流曜吉星照临本命父母宫主星，双亲福寿，家运安吉。",
    modernExplanation: "流年吉星与相貌（父母）宫主星合相或三合照临，主双亲身体康宁，长辈或上司对自身提携相助。",
    conditionSchema: {
      type: "annual_trigger",
      star: "相貌宫主",
      check: "transit_trine_natal_star"
    },
    effectSchema: {
      scoreDelta: 10,
      confidenceBase: 80,
      aspect: "父母"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第3行"
  },
  {
    ruleId: "XMSY_VER_107",
    chapter: "卷五·流年岁运",
    originalText: "凶星冲克本命度主星神思飘摇体弱宜守",
    normalizedText: "流曜凶星冲克本命度主星，神思飘摇，体弱宜守。",
    modernExplanation: "流年火土罗计等凶星与本命命度主星相合犯击或直冲对克，体质精力暂时有所消耗，行事宜沉稳不宜冒进。",
    conditionSchema: {
      type: "annual_trigger",
      star: "mingDuRuler",
      check: "transit_clash_natal_star"
    },
    effectSchema: {
      scoreDelta: -15,
      confidenceBase: 88,
      aspect: "健康"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第20行"
  },
  {
    ruleId: "XMSY_VER_108",
    chapter: "卷五·流年岁运",
    originalText: "吉星照临命度之主运势昌隆气象更新",
    normalizedText: "流曜吉星照临本命度主星，运势昌隆，气象更新。",
    modernExplanation: "流年吉曜与命度主星呈吉照格局，岁运得吉星引动滋扶，代表精力充沛，事业学业及百事多有顺畅进展。",
    conditionSchema: {
      type: "annual_trigger",
      star: "mingDuRuler",
      check: "transit_trine_natal_star"
    },
    effectSchema: {
      scoreDelta: 15,
      confidenceBase: 86,
      aspect: "综合"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第21行"
  },
  {
    ruleId: "XMSY_VER_109",
    chapter: "卷五·流年岁运",
    originalText: "流年凶星克限年限主限运驳杂百阻多阻",
    normalizedText: "流年凶星冲克大限宫主星，限运驳杂，百阻多阻。",
    modernExplanation: "流曜凶星与当前大限宫主星形成克害对冲交角，运限磁场受扰，工作生活宜细心规划防范驳杂之扰。",
    conditionSchema: {
      type: "annual_trigger",
      check: "transit_clash_limit_ruler"
    },
    effectSchema: {
      scoreDelta: -12,
      confidenceBase: 85,
      aspect: "综合"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第22行"
  },
  {
    ruleId: "XMSY_VER_110",
    chapter: "卷五·流年岁运",
    originalText: "流年吉星照临限主限行顺畅多有吉庆",
    normalizedText: "流年吉星照临大限宫主星，限行顺畅，多有吉庆。",
    modernExplanation: "流年吉星对当前行限宫主星呈合相或拱照等吉祥交角，代表当前运限能量得到引动与放大，百事有成。",
    conditionSchema: {
      type: "annual_trigger",
      check: "transit_trine_limit_ruler"
    },
    effectSchema: {
      scoreDelta: 12,
      confidenceBase: 84,
      aspect: "综合"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "果老星宗 paraphrased",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第23行"
  },
  {
    ruleId: "XMSY_VER_111",
    chapter: "卷五·流年岁运",
    originalText: "太岁飞入财帛宫垣财源多动",
    normalizedText: "流年太岁飞临本命财帛宫垣，财源多动。",
    modernExplanation: "流年太岁进入财帛宫，往往引发资产、资金及财富管理方面的重大动作，如大额投资或置业决策。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "财富",
      check: "tai_sui_in_domain"
    },
    effectSchema: {
      scoreDelta: 8,
      confidenceBase: 82,
      aspect: "财富"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "果老星宗 paraphrased"
  },
  {
    ruleId: "XMSY_VER_112",
    chapter: "卷五·流年岁运",
    originalText: "流曜吉星照临财帛主财源广进",
    normalizedText: "流曜吉星三合或同宫照临财帛宫主星，财源广进。",
    modernExplanation: "木星、金星、太阳或太阴吉曜精确吉照财帛宫主星，主当年财源茂盛，理财凡谋易得，资产增值。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "财富",
      check: "transit_trine_natal_star",
      star: "财帛宫主"
    },
    effectSchema: {
      scoreDelta: 10,
      confidenceBase: 84,
      aspect: "财富"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "果老星宗 paraphrased"
  },
  {
    ruleId: "XMSY_VER_113",
    chapter: "卷五·流年岁运",
    originalText: "流曜凶煞犯击财主钱财多耗",
    normalizedText: "流曜凶星精确冲克或同宫犯击财帛宫主星，钱财多耗。",
    modernExplanation: "流年凶曜直冲或合克本命财帛宫主，防资产受损、开销骤增或因口舌合作导致破财。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "财富",
      check: "transit_clash_natal_star",
      star: "财帛宫主"
    },
    effectSchema: {
      scoreDelta: -10,
      confidenceBase: 84,
      aspect: "财富"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "果老星宗 paraphrased"
  },
  {
    ruleId: "XMSY_VER_114",
    chapter: "卷五·流年岁运",
    originalText: "太岁临夫妻之位琴瑟有动",
    normalizedText: "流年太岁飞临本命夫妻宫垣，琴瑟有动。",
    modernExplanation: "流年太岁进入夫妻宫垣，引动婚姻、恋爱或深度合伙关系面临局势的转变或新契机。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "婚姻",
      check: "tai_sui_in_domain"
    },
    effectSchema: {
      scoreDelta: 8,
      confidenceBase: 82,
      aspect: "婚姻"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "果老星宗 paraphrased"
  },
  {
    ruleId: "XMSY_VER_115",
    chapter: "卷五·流年岁运",
    originalText: "吉曜照临夫妻主家室和美",
    normalizedText: "流曜吉星照临夫妻宫主星，夫妻感情和美。",
    modernExplanation: "流年吉曜吉照本命夫妻宫主星，夫妻和睦相处，感情升温，或主伴侣事业多有喜庆得助。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "婚姻",
      check: "transit_trine_natal_star",
      star: "夫妻宫主"
    },
    effectSchema: {
      scoreDelta: 10,
      confidenceBase: 84,
      aspect: "婚姻"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "果老星宗 paraphrased"
  },
  {
    ruleId: "XMSY_VER_116",
    chapter: "卷五·流年岁运",
    originalText: "凶星冲犯妻主感情多阻",
    normalizedText: "流曜凶星直冲或犯击夫妻宫主星，感情防阻。",
    modernExplanation: "流曜凶煞刑克本命夫妻主星，防夫妻口舌分歧、感情冷漠或因家庭杂事产生间隙。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "婚姻",
      check: "transit_clash_natal_star",
      star: "夫妻宫主"
    },
    effectSchema: {
      scoreDelta: -10,
      confidenceBase: 84,
      aspect: "婚姻"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "果老星宗 paraphrased"
  },
  {
    ruleId: "XMSY_VER_117",
    chapter: "卷五·流年岁运",
    originalText: "太岁飞临男女宫垣子息有感",
    normalizedText: "流年太岁飞临本命男女宫，子息有感。",
    modernExplanation: "流年太岁入子女宫垣，引动孕产求子信号，或主子女健康、成长环境面临局势转化。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "子女",
      check: "tai_sui_in_domain"
    },
    effectSchema: {
      scoreDelta: 8,
      confidenceBase: 82,
      aspect: "子女"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "果老星宗 paraphrased"
  },
  {
    ruleId: "XMSY_VER_118",
    chapter: "卷五·流年岁运",
    originalText: "吉星照临子女宫主孕产吉庆",
    normalizedText: "流曜吉星照临子女宫主星，利于求子产育。",
    modernExplanation: "流年吉曜吉照本命子女宫主，主孕产平顺、求子得验，或子女学业成长顺利大吉。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "子女",
      check: "transit_trine_natal_star",
      star: "子女宫主"
    },
    effectSchema: {
      scoreDelta: 10,
      confidenceBase: 84,
      aspect: "子女"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "果老星宗 paraphrased"
  },
  {
    ruleId: "XMSY_VER_119",
    chapter: "卷五·流年岁运",
    originalText: "凶星冲克子女宫主孕产防惊",
    normalizedText: "流曜凶星冲克子女宫主星，孕产求子宜防惊险。",
    modernExplanation: "流曜凶煞精确刑克本命子女宫主星，求孕或养育需多加关照，防突然变动或健康操心。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "子女",
      check: "transit_clash_natal_star",
      star: "子女宫主"
    },
    effectSchema: {
      scoreDelta: -10,
      confidenceBase: 84,
      aspect: "子女"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "果老星宗 paraphrased"
  },
  {
    ruleId: "XMSY_VER_120",
    chapter: "卷五·流年岁运",
    originalText: "太岁重叠官禄执掌大任",
    normalizedText: "流年太岁叠临官禄宫垣，执掌组织大任。",
    modernExplanation: "流年太岁重叠官禄宫，主工作岗位重任开启、管理职责变动，利于担当大任或开拓前程。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "官运",
      check: "tai_sui_in_domain"
    },
    effectSchema: {
      scoreDelta: 10,
      confidenceBase: 82,
      aspect: "官运"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "果老星宗 paraphrased"
  },
  {
    ruleId: "XMSY_VER_121",
    chapter: "卷五·流年岁运",
    originalText: "吉星拱照官禄主前程顺畅",
    normalizedText: "流曜吉星照临官禄宫主星，前程顺畅得助。",
    modernExplanation: "流曜木、金、日、月、水吉照本命官禄宫主，主深得贵人引路，晋升顺利，功名昭著。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "官运",
      check: "transit_trine_natal_star",
      star: "官禄宫主"
    },
    effectSchema: {
      scoreDelta: 12,
      confidenceBase: 84,
      aspect: "官运"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "果老星宗 paraphrased"
  },
  {
    ruleId: "XMSY_VER_122",
    chapter: "卷五·流年岁运",
    originalText: "凶星冲克官禄主小人掣肘",
    normalizedText: "流曜凶星冲克官禄宫主星，小人掣肘职途多阻。",
    modernExplanation: "流年凶曜精确直冲或刑害本命官主星，防工作人际受阻、或业务变动带来短暂阻力。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "官运",
      check: "transit_clash_natal_star",
      star: "官禄宫主"
    },
    effectSchema: {
      scoreDelta: -10,
      confidenceBase: 84,
      aspect: "官运"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "果老星宗 paraphrased"
  },
  {
    ruleId: "XMSY_VER_123",
    chapter: "卷五·流年岁运",
    originalText: "太岁飞临田宅重叠安居",
    normalizedText: "流年太岁飞临本命田宅宫垣，主安居修造。",
    modernExplanation: "流年太岁进入田宅宫，多有置业、安居移徒、或家宅房产分配相关的大动向发生。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "家庭",
      check: "tai_sui_in_domain"
    },
    effectSchema: {
      scoreDelta: 8,
      confidenceBase: 82,
      aspect: "家庭"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "果老星宗 paraphrased"
  },
  {
    ruleId: "XMSY_VER_124",
    chapter: "卷五·流年岁运",
    originalText: "吉星拱照田宅主置业加财",
    normalizedText: "流曜吉星照临田宅宫主星，主置业纳福。",
    modernExplanation: "流年吉曜照临本命田宅主星，主家宅安和、家庭安宁，利于提升资产环境或修造置业。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "家庭",
      check: "transit_trine_natal_star",
      star: "田宅宫主"
    },
    effectSchema: {
      scoreDelta: 10,
      confidenceBase: 84,
      aspect: "家庭"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "果老星宗 paraphrased"
  },
  {
    ruleId: "XMSY_VER_125",
    chapter: "卷五·流年岁运",
    originalText: "凶星冲克田宅主家宅欠安",
    normalizedText: "流曜凶星冲克田宅宫主星，防家宅或有牵绊。",
    modernExplanation: "流年凶曜直冲或刑克田宅宫主，家宅事务防有变乱，应谨慎处理邻里关系或修造手续。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "家庭",
      check: "transit_clash_natal_star",
      star: "田宅宫主"
    },
    effectSchema: {
      scoreDelta: -10,
      confidenceBase: 84,
      aspect: "家庭"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "果老星宗 paraphrased"
  },
  {
    ruleId: "XMSY_VER_126",
    chapter: "卷五·流年岁运",
    originalText: "太岁飞临疾厄防元气耗损",
    normalizedText: "流年太岁飞临本命疾厄宫，防元气耗损。",
    modernExplanation: "流年太岁进入本命疾厄宫，引起本宫气场交感，需防止作息失调或过度劳累消耗免疫力。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "健康",
      check: "tai_sui_in_domain"
    },
    effectSchema: {
      scoreDelta: -5,
      confidenceBase: 82,
      aspect: "健康"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "果老星宗 paraphrased"
  },
  {
    ruleId: "XMSY_VER_127",
    chapter: "卷五·流年岁运",
    originalText: "凶曜克害疾主防身体违和",
    normalizedText: "流曜凶星冲克疾厄宫主星，防健康有所违和。",
    modernExplanation: "流曜罗、计、孛或火、土冲克疾主星，当防急疾或隐患抬头，宜静养避守以防血光磕碰。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "健康",
      check: "transit_clash_natal_star",
      star: "疾厄宫主"
    },
    effectSchema: {
      scoreDelta: -12,
      confidenceBase: 84,
      aspect: "健康"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "果老星宗 paraphrased"
  },
  {
    ruleId: "XMSY_VER_128",
    chapter: "卷五·流年岁运",
    originalText: "吉星照临疾主疾病逢良医",
    normalizedText: "流曜吉星照临疾厄宫主星，逢疾遇医得药。",
    modernExplanation: "流曜吉星（如太阳、木星）精确照临本命疾主，代表即使身有微恙也容易遇到良医，康复顺畅。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "健康",
      check: "transit_trine_natal_star",
      star: "疾厄宫主"
    },
    effectSchema: {
      scoreDelta: 8,
      confidenceBase: 84,
      aspect: "健康"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "果老星宗 paraphrased"
  },
  {
    ruleId: "XMSY_VER_129",
    chapter: "卷五·流年岁运",
    originalText: "太岁飞临迁移远行高飞",
    normalizedText: "流年太岁飞临本命迁移宫，远行移居高飞。",
    modernExplanation: "流年太岁叠临迁移，引动出行、差旅、涉外变动或是异地求职高飞，主多动少静。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "迁移",
      check: "tai_sui_in_domain"
    },
    effectSchema: {
      scoreDelta: 8,
      confidenceBase: 82,
      aspect: "迁移"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "果老星宗 paraphrased"
  },
  {
    ruleId: "XMSY_VER_130",
    chapter: "卷五·流年岁运",
    originalText: "凶曜克害命度主体气多滞",
    normalizedText: "流曜凶星冲克本命度主星，人逢多滞宜守常。",
    modernExplanation: "太岁飞临罗、计等凶曜冲克本命度主星，主当年体气有压抑或劳碌，宜心平气和、以静制动。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "健康",
      check: "transit_clash_natal_star",
      star: "mingDuRuler"
    },
    effectSchema: {
      scoreDelta: -12,
      confidenceBase: 84,
      aspect: "健康"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "果老星宗 paraphrased"
  },
  {
    ruleId: "XMSY_VER_131",
    chapter: "卷五·流年神煞",
    originalText: "流年羊刃主血光身体之厄",
    normalizedText: "流年引动岁运羊刃煞，身命防疾厄血光之事。",
    modernExplanation: "流年地支与日主行度交感引动羊刃神煞，主当年体气有克，应多防跌扑损伤，出行持重。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "健康",
      check: "transit_shensha",
      shensha: "羊刃"
    },
    effectSchema: {
      scoreDelta: -15,
      confidenceBase: 85,
      aspect: "健康"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "果老流年神煞集成"
  },
  {
    ruleId: "XMSY_VER_132",
    chapter: "卷五·流年神煞",
    originalText: "三刑临运主身心纷扰不宁",
    normalizedText: "流年引动岁星三刑，事多纠葛，口舌难防。",
    modernExplanation: "流年岁支触动原局三刑之星，主心绪起伏较多，行事宜和缓，戒躁防争端。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "健康",
      check: "transit_shensha",
      shensha: "三刑"
    },
    effectSchema: {
      scoreDelta: -12,
      confidenceBase: 80,
      aspect: "健康"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "星学大成流年神煞篇"
  },
  {
    ruleId: "XMSY_VER_133",
    chapter: "卷四·本命神煞",
    originalText: "劫煞临于疾厄岁运逢之不利",
    normalizedText: "本命疾厄宫带劫煞，流年岁运重叠主休囚。",
    modernExplanation: "本命疾厄宫中本带劫煞神煞，流年太岁行临其地，容易引动原局休囚之气，需安心调养。",
    conditionSchema: {
      type: "annual_trigger",
      check: "natal_shensha",
      shensha: "劫煞",
      domain: "健康"
    },
    effectSchema: {
      scoreDelta: -10,
      confidenceBase: 82,
      aspect: "健康"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "星平会海本命神煞篇"
  },
  {
    ruleId: "XMSY_VER_134",
    chapter: "卷五·流曜克原",
    originalText: "流曜火星犯度主极防骤热焦躁之疾",
    normalizedText: "流年飞星火星与本命度主星呈克角，防急疾伤寒之厄。",
    modernExplanation: "流曜火星物理运行至与本命度主星直冲相克，主火气偏旺，情绪易急躁，宜清心寡欲以转运化煞。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "健康",
      check: "transit_aspect",
      starA: "火星",
      starB: "mingDuRuler",
      aspect: "clash"
    },
    effectSchema: {
      scoreDelta: -15,
      confidenceBase: 88,
      aspect: "健康"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "果老星宗星曜交界篇"
  },
  {
    ruleId: "XMSY_VER_135",
    chapter: "卷五·流曜克原",
    originalText: "罗睺值度命主防暗里相害阻滞",
    normalizedText: "流曜罗睺与命度主星同宫会合，防小人暗中作梗。",
    modernExplanation: "流年逆行之星罗睺行至与本命度主同宫，行限稍显暗滞，凡事需深思熟虑，冷静待机。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "健康",
      check: "transit_aspect",
      starA: "罗睺",
      starB: "mingDuRuler",
      aspect: "conjunction"
    },
    effectSchema: {
      scoreDelta: -12,
      confidenceBase: 85,
      aspect: "健康"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "果老流曜会合篇"
  },
  {
    ruleId: "XMSY_VER_136",
    chapter: "卷四·天干化曜",
    originalText: "官禄主逢天刑仕途磨折防文书口舌",
    normalizedText: "官禄宫主星化为流年天刑星，防职守有磨折。",
    modernExplanation: "当年岁君天干飞渡，使官禄宫守护主星化为流年天刑之曜，职场宜安守本分，防文书口舌。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "官运",
      check: "transit_huayao",
      hua: "刑",
      star: "官禄宫主"
    },
    effectSchema: {
      scoreDelta: -15,
      confidenceBase: 86,
      aspect: "官运"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "化曜歌诀官禄主篇"
  },
  {
    ruleId: "XMSY_VER_137",
    chapter: "卷四·天干化曜",
    originalText: "官主化暗谋职多阻防小人遮蔽",
    normalizedText: "官禄宫主化为流年天印星，才华易受遮蔽。",
    modernExplanation: "官禄宫主逢岁干化为天印（即败星），工作成果不易彰显，多劳少得，宜潜心积蓄，厚积薄发。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "官运",
      check: "transit_huayao",
      hua: "印",
      star: "官禄宫主"
    },
    effectSchema: {
      scoreDelta: -12,
      confidenceBase: 84,
      aspect: "官运"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "化曜歌诀天印篇"
  },
  {
    ruleId: "XMSY_VER_138",
    chapter: "卷四·天干化曜",
    originalText: "命度主化禄主仕途显赫升迁之美",
    normalizedText: "命度主星逢岁干化为天禄吉星，主职位攀升。",
    modernExplanation: "自身命度主星逢流年化为天禄，运势极佳，贵人扶助，利于谋求晋升、拓展事业高度。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "官运",
      check: "transit_huayao",
      hua: "禄",
      star: "mingDuRuler"
    },
    effectSchema: {
      scoreDelta: 18,
      confidenceBase: 90,
      aspect: "官运"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "化曜天禄吉歌"
  },
  {
    ruleId: "XMSY_VER_139",
    chapter: "卷五·流曜吉照",
    originalText: "流曜木星拱照官禄主主贵人相助大展宏图",
    normalizedText: "流年木星与本命官禄宫主呈三合拱照交角，事业得力。",
    modernExplanation: "流曜木星运行至官禄主星三合位照应，主当年事业有生生之机，易得行业尊长提携指路。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "官运",
      check: "transit_aspect",
      starA: "木星",
      starB: "官禄宫主",
      aspect: "trine"
    },
    effectSchema: {
      scoreDelta: 15,
      confidenceBase: 88,
      aspect: "官运"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "果老岁曜拱照篇"
  },
  {
    ruleId: "XMSY_VER_140",
    chapter: "卷五·流年神煞",
    originalText: "岁临文昌主考证求名必有捷报",
    normalizedText: "流年岁运临文昌贵人，求名求证多有所获。",
    modernExplanation: "岁君干支引动文昌星，对公考、考证、学术创作等精神性事务有显著提升作用，捷报可期。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "官运",
      check: "transit_shensha",
      shensha: "文昌"
    },
    effectSchema: {
      scoreDelta: 12,
      confidenceBase: 85,
      aspect: "官运"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "三命通会神煞考"
  },
  {
    ruleId: "XMSY_VER_141",
    chapter: "卷四·天干化曜",
    originalText: "财主化禄正偏财水涨船高进益颇丰",
    normalizedText: "财帛宫主星化为流年天禄星，财源广进。",
    modernExplanation: "财帛宫主星受岁干引动化为天禄星，经营、投资、工资等财帛运水涨船高，资产有明显积累。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "财富",
      check: "transit_huayao",
      hua: "禄",
      star: "财帛宫主"
    },
    effectSchema: {
      scoreDelta: 20,
      confidenceBase: 92,
      aspect: "财富"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "化曜歌诀财主化禄篇"
  },
  {
    ruleId: "XMSY_VER_142",
    chapter: "卷四·天干化曜",
    originalText: "财宫主化囚主财运受困进退失据",
    normalizedText: "财帛宫主化为流年天囚星，资金防周转不灵。",
    modernExplanation: "财帛主星逢岁干化为天囚，主财气有锁，投资理财宜保守防守，不宜开展大额借贷与高风险变现。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "财富",
      check: "transit_huayao",
      hua: "囚",
      star: "财帛宫主"
    },
    effectSchema: {
      scoreDelta: -15,
      confidenceBase: 87,
      aspect: "财富"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "化曜歌诀天囚篇"
  },
  {
    ruleId: "XMSY_VER_143",
    chapter: "卷五·流年神煞",
    originalText: "流年遇大耗多防虚耗破财之灾",
    normalizedText: "流年引动大耗煞，钱财易有无端折损虚耗。",
    modernExplanation: "流年岁运引动大耗神煞，容易发生超预算开支、投资亏损或日常无谓消费损财，理财须多加理性。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "财富",
      check: "transit_shensha",
      shensha: "大耗"
    },
    effectSchema: {
      scoreDelta: -18,
      confidenceBase: 86,
      aspect: "财富"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "协纪辨方书神煞志"
  },
  {
    ruleId: "XMSY_VER_144",
    chapter: "卷五·流曜吉照",
    originalText: "金星临财宫同宫会合生助财库",
    normalizedText: "流曜金星与本命财帛宫主同宫会合，财库平稳上升。",
    modernExplanation: "流曜金星（天府吉星）与财帛主相遇合相，主当年财利顺遂，经营有良机浮现，利于储蓄置业。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "财富",
      check: "transit_aspect",
      starA: "金星",
      starB: "财帛宫主",
      aspect: "conjunction"
    },
    effectSchema: {
      scoreDelta: 15,
      confidenceBase: 85,
      aspect: "财富"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "果老星曜吉会篇"
  },
  {
    ruleId: "XMSY_VER_145",
    chapter: "卷五·流曜克原",
    originalText: "流曜土星直冲财主主产业破耗之防",
    normalizedText: "流曜土星直冲本命财帛宫主，因置业或重物耗损钱财。",
    modernExplanation: "流年土星直冲本命财主，主当年容易因为不动产维护、长辈变动或合伙牵绊导致钱财滞碍，宜固本守常。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "财富",
      check: "transit_aspect",
      starA: "土星",
      starB: "财帛宫主",
      aspect: "clash"
    },
    effectSchema: {
      scoreDelta: -15,
      confidenceBase: 89,
      aspect: "财富"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "果老星曜交击篇"
  },
  {
    ruleId: "XMSY_VER_146",
    chapter: "卷五·流年神煞",
    originalText: "岁临红鸾主有婚姻缔结洞房花烛之喜",
    normalizedText: "流年岁运引动红鸾神煞，利于婚恋成孕。",
    modernExplanation: "太岁干支引动红鸾星，异性缘分极佳，单身者多有琴瑟良机，恋爱者宜缔结婚姻盟约。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "婚姻",
      check: "transit_shensha",
      shensha: "红鸾"
    },
    effectSchema: {
      scoreDelta: 18,
      confidenceBase: 91,
      aspect: "婚姻"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "渊海子平女命吉煞篇"
  },
  {
    ruleId: "XMSY_VER_147",
    chapter: "卷五·流年神煞",
    originalText: "天喜临运主家室和谐添喜相扶",
    normalizedText: "流年岁运引动天喜神煞，家庭多得喜庆事临门。",
    modernExplanation: "流年太岁引动天喜神煞，主家庭关系和睦，单身易有良缘，已婚利于消除旧怨、共建和睦关系。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "婚姻",
      check: "transit_shensha",
      shensha: "天喜"
    },
    effectSchema: {
      scoreDelta: 15,
      confidenceBase: 88,
      aspect: "婚姻"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "三命通会天喜考"
  },
  {
    ruleId: "XMSY_VER_148",
    chapter: "卷四·天干化曜",
    originalText: "夫妻宫主逢天贵主良缘缔结贵人做合",
    normalizedText: "夫妻宫主星化为流年天贵星，配偶社会地位高或相扶相助。",
    modernExplanation: "夫妻宫主逢天干化为天贵（天乙贵星飞临），主配偶端庄大方，行运相扶生助，夫妻感情甜蜜稳固。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "婚姻",
      check: "transit_huayao",
      hua: "贵",
      star: "夫妻宫主"
    },
    effectSchema: {
      scoreDelta: 15,
      confidenceBase: 88,
      aspect: "婚姻"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "化曜夫妻宫歌诀"
  },
  {
    ruleId: "XMSY_VER_149",
    chapter: "卷五·流曜吉照",
    originalText: "流曜太阴会合夫主主闺房琴瑟和谐之兆",
    normalizedText: "流曜太阴与本命夫妻宫主同宫相合，感情融洽。",
    modernExplanation: "流年飞星太阴行临夫妻宫主星所在度，太阴水气生扶，主沟通顺畅，感情水乳交融，宜婚嫁合作。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "婚姻",
      check: "transit_aspect",
      starA: "太阴",
      starB: "夫妻宫主",
      aspect: "conjunction"
    },
    effectSchema: {
      scoreDelta: 16,
      confidenceBase: 87,
      aspect: "婚姻"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "果老星曜情缘篇"
  },
  {
    ruleId: "XMSY_VER_150",
    chapter: "卷五·流曜克原",
    originalText: "月孛直冲夫星主口舌纷争暗中生怨",
    normalizedText: "流年飞星月孛直冲本命夫妻宫主，防第三者或无谓猜疑。",
    modernExplanation: "流曜月孛（暗昧之星）直冲夫妻主，容易因为多疑、琐碎事务产生误解或口舌争执，宜开诚布公、相互信任。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "婚姻",
      check: "transit_aspect",
      starA: "月孛",
      starB: "夫妻宫主",
      aspect: "clash"
    },
    effectSchema: {
      scoreDelta: -16,
      confidenceBase: 89,
      aspect: "婚姻"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "果老星曜刑害篇"
  },
  {
    ruleId: "XMSY_VER_151",
    chapter: "卷五·流年神煞",
    originalText: "流年岁运驿马星动则有高飞远举迁居跋涉之象",
    normalizedText: "流年岁运驿马星动，则有高飞远举、迁居跋涉之象。",
    modernExplanation: "流年地支与生月/生日本命支化出驿马，主当年奔波较多、或有异地出差、跨城跨国搬迁或工作变动之兆。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "迁移",
      check: "transit_shensha",
      shensha: "驿马"
    },
    effectSchema: {
      scoreDelta: 12,
      confidenceBase: 86,
      aspect: "迁移"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "三命通会驿马志"
  },
  {
    ruleId: "XMSY_VER_152",
    chapter: "卷四·天干化曜",
    originalText: "迁移宫主岁干化权出入而多得尊显掌印绶之变",
    normalizedText: "迁移宫主岁干化权，出入而多得尊显掌印绶之变。",
    modernExplanation: "迁移主逢岁干化为天权，远行异地多为承担重要任务，有掌权管理或开辟新市场的吉兆。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "迁移",
      check: "transit_huayao",
      hua: "权",
      star: "迁移宫主"
    },
    effectSchema: {
      scoreDelta: 12,
      confidenceBase: 85,
      aspect: "迁移"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "化曜迁移主天权歌"
  },
  {
    ruleId: "XMSY_VER_153",
    chapter: "卷四·本命神煞",
    originalText: "田宅宫带天乙贵人岁运重叠主安居广置田园之吉",
    normalizedText: "田宅宫带天乙贵人，岁运重叠，主安居广置田园之吉。",
    modernExplanation: "田宅宫落入天乙贵人神煞，逢太岁飞临重合，主當年家宅安宁，适合置业购房、大额家族资产增值。",
    conditionSchema: {
      type: "annual_trigger",
      check: "natal_shensha",
      shensha: "天乙贵人",
      domain: "家庭"
    },
    effectSchema: {
      scoreDelta: 15,
      confidenceBase: 88,
      aspect: "家庭"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "星平会海田宅贵人"
  },
  {
    ruleId: "XMSY_VER_154",
    chapter: "卷五·流年神煞",
    originalText: "岁运禄勋临兄弟宫主手足同侪相扶而得财之喜",
    normalizedText: "岁运禄勋临兄弟宫，主手足同侪相扶而得财之喜。",
    modernExplanation: "禄勋神煞由岁支带入，主兄弟同侪、合伙伙伴相助得力，利于合伙及社会交往开展，气场积极。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "兄弟",
      check: "transit_shensha",
      shensha: "禄勋"
    },
    effectSchema: {
      scoreDelta: 15,
      confidenceBase: 84,
      aspect: "兄弟"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "果老神煞禄勋考"
  },
  {
    ruleId: "XMSY_VER_155",
    chapter: "卷四·天干化曜",
    originalText: "男女宫主化天福星胎元吉旺添丁而有育嗣之庆",
    normalizedText: "男女宫主化天福星，胎元吉旺，添丁而有育嗣之庆。",
    modernExplanation: "子女宫主化为流年天福星，胎元生命力吉旺，适合备孕成孕、求子落地，孩子天资聪颖，安稳长成。",
    conditionSchema: {
      type: "annual_trigger",
      domain: "子女",
      check: "transit_huayao",
      hua: "福",
      star: "男女宫主"
    },
    effectSchema: {
      scoreDelta: 18,
      confidenceBase: 90,
      aspect: "子女"
    },
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "化曜子女福德歌"
  },
  {
    ruleId: "XMSY_VER_156",
    chapter: "卷九·大限推步考",
    originalText: "流年太岁重叠大限宫位伏吟命身主运势更革变迁",
    normalizedText: "流年太岁重叠大限宫位，伏吟命身，主运势更革变迁。",
    modernExplanation: "大运、太岁与本命宫位三合或重叠，气场伏吟，主此年面临环境变革、职业转换或人生新起点，万事宜深思熟虑。",
    conditionSchema: {
      "type": "annual_trigger",
      "check": "tai_sui_on_life_palace"
},
    effectSchema: {
      "scoreDelta": 10,
      "confidenceBase": 80,
      "aspect": "综合"
},
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "果老星宗岁限重叠考"
  },
  {
    ruleId: "XMSY_VER_157",
    chapter: "卷九·大限推步考",
    originalText: "行限至某宫其宫主星庙旺得地十载顺遂而昌隆",
    normalizedText: "行限至某宫，其宫主星庙旺得地，十载顺遂而昌隆。",
    modernExplanation: "大运限入某宫，该宫守护星在命盘中庙旺，抗风险力极强，多有事业进益与贵人照拂。",
    conditionSchema: {
      "type": "annual_trigger",
      "check": "limit_in_strong_state"
},
    effectSchema: {
      "scoreDelta": 15,
      "confidenceBase": 85,
      "aspect": "综合"
},
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "大限宫主庙旺考"
  },
  {
    ruleId: "XMSY_VER_158",
    chapter: "卷九·大限推步考",
    originalText: "行限入休囚失地宫主无光防口舌是非破耗之灾",
    normalizedText: "行限入休囚失地，宫主无光，防口舌是非破耗之灾。",
    modernExplanation: "大运限入休囚之地，大限宫主无光，行运多防口舌是非、破财意外或人际纠纷，宜静守稳重。",
    conditionSchema: {
      "type": "annual_trigger",
      "check": "limit_in_weak_state"
},
    effectSchema: {
      "scoreDelta": -12,
      "confidenceBase": 82,
      "aspect": "健康"
},
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "大限宫主休囚考"
  },
  {
    ruleId: "XMSY_VER_159",
    chapter: "卷九·大限推步考",
    originalText: "大限临于夫妻宫红鸾喜照主琴瑟和谐姻缘美满",
    normalizedText: "大限临于夫妻宫，红鸾喜照，主琴瑟和谐、姻缘美满。",
    modernExplanation: "大限行入夫妻宫守护，宫星得地，主此运单身者多有婚姻成就、恋爱进展，亦极利亲密合作开展。",
    conditionSchema: {
      "type": "annual_trigger",
      "domain": "婚姻",
      "check": "limit_in_strong_state"
},
    effectSchema: {
      "scoreDelta": 18,
      "confidenceBase": 88,
      "aspect": "婚姻"
},
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "限入妻妾红鸾考"
  },
  {
    ruleId: "XMSY_VER_160",
    chapter: "卷九·大限推步考",
    originalText: "大限临于田宅宫宫主得位而宜居置产家道兴隆",
    normalizedText: "大限临于田宅宫，宫主得位，而宜居置产，家道兴隆。",
    modernExplanation: "大运限入田宅宫，主此运安居置业，利于家族资产积攒、家业或房产购置，家庭福泽充实。",
    conditionSchema: {
      "type": "annual_trigger",
      "domain": "家庭",
      "check": "limit_in_strong_state"
},
    effectSchema: {
      "scoreDelta": 15,
      "confidenceBase": 85,
      "aspect": "家庭"
},
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "限临田宅置产考"
  },
  {
    ruleId: "XMSY_VER_161",
    chapter: "卷九·大限推步考",
    originalText: "大限临于男女宫胎元吉旺主添丁育嗣子息昌盛",
    normalizedText: "大限临于男女宫，胎元吉旺，主添丁育嗣、子息昌盛。",
    modernExplanation: "大限限临男女（子女）宫，胎元气场吉旺，极利求子落地、添丁进口，儿女聪明聪颖，长成顺利。",
    conditionSchema: {
      "type": "annual_trigger",
      "domain": "子女",
      "check": "limit_in_strong_state"
},
    effectSchema: {
      "scoreDelta": 16,
      "confidenceBase": 86,
      "aspect": "子女"
},
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "限临男女求子考"
  },
  {
    ruleId: "XMSY_VER_162",
    chapter: "卷九·大限推步考",
    originalText: "大限入于疾厄宫凶煞交加防沉疴暗疾缠绵之患",
    normalizedText: "大限入于疾厄宫，凶煞交加，防沉疴暗疾缠绵之患。",
    modernExplanation: "大运步入疾厄宫，代表十年身心抗压力较弱，劳逸结合为上，静守避灾以防急慢性健康隐患。",
    conditionSchema: {
      "type": "annual_trigger",
      "domain": "健康",
      "check": "malefic_in_domain"
},
    effectSchema: {
      "scoreDelta": -15,
      "confidenceBase": 84,
      "aspect": "健康"
},
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "限入疾厄病符考"
  },
  {
    ruleId: "XMSY_VER_163",
    chapter: "卷九·大限推步考",
    originalText: "大限至于迁移宫驿马合动而利于远行开辟新域",
    normalizedText: "大限至于迁移宫，驿马合动，而利于远行、开辟新域。",
    modernExplanation: "大运大势落入迁移宫，代表主外行旅、异国发展及变换行业多能大有成效，得动中取财之益。",
    conditionSchema: {
      "type": "annual_trigger",
      "domain": "迁移",
      "check": "limit_in_strong_state"
},
    effectSchema: {
      "scoreDelta": 15,
      "confidenceBase": 85,
      "aspect": "迁移"
},
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "限临迁移驿马考"
  },
  {
    ruleId: "XMSY_VER_164",
    chapter: "卷九·大限推步考",
    originalText: "大限入于官禄宫文昌显赫主功名腾达擢升之喜",
    normalizedText: "大限入于官禄宫，文昌显赫，主功名腾达、擢升之喜。",
    modernExplanation: "大势行经官禄本垣，主事业运强，掌控大权，利于评级晋升、大展宏图或考试登科。",
    conditionSchema: {
      "type": "annual_trigger",
      "domain": "官运",
      "check": "limit_in_strong_state"
},
    effectSchema: {
      "scoreDelta": 18,
      "confidenceBase": 88,
      "aspect": "官运"
},
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "限入官禄功名考"
  },
  {
    ruleId: "XMSY_VER_165",
    chapter: "卷九·大限推步考",
    originalText: "大限临于财帛宫禄勋高照主财源广进积聚丰盈",
    normalizedText: "大限临于财帛宫，禄勋高照，主财源广进、积聚丰盈。",
    modernExplanation: "大运限入财位，主财富获取渠道拓宽，收益水涨船高，商业运筹帷幄极易取得丰厚果实。",
    conditionSchema: {
      "type": "annual_trigger",
      "domain": "财富",
      "check": "limit_in_strong_state"
},
    effectSchema: {
      "scoreDelta": 17,
      "confidenceBase": 87,
      "aspect": "财富"
},
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "限临财帛正财考"
  },
  {
    ruleId: "XMSY_VER_166",
    chapter: "卷九·大限推步考",
    originalText: "大限行入兄弟宫同侪贵人相扶利合伙共事之举",
    normalizedText: "大限行入兄弟宫，同侪贵人相扶，利合伙共事之举。",
    modernExplanation: "大运交会于兄弟宫垣，社交磁场以志同道合者为主，多有同侪相帮、联手合作求取成果之喜。",
    conditionSchema: {
      "type": "annual_trigger",
      "domain": "兄弟",
      "check": "limit_in_strong_state"
},
    effectSchema: {
      "scoreDelta": 14,
      "confidenceBase": 82,
      "aspect": "兄弟"
},
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "限行手足同侪考"
  },
  {
    ruleId: "XMSY_VER_167",
    chapter: "卷九·大限推步考",
    originalText: "大限入父母宫祖荫福德深厚深得长辈提携之恩",
    normalizedText: "大限入父母宫，祖荫福德深厚，深得长辈提携之恩。",
    modernExplanation: "大限落入相貌（父母）宫，代表此运多承蒙长辈恩惠，或在国家政令、领导扶持下取得良机。",
    conditionSchema: {
      "type": "annual_trigger",
      "domain": "父母",
      "check": "limit_in_strong_state"
},
    effectSchema: {
      "scoreDelta": 13,
      "confidenceBase": 80,
      "aspect": "父母"
},
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "限入父母祖荫考"
  },
  {
    ruleId: "XMSY_VER_168",
    chapter: "卷九·大限推步考",
    originalText: "大限入福德宫吉星拱照而主诸事祥和福泽深厚",
    normalizedText: "大限入福德宫，吉星拱照，而主诸事祥和、福泽深厚。",
    modernExplanation: "大限步入福德本垣，安稳少疾，心境通达，凡事常有险处逢生之大福庇护，精神大为充实。",
    conditionSchema: {
      "type": "annual_trigger",
      "domain": "婚姻",
      "check": "limit_in_strong_state"
},
    effectSchema: {
      "scoreDelta": 15,
      "confidenceBase": 84,
      "aspect": "婚姻"
},
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "限入福德长寿考"
  },
  {
    ruleId: "XMSY_VER_169",
    chapter: "卷九·大限推步考",
    originalText: "夜生人限值太阴吉曜光华皎洁多得女性贵人相助",
    normalizedText: "夜生人限值太阴吉曜，光华皎洁，多得女性贵人相助。",
    modernExplanation: "太阴在夜间得令生辉，夜生人行此限主感情细腻温和，贵人得力，事业财富多在稳健中攀升。",
    conditionSchema: {
      "type": "star_state",
      "star": "太阴",
      "isDaytime": false,
      "minBrightness": "明"
},
    effectSchema: {
      "scoreDelta": 15,
      "confidenceBase": 85,
      "aspect": "综合"
},
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "夜生阴德考"
  },
  {
    ruleId: "XMSY_VER_170",
    chapter: "卷九·大限推步考",
    originalText: "日生人限逢太阳主星照临主加官进爵声名显赫",
    normalizedText: "日生人限逢太阳主星照临，主加官进爵、声名显赫。",
    modernExplanation: "日生人限临太阳庙旺，如红日冉冉升起，主名声威望、官运考级大成，凡事皆能大显气势。",
    conditionSchema: {
      "type": "star_state",
      "star": "太阳",
      "isDaytime": true,
      "minBrightness": "明"
},
    effectSchema: {
      "scoreDelta": 16,
      "confidenceBase": 86,
      "aspect": "官运"
},
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "日生阳德考"
  },
  {
    ruleId: "XMSY_VER_171",
    chapter: "卷九·日月交辉考",
    originalText: "日月同宫守于一垣而一身造化非凡心性通明矣",
    normalizedText: "日月同宫守于一垣，而一身造化非凡，心性通明矣。",
    modernExplanation: "本命日月同宫，主心智非凡，极具悟性，能兼顾现实与理想追求，一生必有某领域的卓著成就。",
    conditionSchema: {
      "type": "aspect_pattern",
      "pattern": "conjunction",
      "stars": [
            "太阳",
            "太阴"
      ]
},
    effectSchema: {
      "scoreDelta": 15,
      "confidenceBase": 84,
      "aspect": "综合"
},
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "日月同垣歌"
  },
  {
    ruleId: "XMSY_VER_172",
    chapter: "卷九·日月交辉考",
    originalText: "日月三合而拱照于命身主少年得志而文采斐然",
    normalizedText: "日月三合而拱照于命身，主少年得志而文采斐然。",
    modernExplanation: "本命日月照拱三方，天资聪颖，多得祖荫及名师器重，学业事业早期即能崭露头角。",
    conditionSchema: {
      "type": "aspect_pattern",
      "pattern": "trine",
      "stars": [
            "太阳",
            "太阴",
            "命宫"
      ]
},
    effectSchema: {
      "scoreDelta": 18,
      "confidenceBase": 88,
      "aspect": "官运"
},
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "日月拱照功名考"
  },
  {
    ruleId: "XMSY_VER_173",
    chapter: "卷九·日月交辉考",
    originalText: "太阳照命而为日生人贵气凛然光大门闾之吉象",
    normalizedText: "太阳照命而为日生人，贵气凛然，光大门闾之吉象。",
    modernExplanation: "太阳当空照命，主性格光明磊落，具领袖群伦之气质，一生多掌社会公家实权，门庭生辉。",
    conditionSchema: {
      "type": "star_state",
      "star": "太阳",
      "inPalace": "命宫",
      "isDaytime": true
},
    effectSchema: {
      "scoreDelta": 20,
      "confidenceBase": 90,
      "aspect": "官运"
},
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "太阳入命昼生歌"
  },
  {
    ruleId: "XMSY_VER_174",
    chapter: "卷九·日月交辉考",
    originalText: "太阴照命而为夜生人行事清雅家私丰盈之吉格",
    normalizedText: "太阴照命而为夜生人，行事清雅，家私丰盈之吉格。",
    modernExplanation: "太阴温润守命，主生平多得母系福泽，艺术、文学天资独特，理财稳健有度，衣禄恒昌。",
    conditionSchema: {
      "type": "star_state",
      "star": "太阴",
      "inPalace": "命宫",
      "isDaytime": false
},
    effectSchema: {
      "scoreDelta": 18,
      "confidenceBase": 88,
      "aspect": "财富"
},
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "太阴入命夜生歌"
  },
  {
    ruleId: "XMSY_VER_175",
    chapter: "卷九·日月交辉考",
    originalText: "日月左右夹辅命身而多得达官显贵相扶之贵格",
    normalizedText: "日月左右夹辅命身，而多得达官显贵相扶之贵格。",
    modernExplanation: "日月相夹命宫，谓之‘日月夹命格’，主平生多逢得天独厚之社会大局机缘，多遇强人提携。",
    conditionSchema: {
      "type": "aspect_pattern",
      "pattern": "sandwich",
      "target": "命宫",
      "stars": [
            "太阳",
            "太阴"
      ]
},
    effectSchema: {
      "scoreDelta": 22,
      "confidenceBase": 92,
      "aspect": "综合"
},
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "日月夹命富贵格"
  },
  {
    ruleId: "XMSY_VER_176",
    chapter: "卷九·日月交辉考",
    originalText: "日月对冲而照临水火相战防性躁而多变及目疾",
    normalizedText: "日月对冲而照临，水火相战，防性躁而多变及目疾。",
    modernExplanation: "本命日月相冲，水火战激，做事易虎头蛇尾、性格冷热多变，行运防眼病或心脑血管敏感。",
    conditionSchema: {
      "type": "aspect_pattern",
      "pattern": "clash",
      "stars": [
            "太阳",
            "太阴"
      ]
},
    effectSchema: {
      "scoreDelta": -10,
      "confidenceBase": 80,
      "aspect": "健康"
},
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "日月对冲水火歌"
  },
  {
    ruleId: "XMSY_VER_177",
    chapter: "卷九·日月交辉考",
    originalText: "罗计薄蚀而掩蔽日月之光华主暗疾眼障之忧虞",
    normalizedText: "罗计薄蚀，而掩蔽日月之光华，主暗疾眼障之忧虞。",
    modernExplanation: "本命盘中日月近距离遭遇罗计遮蔽（薄蚀），代表性格有隐蔽压抑之处，事业防小人作祟，健康防暗疾。",
    conditionSchema: {
      "type": "aspect_pattern",
      "pattern": "eclipse_conjunction"
},
    effectSchema: {
      "scoreDelta": -15,
      "confidenceBase": 85,
      "aspect": "健康"
},
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "罗计薄蚀眼目歌"
  },
  {
    ruleId: "XMSY_VER_178",
    chapter: "卷九·日月交辉考",
    originalText: "日出扶桑太阳居于东垣生机勃发而功名皆有望",
    normalizedText: "日出扶桑，太阳居于东垣，生机勃发而功名皆有望。",
    modernExplanation: "太阳处于春令上升之地，生命力极其明艳，极利考试功名及行政要职，福寿双全之基。",
    conditionSchema: {
      "type": "star_state",
      "star": "太阳",
      "inPhysicalPalaces": [
            "卯",
            "辰",
            "巳"
      ]
},
    effectSchema: {
      "scoreDelta": 14,
      "confidenceBase": 82,
      "aspect": "官运"
},
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "日出扶桑局"
  },
  {
    ruleId: "XMSY_VER_179",
    chapter: "卷九·日月交辉考",
    originalText: "月落沧海太阴居于西垣夜气清扬月色清亮皎洁",
    normalizedText: "月落沧海，太阴居于西垣，夜气清扬，月色清亮皎洁。",
    modernExplanation: "太阴居西方酉、戌、亥夜旺之位，生财有道，主心思细腻聪慧，利商旅及多产业规划积聚。",
    conditionSchema: {
      "type": "star_state",
      "star": "太阴",
      "inPhysicalPalaces": [
            "酉",
            "戌",
            "亥"
      ]
},
    effectSchema: {
      "scoreDelta": 14,
      "confidenceBase": 82,
      "aspect": "财富"
},
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "月落沧海局"
  },
  {
    ruleId: "XMSY_VER_180",
    chapter: "卷九·日月交辉考",
    originalText: "太阳落夜而太阴在昼分野颠倒运星失令而无光",
    normalizedText: "太阳落夜而太阴在昼，分野颠倒，运星失令而无光。",
    modernExplanation: "分野相背，主一生运势多有“怀才不遇”或费尽心力方见成果之象，防人际暗耗，凡事踏实为上。",
    conditionSchema: {
      "type": "star_state",
      "star": "太阳",
      "isDaytime": false
},
    effectSchema: {
      "scoreDelta": -8,
      "confidenceBase": 78,
      "aspect": "综合"
},
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "日月分野失令歌"
  },
  {
    ruleId: "XMSY_VER_181",
    chapter: "卷九·宫主生克论",
    originalText: "命宫主星归垣而得位守护根基深固而百祸难侵",
    normalizedText: "命宫主星归垣而得位守护，根基深固而百祸难侵。",
    modernExplanation: "本命守护星回到自身管辖的宫位，主后天体质与应变能力大为增强，平生少大灾。",
    conditionSchema: {
      "type": "house_domain",
      "domain": "命宫",
      "check": "ruler_in_domain"
},
    effectSchema: {
      "scoreDelta": 16,
      "confidenceBase": 86,
      "aspect": "综合"
},
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "命主入垣考"
  },
  {
    ruleId: "XMSY_VER_182",
    chapter: "卷九·宫主生克论",
    originalText: "财帛宫主受克刑对冲财源多有阻而防破耗之失",
    normalizedText: "财帛宫主受克刑对冲，财源多有阻而防破耗之失。",
    modernExplanation: "财帛主星落宫不佳受克，代表求财当以正财、实业为主，大忌投机、豪赌及盲目作保。",
    conditionSchema: {
      "type": "house_domain",
      "domain": "财富",
      "check": "ruler_clashed"
},
    effectSchema: {
      "scoreDelta": -15,
      "confidenceBase": 84,
      "aspect": "财富"
},
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "财帛主受克考"
  },
  {
    ruleId: "XMSY_VER_183",
    chapter: "卷九·宫主生克论",
    originalText: "夫妻宫主入本宫得位守护主配偶贤淑琴瑟和鸣",
    normalizedText: "夫妻宫主入本宫得位守护，主配偶贤淑、琴瑟和鸣。",
    modernExplanation: "夫妻主星状态清吉入本垣，主婚姻有根基，单身者多逢有责任心之正缘，琴瑟和鸣之美。",
    conditionSchema: {
      "type": "house_domain",
      "domain": "婚姻",
      "check": "ruler_in_domain"
},
    effectSchema: {
      "scoreDelta": 15,
      "confidenceBase": 85,
      "aspect": "婚姻"
},
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "妻妾主入垣考"
  },
  {
    ruleId: "XMSY_VER_184",
    chapter: "卷九·宫主生克论",
    originalText: "官禄宫主归垣得位主事业运通达大掌权柄之格",
    normalizedText: "官禄宫主归垣得位，主事业运通达、大掌权柄之格。",
    modernExplanation: "官禄主星状态清高本宫守护，代表有突出的事业抱负，利于身兼组织要职，大掌决策实权。",
    conditionSchema: {
      "type": "house_domain",
      "domain": "官运",
      "check": "ruler_in_domain"
},
    effectSchema: {
      "scoreDelta": 17,
      "confidenceBase": 87,
      "aspect": "官运"
},
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "官禄主入垣考"
  },
  {
    ruleId: "XMSY_VER_185",
    chapter: "卷九·宫主生克论",
    originalText: "田宅宫主归垣得位主家宅安宁大吉祖产丰厚之象",
    normalizedText: "田宅宫主归垣得位，主家宅安宁大吉、祖产丰厚之象。",
    modernExplanation: "田宅主归垣守护，主一生购置房产、安居置业极为顺遂，家底丰厚，家宅安宁稳固。",
    conditionSchema: {
      "type": "house_domain",
      "domain": "家庭",
      "check": "ruler_in_domain"
},
    effectSchema: {
      "scoreDelta": 15,
      "confidenceBase": 85,
      "aspect": "家庭"
},
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "田宅主归位考"
  },
  {
    ruleId: "XMSY_VER_186",
    chapter: "卷九·宫主生克论",
    originalText: "男女宫主归垣得位主子嗣皆贤达聪慧家声大振",
    normalizedText: "男女宫主归垣得位，主子嗣皆贤达聪慧、家声大振。",
    modernExplanation: "男女（子女）宫主得地入垣，主子嗣聪颖安泰，儿女将来多有学业事业造就，承欢膝下。",
    conditionSchema: {
      "type": "house_domain",
      "domain": "子女",
      "check": "ruler_in_domain"
},
    effectSchema: {
      "scoreDelta": 16,
      "confidenceBase": 86,
      "aspect": "子女"
},
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "男女主入垣考"
  },
  {
    ruleId: "XMSY_VER_187",
    chapter: "卷九·宫主生克论",
    originalText: "疾厄宫主受克对冲元气耗损防体弱而旧疾缠绵",
    normalizedText: "疾厄宫主受克对冲，元气耗损，防体弱而旧疾缠绵。",
    modernExplanation: "疾厄主受克，一生体质当防敏感，行运不佳时宜保重休息，勿盲目超负荷消耗精力。",
    conditionSchema: {
      "type": "house_domain",
      "domain": "健康",
      "check": "ruler_clashed"
},
    effectSchema: {
      "scoreDelta": -14,
      "confidenceBase": 82,
      "aspect": "健康"
},
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "疾厄主受刑考"
  },
  {
    ruleId: "XMSY_VER_188",
    chapter: "卷九·宫主生克论",
    originalText: "迁移宫主归垣得位主出外而远行异地施展之利",
    normalizedText: "迁移宫主归垣得位，主出外而远行、异地施展之利。",
    modernExplanation: "迁移主星入本宫，平生多有出差远行之机遇，外邦异域环境极利大展拳脚，名利有收。",
    conditionSchema: {
      "type": "house_domain",
      "domain": "迁移",
      "check": "ruler_in_domain"
},
    effectSchema: {
      "scoreDelta": 14,
      "confidenceBase": 82,
      "aspect": "迁移"
},
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "迁移主归位考"
  },
  {
    ruleId: "XMSY_VER_189",
    chapter: "卷九·宫主生克论",
    originalText: "福德宫主归垣得地守护主一生福泽绵长清安泰",
    normalizedText: "福德宫主归垣得地守护，主一生福泽绵长、清安泰。",
    modernExplanation: "福德主守护本宫，代表生平福分深厚，心境长保平和长寿，极易逢凶化吉安稳度过风波。",
    conditionSchema: {
      "type": "house_domain",
      "domain": "福德",
      "check": "ruler_in_domain"
},
    effectSchema: {
      "scoreDelta": 15,
      "confidenceBase": 84,
      "aspect": "综合"
},
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "福德主归垣考"
  },
  {
    ruleId: "XMSY_VER_190",
    chapter: "卷九·宫主生克论",
    originalText: "兄弟宫主归垣守护主手足情深厚同侪相帮之象",
    normalizedText: "兄弟宫主归垣守护，主手足情深厚、同侪相帮之象。",
    modernExplanation: "兄弟宫守护星入垣，代表平生多得贵人同辈、手足亲友在艰难处鼎力扶持，社交磁场清吉。",
    conditionSchema: {
      "type": "house_domain",
      "domain": "兄弟",
      "check": "ruler_in_domain"
},
    effectSchema: {
      "scoreDelta": 14,
      "confidenceBase": 82,
      "aspect": "兄弟"
},
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "兄弟主归垣考"
  },
  {
    ruleId: "XMSY_VER_191",
    chapter: "卷九·天星制化歌",
    originalText: "岁星木星照临于命宫生机畅达而贵人扶助不绝",
    normalizedText: "岁星木星照临于命宫，生机畅达而贵人扶助不绝。",
    modernExplanation: "木星照命，性格仁慈，人缘极其深厚，行限遇阻时多能得贵人解围，平安度过难关。",
    conditionSchema: {
      "type": "star_state",
      "star": "木星",
      "inPalace": "命宫"
},
    effectSchema: {
      "scoreDelta": 16,
      "confidenceBase": 85,
      "aspect": "综合"
},
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "木星命宫考"
  },
  {
    ruleId: "XMSY_VER_192",
    chapter: "卷九·天星制化歌",
    originalText: "荧惑火星逆行而犯命心性躁急防是非磕碰之灾",
    normalizedText: "荧惑火星逆行而犯命，心性躁急，防是非磕碰之灾。",
    modernExplanation: "逆行火星临命，主心性较烈，作风急躁，行运防磕碰、口舌纠纷或因冲动而决策失误。",
    conditionSchema: {
      "type": "star_state",
      "star": "火星",
      "inPalace": "命宫",
      "isRetrograde": true
},
    effectSchema: {
      "scoreDelta": -14,
      "confidenceBase": 82,
      "aspect": "健康"
},
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "荧惑逆照命考"
  },
  {
    ruleId: "XMSY_VER_193",
    chapter: "卷九·天星制化歌",
    originalText: "镇星土星临命而性沉稳坚忍缓图行事终能大成",
    normalizedText: "镇星土星临命而性沉稳坚忍，缓图行事，终能大成。",
    modernExplanation: "土星守命，虽然求名求财过程较为缓慢吃力，但其人性格坚毅，能负重致远大器晚成。",
    conditionSchema: {
      "type": "star_state",
      "star": "土星",
      "inPalace": "命宫"
},
    effectSchema: {
      "scoreDelta": 12,
      "confidenceBase": 80,
      "aspect": "综合"
},
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "镇星命宫考"
  },
  {
    ruleId: "XMSY_VER_194",
    chapter: "卷九·天星制化歌",
    originalText: "太白金星居官禄宫掌刑名而威权雷厉声名远播",
    normalizedText: "太白金星居官禄宫，掌刑名而威权，雷厉声名远播。",
    modernExplanation: "金星居官禄，利于法务、管理、工程科技等行业大施才能，作风果敢威严，决策执行力强。",
    conditionSchema: {
      "type": "star_state",
      "star": "金星",
      "inPalace": "官禄"
},
    effectSchema: {
      "scoreDelta": 16,
      "confidenceBase": 85,
      "aspect": "官运"
},
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "太白官禄考"
  },
  {
    ruleId: "XMSY_VER_195",
    chapter: "卷九·天星制化歌",
    originalText: "辰星水星临财帛宫而心智灵慧偏财广进之吉兆",
    normalizedText: "辰星水星临财帛宫，而心智灵慧，偏财广进之吉兆。",
    modernExplanation: "水星守护财位，心智极其聪敏，擅长商务拓展、谈判、金融运作，多偏财与巧思进财之兆。",
    conditionSchema: {
      "type": "star_state",
      "star": "水星",
      "inPalace": "财帛"
},
    effectSchema: {
      "scoreDelta": 15,
      "confidenceBase": 84,
      "aspect": "财富"
},
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "辰星财帛考"
  },
  {
    ruleId: "XMSY_VER_196",
    chapter: "卷九·天星制化歌",
    originalText: "紫气临福德宫而生性高雅淡泊福报自天降之命",
    normalizedText: "紫气临福德宫，而生性高雅淡泊，福报自天降之命。",
    modernExplanation: "紫气临福德，主一生性格高雅仁慈，名利之外多得精神宁静，身体康健，险处往往有福荫解围。",
    conditionSchema: {
      "type": "star_state",
      "star": "紫气",
      "inPalace": "福德"
},
    effectSchema: {
      "scoreDelta": 14,
      "confidenceBase": 82,
      "aspect": "综合"
},
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "紫气福德考"
  },
  {
    ruleId: "XMSY_VER_197",
    chapter: "卷九·天星制化歌",
    originalText: "月孛临于疾厄宫防血脉暗疾及下焦沉疴之忧患",
    normalizedText: "月孛临于疾厄宫，防血脉暗疾及下焦沉疴之忧患。",
    modernExplanation: "月孛临疾厄，后天体质防血液循环及下焦敏感，岁运犯煞交会之年多保重休息为要。",
    conditionSchema: {
      "type": "star_state",
      "star": "月孛",
      "inPalace": "疾厄"
},
    effectSchema: {
      "scoreDelta": -14,
      "confidenceBase": 82,
      "aspect": "健康"
},
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "月孛疾厄考"
  },
  {
    ruleId: "XMSY_VER_198",
    chapter: "卷九·天星制化歌",
    originalText: "罗睺落于迁移宫出外行事雷厉风行利动中谋事",
    normalizedText: "罗睺落于迁移宫，出外行事雷厉风行，利动中谋事。",
    modernExplanation: "罗睺入迁移，主外出求财心急胆大，极利开创异国市场、奔波行商之局，多在外有施展拳脚之美。",
    conditionSchema: {
      "type": "star_state",
      "star": "罗睺",
      "inPalace": "迁移"
},
    effectSchema: {
      "scoreDelta": 13,
      "confidenceBase": 80,
      "aspect": "迁移"
},
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "罗睺迁移考"
  },
  {
    ruleId: "XMSY_VER_199",
    chapter: "卷九·天星制化歌",
    originalText: "计都落于男女宫求嗣当宜缓晚得子女方为吉兆",
    normalizedText: "计都落于男女宫，求嗣当宜缓，晚得子女方为吉兆。",
    modernExplanation: "计都入子女宫，求孕备孕宜缓不宜急，晚得儿女为吉，对子女管教宜耐心引导，长成方能成器。",
    conditionSchema: {
      "type": "star_state",
      "star": "计都",
      "inPalace": "男女"
},
    effectSchema: {
      "scoreDelta": -10,
      "confidenceBase": 78,
      "aspect": "子女"
},
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "计都男女考"
  },
  {
    ruleId: "XMSY_VER_200",
    chapter: "卷九·天星制化歌",
    originalText: "命度主星归垣守护命宫一身富贵气数非凡之格",
    normalizedText: "命度主星归垣守护命宫，一身富贵，气数非凡之格。",
    modernExplanation: "根本度主星守护命垣，主人格深厚，百祸不浸，行运顺遂，能建大功立大业，富贵双全。",
    conditionSchema: {
      "type": "house_domain",
      "domain": "命宫",
      "check": "ruler_in_domain"
},
    effectSchema: {
      "scoreDelta": 20,
      "confidenceBase": 90,
      "aspect": "综合"
},
    conflictRules: [],
    overrideRules: [],
    sourceVerification: "inferred",
    canScore: true,
    verificationNote: "命度主入垣考"
  }
];
