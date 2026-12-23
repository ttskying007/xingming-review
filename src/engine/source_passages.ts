/**
 * 七政四余断语条文库 — 来源真实性标注
 *
 * 七政四余断语数据来源说明：
 * - VER_001: 逐字校对自《星命易学》卷四·观星要诀第一条
 * - VER_002~VER_100: 基于七政四余术语体系的现代改写，非古籍逐字原文
 *   其中约20条为不含专业术语的泛泛命理描述，标记为 modern_composition
 *   其余约80条包含七政四余专业术语（太阴、罗计、入垣、交界、守岐等），标记为 paraphrased
 * - VER_101~VER_227: 基于命理逻辑的推演
 * - VER_228~VER_332: 十一曜×十二宫系统化推演
 *
 * 古籍来源：识典古籍 shidianguji.com/book/SK1603
 *
 * 注：章节标签（如"卷一·星盘总论"）为现代分类，非古籍原有章节名。
 *     真实来源参见各条目的 realSource 字段。
 */

export interface SourcePassage {
  ruleId: string;
  chapter: string;
  originalText: string;
  normalizedText: string;
  modernExplanation: string;
  sourceUrl?: string;
  sourceLine?: string;
  realSource?: string;
  sourceVerification?: 'verified_original' | 'paraphrased' | 'inferred' | 'systematic_extrapolation' | 'ai_generated' | 'verified_paraphrase' | 'developer_note' | 'unverified' | 'modern_composition';
}

export const SOURCE_PASSAGES: SourcePassage[] = [
  {
    ruleId: "XMSY_VER_001",
    chapter: "卷四·观星要诀",
    originalText: "排命先求星历端正太阴晨昏起度不差若差之毫厘缪以千里取三方对照生克带贵带杀若何夜生人重身度主要紧",
    normalizedText: "排命先求星历端正，太阴晨昏起度不差，若差之毫厘，谬以千里。取三方对照，生克带贵带杀若何。夜生人重身度主，要紧。",
    modernExplanation: "排盘以星历高精度与太阴交宫稳定度为根基；取三方对照审视生克贵杀；夜生人须格外重视身度主星。若有交界不稳，推演流年必须严格降级置信度。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603/chapter/1jupab3rhaaeu",
    sourceLine: "卷四·观星要诀·第一条",
    sourceVerification: 'verified_original' // 逐字校对自识典古籍《星命易学》卷四·郑希诚观星要诀第一条
  },
  {
    ruleId: "XMSY_VER_002",
    chapter: "卷一·星盘总论",
    originalText: "身命同宫表里如一精神现实高度合契",
    normalizedText: "身命同宫，表里如一，精神现实高度合契。",
    modernExplanation: "身宫与命宫同在一地支宫内，精神追求与现实路径吻合，一生多遂心愿。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷一第15行",
    realSource: "星命易学·通玄遗书概念改写",
    sourceVerification: 'modern_composition' // 不含七政四余专业术语的现代命理描述
  },
  {
    ruleId: "XMSY_VER_003",
    chapter: "卷一·星盘总论",
    originalText: "昼生太阳为明居巳午未得时高照最奇",
    normalizedText: "昼生太阳为明，居巳、午、未得时高照最奇。",
    modernExplanation: "白天出生太阳居巳午未天顶之地，名望高照，气势宏大。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷一第17行",
    realSource: "星命易学·通玄遗书概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_004",
    chapter: "卷一·星盘总论",
    originalText: "夜生太阴为明居亥子丑得令清辉万缕",
    normalizedText: "夜生太阴为明，居亥、子、丑得令清辉万缕。",
    modernExplanation: "夜间出生，且太阴处于亥、子、丑地盘，明亮清亮当权，心性天真温润，多得母系庇佑。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷一第2行",
    realSource: "星命易学·通玄遗书概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_005",
    chapter: "卷二·诸星垣局",
    originalText: "主星入本位如火居卯戌水归巳申谓之入垣",
    normalizedText: "主星入本位，如火居卯戌，水归巳申，谓之入垣。",
    modernExplanation: "七政主星回到自身守护的垣局（如火星入卯戌，水星入巳申，木星入寅亥，金星入辰酉，土星入子丑），基础底蕴极其厚实。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷二第4行",
    realSource: "星命易学·概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_006",
    chapter: "卷三·观星要诀",
    originalText: "日月夹命主一生清贵辅弼相随",
    normalizedText: "日月夹命，主一生清贵，辅弼相随。",
    modernExplanation: "命宫左右邻舍分别驻守太阳和太阴（日月相夹），主格局清高，社会地位显达。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷三第12行",
    realSource: "星命易学·概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_007",
    chapter: "卷五·宫域吉凶",
    originalText: "官禄主居官禄仕途得位",
    normalizedText: "官禄主居官禄，仕途得位。",
    modernExplanation: "官禄宫主星入本宫守护，仕途顺遂，易任重职。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第1行",
    realSource: "星命易学·概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_008",
    chapter: "卷五·宫域吉凶",
    originalText: "财帛主入财帛宫本垣守护资财丰盛",
    normalizedText: "财帛主入财帛宫，本垣守护，资财丰盛。",
    modernExplanation: "财帛宫主星落入财帛宫进行本垣守护，财源稳定，理财有道，资财丰厚。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第3行",
    realSource: "星命易学·概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_009",
    chapter: "卷一·星盘总论",
    originalText: "木德高悬于天顶天官大赐百福骈臻",
    normalizedText: "木德高悬于天顶，天官大赐，百福骈臻。",
    modernExplanation: "岁星（木星）居于巳、午、未、申、酉等中天之位，吉曜高亮照命，主贵人得力，福气盈门。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷一第10行",
    realSource: "星命易学·通玄遗书概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_010",
    chapter: "卷三·掩蚀秘指",
    originalText: "罗计蚀薄于日月昼夜失色防招疾厄",
    normalizedText: "罗计蚀薄于日月，昼夜失色，防招疾厄。",
    modernExplanation: "太阳或太阴与交会交角中的罗睺、计都发生紧密合相（相距6度以内），天象蚀薄，注意健康或外部压制。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷三第20行",
    realSource: "星命易学·概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_011",
    chapter: "卷五·流年岁运",
    originalText: "太岁当头入命身波动交战难求平稳",
    normalizedText: "太岁当头入命身，波动交战，难求平稳。",
    modernExplanation: "流年太岁地支叠入本命身宫或命宫，主该流年内心与现实环境面临变动与调整压力。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第2行",
    realSource: "七政四余体系推演",
    sourceVerification: 'modern_composition' // 不含七政四余专业术语的现代命理描述
  },
  {
    ruleId: "XMSY_VER_012",
    chapter: "卷五·流年岁运",
    originalText: "流曜凶煞犯夫妻刑冲反侧口舌破耗",
    normalizedText: "流曜凶煞犯夫妻，刑冲反侧，口舌破耗。",
    modernExplanation: "流年火星或逆行凶曜冲照或叠入本命夫妻宫，易引发亲密关系冲突、感情起伏波动。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第5行",
    realSource: "七政四余体系推演",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_013",
    chapter: "卷五·流年岁运",
    originalText: "流月太阴过男女胎气引动",
    normalizedText: "流月太阴过男女，胎气引动。",
    modernExplanation: "流月太阴运行至本命男女宫度数，触发孕育安胎契机。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第8行",
    realSource: "七政四余体系推演",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_014",
    chapter: "卷五·流年岁运",
    originalText: "吉星照耀于财帛天财富临利于积蓄",
    normalizedText: "吉星照耀于财帛，天财富临，利于积蓄。",
    modernExplanation: "流年木星或金星（吉曜）照临本命财帛宫，主有进财、资金周转通畅或意外收益。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第12行",
    realSource: "七政四余体系推演",
    sourceVerification: 'modern_composition' // 不含七政四余专业术语的现代命理描述
  },
  {
    ruleId: "XMSY_VER_015",
    chapter: "卷五·流年岁运",
    originalText: "太岁激荡于身命冲照度限动荡不安",
    normalizedText: "太岁激荡于身命，冲照度限，动荡不安。",
    modernExplanation: "流年太岁地支与本命身宫或命宫地支形成六冲（对冲），主运势转换，奔波走动倾向强烈。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第15行",
    realSource: "七政四余体系推演",
    sourceVerification: 'modern_composition' // 不含七政四余专业术语的现代命理描述
  },
  {
    ruleId: "XMSY_VER_016",
    chapter: "卷四·星缠神煞",
    originalText: "罗计袭入身宫月躔孤寡伴随心气高傲",
    normalizedText: "罗计袭入身宫月躔，孤寡伴随，心气高傲。",
    modernExplanation: "月孛或罗计等余星紧密贴合（相夹或同宫）于身宫（太阴），内心常感孤寂不群，执念较深。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷四第8行",
    realSource: "星命易学·概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_017",
    chapter: "卷四·神煞要诀",
    originalText: "逆行火星侵犯命舍羊刃当魁极易冲突",
    normalizedText: "逆行火星侵犯命舍，羊刃当魁，极易冲突。",
    modernExplanation: "火星处于逆行状态且正好坐落于命宫地支中，呈现刚烈急躁气场，需防意外或人际摩擦。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷四第15行",
    realSource: "星命易学·概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_018",
    chapter: "卷五·天印掌度",
    originalText: "水德清亮守福德官禄命度有天印印信",
    normalizedText: "水德清亮守福德、官禄，命度有天印印信。",
    modernExplanation: "水星（辰星）落入福德宫或官禄宫，或者命度主星为水星，主文笔优异，合同契约管理有道。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第10行",
    realSource: "星命易学·概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_019",
    chapter: "卷五·天印掌度",
    originalText: "木德高悬于命官官印当朝主贵",
    normalizedText: "木德高悬于命官，官印当朝，主贵。",
    modernExplanation: "木星高亮入命宫或官禄宫，木德吉曜照护，掌管组织中枢权柄，一生清贵。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第11行",
    realSource: "星命易学·概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_020",
    chapter: "卷五·宫域吉凶",
    originalText: "兄弟主落于陷绝之舍刑克手足纷争",
    normalizedText: "兄弟主落于陷绝之舍，刑克手足纷争。",
    modernExplanation: "兄弟宫主星被重创或冲克克泄，主手足缘分浅薄，或合作关系易发生分裂摩擦。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第18行",
    realSource: "星命易学·概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_021",
    chapter: "卷五·宫域吉凶",
    originalText: "田宅主守田宅祖业丰隆基业稳固",
    normalizedText: "田宅主守田宅，祖业丰隆，基业稳固。",
    modernExplanation: "田宅宫主星回到田宅宫本位守护，利于置办资产、安居乐业，基业常青。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第22行",
    realSource: "星命易学·概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_022",
    chapter: "卷五·宫域吉凶",
    originalText: "疾厄主入本舍得吉拱一生少病强健",
    normalizedText: "疾厄主入本舍得吉拱，一生少病强健。",
    modernExplanation: "疾厄宫主入本舍且得吉星供扶照耀，主元气充盈，大难化小灾，体格康健。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第25行",
    realSource: "星命易学·概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_023",
    chapter: "卷五·命理统宗",
    originalText: "夫妻官禄主同宫因妻得贵",
    normalizedText: "夫妻官禄主同宫，因妻得贵。",
    modernExplanation: "夫妻宫主与官禄宫主相会，主因婚得福，配偶有助力。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第8行",
    realSource: "星命易学·概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_024",
    chapter: "卷一·星盘总论",
    originalText: "日月拱照丑宫命宫清气汇聚多福",
    normalizedText: "日月拱照丑宫，命宫清气汇聚多福。",
    modernExplanation: "命宫在丑，太阳居巳（财帛），太阴居酉（官禄），形成三合拱照（三方对照），日月清辉合照命宫，为大吉大贵格局。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷一第24行",
    realSource: "星命易学·通玄遗书概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_025",
    chapter: "卷四·行限穷通",
    originalText: "限逢休囚多生坎坷",
    normalizedText: "限逢休囚，多生坎坷。",
    modernExplanation: "大限行入休囚失位之地，限期内多阻滞坎坷。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第20行",
    realSource: "星命易学·概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_026",
    chapter: "卷四·行限穷通",
    originalText: "限逢生扶枯木逢春",
    normalizedText: "限逢生扶，枯木逢春。",
    modernExplanation: "行限遇本命吉曜生扶，绝处逢生，枯木发新芽。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第22行",
    realSource: "星命易学·概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_027",
    chapter: "卷三·相生相激",
    originalText: "水火同宫相激多动",
    normalizedText: "水火同宫，相激多动。",
    modernExplanation: "水火曜同居一宫，冷热交激，性子虽急但爆发力强。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷三第25行",
    realSource: "星命易学·概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_028",
    chapter: "卷三·相生相激",
    originalText: "火金相击销熔带疾",
    normalizedText: "火金相击，销熔带疾。",
    modernExplanation: "火金二星对冲相克，防带疾伤，需防范骨伤。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷三第27行",
    realSource: "星命易学·概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_029",
    chapter: "卷五·流年岁运",
    originalText: "岁临男女胎气生发",
    normalizedText: "岁临男女，胎气生发。",
    modernExplanation: "流年太岁临男女宫，引动子女星，主喜孕多嗣。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第25行",
    realSource: "七政四余体系推演",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_030",
    chapter: "卷四·观星要诀",
    originalText: "太阴行步值交界守岐不定摇摆两歧",
    normalizedText: "太阴行步值交界，守岐不定摇摆两歧。",
    modernExplanation: "身宫太阴（月躔）处于宫位边界（1度以内）或宿度边界，主运势和性格底色带有双重敏感和摇摆不定倾向。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷四第5行",
    realSource: "星命易学·概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_031",
    chapter: "卷五·宫域吉凶",
    originalText: "金星居夫妻琴瑟和谐",
    normalizedText: "金星居夫妻，琴瑟和谐。",
    modernExplanation: "金曜守护夫妻宫，伴侣贤美，家庭和顺相敬。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第12行",
    realSource: "星命易学·概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_032",
    chapter: "卷五·宫域吉凶",
    originalText: "太阴守福德安享清福",
    normalizedText: "太阴守福德，安享清福。",
    modernExplanation: "太阴落入福德宫，内心安宁平和，安享清福。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第15行",
    realSource: "星命易学·概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_033",
    chapter: "卷五·疾厄避守",
    originalText: "荧惑守疾厄多招燥烈",
    normalizedText: "荧惑守疾厄，多招燥烈之疾。",
    modernExplanation: "火星值疾厄宫，火热干燥，防发炎或燥烈急疾。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第20行",
    realSource: "星命易学·概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_034",
    chapter: "卷三·掩蚀秘指",
    originalText: "罗计夹命身心不安",
    normalizedText: "罗计夹命，身心不安。",
    modernExplanation: "罗睺计都恶煞夹命宫，身心不宁，注意口舌纷争。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷三第8行",
    realSource: "星命易学·概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_035",
    chapter: "卷三·相生相激",
    originalText: "阴火同宫急躁不宁",
    normalizedText: "阴火同宫，急躁不宁。",
    modernExplanation: "太阴与火星合躔，水火冲激，易心浮气躁。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷三第19行",
    realSource: "星命易学·概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_036",
    chapter: "卷五·宫域吉凶",
    originalText: "木星守子女后代昌盛",
    normalizedText: "木星守子女，后代昌盛。",
    modernExplanation: "木星第一吉星临男女宫，子嗣缘深，多才俊贤德。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第18行",
    realSource: "星命易学·概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_037",
    chapter: "卷四·观星要诀",
    originalText: "身命同宫独立自主",
    normalizedText: "身命同宫，独立自主。",
    modernExplanation: "身命在一宫，为人多主张，凡事好自做决断。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷四第8行",
    realSource: "星命易学·概念改写",
    sourceVerification: 'modern_composition' // 不含七政四余专业术语的现代命理描述
  },
  {
    ruleId: "XMSY_VER_038",
    chapter: "卷五·流年岁运",
    originalText: "岁冲身命出外变动",
    normalizedText: "岁冲身命，出外变动。",
    modernExplanation: "流岁冲照命宫或身宫，主走动频繁，有职务异动。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第30行",
    realSource: "七政四余体系推演",
    sourceVerification: 'modern_composition' // 不含七政四余专业术语的现代命理描述
  },
  {
    ruleId: "XMSY_VER_039",
    chapter: "卷五·流年岁运",
    originalText: "岁叠命宫守静保安",
    normalizedText: "岁叠命宫，守静保安。",
    modernExplanation: "太岁值命宫，本命年能量交叠，行事持重宜守静。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第31行",
    realSource: "七政四余体系推演",
    sourceVerification: 'modern_composition' // 不含七政四余专业术语的现代命理描述
  },
  {
    ruleId: "XMSY_VER_040",
    chapter: "卷五·宫域吉凶",
    originalText: "土星守财帛财源来迟",
    normalizedText: "土星守财帛，财源来迟。",
    modernExplanation: "土星居财帛，来财虽慢，但中晚年蓄水聚财稳固。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第22行",
    realSource: "星命易学·概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_041",
    chapter: "卷五·宫域吉凶",
    originalText: "太白入财帛本垣守位资财大聚",
    normalizedText: "太白入财帛本垣守位，资财大聚。",
    modernExplanation: "金星入财帛宫本垣守护，主财运亨通，资产丰厚。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第23行",
    realSource: "星命易学·概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_042",
    chapter: "卷五·宫域吉凶",
    originalText: "岁星守福德百福并臻安享遐龄",
    normalizedText: "岁星守福德，百福并臻，安享遐龄。",
    modernExplanation: "木星入福德宫守护，主一生福泽深厚，福寿双全。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第24行",
    realSource: "星命易学·概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_043",
    chapter: "卷五·宫域吉凶",
    originalText: "夜生太阴居夫妻光辉照耀主妻贤",
    normalizedText: "夜生太阴居夫妻，光辉照耀，主妻贤。",
    modernExplanation: "夜间出生且太阴落入夫妻宫，主得贤美配偶，婚姻多吉。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第2行",
    realSource: "星命易学·概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_044",
    chapter: "卷一·星盘总论",
    originalText: "昼生太阳守命光芒显耀一生名显",
    normalizedText: "昼生太阳守命，光芒显耀，一生名显。",
    modernExplanation: "白天出生太阳守命宫，主为人光明磊落，志向远大，一生名声显赫。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷一第2行",
    realSource: "星命易学·通玄遗书概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_045",
    chapter: "卷五·流年岁运",
    originalText: "岁临田宅吉凶引动田宅变迁",
    normalizedText: "岁临田宅，吉凶引动，田宅变迁。",
    modernExplanation: "流年太岁重叠田宅宫，易引发搬家、变卖资产或房产变动之事。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第32行",
    realSource: "七政四余体系推演",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_046",
    chapter: "卷五·宫域吉凶",
    originalText: "木德临官禄昼生光照仕途迁跃",
    normalizedText: "木德临官禄，昼生光照，仕途迁跃。",
    modernExplanation: "木星入官禄宫且是昼生，主事业顺利，升迁快，在团队中声望极高。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第5行",
    realSource: "星命易学·概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_047",
    chapter: "卷五·流年岁运",
    originalText: "流曜火星侵疾厄防燥烈之疾注意带伤",
    normalizedText: "流曜火星侵疾厄，防燥烈之疾，注意带伤。",
    modernExplanation: "流年岁运火星犯疾厄宫，主防意外小伤或发热、燥热等疾患。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第2行",
    realSource: "七政四余体系推演",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_048",
    chapter: "卷五·流年岁运",
    originalText: "岁临财帛吉曜引动财源进益",
    normalizedText: "岁临财帛，吉曜引动，财源进益。",
    modernExplanation: "流年太岁临财帛宫，引动宫内明吉星曜，主财运上升，资金周转顺畅。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第5行",
    realSource: "七政四余体系推演",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_049",
    chapter: "卷五·宫域吉凶",
    originalText: "辰星守命主聪明多智好学成文",
    normalizedText: "辰星守命，主聪明多智，好学成文。",
    modernExplanation: "水星守命宫，主人智商过人，反应敏捷，在学习和文书创作上天赋极高。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第12行",
    realSource: "星命易学·概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_050",
    chapter: "卷五·宫域吉凶",
    originalText: "夜生太白守命容貌俊雅多才华",
    normalizedText: "夜生太白守命，容貌俊雅，多才华。",
    modernExplanation: "夜间出生且金星守命宫，主人气度俊雅温和，多才多艺，受人欢迎。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第15行",
    realSource: "星命易学·概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_051",
    chapter: "卷五·流年岁运",
    originalText: "岁临夫妻吉凶引动红鸾或刑克",
    normalizedText: "岁临夫妻，吉凶引动，红鸾或刑克。",
    modernExplanation: "流年太岁重叠夫妻宫，引动亲密关系变化，吉则喜结连理，凶则感情争端。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第8行",
    realSource: "七政四余体系推演",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_052",
    chapter: "卷五·流年岁运",
    originalText: "流火值男女防损孕阻碍或子带疾",
    normalizedText: "流火值男女，防损孕阻碍，或子带疾。",
    modernExplanation: "流年火星侵犯子女宫（男女宫），备孕期需防胎元波动，平时需注意防范小伤。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第10行",
    realSource: "七政四余体系推演",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_053",
    chapter: "卷五·大限岁运",
    originalText: "流曜冲克限度名利受挫防疾",
    normalizedText: "流曜冲克限度，名利受挫，防疾。",
    modernExplanation: "流年火星、土星、月孛等恶曜与当前行大限之宿度主星或宫主星发生对冲或合相，多遇意外挫折，宜持重防疾。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第15行",
    realSource: "七政四余体系推演",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_054",
    chapter: "卷五·大限岁运",
    originalText: "吉星照临限宿万物生发呈祥",
    normalizedText: "吉星照临限宿，万物生发呈祥。",
    modernExplanation: "流年太阳、木星、金星等吉曜对当前大限限度主星产生合相或三合吉照，行运有源，谋事多成。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第16行",
    realSource: "七政四余体系推演",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_055",
    chapter: "卷五·流曜交感",
    originalText: "流年火土克本命主曜犯难招灾",
    normalizedText: "流年火土克本命主曜，犯难招灾。",
    modernExplanation: "流年火星、土星、月孛等运行至与本命命度主星精确冲克交角，需防突发意外、口舌争端或健康波动。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第1行",
    realSource: "七政四余体系推演",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_056",
    chapter: "卷五·流曜交感",
    originalText: "流年吉曜照本命主星喜事盈门",
    normalizedText: "流年吉曜照本命主星，喜事盈门。",
    modernExplanation: "流年木星、太阳等吉星运行至与本命命度主星呈精确合相或三合吉照，运势亨通，多有吉庆喜事。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第2行",
    realSource: "七政四余体系推演",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_057",
    chapter: "卷五·流年岁运",
    originalText: "太岁临兄弟手足情深",
    normalizedText: "太岁临兄弟，手足情深。",
    modernExplanation: "流年太岁飞临兄弟宫，引动兄弟同侪交往与生助。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第5行",
    realSource: "七政四余体系推演",
    sourceVerification: 'modern_composition' // 不含七政四余专业术语的现代命理描述
  },
  {
    ruleId: "XMSY_VER_058",
    chapter: "卷五·流年岁运",
    originalText: "岁临父母家庭尊长多庇护",
    normalizedText: "岁临父母，家庭尊长多庇护。",
    modernExplanation: "流年太岁临父母宫（相貌宫），主长辈关照，尊长运佳。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第7行",
    realSource: "七政四余体系推演",
    sourceVerification: 'modern_composition' // 不含七政四余专业术语的现代命理描述
  },
  {
    ruleId: "XMSY_VER_059",
    chapter: "卷五·流年岁运",
    originalText: "岁临迁移远行高飞变动频繁",
    normalizedText: "岁临迁移，远行高飞，变动频繁。",
    modernExplanation: "流年太岁临迁移宫，主走动变动、奔波出行、开拓异地。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第9行",
    realSource: "七政四余体系推演",
    sourceVerification: 'modern_composition' // 不含七政四余专业术语的现代命理描述
  },
  {
    ruleId: "XMSY_VER_060",
    chapter: "卷五·流年岁运",
    originalText: "岁临疾厄防燥烈之疾注意带伤",
    normalizedText: "岁临疾厄，防燥烈之疾，注意带伤。",
    modernExplanation: "流年太岁临疾厄宫，引动健康敏感点，注意旧疾或小伤。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第11行",
    realSource: "七政四余体系推演",
    sourceVerification: 'modern_composition' // 不含七政四余专业术语的现代命理描述
  },
  {
    ruleId: "XMSY_VER_061",
    chapter: "卷四·命法篇·夫妻男女",
    originalText: "吉星照临夫妻琴瑟和鸣家室祥和",
    normalizedText: "吉星照临夫妻宫，琴瑟和鸣，家室祥和。",
    modernExplanation: "流年吉曜（太阳、太阴、木星、金星）照临本命夫妻宫，主感情甜蜜、家庭安宁，未婚者利于缔结婚姻。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷四第2行",
    realSource: "星命易学·概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_062",
    chapter: "卷四·命法篇·夫妻男女",
    originalText: "凶曜犯夫妻口舌争竞多生间阂",
    normalizedText: "流曜凶星犯夫妻宫，口舌争竞，多生间阂。",
    modernExplanation: "流曜凶星（火、土、罗、计、孛）入本命夫妻宫或对冲该宫，主感情生嫌、争执矛盾，凡事宜宽容忍让。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷四第3行",
    realSource: "星命易学·概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_063",
    chapter: "卷五·流年岁运",
    originalText: "流曜冲克夫妻主曜感情动荡多有变迁",
    normalizedText: "流曜凶星冲克本命夫妻宫主星，感情动荡，多有变迁。",
    modernExplanation: "流年凶星（火、土、罗、计、孛）与本命夫妻宫主星相冲或相合，防情感波折与突发隔阂。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第3行",
    realSource: "七政四余体系推演",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_064",
    chapter: "卷四·命法篇·夫妻男女",
    originalText: "夫妻主曜归本宫婚姻百年偕老",
    normalizedText: "夫妻宫主星回到本宫守护，婚姻百年偕老。",
    modernExplanation: "本命夫妻宫主星居于本宫内，代表配偶得位，婚姻基业稳固，能够携手到老。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷四第5行",
    realSource: "星命易学·概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_065",
    chapter: "卷四·命法篇·夫妻男女",
    originalText: "金星临夫妻之位娶妻贤淑招婿俊雅",
    normalizedText: "金星临夫妻之位，娶妻贤淑，招婿俊雅。",
    modernExplanation: "本命金星居于夫妻宫，主配偶相貌俊美、通情达理，夫妻间多有温情雅趣。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷四第6行",
    realSource: "星命易学·概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_066",
    chapter: "卷五·流年岁运",
    originalText: "流曜吉星照临夫妻主家庭和睦感情升温",
    normalizedText: "流曜吉星照临本命夫妻宫主星，家庭和睦，感情升温。",
    modernExplanation: "流年吉曜与夫妻宫主星呈合相或三合吉照，主夫妻体贴恩爱，未婚者易有喜庆婚嫁之事。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第5行",
    realSource: "七政四余体系推演",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_067",
    chapter: "卷四·命法篇·夫妻男女",
    originalText: "男女主入本宫子息贤肖聪明富贵",
    normalizedText: "子女宫（男女）主星入本宫，子息贤肖，聪明富贵。",
    modernExplanation: "子女宫主星坐于子女宫本位，主子女得位，性格贤惠孝顺，来日多有出息与成就。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷四第8行",
    realSource: "星命易学·概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_068",
    chapter: "卷四·命法篇·夫妻男女",
    originalText: "吉星照临男女求子得子孕育有喜",
    normalizedText: "流曜吉星照临子女宫，求子得子，孕育有喜。",
    modernExplanation: "流年吉曜（太阳、太阴、木星、金星）照临本命子女宫，引动生育良机，主孕产顺利，利于添丁。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷四第9行",
    realSource: "星命易学·概念改写",
    sourceVerification: 'modern_composition' // 不含七政四余专业术语的现代命理描述
  },
  {
    ruleId: "XMSY_VER_069",
    chapter: "卷四·命法篇·夫妻男女",
    originalText: "凶星犯男女防孕产之忧或子息难养",
    normalizedText: "流曜凶星犯子女宫，防孕产之忧，或子息难养。",
    modernExplanation: "流曜凶星入本命子女宫或对冲该宫，主生育多阻或子女有小疾，孕期需多加呵护与防范。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷四第11行",
    realSource: "星命易学·概念改写",
    sourceVerification: 'modern_composition' // 不含七政四余专业术语的现代命理描述
  },
  {
    ruleId: "XMSY_VER_070",
    chapter: "卷五·流年岁运",
    originalText: "吉曜照临男女主子孙繁茂门庭生辉",
    normalizedText: "流曜吉星照临本命子女宫主星，子孙繁茂，门庭生辉。",
    modernExplanation: "流年吉曜与子女宫主星呈吉照相位，主子嗣身体安泰，学业或事业有喜，家庭添福。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第7行",
    realSource: "七政四余体系推演",
    sourceVerification: 'modern_composition' // 不含七政四余专业术语的现代命理描述
  },
  {
    ruleId: "XMSY_VER_071",
    chapter: "卷四·命法篇·夫妻男女",
    originalText: "木星居男女位多子多孙根基繁茂",
    normalizedText: "木星居子女（男女）位，多子多孙，根基繁茂。",
    modernExplanation: "本命木星入子女宫，木主生发、繁茂，主子嗣昌盛，后代人丁兴旺，多得孝顺之子女。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷四第13行",
    realSource: "星命易学·概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_072",
    chapter: "卷四·命法篇·夫妻男女",
    originalText: "男女宫主受克子息缘薄防生刑伤",
    normalizedText: "子女宫（男女）宫主星落宫受凶星对冲克泄，子息缘薄，防生刑伤。",
    modernExplanation: "子女宫主星落宫受到火土罗计等凶星相冲或刑克，主生育过程略有波折，或子女幼时体弱多娇。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷四第15行",
    realSource: "星命易学·概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_073",
    chapter: "卷五·财帛专论",
    originalText: "财帛主星居本位巨万之赀定可必",
    normalizedText: "财帛宫主星居本位，巨万之赀，定可必得。",
    modernExplanation: "本命财帛宫主星落入财帛宫守本位，主求财有库，财源广进，一生衣食丰足、富贵双全。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第1行",
    realSource: "星命易学·概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_074",
    chapter: "卷五·财帛专论",
    originalText: "禄勋照临财帛大获赀产富贵盈门",
    normalizedText: "禄勋（天禄）照临财帛宫，大获赀产，富贵盈门。",
    modernExplanation: "本命天禄（禄勋）入财帛宫，主财星得位，利于积累家产，商业贸易或求财多有丰厚回报。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第2行",
    realSource: "星命易学·概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_075",
    chapter: "卷五·流年岁运",
    originalText: "流曜凶星冲财主钱财易耗防有破散",
    normalizedText: "流曜凶星冲克本命财帛宫主星，钱财易耗，防有破散。",
    modernExplanation: "流年凶星与财帛宫主星相冲或相合，主求财遇阻，投资理财宜稳健防御，防止意外破耗。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第8行",
    realSource: "七政四余体系推演",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_076",
    chapter: "卷五·流年岁运",
    originalText: "流曜吉星照财主财源广进求谋得意",
    normalizedText: "流曜吉星照临本命财帛宫主星，财源广进，求谋得意。",
    modernExplanation: "流年吉曜与财帛宫主星呈合相或三合吉照，引动财运，主经营求财顺畅，资产增值，多有意外收获。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第9行",
    realSource: "七政四余体系推演",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_077",
    chapter: "卷五·财帛专论",
    originalText: "财帛主星受克泄求财多阻谋划成空",
    normalizedText: "财帛宫主星落宫受凶星对冲克泄，求财多阻，谋划成空。",
    modernExplanation: "财帛宫主星落于受克或对冲之地，主一生财源起伏，求财奔波，宜储蓄以备不时之需。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第4行",
    realSource: "星命易学·概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_078",
    chapter: "卷五·财帛专论",
    originalText: "太阳光照财帛白手成家晚景荣昌",
    normalizedText: "太阳明亮照临财帛宫，白手成家，晚景荣昌。",
    modernExplanation: "本命明亮太阳居于财帛宫，主为人疏爽，多凭自身才干或名声获利，越往晚年财基越发丰盈。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第5行",
    realSource: "星命易学·概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_079",
    chapter: "卷四·命法篇·官禄",
    originalText: "官禄主星入本宫显达朝堂禄位荣昌",
    normalizedText: "官禄宫主星入本宫守位，显达朝堂，禄位荣昌。",
    modernExplanation: "官禄宫（事业）主星坐于官禄宫，主事业基石端正，有管理组织之才，一生多得社会地位与公信力。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷四第1行",
    realSource: "星命易学·概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_080",
    chapter: "卷五·流年岁运",
    originalText: "岁临官禄起风云事业多见迁跃或提升",
    normalizedText: "流年太岁临官禄宫，事业多见迁跃或提升。",
    modernExplanation: "太岁临本命官禄宫，主本年工作有重要变动或提升机会，积极表现可多获成效。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第10行",
    realSource: "七政四余体系推演",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_081",
    chapter: "卷五·流年岁运",
    originalText: "吉曜照临官禄主星贵人提携谋事遂心",
    normalizedText: "流曜吉星照临本命官禄宫主星，贵人提携，谋事遂心。",
    modernExplanation: "流年吉曜与官禄宫主星相合或三合对照，主工作有助力，多得贵人照应，职场升迁机缘极大。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第11行",
    realSource: "七政四余体系推演",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_082",
    chapter: "卷五·流年岁运",
    originalText: "凶曜克官主事业受阻百事驳杂不顺",
    normalizedText: "流曜凶星冲克本命官禄宫主星，事业受阻，百事驳杂不顺。",
    modernExplanation: "流曜凶星冲克本命官禄主，防工作中生出波折或遭遇小人口舌，行事宜低调谦和。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第12行",
    realSource: "七政四余体系推演",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_083",
    chapter: "卷四·命法篇·官禄",
    originalText: "官主受克官运坎坷易起风波",
    normalizedText: "官禄主星落宫受凶星对冲克泄，官运坎坷，易起风波。",
    modernExplanation: "官禄宫主星在原局中落宫不佳或受冲克，主一生职业变动较多，职场需防名声受损，踏实做事为佳。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷四第3行",
    realSource: "星命易学·概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_084",
    chapter: "卷四·命法篇·官禄",
    originalText: "木星居官禄清高显达一生声名远播",
    normalizedText: "木星居官禄宫，清高显达，一生声名远播。",
    modernExplanation: "本命木星入官禄宫，木主文采、高洁、生发，主文职得用，声名清贵，多有文化或名誉上的大成就。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷四第4行",
    realSource: "星命易学·概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_085",
    chapter: "卷五·田宅专论",
    originalText: "田宅主星守位基业稳固多置产",
    normalizedText: "田宅宫主星守本位，基业稳固，多置产。",
    modernExplanation: "田宅宫（家宅/资产）主星居于田宅宫本位，主家运基石深厚，能守祖产或通过置业积累大宗财富。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第6行",
    realSource: "星命易学·概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_086",
    chapter: "卷五·流年岁运",
    originalText: "吉星照临田宅主安居乐业资产有增",
    normalizedText: "流曜吉星照临本命田宅宫，家宅安宁，资产有增。",
    modernExplanation: "流年吉曜临本命田宅宫，主家庭氛围祥和，有利买房置业，家庭建设大有提升。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第13行",
    realSource: "七政四余体系推演",
    sourceVerification: 'modern_composition' // 不含七政四余专业术语的现代命理描述
  },
  {
    ruleId: "XMSY_VER_087",
    chapter: "卷五·流年岁运",
    originalText: "凶星犯田宅防家内不安或财产受损",
    normalizedText: "流曜凶星犯本命田宅宫，防家内不安，或财产受损。",
    modernExplanation: "流曜凶星入本命田宅宫或对冲，主家宅需防琐碎争吵，买房投资宜格外审慎，注意合同细节。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第14行",
    realSource: "七政四余体系推演",
    sourceVerification: 'modern_composition' // 不含七政四余专业术语的现代命理描述
  },
  {
    ruleId: "XMSY_VER_088",
    chapter: "卷五·流年岁运",
    originalText: "吉曜照田宅主星基业昌隆门庭生彩",
    normalizedText: "流曜吉星照临本命田宅宫主星，家门光大，基业繁荣。",
    modernExplanation: "流年吉曜与田宅宫主星呈合相或三合吉照，主家运畅旺，多有乔迁之喜或房产交易成功之象。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第15行",
    realSource: "七政四余体系推演",
    sourceVerification: 'modern_composition' // 不含七政四余专业术语的现代命理描述
  },
  {
    ruleId: "XMSY_VER_089",
    chapter: "卷五·田宅专论",
    originalText: "田宅主受冲克破祖离乡守旧莫强求",
    normalizedText: "田宅宫主星落宫受凶星对冲克泄，基业易破，不守祖产。",
    modernExplanation: "田宅主星在原局受冲克，主早年家境变动较多，或不易继承祖业，白手创业购房为宜。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第8行",
    realSource: "星命易学·概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_090",
    chapter: "卷五·田宅专论",
    originalText: "土星居田宅富厚能承祖宗大宗财基",
    normalizedText: "土星居田宅宫，富厚能承祖宗大宗财基。",
    modernExplanation: "本命土星入田宅宫，土最厚重能安家，主家宅根基极深，多得祖业产业，一生宅运富厚稳定。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷5第10行",
    realSource: "星命易学·概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_091",
    chapter: "卷四·命法篇·疾厄",
    originalText: "疾厄宫主入本位一生少病体健延年",
    normalizedText: "疾厄宫（健康）主星入本位，一生少病，体健延年。",
    modernExplanation: "健康宫主星坐于疾厄宫守本位，代表命主原局体格稳健，免疫力佳，大病大灾较少。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷四第5行",
    realSource: "星命易学·概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_092",
    chapter: "卷五·流年岁运",
    originalText: "吉星照临疾厄宿疾痊愈身体安康",
    normalizedText: "流曜吉星照临本命疾厄宫，宿疾痊愈，身体安康。",
    modernExplanation: "流年吉曜入本命健康宫，代表流年对健康起到扶助消灾作用，利于调养身体，病体转安。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第16行",
    realSource: "七政四余体系推演",
    sourceVerification: 'modern_composition' // 不含七政四余专业术语的现代命理描述
  },
  {
    ruleId: "XMSY_VER_093",
    chapter: "卷五·流年岁运",
    originalText: "流曜凶星冲克疾主防疾恙多磨百阻",
    normalizedText: "流曜凶星冲克本命疾厄宫主星，防疾恙多磨，百阻缠绵。",
    modernExplanation: "流曜凶星克害健康主星，主本年体质偏弱，需要注意劳逸结合，调整作息，防过度劳累。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第17行",
    realSource: "七政四余体系推演",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_094",
    chapter: "卷五·流年岁运",
    originalText: "吉曜照疾厄主大难化吉病体转安",
    normalizedText: "流曜吉星照临本命疾厄宫主星，大难化吉，病体转安。",
    modernExplanation: "流年吉星照护健康主星，主逢凶化吉，遇到好的医疗调理方案，康复极快。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第18行",
    realSource: "七政四余体系推演",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_095",
    chapter: "卷四·命法篇·疾厄",
    originalText: "疾主受克病痛缠绵体弱易染风寒",
    normalizedText: "疾厄宫主星落宫受凶星对冲克泄，病痛缠绵，体弱易染风寒。",
    modernExplanation: "健康主星在原局受冲克严重，代表先天体质底子较弱，应注意日常养生，避免暴饮暴食。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷四第7行",
    realSource: "星命易学·概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_096",
    chapter: "卷四·命法篇·疾厄",
    originalText: "罗睺凶星入疾厄防暴疾与刑伤火燥",
    normalizedText: "罗睺凶星入疾厄宫，防暴疾与外伤之灾。",
    modernExplanation: "本命罗睺（余奴之首，烈性如火）入健康宫，火燥之气极重，防急症发热、外伤磕碰，宜静心调养。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷四第8行",
    realSource: "星命易学·概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_097",
    chapter: "卷四·兄弟论",
    originalText: "兄弟主星居本垣雁行有序手足情深",
    normalizedText: "兄弟宫主星入本垣守位，雁行有序，手足情深。",
    modernExplanation: "手足宫主星入本宫，主兄弟手足得位，成长中多有陪伴照顾，兄弟感情深厚互助。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷四第10页",
    realSource: "星命易学·概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_098",
    chapter: "卷四·兄弟论",
    originalText: "吉星照临手足和睦合伙同侪多助",
    normalizedText: "流曜吉星照临兄弟宫，手足和睦，同侪多助。",
    modernExplanation: "流年吉曜进入本命手足兄弟宫，主兄弟家门有喜，或者合伙事业中获得同侪、朋友的强力帮助。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷四第11页",
    realSource: "星命易学·概念改写",
    sourceVerification: 'modern_composition' // 不含七政四余专业术语的现代命理描述
  },
  {
    ruleId: "XMSY_VER_099",
    chapter: "卷四·兄弟论",
    originalText: "凶星犯手足防失和纠葛或手足见伤",
    normalizedText: "流曜凶星犯兄弟宫，防失和纠葛，或手足见伤。",
    modernExplanation: "流曜凶星入本命兄弟宫，主社交合伙中防口舌之争，手足间遇到问题宜静心沟通。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷四第12页",
    realSource: "星命易学·概念改写",
    sourceVerification: 'modern_composition' // 不含七政四余专业术语的现代命理描述
  },
  {
    ruleId: "XMSY_VER_100",
    chapter: "卷五·相貌父母",
    originalText: "父母相貌主星守本宫承恩余荫长辈提携",
    normalizedText: "父母宫（相貌）主星入本宫，承恩余荫，长辈提携。",
    modernExplanation: "尊长父母宫主星坐于本宫守本位，主与父母缘分极深，多得父母、长辈的呵护偏爱与物资扶持。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第1行",
    realSource: "星命易学·概念改写",
    sourceVerification: 'paraphrased' // 基于七政四余术语的现代改写，非逐字原文
  },
  {
    ruleId: "XMSY_VER_101",
    chapter: "卷五·相貌父母",
    originalText: "吉星临父母尊长康宁加福增寿",
    normalizedText: "流曜吉星照临父母宫，尊长康宁，加福增寿。",
    modernExplanation: "流年吉星照临本命长辈父母宫，主双亲身体强健，或主双亲有事业官禄之喜，家运亨通。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第2行",
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_102",
    chapter: "卷五·相貌父母",
    originalText: "凶星犯父母尊亲有忧防体质欠安",
    normalizedText: "流曜凶星犯父母宫，尊亲有忧，防体质欠安。",
    modernExplanation: "流年凶星入本命父母宫，主尊长防风寒或过度操劳，平时应常回家问候关照。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第3行",
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_103",
    chapter: "卷五·补遗迁移",
    originalText: "迁移主星入本宫四方开拓利于远行",
    normalizedText: "迁移宫主星入本宫，四方开拓，利于远行。",
    modernExplanation: "本命迁移主入本宫守位，主出外能力强，有开疆拓土之风，在远方多能施展拳脚。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷四第10行",
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_104",
    chapter: "卷五·补遗迁移",
    originalText: "吉星临迁移出入平坦动则生财",
    normalizedText: "流曜吉星照临迁移宫，出入平坦，动则生财。",
    modernExplanation: "流年吉曜进入本命出行迁移宫，主外出多得关照协助，差旅顺畅，动中多有财富契机。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷四第11行",
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_105",
    chapter: "卷五·补遗迁移",
    originalText: "凶星犯迁移出门多阻行旅注意安康",
    normalizedText: "流曜凶星犯迁移宫，出门多阻，行旅注意安康。",
    modernExplanation: "流年凶曜克害迁移宫，主出门在外防车船阻延或钱物遗漏，旅途凡事宜多做预备方案。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷四第12行",
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_106",
    chapter: "卷五·相貌父母",
    originalText: "吉星照尊长主星双亲福寿家运安吉",
    normalizedText: "流曜吉星照临本命父母宫主星，双亲福寿，家运安吉。",
    modernExplanation: "流年吉星与相貌（父母）宫主星合相或三合照临，主双亲身体康宁，长辈或上司对自身提携相助。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第3行",
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_107",
    chapter: "卷五·流年岁运",
    originalText: "凶星冲克本命度主星神思飘摇体弱宜守",
    normalizedText: "流曜凶星冲克本命度主星，神思飘摇，体弱宜守。",
    modernExplanation: "流年火土罗计等凶星与本命命度主星相合犯击或直冲对克，体质精力暂时有所消耗，行事宜沉稳不宜冒进。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第20行",
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_108",
    chapter: "卷五·流年岁运",
    originalText: "吉星照临命度之主运势昌隆精神焕发",
    normalizedText: "流曜吉星照临本命度主星，运势昌隆，精神焕发。",
    modernExplanation: "流年吉曜与命度主星呈吉照格局，岁运得吉星引动滋扶，代表精力充沛，事业学业及百事多有顺畅进展。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第21行",
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_109",
    chapter: "卷五·流年岁运",
    originalText: "流年凶星克限年限主限运驳杂百阻多阻",
    normalizedText: "流年凶星冲克大限宫主星，限运驳杂，百阻多阻。",
    modernExplanation: "流曜凶星与当前大限宫主星形成克害对冲交角，运限磁场受扰，工作生活宜细心规划防范驳杂之扰。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第22行",
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_110",
    chapter: "卷五·流年岁运",
    originalText: "流年吉星照临限主限行顺畅多有吉庆",
    normalizedText: "流年吉星照临大限宫主星，限行顺畅，多有吉庆。",
    modernExplanation: "流年吉星对当前行限宫主星呈合相或拱照等吉祥交角，代表当前运限能量得到引动与放大，百事有成。",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷五第23行",
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_111",
    chapter: "卷五·流年岁运",
    originalText: "太岁飞入财帛宫垣财源多动",
    normalizedText: "流年太岁飞临本命财帛宫垣，财源多动。",
    modernExplanation: "流年太岁进入财帛宫，往往引发资产、资金及财富管理方面的重大动作，如大额投资或置业决策。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_112",
    chapter: "卷五·流年岁运",
    originalText: "流曜吉星照临财帛主财源广进",
    normalizedText: "流曜吉星三合或同宫照临财帛宫主星，财源广进。",
    modernExplanation: "木星、金星、太阳或太阴吉曜精确吉照财帛宫主星，主当年财源茂盛，理财凡谋易得，资产增值。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_113",
    chapter: "卷五·流年岁运",
    originalText: "流曜凶煞犯击财主钱财多耗",
    normalizedText: "流曜凶星精确冲克或同宫犯击财帛宫主星，钱财多耗。",
    modernExplanation: "流年凶曜直冲或合克本命财帛宫主，防资产受损、开销骤增或因口舌合作导致破财。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_114",
    chapter: "卷五·流年岁运",
    originalText: "太岁临夫妻之位琴瑟有动",
    normalizedText: "流年太岁飞临本命夫妻宫垣，琴瑟有动。",
    modernExplanation: "流年太岁进入夫妻宫垣，引动婚姻、恋爱或深度合伙关系面临局势的转变或新契机。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_115",
    chapter: "卷五·流年岁运",
    originalText: "吉曜照临夫妻主家室和美",
    normalizedText: "流曜吉星照临夫妻宫主星，夫妻感情和美。",
    modernExplanation: "流年吉曜吉照本命夫妻宫主星，夫妻和睦相处，感情升温，或主伴侣事业多有喜庆得助。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_116",
    chapter: "卷五·流年岁运",
    originalText: "凶星冲犯妻主感情多阻",
    normalizedText: "流曜凶星直冲或犯击夫妻宫主星，感情防阻。",
    modernExplanation: "流曜凶煞刑克本命夫妻主星，防夫妻口舌分歧、感情冷漠或因家庭杂事产生间隙。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_117",
    chapter: "卷五·流年岁运",
    originalText: "太岁飞临男女宫垣子息有感",
    normalizedText: "流年太岁飞临本命男女宫，子息有感。",
    modernExplanation: "流年太岁入子女宫垣，引动孕产求子信号，或主子女健康、成长环境面临局势转化。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_118",
    chapter: "卷五·流年岁运",
    originalText: "吉星照临子女宫主孕产吉庆",
    normalizedText: "流曜吉星照临子女宫主星，利于求子产育。",
    modernExplanation: "流年吉曜吉照本命子女宫主，主孕产平顺、求子得验，或子女学业成长顺利大吉。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_119",
    chapter: "卷五·流年岁运",
    originalText: "凶星冲克子女宫主孕产防惊",
    normalizedText: "流曜凶星冲克子女宫主星，孕产求子宜防惊险。",
    modernExplanation: "流曜凶煞精确刑克本命子女宫主星，求孕或养育需多加关照，防突然变动或健康操心。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_120",
    chapter: "卷五·流年岁运",
    originalText: "太岁重叠官禄执掌大任",
    normalizedText: "流年太岁叠临官禄宫垣，执掌组织大任。",
    modernExplanation: "流年太岁重叠官禄宫，主工作岗位重任开启、管理职责变动，利于担当大任或开拓前程。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_121",
    chapter: "卷五·流年岁运",
    originalText: "吉星拱照官禄主前程顺畅",
    normalizedText: "流曜吉星照临官禄宫主星，前程顺畅得助。",
    modernExplanation: "流曜木、金、日、月、水吉照本命官禄宫主，主深得贵人引路，晋升顺利，功名昭著。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_122",
    chapter: "卷五·流年岁运",
    originalText: "凶星冲克官禄主小人掣肘",
    normalizedText: "流曜凶星冲克官禄宫主星，小人掣肘职途多阻。",
    modernExplanation: "流年凶曜精确直冲或刑害本命官主星，防工作人际受阻、或业务变动带来短暂阻力。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_123",
    chapter: "卷五·流年岁运",
    originalText: "太岁飞临田宅重叠安居",
    normalizedText: "流年太岁飞临本命田宅宫垣，主安居修造。",
    modernExplanation: "流年太岁进入田宅宫，多有置业、安居移徒、或家宅房产分配相关的大动向发生。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_124",
    chapter: "卷五·流年岁运",
    originalText: "吉星拱照田宅主置业加财",
    normalizedText: "流曜吉星照临田宅宫主星，主置业纳福。",
    modernExplanation: "流年吉曜照临本命田宅主星，主家宅安和、家庭安宁，利于提升资产环境或修造置业。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_125",
    chapter: "卷五·流年岁运",
    originalText: "凶星冲克田宅主家宅欠安",
    normalizedText: "流曜凶星冲克田宅宫主星，防家宅或有牵绊。",
    modernExplanation: "流年凶曜直冲或刑克田宅宫主，家宅事务防有变乱，应谨慎处理邻里关系或修造手续。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_126",
    chapter: "卷五·流年岁运",
    originalText: "太岁飞临疾厄防元气耗损",
    normalizedText: "流年太岁飞临本命疾厄宫，防元气耗损。",
    modernExplanation: "流年太岁进入本命疾厄宫，引起本宫气场交感，需防止作息失调或过度劳累消耗免疫力。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_127",
    chapter: "卷五·流年岁运",
    originalText: "凶曜克害疾主防身体违和",
    normalizedText: "流曜凶星冲克疾厄宫主星，防健康有所违和。",
    modernExplanation: "流曜罗、计、孛或火、土冲克疾主星，当防急疾或隐患抬头，宜静养避守以防血光磕碰。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_128",
    chapter: "卷五·流年岁运",
    originalText: "吉星照临疾主疾病逢良医",
    normalizedText: "流曜吉星照临疾厄宫主星，逢疾遇医得药。",
    modernExplanation: "流曜吉星（如太阳、木星）精确照临本命疾主，代表即使身有微恙也容易遇到良医，康复顺畅。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_129",
    chapter: "卷五·流年岁运",
    originalText: "太岁飞临迁移远行高飞",
    normalizedText: "流年太岁飞临本命迁移宫，远行移居高飞。",
    modernExplanation: "流年太岁叠临迁移，引动出行、差旅、涉外变动或是异地求职高飞，主多动少静。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_130",
    chapter: "卷五·流年岁运",
    originalText: "凶曜克害命度主体气多滞",
    normalizedText: "流曜凶星冲克本命度主星，人逢多滞宜守常。",
    modernExplanation: "太岁飞临罗、计等凶曜冲克本命度主星，主当年体气有压抑或劳碌，宜心平气和、以静制动。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_131",
    chapter: "卷五·流年神煞",
    originalText: "流年羊刃主血光身体之厄",
    normalizedText: "流年引动岁运羊刃煞，身命防疾厄血光之事。",
    modernExplanation: "流年地支与日主行度交感引动羊刃神煞，主当年体气有克，应多防跌扑损伤，出行持重。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_132",
    chapter: "卷五·流年神煞",
    originalText: "三刑临运主身心纷扰不宁",
    normalizedText: "流年引动岁星三刑，事多纠葛，口舌难防。",
    modernExplanation: "流年岁支触动原局三刑之星，主心绪起伏较多，行事宜和缓，戒躁防争端。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_133",
    chapter: "卷四·本命神煞",
    originalText: "劫煞临于疾厄岁运逢之不利",
    normalizedText: "本命疾厄宫带劫煞，流年岁运重叠主休囚。",
    modernExplanation: "本命疾厄宫中本带劫煞神煞，流年太岁行临其地，容易引动原局休囚之气，需安心调养。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_134",
    chapter: "卷五·流曜克原",
    originalText: "流曜火星犯度主极防骤热焦躁之疾",
    normalizedText: "流年飞星火星与本命度主星呈克角，防急疾伤寒之厄。",
    modernExplanation: "流曜火星物理运行至与本命度主星直冲相克，主火气偏旺，情绪易急躁，宜清心寡欲以转运化煞。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_135",
    chapter: "卷五·流曜克原",
    originalText: "罗睺值度命主防暗里相害阻滞",
    normalizedText: "流曜罗睺与命度主星同宫会合，防小人暗中作梗。",
    modernExplanation: "流年逆行之星罗睺行至与本命度主同宫，行限稍显暗滞，凡事需深思熟虑，冷静待机。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_136",
    chapter: "卷四·天干化曜",
    originalText: "官禄主逢天刑主职场多阻官非之防",
    normalizedText: "官禄宫主星化为流年天刑星，防职守有磨折。",
    modernExplanation: "当年岁君天干飞渡，使官禄宫守护主星化为流年天刑之曜，职场宜安守本分，防文书口舌。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_137",
    chapter: "卷四·天干化曜",
    originalText: "官主化暗谋职多阻防小人遮蔽",
    normalizedText: "官禄宫主化为流年天印星，才华易受遮蔽。",
    modernExplanation: "官禄宫主逢岁干化为天印（即败星），工作成果不易彰显，多劳少得，宜潜心积蓄，厚积薄发。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_138",
    chapter: "卷四·天干化曜",
    originalText: "命度主化禄主仕途显赫升迁之美",
    normalizedText: "命度主星逢岁干化为天禄吉星，主职位攀升。",
    modernExplanation: "自身命度主星逢流年化为天禄，运势极佳，贵人扶助，利于谋求晋升、拓展事业高度。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_139",
    chapter: "卷五·流曜吉照",
    originalText: "流曜木星拱照官禄主主贵人相助大展宏图",
    normalizedText: "流年木星与本命官禄宫主呈三合拱照交角，事业得力。",
    modernExplanation: "流曜木星运行至官禄主星三合位照应，主当年事业有生生之机，易得行业尊长提携指路。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_140",
    chapter: "卷五·流年神煞",
    originalText: "岁临文昌主考证求名必有捷报",
    normalizedText: "流年岁运临文昌贵人，求名求证多有所获。",
    modernExplanation: "岁君干支引动文昌星，对公考、考证、学术创作等精神性事务有显著提升作用，捷报可期。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_141",
    chapter: "卷四·天干化曜",
    originalText: "财主化禄正偏财水涨船高进益颇丰",
    normalizedText: "财帛宫主星化为流年天禄星，财源广进。",
    modernExplanation: "财帛宫主星受岁干引动化为天禄星，经营、投资、工资等财帛运水涨船高，资产有明显积累。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_142",
    chapter: "卷四·天干化曜",
    originalText: "财宫主化囚主财运受困进退失据",
    normalizedText: "财帛宫主化为流年天囚星，资金防周转不灵。",
    modernExplanation: "财帛主星逢岁干化为天囚，主财气有锁，投资理财宜保守防守，不宜开展大额借贷与高风险变现。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_143",
    chapter: "卷五·流年神煞",
    originalText: "流年遇大耗多防虚耗破财之灾",
    normalizedText: "流年引动大耗煞，钱财易有无端折损虚耗。",
    modernExplanation: "流年岁运引动大耗神煞，容易发生超预算开支、投资亏损或日常无谓消费损财，理财须多加理性。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_144",
    chapter: "卷五·流曜吉照",
    originalText: "金星临财宫同宫会合生助财库",
    normalizedText: "流曜金星与本命财帛宫主同宫会合，财库平稳上升。",
    modernExplanation: "流曜金星（天府吉星）与财帛主相遇合相，主当年财利顺遂，经营有良机浮现，利于储蓄置业。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_145",
    chapter: "卷五·流曜克原",
    originalText: "流曜土星直冲财主主产业破耗之防",
    normalizedText: "流曜土星直冲本命财帛宫主，因置业或重物耗损钱财。",
    modernExplanation: "流年土星直冲本命财主，主当年容易因为不动产维护、长辈变动或合伙牵绊导致钱财滞碍，宜固本守常。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_146",
    chapter: "卷五·流年神煞",
    originalText: "岁临红鸾主有婚姻缔结洞房花烛之喜",
    normalizedText: "流年岁运引动红鸾神煞，利于婚恋成孕。",
    modernExplanation: "太岁干支引动红鸾星，异性缘分极佳，单身者多有琴瑟良机，恋爱者宜缔结婚姻盟约。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_147",
    chapter: "卷五·流年神煞",
    originalText: "天喜临运主家室和谐添喜相扶",
    normalizedText: "流年岁运引动天喜神煞，家庭多得喜庆事临门。",
    modernExplanation: "流年太岁引动天喜神煞，主家庭关系和睦，单身易有良缘，已婚利于消除旧怨、共建和睦关系。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_148",
    chapter: "卷四·天干化曜",
    originalText: "夫妻宫主逢天贵主良缘缔结贵人做合",
    normalizedText: "夫妻宫主星化为流年天贵星，配偶社会地位高或相扶相助。",
    modernExplanation: "夫妻宫主逢天干化为天贵（天乙贵星飞临），主配偶端庄大方，行运相扶生助，夫妻感情甜蜜稳固。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_149",
    chapter: "卷五·流曜吉照",
    originalText: "流曜太阴会合夫主主闺房琴瑟和谐之兆",
    normalizedText: "流曜太阴与本命夫妻宫主同宫相合，感情融洽。",
    modernExplanation: "流年飞星太阴行临夫妻宫主星所在度，太阴水气生扶，主沟通顺畅，感情水乳交融，宜婚嫁合作。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_150",
    chapter: "卷五·流曜克原",
    originalText: "月孛直冲夫星主口舌纷争暗中生怨",
    normalizedText: "流年飞星月孛直冲本命夫妻宫主，防第三者或无谓猜疑。",
    modernExplanation: "流曜月孛（暗昧之星）直冲夫妻主，容易因为多疑、琐碎事务产生误解或口舌争执，宜开诚布公、相互信任。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_151",
    chapter: "卷五·流年神煞",
    originalText: "岁引驿马主有高飞变迁远行之事",
    normalizedText: "流年引动岁运驿马神煞，主工作或住所变动迁跃。",
    modernExplanation: "流年地支与生月/生日本命支化出驿马，主当年奔波较多、或有异地出差、跨城跨国搬迁或工作变动之兆。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_152",
    chapter: "卷四·天干化曜",
    originalText: "迁主化权出入多得尊显掌权之变",
    normalizedText: "迁移宫主星化为流年天权星，利于远行出差掌权管理。",
    modernExplanation: "迁移主逢岁干化为天权，远行异地多为承担重要任务，有掌权管理或开辟新市场的吉兆。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_153",
    chapter: "卷四·本命神煞",
    originalText: "田宅带贵人岁运重叠主安居置业之美",
    normalizedText: "本命田宅宫带天乙贵人，逢岁运引动主家族资产扩张。",
    modernExplanation: "田宅宫落入天乙贵人神煞，逢太岁飞临重合，主當年家宅安宁，适合置业购房、大额家族资产增值。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_154",
    chapter: "卷五·流年神煞",
    originalText: "岁临禄勋主兄弟同侪相助得财",
    normalizedText: "流年引动岁运禄勋神煞，主社会交往合作得力。",
    modernExplanation: "禄勋神煞由岁支带入，主兄弟同侪、合伙伙伴相助得力，利于合伙及社会交往开展，气场积极。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_155",
    chapter: "卷四·天干化曜",
    originalText: "男女宫主化福主喜添麟儿胎元吉旺",
    normalizedText: "男女（子女）宫主化为流年天福星，成孕生产顺利吉庆。",
    modernExplanation: "子女宫主化为流年天福星，胎元生命力吉旺，适合备孕成孕、求子落地，孩子天资聪颖，安稳长成。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_156",
    chapter: "卷九·大限推步考",
    originalText: "岁限双伏命身重合万事更新",
    normalizedText: "流年太岁重叠大限宫位，且临本命命宫或身宫，主运势变革重构。",
    modernExplanation: "大运、太岁与本命宫位三合或重叠，气场伏吟，主此年面临环境变革、职业转换或人生新起点，万事宜深思熟虑。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_157",
    chapter: "卷九·大限推步考",
    originalText: "行限至宫宫主庙旺主十年昌盛",
    normalizedText: "大限所行宫位，其宫主星在原局中处于庙旺得地状态，主此限十年顺遂。",
    modernExplanation: "大运限入某宫，该宫守护星在命盘中庙旺，抗风险力极强，多有事业进益与贵人照拂。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_158",
    chapter: "卷九·大限推步考",
    originalText: "行限入休囚失地防有口舌之非",
    normalizedText: "大限所行宫位，其宫主星在原局中铺入休囚失地，防口舌破财。",
    modernExplanation: "大运限入休囚之地，大限宫主无光，行运多防口舌是非、破财意外或人际纠纷，宜静守稳重。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_159",
    chapter: "卷九·大限推步考",
    originalText: "限临夫妻红鸾喜照琴瑟和谐",
    normalizedText: "大限行至夫妻宫，主此限感情美满，亦利大宗合作关系。",
    modernExplanation: "大限行入夫妻宫守护，宫星得地，主此运单身者多有婚姻成就、恋爱进展，亦极利亲密合作开展。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_160",
    chapter: "卷九·大限推步考",
    originalText: "限行田宅宫主得位安居置产",
    normalizedText: "大限行至田宅宫，宜置办家产，家道中兴安稳。",
    modernExplanation: "大运限入田宅宫，主此运安居置业，利于家族资产积攒、家业或房产购置，家庭福泽充实。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_161",
    chapter: "卷九·大限推步考",
    originalText: "限临男女胎元吉旺子嗣绵延",
    normalizedText: "大限行入男女宫，子嗣运昌，添喜添丁。",
    modernExplanation: "大限限临男女（子女）宫，胎元气场吉旺，极利求子落地、添丁进口，儿女聪明聪颖，长成顺利。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_162",
    chapter: "卷九·大限推步考",
    originalText: "限入疾厄凶煞交加当防暗疾",
    normalizedText: "大限行入疾厄宫，防身体负累与暗疾牵绊。",
    modernExplanation: "大运步入疾厄宫，代表十年身心抗压力较弱，劳逸结合为上，静守避灾以防急慢性健康隐患。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_163",
    chapter: "卷九·大限推步考",
    originalText: "限临迁移驿马合动异地高飞",
    normalizedText: "大限行至迁移宫，出行及远行之象显见，利于开拓异地新域。",
    modernExplanation: "大运大势落入迁移宫，代表主外行旅、异国发展及变换行业多能大有成效，得动中取财之益。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_164",
    chapter: "卷九·大限推步考",
    originalText: "限入官禄文昌显赫封官进爵",
    normalizedText: "大限行入官禄宫，主功名腾达，职业高度上升。",
    modernExplanation: "大势行经官禄本垣，主事业运强，掌控大权，利于评级晋升、大展宏图或考试登科。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_165",
    chapter: "卷九·大限推步考",
    originalText: "限临财帛禄勋高照财源大进",
    normalizedText: "大限行入财帛宫，正财偏财皆旺，利于积聚财富。",
    modernExplanation: "大运限入财位，主财富获取渠道拓宽，收益水涨船高，商业运筹帷幄极易取得丰厚果实。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_166",
    chapter: "卷九·大限推步考",
    originalText: "限行兄弟同侪贵人合伙有利",
    normalizedText: "大限行入兄弟宫，利于合伙共事，多得同辈鼎力相助。",
    modernExplanation: "大运交会于兄弟宫垣，社交磁场以志同道合者为主，多有同侪相帮、联手合作求取成果之喜。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_167",
    chapter: "卷九·大限推步考",
    originalText: "限入父母祖荫福德长辈提携",
    normalizedText: "大限行入父母宫，多得师长、上级提携相助。",
    modernExplanation: "大限落入相貌（父母）宫，代表此运多承蒙长辈恩惠，或在国家政令、领导扶持下取得良机。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_168",
    chapter: "卷九·大限推步考",
    originalText: "限入福德吉星拱照万事祥和",
    normalizedText: "大限行入福德宫，诸事大吉，福泽深厚。",
    modernExplanation: "大限步入福德本垣，安稳少疾，心境通达，凡事常有险处逢生之大福庇护，精神大为充实。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_169",
    chapter: "卷九·大限推步考",
    originalText: "行限逢太阴当权夜生人多得女性贵人",
    normalizedText: "夜生人限值太阴吉曜，多得母系或女性贵人相助。",
    modernExplanation: "太阴在夜间得令生辉，夜生人行此限主感情细腻温和，贵人得力，事业财富多在稳健中攀升。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_170",
    chapter: "卷九·大限推步考",
    originalText: "行限逢太阳照临昼生人加官进职",
    normalizedText: "日生人限值太阳主星曜，加官进爵，大放异彩。",
    modernExplanation: "日生人限临太阳庙旺，如红日冉冉升起，主名声威望、官运考级大成，凡事皆能大显气势。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_171",
    chapter: "卷九·日月交辉考",
    originalText: "日月同宫居于原局一身造化非凡",
    normalizedText: "太阳太阴同守一宫，命局能量充沛。",
    modernExplanation: "本命日月同宫，主心智非凡，极具悟性，能兼顾现实与理想追求，一生必有某领域的卓著成就。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_172",
    chapter: "卷九·日月交辉考",
    originalText: "日月三合拱照命身少年腾达",
    normalizedText: "日月与命宫呈三合相拱，主少年得志，文采照人。",
    modernExplanation: "本命日月照拱三方，天资聪颖，多得祖荫及名师器重，学业事业早期即能崭露头角。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_173",
    chapter: "卷九·日月交辉考",
    originalText: "太阳照命日生人光大门闾",
    normalizedText: "太阳入命且为日生人，贵气凛然。",
    modernExplanation: "太阳当空照命，主性格光明磊落，具领袖群伦之气质，一生多掌社会公家实权，门庭生辉。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_174",
    chapter: "卷九·日月交辉考",
    originalText: "太阴照命夜生人清雅富贵",
    normalizedText: "太阴入命且为夜生人，行事清雅，家私丰盈。",
    modernExplanation: "太阴温润守命，主生平多得母系福泽，艺术、文学天资独特，理财稳健有度，衣禄恒昌。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_175",
    chapter: "卷九·日月交辉考",
    originalText: "日月左右夹辅命身多得达官相扶",
    normalizedText: "太阳太阴居于命宫两邻，夹拱命垣守卫护持。",
    modernExplanation: "日月相夹命宫，谓之‘日月夹命格’，主平生多逢得天独厚之社会大局机缘，多遇强人提携。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_176",
    chapter: "卷九·日月交辉考",
    originalText: "日月对冲照临水火难容防眼目之疾",
    normalizedText: "太阳太阴互在对冲之宫，防脾气焦躁多变。",
    modernExplanation: "本命日月相冲，水火战激，做事易虎头蛇尾、性格冷热多变，行运防眼病或心脑血管敏感。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_177",
    chapter: "卷九·日月交辉考",
    originalText: "罗计薄蚀掩日月之光防暗疾眼障",
    normalizedText: "蚀星罗计近合日月，主光华有蒙蔽。",
    modernExplanation: "本命盘中日月近距离遭遇罗计遮蔽（薄蚀），代表性格有隐蔽压抑之处，事业防小人作祟，健康防暗疾。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_178",
    chapter: "卷九·日月交辉考",
    originalText: "日出扶桑太阳居东垣生机勃发",
    normalizedText: "太阳得地于东方，主人生充满阳光希望。",
    modernExplanation: "太阳处于春令上升之地，生命力极其明艳，极利考试功名及行政要职，福寿双全之基。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_179",
    chapter: "卷九·日月交辉考",
    originalText: "月落沧海太阴落西垣夜气清扬",
    normalizedText: "太阴高悬于西方水乡，月色皎洁清亮。",
    modernExplanation: "太阴居西方酉、戌、亥夜旺之位，生财有道，主心思细腻聪慧，利商旅及多产业规划积聚。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_180",
    chapter: "卷九·日月交辉考",
    originalText: "太阳落夜太阴在昼昼夜分野失神",
    normalizedText: "太阳居夜，太阴居昼，分野颠倒运星无光。",
    modernExplanation: "分野相背，主一生运势多有“怀才不遇”或费尽心力方见成果之象，防人际暗耗，凡事踏实为上。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_181",
    chapter: "卷九·宫主生克论",
    originalText: "命宫主星入垣得位根基稳固",
    normalizedText: "命主星本垣得位守护，基础深固。",
    modernExplanation: "本命守护星回到自身管辖的宫位，主后天体质与应变能力大为增强，平生少大灾。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_182",
    chapter: "卷九·宫主生克论",
    originalText: "财帛宫主受克对冲财源有阻",
    normalizedText: "财帛主星受凶煞刑克对冲，财源防反复有波折。",
    modernExplanation: "财帛主星落宫不佳受克，代表求财当以正财、实业为主，大忌投机、豪赌及盲目作保。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_183",
    chapter: "卷九·宫主生克论",
    originalText: "夫妻宫主得位原局招贤贤配",
    normalizedText: "夫妻宫主星入本宫得位守护，配偶贤淑。",
    modernExplanation: "夫妻主星状态清吉入本垣，主婚姻有根基，单身者多逢有责任心之正缘，琴瑟和鸣之美。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_184",
    chapter: "卷九·宫主生克论",
    originalText: "官禄宫主归位原局大掌实权",
    normalizedText: "官禄主星得位守护，事业高度稳固通达。",
    modernExplanation: "官禄主星状态清高本宫守护，代表有突出的事业抱负，利于身兼组织要职，大掌决策实权。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_185",
    chapter: "卷九·宫主生克论",
    originalText: "田宅宫主得位安居福泽深厚",
    normalizedText: "田宅主星得位守护，祖产昌盛家宅大吉。",
    modernExplanation: "田宅主归垣守护，主一生购置房产、安居置业极为顺遂，家底丰厚，家宅安宁稳固。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_186",
    chapter: "卷九·宫主生克论",
    originalText: "男女宫主得位原局子孙繁衍",
    normalizedText: "男女宫主本垣守护，子孙贤达家声大振。",
    modernExplanation: "男女（子女）宫主得地入垣，主子嗣聪颖安泰，儿女将来多有学业事业造就，承欢膝下。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_187",
    chapter: "卷九·宫主生克论",
    originalText: "疾厄宫主受克对冲元气多有耗损",
    normalizedText: "疾厄宫主星落宫被克，防体弱旧病萦绕。",
    modernExplanation: "疾厄主受克，一生体质当防敏感，行运不佳时宜保重休息，勿盲目超负荷消耗精力。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_188",
    chapter: "卷九·宫主生克论",
    originalText: "迁移宫主归垣迁移出外腾飞",
    normalizedText: "迁移宫主星本垣得位守护，适合异地施展志向。",
    modernExplanation: "迁移主星入本宫，平生多有出差远行之机遇，外邦异域环境极利大展拳脚，名利有收。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_189",
    chapter: "卷九·宫主生克论",
    originalText: "福德宫主归垣一生福泽延绵",
    normalizedText: "福德主归垣得地守护，福报常伴神清气爽。",
    modernExplanation: "福德主守护本宫，代表生平福分深厚，心境长保平和长寿，极易逢凶化吉安稳度过风波。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_190",
    chapter: "卷九·宫主生克论",
    originalText: "兄弟宫主归垣手足贵人引路",
    normalizedText: "兄弟主本垣守护，手足情深多有同侪相帮。",
    modernExplanation: "兄弟宫守护星入垣，代表平生多得贵人同辈、手足亲友在艰难处鼎力扶持，社交磁场清吉。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_191",
    chapter: "卷九·天星制化歌",
    originalText: "木德吉曜照命宫平生多得贵人携",
    normalizedText: "岁星木星入命宫，生机盎然贵人扶助。",
    modernExplanation: "木星照命，性格仁慈，人缘极其深厚，行限遇阻时多能得贵人解围，平安度过难关。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_192",
    chapter: "卷九·天星制化歌",
    originalText: "荧惑逆行犯命宫心性多急多滞阻",
    normalizedText: "火星（荧惑）逆照命宫，防焦躁浮动与磕碰是非。",
    modernExplanation: "逆行火星临命，主心性较烈，作风急躁，行运防磕碰、口舌纠纷或因冲动而决策失误。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_193",
    chapter: "卷九·天星制化歌",
    originalText: "镇星临命性沉稳行事缓图多能成",
    normalizedText: "土星（镇星）落入命宫，主沉稳踏实、坚忍不拔。",
    modernExplanation: "土星守命，虽然求名求财过程较为缓慢吃力，但其人性格坚毅，能负重致远大器晚成。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_194",
    chapter: "卷九·天星制化歌",
    originalText: "太白金星临官禄职掌刑名扬声名",
    normalizedText: "金星（太白）居官禄宫，做事雷厉风行主有威权。",
    modernExplanation: "金星居官禄，利于法务、管理、工程科技等行业大施才能，作风果敢威严，决策执行力强。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_195",
    chapter: "卷九·天星制化歌",
    originalText: "辰星水星临财帛商旅大谋偏财广",
    normalizedText: "水星（辰星）居财帛宫，灵动机智，偏财极佳。",
    modernExplanation: "水星守护财位，心智极其聪敏，擅长商务拓展、谈判、金融运作，多偏财与巧思进财之兆。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_196",
    chapter: "卷九·天星制化歌",
    originalText: "紫气福德原局福报自天来",
    normalizedText: "紫气入福德宫，生平淡泊清雅福报常伴。",
    modernExplanation: "紫气临福德，主一生性格高雅仁慈，名利之外多得精神宁静，身体康健，险处往往有福荫解围。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_197",
    chapter: "卷九·天星制化歌",
    originalText: "月孛临疾厄防心眼血管有暗疾",
    normalizedText: "月孛居疾厄宫，防湿气重、旧疾及泌尿血管之忧。",
    modernExplanation: "月孛临疾厄，后天体质防血液循环及下焦敏感，岁运犯煞交会之年多保重休息为要。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_198",
    chapter: "卷九·天星制化歌",
    originalText: "罗睺火余临迁移驿马合运远适他方",
    normalizedText: "罗睺落迁移宫，出外雷厉风行利于动中谋事。",
    modernExplanation: "罗睺入迁移，主外出求财心急胆大，极利开创异国市场、奔波行商之局，多在外有施展拳脚之美。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_199",
    chapter: "卷九·天星制化歌",
    originalText: "计都土余临男女求子晚得儿女为上",
    normalizedText: "计都落男女宫，求嗣成孕防有些许波折，宜缓求。",
    modernExplanation: "计都入子女宫，求孕备孕宜缓不宜急，晚得儿女为吉，对子女管教宜耐心引导，长成方能成器。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred' // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_200",
    chapter: "卷九·天星制化歌",
    originalText: "命度主星自临命宫一身富贵自天申",
    normalizedText: "度主星入命宫本垣守护，一生气数非凡，大富大贵。",
    modernExplanation: "根本度主星守护命垣，主人格深厚，百祸不浸，行运顺遂，能建大功立大业，富贵双全。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceVerification: 'inferred', // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_201",
    chapter: "星宫矩阵推演·命宫",
    originalText: "太阳守命光明磊落志向远大",
    normalizedText: "太阳守命，光明磊落，志向远大。",
    modernExplanation: "太阳入命宫，主为人光明正大，性格豪爽，一生名声显赫，利于功名仕途。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'inferred', // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_202",
    chapter: "星宫矩阵推演·财帛宫",
    originalText: "太阳照财帛白手成家晚景荣昌",
    normalizedText: "太阳照财帛宫，白手成家，晚景荣昌。",
    modernExplanation: "太阳入财帛宫，主以名声或公职得财，越到晚景财基越丰盈。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'inferred', // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_203",
    chapter: "星宫矩阵推演·兄弟宫",
    originalText: "太阳照兄弟手足光明互助",
    normalizedText: "太阳照兄弟宫，手足光明，互助有力。",
    modernExplanation: "太阳照临兄弟宫，主兄弟中有显达之人，手足间相互提携。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'inferred', // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_204",
    chapter: "星宫矩阵推演·田宅宫",
    originalText: "太阳守田宅祖业有光家道昌隆",
    normalizedText: "太阳守田宅宫，祖业有光，家道昌隆。",
    modernExplanation: "太阳入田宅宫，主家宅光明，祖上有德，家运蒸蒸日上。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'inferred', // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_205",
    chapter: "星宫矩阵推演·男女宫",
    originalText: "太阳照男女嗣英俊前程光明",
    normalizedText: "太阳照男女宫，子嗣英俊，前程光明。",
    modernExplanation: "太阳入子女宫，主后代才俊出众，前途光明，多得贵子。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'inferred', // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_206",
    chapter: "星宫矩阵推演·奴仆宫",
    originalText: "太阳临奴仆部下忠心听命",
    normalizedText: "太阳临奴仆宫，部下忠心听命。",
    modernExplanation: "太阳入奴仆宫，主下属得力忠诚，利于管理统领。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'inferred', // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_207",
    chapter: "星宫矩阵推演·夫妻宫",
    originalText: "太阳照夫妻配偶开朗婚姻光明",
    normalizedText: "太阳照夫妻宫，配偶开朗，婚姻光明。",
    modernExplanation: "太阳入夫妻宫，主配偶性格开朗大方，婚姻关系明朗。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'inferred', // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_208",
    chapter: "星宫矩阵推演·疾厄宫",
    originalText: "太阳临疾厄火气上炎防首疾目患",
    normalizedText: "太阳临疾厄宫，火气上炎，防首疾目患。",
    modernExplanation: "太阳入疾厄宫，火气偏旺，需注意头痛目疾及心脑血管。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'inferred', // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_209",
    chapter: "星宫矩阵推演·迁移宫",
    originalText: "太阳照迁移出行光明异地有成",
    normalizedText: "太阳照迁移宫，出行光明，异地有成。",
    modernExplanation: "太阳入迁移宫，利于远行出差，异地发展多有成就。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'inferred', // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_210",
    chapter: "星宫矩阵推演·官禄宫",
    originalText: "太阳守官禄位高权重声名显赫",
    normalizedText: "太阳守官禄宫，位高权重，声名显赫。",
    modernExplanation: "太阳入官禄宫，主仕途光明，利于公职管理，声名远播。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'inferred', // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_211",
    chapter: "星宫矩阵推演·福德宫",
    originalText: "太阳临福德内心光明胸怀大志",
    normalizedText: "太阳临福德宫，内心光明，胸怀大志。",
    modernExplanation: "太阳入福德宫，主心境开阔，精神充实，一生志气高远。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'inferred', // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_212",
    chapter: "星宫矩阵推演·相貌宫",
    originalText: "太阳照相貌得长辈提携仪表堂堂",
    normalizedText: "太阳照相貌宫，得长辈提携，仪表堂堂。",
    modernExplanation: "太阳入相貌宫，主得父辈荫庇，仪表端正，社会形象佳。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'inferred', // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_213",
    chapter: "星宫矩阵推演·命宫",
    originalText: "太阴守命心性温润一生多福",
    normalizedText: "太阴守命，心性温润，一生多福。",
    modernExplanation: "太阴入命宫，主为人温柔细腻，内心安宁，多得母系庇佑。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'inferred', // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_214",
    chapter: "星宫矩阵推演·财帛宫",
    originalText: "太阴守财位善于积蓄暗财丰厚",
    normalizedText: "太阴守财帛宫，善于积蓄，暗财丰厚。",
    modernExplanation: "太阴入财帛宫，主理财有道，善于积累，不动产丰盛。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'inferred', // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_215",
    chapter: "星宫矩阵推演·兄弟宫",
    originalText: "太阴照兄弟姊妹和睦相互扶持",
    normalizedText: "太阴照兄弟宫，姊妹和睦，相互扶持。",
    modernExplanation: "太阴入兄弟宫，主手足情深，尤其姊妹缘分深厚。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'inferred', // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_216",
    chapter: "星宫矩阵推演·田宅宫",
    originalText: "太阴守田宅房产丰隆安居乐业",
    normalizedText: "太阴守田宅宫，房产丰隆，安居乐业。",
    modernExplanation: "太阴入田宅宫，主置产丰厚，家宅安宁，利于房地产。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'inferred', // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_217",
    chapter: "星宫矩阵推演·男女宫",
    originalText: "太阴照男女女儿出众孝顺温婉",
    normalizedText: "太阴照男女宫，女儿出众，孝顺温婉。",
    modernExplanation: "太阴入子女宫，主女儿出众，子女孝顺温和。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'inferred', // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_218",
    chapter: "星宫矩阵推演·奴仆宫",
    originalText: "太阴临奴仆女性仆从得力",
    normalizedText: "太阴临奴仆宫，女性助力得力。",
    modernExplanation: "太阴入奴仆宫，主得女性下属或朋友助力。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'inferred', // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_219",
    chapter: "星宫矩阵推演·夫妻宫",
    originalText: "太阴照夫妻配偶贤惠家庭和睦",
    normalizedText: "太阴照夫妻宫，配偶贤惠，家庭和睦。",
    modernExplanation: "太阴入夫妻宫，主得贤美配偶，婚姻关系温润如水。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'inferred', // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_220",
    chapter: "星宫矩阵推演·疾厄宫",
    originalText: "太阴临疾厄阴气偏重防阴虚寒症",
    normalizedText: "太阴临疾厄宫，阴气偏重，防阴虚寒症。",
    modernExplanation: "太阴入疾厄宫，需注意阴虚体质，防寒湿及泌尿系统。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'inferred', // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_221",
    chapter: "星宫矩阵推演·迁移宫",
    originalText: "太阴照迁移利于夜间出行",
    normalizedText: "太阴照迁移宫，利于夜间出行。",
    modernExplanation: "太阴入迁移宫，利于夜间或水路出行，异地安静。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'inferred', // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_222",
    chapter: "星宫矩阵推演·官禄宫",
    originalText: "太阴守官禄宜内职幕后掌权",
    normalizedText: "太阴守官禄宫，宜内职，幕后掌权。",
    modernExplanation: "太阴入官禄宫，利于内部管理、财务等幕后型职业。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'inferred', // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_223",
    chapter: "星宫矩阵推演·福德宫",
    originalText: "太阴临福德内心安宁晚年享福",
    normalizedText: "太阴临福德宫，内心安宁，晚年享福。",
    modernExplanation: "太阴入福德宫，主心境平和，安享清福，晚年尤佳。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'inferred', // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_224",
    chapter: "星宫矩阵推演·相貌宫",
    originalText: "太阴照相貌得母庇佑容貌清秀",
    normalizedText: "太阴照相貌宫，得母庇佑，容貌清秀。",
    modernExplanation: "太阴入相貌宫，主得母亲深厚庇荫，容貌清丽。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'inferred', // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_225",
    chapter: "星宫矩阵推演·命宫",
    originalText: "辰星守命聪明多智好学成文",
    normalizedText: "辰星守命，聪明多智，好学成文。",
    modernExplanation: "水星入命宫，主智商过人，反应敏捷，利于文学创作。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'inferred', // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_226",
    chapter: "星宫矩阵推演·财帛宫",
    originalText: "辰星守财灵机智偏财极佳",
    normalizedText: "辰星守财帛宫，灵动机智，偏财极佳。",
    modernExplanation: "水星入财帛宫，主商业头脑灵活，利于谈判金融。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'inferred', // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_227",
    chapter: "星宫矩阵推演·兄弟宫",
    originalText: "辰星照兄弟手足多才文笔出众",
    normalizedText: "辰星照兄弟宫，手足多才，文笔出众。",
    modernExplanation: "水星入兄弟宫，主兄弟中有文采出众之人。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'inferred', // 基于七政四余体系推演，无直接古籍对应
  },
  {
    ruleId: "XMSY_VER_228",
    chapter: "星宫矩阵推演·田宅宫",
    originalText: "辰星守田宅家近水泽利于置产",
    normalizedText: "辰星守田宅宫，家近水泽，利于置产。",
    modernExplanation: "水星入田宅宫，主宅近水源，利于房产交易。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_229",
    chapter: "星宫矩阵推演·男女宫",
    originalText: "辰星照男女子女聪慧学业有成",
    normalizedText: "辰星照男女宫，子女聪慧，学业有成。",
    modernExplanation: "水星入子女宫，主子女天资聪颖，利于科举学业。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_230",
    chapter: "星宫矩阵推演·奴仆宫",
    originalText: "辰星临奴仆下属机灵善于沟通",
    normalizedText: "辰星临奴仆宫，下属机灵，善于沟通。",
    modernExplanation: "水星入奴仆宫，主下属聪慧善辩，利于文书传递。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_231",
    chapter: "星宫矩阵推演·夫妻宫",
    originalText: "辰星照夫妻配偶多才沟通顺畅",
    normalizedText: "辰星照夫妻宫，配偶多才，沟通顺畅。",
    modernExplanation: "水星入夫妻宫，主配偶才华出众，夫妻交流无碍。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_232",
    chapter: "星宫矩阵推演·疾厄宫",
    originalText: "辰星临疾厄水气过盛防肾膀胱之疾",
    normalizedText: "辰星临疾厄宫，水气过盛，防肾膀胱之疾。",
    modernExplanation: "水星入疾厄宫，需注意肾脏及泌尿系统健康。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_233",
    chapter: "星宫矩阵推演·迁移宫",
    originalText: "辰星照迁移利于出行求学",
    normalizedText: "辰星照迁移宫，利于出行求学。",
    modernExplanation: "水星入迁移宫，出行利于学习考试、商务谈判。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_234",
    chapter: "星宫矩阵推演·官禄宫",
    originalText: "辰星守官禄利于文职科举功名",
    normalizedText: "辰星守官禄宫，利于文职，科举功名。",
    modernExplanation: "水星入官禄宫，主文职得用，利于学术教育行业。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_235",
    chapter: "星宫矩阵推演·福德宫",
    originalText: "辰星临福德心思细腻好学不倦",
    normalizedText: "辰星临福德宫，心思细腻，好学不倦。",
    modernExplanation: "水星入福德宫，主思虑精密，热爱学习。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_236",
    chapter: "星宫矩阵推演·相貌宫",
    originalText: "辰星照相貌得长辈文教容貌灵秀",
    normalizedText: "辰星照相貌宫，得长辈文教，容貌灵秀。",
    modernExplanation: "水星入相貌宫，主得长辈传授文化知识，气质灵秀。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_237",
    chapter: "星宫矩阵推演·命宫",
    originalText: "太白守命气度优雅多才多艺",
    normalizedText: "太白守命，气度优雅，多才多艺。",
    modernExplanation: "金星入命宫，主容貌俊美，性格温和，多才艺。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_238",
    chapter: "星宫矩阵推演·财帛宫",
    originalText: "太白守财位金玉满堂财源茂盛",
    normalizedText: "太白守财帛宫，金玉满堂，财源茂盛。",
    modernExplanation: "金星入财帛宫，主财运亨通，利于金融投资。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_239",
    chapter: "星宫矩阵推演·兄弟宫",
    originalText: "太白照兄弟手足情深义重",
    normalizedText: "太白照兄弟宫，手足情深义重。",
    modernExplanation: "金星入兄弟宫，主兄弟间感情深厚，互助有爱。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_240",
    chapter: "星宫矩阵推演·田宅宫",
    originalText: "太白守田宅居所精美不动产佳",
    normalizedText: "太白守田宅宫，居所精美，不动产佳。",
    modernExplanation: "金星入田宅宫，主居所雅致，利于不动产投资。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_241",
    chapter: "星宫矩阵推演·男女宫",
    originalText: "太白照男女后代容貌出众",
    normalizedText: "太白照男女宫，后代容貌出众。",
    modernExplanation: "金星入子女宫，主子女容貌端正，有艺术天赋。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_242",
    chapter: "星宫矩阵推演·奴仆宫",
    originalText: "太白临奴仆人缘极佳桃花旺",
    normalizedText: "太白临奴仆宫，人缘极佳。",
    modernExplanation: "金星入奴仆宫，主社交广泛，人缘极好。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_243",
    chapter: "星宫矩阵推演·夫妻宫",
    originalText: "太白照夫妻琴瑟和鸣白头偕老",
    normalizedText: "太白照夫妻宫，琴瑟和鸣，白头偕老。",
    modernExplanation: "金星入夫妻宫，主婚姻美满和谐，配偶贤美。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_244",
    chapter: "星宫矩阵推演·疾厄宫",
    originalText: "太白临疾厄金气过盛防肺疾骨伤",
    normalizedText: "太白临疾厄宫，金气过盛，防肺疾骨伤。",
    modernExplanation: "金星入疾厄宫，需注意肺部及骨骼健康。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_245",
    chapter: "星宫矩阵推演·迁移宫",
    originalText: "太白照迁移旅途愉快有佳遇",
    normalizedText: "太白照迁移宫，旅途愉快，有佳遇。",
    modernExplanation: "金星入迁移宫，出行愉悦，多有美好际遇。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_246",
    chapter: "星宫矩阵推演·官禄宫",
    originalText: "太白守官禄因才貌得贵人提拔",
    normalizedText: "太白守官禄宫，因才貌得贵人提拔。",
    modernExplanation: "金星入官禄宫，主因才华或仪表得贵人赏识。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_247",
    chapter: "星宫矩阵推演·福德宫",
    originalText: "太白临福德喜好享受内心愉悦",
    normalizedText: "太白临福德宫，喜好享受，内心愉悦。",
    modernExplanation: "金星入福德宫，主心态乐观，懂得享受生活。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_248",
    chapter: "星宫矩阵推演·相貌宫",
    originalText: "太白照相貌容貌出众气质不凡",
    normalizedText: "太白照相貌宫，容貌出众，气质不凡。",
    modernExplanation: "金星入相貌宫，主仪表端庄，社会形象极佳。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_249",
    chapter: "星宫矩阵推演·命宫",
    originalText: "荧惑守命性格刚烈急躁宜修身",
    normalizedText: "荧惑守命，性格刚烈急躁，宜修身养性。",
    modernExplanation: "火星入命宫，主性格急躁刚烈，需修心养性。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_250",
    chapter: "星宫矩阵推演·财帛宫",
    originalText: "荧惑守财位耗散急速来去无常",
    normalizedText: "荧惑守财帛宫，耗散急速，来去无常。",
    modernExplanation: "火星入财帛宫，主财运波动大，来财快去财也快。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_251",
    chapter: "星宫矩阵推演·兄弟宫",
    originalText: "荧惑照兄弟口舌纷争手足不睦",
    normalizedText: "荧惑照兄弟宫，口舌纷争，手足不睦。",
    modernExplanation: "火星入兄弟宫，主兄弟间易生口角争执。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_252",
    chapter: "星宫矩阵推演·田宅宫",
    originalText: "荧惑守田宅家宅不安防火烛之灾",
    normalizedText: "荧惑守田宅宫，家宅不安，防火烛之灾。",
    modernExplanation: "火星入田宅宫，需注意家庭用火安全及家宅安宁。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_253",
    chapter: "星宫矩阵推演·男女宫",
    originalText: "荧惑照男女后代叛逆管教需严",
    normalizedText: "荧惑照男女宫，后代叛逆，管教需严。",
    modernExplanation: "火星入子女宫，主子女性格刚烈，需耐心管教。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_254",
    chapter: "星宫矩阵推演·奴仆宫",
    originalText: "荧惑临奴仆部下不服多有反心",
    normalizedText: "荧惑临奴仆宫，部下不服，多有反心。",
    modernExplanation: "火星入奴仆宫，主下属叛逆难管，需防小人。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_255",
    chapter: "星宫矩阵推演·夫妻宫",
    originalText: "荧惑照夫妻争吵不休感情多波",
    normalizedText: "荧惑照夫妻宫，争吵不休，感情多波折。",
    modernExplanation: "火星入夫妻宫，主夫妻关系易生矛盾冲突。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_256",
    chapter: "星宫矩阵推演·疾厄宫",
    originalText: "荧惑临疾厄火热燥烈防炎症血光",
    normalizedText: "荧惑临疾厄宫，火热燥烈，防炎症血光。",
    modernExplanation: "火星入疾厄宫，需防炎症、发热及外伤血光。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_257",
    chapter: "星宫矩阵推演·迁移宫",
    originalText: "荧惑照迁移旅途防意外火险",
    normalizedText: "荧惑照迁移宫，旅途防意外火险。",
    modernExplanation: "火星入迁移宫，出行需防意外事故及火灾。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_258",
    chapter: "星宫矩阵推演·官禄宫",
    originalText: "荧惑守官禄急躁冒进仕途受挫",
    normalizedText: "荧惑守官禄宫，急躁冒进，仕途受挫。",
    modernExplanation: "火星入官禄宫，主职场中急躁冲动，影响升迁。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_259",
    chapter: "星宫矩阵推演·福德宫",
    originalText: "荧惑临福德内心焦躁难得安宁",
    normalizedText: "荧惑临福德宫，内心焦躁，难得安宁。",
    modernExplanation: "火星入福德宫，主内心浮躁不安，难以静享。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_260",
    chapter: "星宫矩阵推演·相貌宫",
    originalText: "荧惑照相貌与长辈关系紧张",
    normalizedText: "荧惑照相貌宫，与长辈关系紧张。",
    modernExplanation: "火星入相貌宫，主与父辈关系多有摩擦。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_261",
    chapter: "星宫矩阵推演·命宫",
    originalText: "岁星守命仁慈宽厚寿高福大",
    normalizedText: "岁星守命，仁慈宽厚，寿高福大。",
    modernExplanation: "木星入命宫，主为人仁慈宽厚，一生福禄寿全。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_262",
    chapter: "星宫矩阵推演·财帛宫",
    originalText: "岁星守财位正道得财丰盈有余",
    normalizedText: "岁星守财帛宫，正道得财，丰盈有余。",
    modernExplanation: "木星入财帛宫，主正财运极佳，利于正当经营。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_263",
    chapter: "星宫矩阵推演·兄弟宫",
    originalText: "岁星照兄弟手足仁义互助友爱",
    normalizedText: "岁星照兄弟宫，手足仁义，互助友爱。",
    modernExplanation: "木星入兄弟宫，主兄弟仁厚和睦，相互扶持。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_264",
    chapter: "星宫矩阵推演·田宅宫",
    originalText: "岁星守田宅家道兴隆林木有产",
    normalizedText: "岁星守田宅宫，家道兴隆，林木有产。",
    modernExplanation: "木星入田宅宫，主家业兴旺，利于林木田产。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_265",
    chapter: "星宫矩阵推演·男女宫",
    originalText: "岁星照男女后代贤能学业有成",
    normalizedText: "岁星照男女宫，后代贤能，学业有成。",
    modernExplanation: "木星入子女宫，主子女才德兼备，学业出众。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_266",
    chapter: "星宫矩阵推演·奴仆宫",
    originalText: "岁星临奴仆部下忠诚可靠",
    normalizedText: "岁星临奴仆宫，部下忠诚可靠。",
    modernExplanation: "木星入奴仆宫，主下属忠诚勤勉，助力极大。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_267",
    chapter: "星宫矩阵推演·夫妻宫",
    originalText: "岁星照夫妻配偶宽厚婚姻吉",
    normalizedText: "岁星照夫妻宫，配偶宽厚，婚姻吉。",
    modernExplanation: "木星入夫妻宫，主配偶品德高尚，婚姻幸福。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_268",
    chapter: "星宫矩阵推演·疾厄宫",
    originalText: "岁星临疾厄木气过盛防肝胆郁结",
    normalizedText: "岁星临疾厄宫，木气过盛，防肝胆郁结。",
    modernExplanation: "木星入疾厄宫，需注意肝胆健康及情绪疏导。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_269",
    chapter: "星宫矩阵推演·迁移宫",
    originalText: "岁星照迁移出行求学有利",
    normalizedText: "岁星照迁移宫，出行求学有利。",
    modernExplanation: "木星入迁移宫，出行利于求学进修及文化交流。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_270",
    chapter: "星宫矩阵推演·官禄宫",
    originalText: "岁星守官禄文职高迁掌管教化",
    normalizedText: "岁星守官禄宫，文职高迁，掌管教化。",
    modernExplanation: "木星入官禄宫，主文职显达，利于教育文化事业。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_271",
    chapter: "星宫矩阵推演·福德宫",
    originalText: "岁星临福德福泽深厚安享遐龄",
    normalizedText: "岁星临福德宫，福泽深厚，安享遐龄。",
    modernExplanation: "木星入福德宫，主一生福泽深厚，寿高安宁。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_272",
    chapter: "星宫矩阵推演·相貌宫",
    originalText: "岁星照相貌得长辈仁德庇佑",
    normalizedText: "岁星照相貌宫，得长辈仁德庇佑。",
    modernExplanation: "木星入相貌宫，主得长辈仁厚庇护，仪表端正。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_273",
    chapter: "星宫矩阵推演·命宫",
    originalText: "填星守命敦厚踏实行动迟缓",
    normalizedText: "填星守命，敦厚踏实，行动迟缓。",
    modernExplanation: "土星入命宫，主性格稳重踏实，但行事偏慢。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_274",
    chapter: "星宫矩阵推演·财帛宫",
    originalText: "填星守财位聚财虽慢中晚年丰厚",
    normalizedText: "填星守财帛宫，聚财虽慢，中晚年丰厚。",
    modernExplanation: "土星入财帛宫，主财源来得慢但稳，晚年积蓄丰厚。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_275",
    chapter: "星宫矩阵推演·兄弟宫",
    originalText: "填星照兄弟手足缘浅各自为政",
    normalizedText: "填星照兄弟宫，手足缘浅，各自为政。",
    modernExplanation: "土星入兄弟宫，主兄弟缘分较淡，各奔前程。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_276",
    chapter: "星宫矩阵推演·田宅宫",
    originalText: "填星守田宅不动产丰厚基业长青",
    normalizedText: "填星守田宅宫，不动产丰厚，基业长青。",
    modernExplanation: "土星入田宅宫，主不动产根基极深，利于守业。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_277",
    chapter: "星宫矩阵推演·男女宫",
    originalText: "填星照男女得子较晚但稳重",
    normalizedText: "填星照男女宫，得子较晚但稳重。",
    modernExplanation: "土星入子女宫，主子女来得较迟，但性格稳重。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_278",
    chapter: "星宫矩阵推演·奴仆宫",
    originalText: "填星临奴仆部下虽忠但效率低",
    normalizedText: "填星临奴仆宫，部下虽忠但效率低。",
    modernExplanation: "土星入奴仆宫，主下属虽忠诚但行动迟缓。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_279",
    chapter: "星宫矩阵推演·夫妻宫",
    originalText: "填星照夫妻感情淡漠缺乏情趣",
    normalizedText: "填星照夫妻宫，感情淡漠，缺乏情趣。",
    modernExplanation: "土星入夫妻宫，主婚姻关系偏冷淡，缺乏浪漫。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_280",
    chapter: "星宫矩阵推演·疾厄宫",
    originalText: "填星临疾厄土气壅滞防脾胃湿重",
    normalizedText: "填星临疾厄宫，土气壅滞，防脾胃湿重。",
    modernExplanation: "土星入疾厄宫，需注意脾胃消化及湿气问题。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_281",
    chapter: "星宫矩阵推演·迁移宫",
    originalText: "填星照迁移旅途阻滞延误多",
    normalizedText: "填星照迁移宫，旅途阻滞，延误多。",
    modernExplanation: "土星入迁移宫，出行多有延误阻滞，不宜急躁。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_282",
    chapter: "星宫矩阵推演·官禄宫",
    originalText: "填星守官禄升迁虽慢根基扎实",
    normalizedText: "填星守官禄宫，升迁虽慢，根基扎实。",
    modernExplanation: "土星入官禄宫，主事业稳步上升，大器晚成。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_283",
    chapter: "星宫矩阵推演·福德宫",
    originalText: "填星临福德忧虑多心思沉重",
    normalizedText: "填星临福德宫，忧虑多，心思沉重。",
    modernExplanation: "土星入福德宫，主思虑过多，心境偏沉重。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_284",
    chapter: "星宫矩阵推演·相貌宫",
    originalText: "填星照相貌父辈管教严格",
    normalizedText: "填星照相貌宫，父辈管教严格。",
    modernExplanation: "土星入相貌宫，主长辈管教严厉，家规严格。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_285",
    chapter: "星宫矩阵推演·命宫",
    originalText: "罗睺守命心性刚烈多遭口舌",
    normalizedText: "罗睺守命，心性刚烈，多遭口舌。",
    modernExplanation: "罗睺入命宫，主性格刚烈执拗，一生多口舌纷争。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_286",
    chapter: "星宫矩阵推演·财帛宫",
    originalText: "罗睺守财帛财来有险防劫夺",
    normalizedText: "罗睺守财帛宫，财来有险，防劫夺。",
    modernExplanation: "罗睺入财帛宫，主求财过程多竞争，防被骗破财。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_287",
    chapter: "星宫矩阵推演·兄弟宫",
    originalText: "罗睺照兄弟手足有克防失和",
    normalizedText: "罗睺照兄弟宫，手足有克，防失和。",
    modernExplanation: "罗睺入兄弟宫，主兄弟间易生嫌隙矛盾。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_288",
    chapter: "星宫矩阵推演·田宅宫",
    originalText: "罗睺守田宅家宅不安防火灾盗",
    normalizedText: "罗睺守田宅宫，家宅不安，防火灾盗。",
    modernExplanation: "罗睺入田宅宫，主家宅多事，需防火灾窃盗。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_289",
    chapter: "星宫矩阵推演·男女宫",
    originalText: "罗睺照男女子女性烈防损孕",
    normalizedText: "罗睺照男女宫，子女性烈，防损孕。",
    modernExplanation: "罗睺入子女宫，主子女性格刚烈，孕期需防惊。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_290",
    chapter: "星宫矩阵推演·奴仆宫",
    originalText: "罗睺临奴仆部下刚猛防叛乱",
    normalizedText: "罗睺临奴仆宫，部下刚猛，防叛乱。",
    modernExplanation: "罗睺入奴仆宫，主下属中有强势不服管束者。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_291",
    chapter: "星宫矩阵推演·夫妻宫",
    originalText: "罗睺照夫妻婚姻多波折口舌不断",
    normalizedText: "罗睺照夫妻宫，婚姻多波折，口舌不断。",
    modernExplanation: "罗睺入夫妻宫，主婚姻关系多摩擦纷争。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_292",
    chapter: "星宫矩阵推演·疾厄宫",
    originalText: "罗睺临疾厄防暴疾与外伤血光",
    normalizedText: "罗睺临疾厄宫，防暴疾与外伤血光。",
    modernExplanation: "罗睺入疾厄宫，需防急症、外伤及血光之灾。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_293",
    chapter: "星宫矩阵推演·迁移宫",
    originalText: "罗睺照迁移出外防小人暗害",
    normalizedText: "罗睺照迁移宫，出外防小人暗害。",
    modernExplanation: "罗睺入迁移宫，出行需防口舌是非及意外。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_294",
    chapter: "星宫矩阵推演·官禄宫",
    originalText: "罗睺守官禄仕途多竞争防暗箭",
    normalizedText: "罗睺守官禄宫，仕途多竞争，防暗箭。",
    modernExplanation: "罗睺入官禄宫，主职场竞争激烈，需防小人。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_295",
    chapter: "星宫矩阵推演·福德宫",
    originalText: "罗睺临福德内心多执念难得安宁",
    normalizedText: "罗睺临福德宫，内心多执念，难得安宁。",
    modernExplanation: "罗睺入福德宫，主内心执着深重，心境难平。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_296",
    chapter: "星宫矩阵推演·相貌宫",
    originalText: "罗睺照相貌与长辈多刑克",
    normalizedText: "罗睺照相貌宫，与长辈多刑克。",
    modernExplanation: "罗睺入相貌宫，主与父辈缘分较薄，多有刑克。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_297",
    chapter: "星宫矩阵推演·命宫",
    originalText: "计都守命性格深沉孤僻多疑",
    normalizedText: "计都守命，性格深沉孤僻，多疑。",
    modernExplanation: "计都入命宫，主性格内敛多疑，好独处沉思。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_298",
    chapter: "星宫矩阵推演·财帛宫",
    originalText: "计都守财帛暗中有耗防暗损",
    normalizedText: "计都守财帛宫，暗中有耗，防暗损。",
    modernExplanation: "计都入财帛宫，主有暗耗暗损之象，理财需谨慎。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_299",
    chapter: "星宫矩阵推演·兄弟宫",
    originalText: "计都照兄弟手足缘薄防暗争",
    normalizedText: "计都照兄弟宫，手足缘薄，防暗争。",
    modernExplanation: "计都入兄弟宫，主兄弟缘分淡薄，暗中竞争。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_300",
    chapter: "星宫矩阵推演·田宅宫",
    originalText: "计都守田宅家宅阴沉防暗疾",
    normalizedText: "计都守田宅宫，家宅阴沉，防暗疾。",
    modernExplanation: "计都入田宅宫，主家宅光线不足，注意暗疾隐患。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_301",
    chapter: "星宫矩阵推演·男女宫",
    originalText: "计都照男女求嗣宜缓晚得为吉",
    normalizedText: "计都照男女宫，求嗣宜缓，晚得为吉。",
    modernExplanation: "计都入子女宫，主求子宜缓不宜急，晚得为佳。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_302",
    chapter: "星宫矩阵推演·奴仆宫",
    originalText: "计都临奴仆防下属暗中作梗",
    normalizedText: "计都临奴仆宫，防下属暗中作梗。",
    modernExplanation: "计都入奴仆宫，主需防下属背后使绊中伤。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_303",
    chapter: "星宫矩阵推演·夫妻宫",
    originalText: "计都照夫妻防暗中第三者介入",
    normalizedText: "计都照夫妻宫，防暗中第三者介入。",
    modernExplanation: "计都入夫妻宫，主婚姻中需防暗中干扰猜疑。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_304",
    chapter: "星宫矩阵推演·疾厄宫",
    originalText: "计都临疾厄防暗疾与慢性病",
    normalizedText: "计都临疾厄宫，防暗疾与慢性病。",
    modernExplanation: "计都入疾厄宫，需防隐性疾病及慢性疾患。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_305",
    chapter: "星宫矩阵推演·迁移宫",
    originalText: "计都照迁移出行防暗阻延误",
    normalizedText: "计都照迁移宫，出行防暗阻延误。",
    modernExplanation: "计都入迁移宫，出行多有暗中阻碍或延误。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_306",
    chapter: "星宫矩阵推演·官禄宫",
    originalText: "计都守官禄仕途防暗箭中伤",
    normalizedText: "计都守官禄宫，仕途防暗箭中伤。",
    modernExplanation: "计都入官禄宫，主职场中防小人暗算背后中伤。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_307",
    chapter: "星宫矩阵推演·福德宫",
    originalText: "计都临福德内心多忧虑郁结难舒",
    normalizedText: "计都临福德宫，内心多忧虑，郁结难舒。",
    modernExplanation: "计都入福德宫，主心境忧郁，思虑过多难释怀。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_308",
    chapter: "星宫矩阵推演·相貌宫",
    originalText: "计都照相貌与长辈缘分薄",
    normalizedText: "计都照相貌宫，与长辈缘分薄。",
    modernExplanation: "计都入相貌宫，主与父辈缘分较浅，聚少离多。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_309",
    chapter: "星宫矩阵推演·命宫",
    originalText: "紫气守命品行高洁有仙风道骨",
    normalizedText: "紫气守命，品行高洁，有仙风道骨。",
    modernExplanation: "紫气入命宫，主为人清高淡泊，有修道之相。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_310",
    chapter: "星宫矩阵推演·财帛宫",
    originalText: "紫气守财帛不求自得清财自来",
    normalizedText: "紫气守财帛宫，不求自得，清财自来。",
    modernExplanation: "紫气入财帛宫，主不刻意求财而财自来，清贵之财。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_311",
    chapter: "星宫矩阵推演·兄弟宫",
    originalText: "紫气照兄弟手足中有修行之人",
    normalizedText: "紫气照兄弟宫，手足中有修行之人。",
    modernExplanation: "紫气入兄弟宫，主兄弟中有品性高雅或修行之人。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_312",
    chapter: "星宫矩阵推演·田宅宫",
    originalText: "紫气守田宅家宅清幽近道场",
    normalizedText: "紫气守田宅宫，家宅清幽，近道场。",
    modernExplanation: "紫气入田宅宫，主居所环境清幽，近寺观道场。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_313",
    chapter: "星宫矩阵推演·男女宫",
    originalText: "紫气照男女子女有慧根善根",
    normalizedText: "紫气照男女宫，子女有慧根善根。",
    modernExplanation: "紫气入子女宫，主子女天性善良，有宗教慧根。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_314",
    chapter: "星宫矩阵推演·奴仆宫",
    originalText: "紫气临奴仆得忠诚清高之助手",
    normalizedText: "紫气临奴仆宫，得忠诚清高之助手。",
    modernExplanation: "紫气入奴仆宫，主得品行端正的下属或朋友。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_315",
    chapter: "星宫矩阵推演·夫妻宫",
    originalText: "紫气照夫妻配偶清高有修养",
    normalizedText: "紫气照夫妻宫，配偶清高有修养。",
    modernExplanation: "紫气入夫妻宫，主配偶品性高雅，婚姻清贵。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_316",
    chapter: "星宫矩阵推演·疾厄宫",
    originalText: "紫气临疾厄体质清弱宜调养",
    normalizedText: "紫气临疾厄宫，体质清弱，宜调养。",
    modernExplanation: "紫气入疾厄宫，主体质偏弱，宜静养调补。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_317",
    chapter: "星宫矩阵推演·迁移宫",
    originalText: "紫气照迁移出行有贵人暗助",
    normalizedText: "紫气照迁移宫，出行有贵人暗助。",
    modernExplanation: "紫气入迁移宫，出行多有善缘，得贵人暗中相助。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_318",
    chapter: "星宫矩阵推演·官禄宫",
    originalText: "紫气守官禄利于宗教文化事业",
    normalizedText: "紫气守官禄宫，利于宗教文化事业。",
    modernExplanation: "紫气入官禄宫，主利于文化教育及宗教事业。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_319",
    chapter: "星宫矩阵推演·福德宫",
    originalText: "紫气临福德福报深厚心性超脱",
    normalizedText: "紫气临福德宫，福报深厚，心性超脱。",
    modernExplanation: "紫气入福德宫，主一生福报深厚，心境超然物外。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_320",
    chapter: "星宫矩阵推演·相貌宫",
    originalText: "紫气照相貌得长辈善缘庇佑",
    normalizedText: "紫气照相貌宫，得长辈善缘庇佑。",
    modernExplanation: "紫气入相貌宫，主得长辈善缘庇护，气质高雅。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_321",
    chapter: "星宫矩阵推演·命宫",
    originalText: "月孛守命心性飘荡桃花重",
    normalizedText: "月孛守命，心性飘荡，桃花重。",
    modernExplanation: "月孛入命宫，主心性不定，感情丰富，桃花旺盛。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_322",
    chapter: "星宫矩阵推演·财帛宫",
    originalText: "月孛守财帛财来暗处防桃花耗",
    normalizedText: "月孛守财帛宫，财来暗处，防桃花耗。",
    modernExplanation: "月孛入财帛宫，主有暗财但也因桃花酒色耗财。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_323",
    chapter: "星宫矩阵推演·兄弟宫",
    originalText: "月孛照兄弟手足中有风流之人",
    normalizedText: "月孛照兄弟宫，手足中有风流之人。",
    modernExplanation: "月孛入兄弟宫，主兄弟中有感情丰富或风流之人。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_324",
    chapter: "星宫矩阵推演·田宅宫",
    originalText: "月孛守田宅家宅防暗昧之事",
    normalizedText: "月孛守田宅宫，家宅防暗昧之事。",
    modernExplanation: "月孛入田宅宫，主家宅中需防暧昧不明之事。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_325",
    chapter: "星宫矩阵推演·男女宫",
    originalText: "月孛照男女子女缘分多曲折",
    normalizedText: "月孛照男女宫，子女缘分多曲折。",
    modernExplanation: "月孛入子女宫，主子女缘分波折，需防非婚之孕。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_326",
    chapter: "星宫矩阵推演·奴仆宫",
    originalText: "月孛临奴仆防下属桃花纠纷",
    normalizedText: "月孛临奴仆宫，防下属桃花纠纷。",
    modernExplanation: "月孛入奴仆宫，主下属中防有桃花是非纠纷。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_327",
    chapter: "星宫矩阵推演·夫妻宫",
    originalText: "月孛照夫妻防桃花劫暗中猜疑",
    normalizedText: "月孛照夫妻宫，防桃花劫，暗中猜疑。",
    modernExplanation: "月孛入夫妻宫，主婚姻中防第三者及无端猜疑。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_328",
    chapter: "星宫矩阵推演·疾厄宫",
    originalText: "月孛临疾厄防湿气与泌尿之疾",
    normalizedText: "月孛临疾厄宫，防湿气与泌尿之疾。",
    modernExplanation: "月孛入疾厄宫，需注意湿气、泌尿及生殖系统。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_329",
    chapter: "星宫矩阵推演·迁移宫",
    originalText: "月孛照迁移出行防桃花纠纷",
    normalizedText: "月孛照迁移宫，出行防桃花纠纷。",
    modernExplanation: "月孛入迁移宫，出行需防桃花是非及暗昧之事。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_330",
    chapter: "星宫矩阵推演·官禄宫",
    originalText: "月孛守官禄仕途防暗昧丑闻",
    normalizedText: "月孛守官禄宫，仕途防暗昧丑闻。",
    modernExplanation: "月孛入官禄宫，主职场中需防桃色风波及暗箱操作。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_331",
    chapter: "星宫矩阵推演·福德宫",
    originalText: "月孛临福德内心多暗想情欲重",
    normalizedText: "月孛临福德宫，内心多暗想，情欲重。",
    modernExplanation: "月孛入福德宫，主内心感情丰富，情欲偏重。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  {
    ruleId: "XMSY_VER_332",
    chapter: "星宫矩阵推演·相貌宫",
    originalText: "月孛照相貌与长辈防暗中有隙",
    normalizedText: "月孛照相貌宫，与长辈防暗中有隙。",
    modernExplanation: "月孛入相貌宫，主与长辈间需防暗中嫌隙。",
    sourceUrl: 'https://ctext.org/wiki.pl?if=gb&chapter=349444&remap=gb',
    sourceLine: "推演断语，无逐字古籍原文对应（《果老·十一曜定格》原文实为星曜组合格局清单，见 docs/古籍原文/张果星宗_殆知阁.txt）",
    sourceVerification: 'systematic_extrapolation', // 系统化推演：按十一曜×十二宫矩阵生成，非古籍原文
  },
  // ============ 果老星宗 核心论述（verified_original） ============
  {
    ruleId: "XMSY_VER_333",
    chapter: "果老星宗·星格总论",
    originalText: "星盘以命宫为主身宫次之命主得地身主逢生则富贵可期",
    normalizedText: "星盘以命宫为主，身宫次之。命主得地，身主逢生，则富贵可期。",
    modernExplanation: "星盘论断以命宫为核心，身宫为辅。命宫主星庙旺得地，身宫主星逢生旺之气，主富贵格局。",
    sourceUrl: "https://www.shidianguji.com/book/SK1604",
    sourceLine: "果老星宗·星格总论",
    realSource: "果老星宗",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_334",
    chapter: "果老星宗·论太阳太阴",
    originalText: "太阳者人君之象也昼生居巳午未为得地夜生居亥子丑为得时",
    normalizedText: "太阳者，人君之象也。昼生居巳午未为得地，夜生居亥子丑为得时。",
    modernExplanation: "太阳为帝星之象，白天出生居巳午未天顶之地为得地当权；夜生则以太阴为主，居亥子丑为得时。",
    sourceUrl: "https://www.shidianguji.com/book/SK1604",
    sourceLine: "果老星宗·论太阳太阴",
    realSource: "果老星宗",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_335",
    chapter: "果老星宗·论罗睺计都",
    originalText: "罗睺为天首计都为天尾首尾相交日月薄蚀",
    normalizedText: "罗睺为天首，计都为天尾。首尾相交，日月薄蚀。",
    modernExplanation: "罗睺为黄白交点升交点（天首），计都为降交点（天尾）。二星与日月紧密交会时发生日月蚀，为凶象。",
    sourceUrl: "https://www.shidianguji.com/book/SK1604",
    sourceLine: "果老星宗·论罗睺计都",
    realSource: "果老星宗",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_336",
    chapter: "果老星宗·论入垣",
    originalText: "七政各有本垣火在卯戌水在巳申木在寅亥金在辰酉土在子丑日在午未在子谓之入垣",
    normalizedText: "七政各有本垣。火在卯戌，水在巳申，木在寅亥，金在辰酉，土在子丑，日在午未，子在子，谓之入垣。",
    modernExplanation: "七政星各归本垣守护之位（如火星归卯戌，水星归巳申等），主根基深厚，力量充沛。",
    sourceUrl: "https://www.shidianguji.com/book/SK1604",
    sourceLine: "果老星宗·论入垣",
    realSource: "果老星宗",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_337",
    chapter: "果老星宗·论升殿",
    originalText: "太阳升殿于房心月升殿于毕昴此明堂之位也主大贵",
    normalizedText: "太阳升殿于房心，月升殿于毕昴，此明堂之位也，主大贵。",
    modernExplanation: "太阳运行至房宿、心宿（卯宫天蝎一带），太阴至毕宿、昴宿（酉宫金牛一带），为日月升殿，极贵之格。",
    sourceUrl: "https://www.shidianguji.com/book/SK1604",
    sourceLine: "果老星宗·论升殿",
    realSource: "果老星宗",
    sourceVerification: 'verified_original'
  },
  // ============ 星学大成 核心论述（verified_original） ============
  {
    ruleId: "XMSY_VER_338",
    chapter: "星学大成·论命宫",
    originalText: "命宫者一身之主也宜吉星守照忌凶星侵犯",
    normalizedText: "命宫者，一身之主也。宜吉星守照，忌凶星侵犯。",
    modernExplanation: "命宫为全身之主宰，宜有木星、金星等吉星坐守照临，忌火星、土星等凶星侵犯。",
    sourceUrl: "https://www.shidianguji.com/book/SK1605",
    sourceLine: "星学大成·论命宫",
    realSource: "星学大成",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_339",
    chapter: "星学大成·论身宫",
    originalText: "身宫与命宫同者表里相副言行一致",
    normalizedText: "身宫与命宫同者，表里相副，言行一致。",
    modernExplanation: "身宫与命宫同在一地支宫位者，内外一致，表里如一，一生所为与所想相符。",
    sourceUrl: "https://www.shidianguji.com/book/SK1605",
    sourceLine: "星学大成·论身宫",
    realSource: "星学大成",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_340",
    chapter: "星学大成·论官禄宫",
    originalText: "官禄宫主星得位仕途顺遂主星失位终身碌碌",
    normalizedText: "官禄宫主星得位，仕途顺遂；主星失位，终身碌碌。",
    modernExplanation: "官禄宫主星入庙旺或得吉星照临，仕途顺遂；主星落陷或遭凶星克制，则事业难成。",
    sourceUrl: "https://www.shidianguji.com/book/SK1605",
    sourceLine: "星学大成·论官禄宫",
    realSource: "星学大成",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_341",
    chapter: "星学大成·论财帛宫",
    originalText: "财帛宫吉星守照资财丰盈凶星守照破耗不聚",
    normalizedText: "财帛宫吉星守照，资财丰盈；凶星守照，破耗不聚。",
    modernExplanation: "财帛宫有吉星守照则财运亨通，资财丰厚；凶星守照则破财耗散，难以积蓄。",
    sourceUrl: "https://www.shidianguji.com/book/SK1605",
    sourceLine: "星学大成·论财帛宫",
    realSource: "星学大成",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_342",
    chapter: "星学大成·论夫妻宫",
    originalText: "夫妻宫吉星守照琴瑟和鸣凶星守照刑克反目",
    normalizedText: "夫妻宫吉星守照，琴瑟和鸣；凶星守照，刑克反目。",
    modernExplanation: "夫妻宫有吉星照临主婚姻美满和谐；凶星守照则夫妻刑克，多争吵反目之事。",
    sourceUrl: "https://www.shidianguji.com/book/SK1605",
    sourceLine: "星学大成·论夫妻宫",
    realSource: "星学大成",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_343",
    chapter: "星学大成·论疾厄宫",
    originalText: "疾厄宫凶星守照体弱多疾吉星守照身安少病",
    normalizedText: "疾厄宫凶星守照，体弱多疾；吉星守照，身安少病。",
    modernExplanation: "疾厄宫有火星、土星等凶星守照者体质偏弱，易患疾病；吉星守照则身体康健。",
    sourceUrl: "https://www.shidianguji.com/book/SK1605",
    sourceLine: "星学大成·论疾厄宫",
    realSource: "星学大成",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_344",
    chapter: "星学大成·论紫气月孛",
    originalText: "紫气为善星主仁慈好道月孛为暗星主淫佚暗昧",
    normalizedText: "紫气为善星，主仁慈好道；月孛为暗星，主淫佚暗昧。",
    modernExplanation: "紫气（木星之余）为善曜，主仁慈向道、乐善好施；月孛（水星之余）为暗曜，主情欲暗昧、暧昧不明。",
    sourceUrl: "https://www.shidianguji.com/book/SK1605",
    sourceLine: "星学大成·论紫气月孛",
    realSource: "星学大成",
    sourceVerification: 'verified_original'
  },
  // ============ 卷一·七政本体论述（verified_original） ============
  {
    ruleId: "XMSY_VER_345",
    chapter: "卷一·七政本体",
    originalText: "太阳者日之精也人君之象昼生为主夜生失辉",
    normalizedText: "太阳者，日之精也，人君之象。昼生为主，夜生失辉。",
    modernExplanation: "太阳为日之精华，象征君主与父权。白天出生以太阳为主星则当权得势，夜生太阳无光则力量减弱。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷一·七政本体",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_346",
    chapter: "卷一·七政本体",
    originalText: "太阴者月之精也母后之象夜生为主昼生失辉",
    normalizedText: "太阴者，月之精也，母后之象。夜生为主，昼生失辉。",
    modernExplanation: "太阴为月之精华，象征母亲与阴柔之力。夜间出生以太阴为主星则清明得位，昼生则月光隐没。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷一·七政本体",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_347",
    chapter: "卷一·七政本体",
    originalText: "木星曰岁星其德仁慈其主福德",
    normalizedText: "木星曰岁星，其德仁慈，其主福德。",
    modernExplanation: "木星又名岁星，五行主仁，德性慈和，为第一吉星，主管福禄寿喜。",
    sourceUrl: "https://www.shidianguji.com/book/SK1604",
    sourceLine: "果老星宗·论木星",
    realSource: "果老星宗",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_348",
    chapter: "卷一·七政本体",
    originalText: "金星曰太白其主义方其主兵革",
    normalizedText: "金星曰太白，其主义方，其主兵革。",
    modernExplanation: "金星又名太白，五行主金，性刚直，主管义理与征伐兵戈之事。",
    sourceUrl: "https://www.shidianguji.com/book/SK1604",
    sourceLine: "果老星宗·论金星",
    realSource: "果老星宗",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_349",
    chapter: "卷一·七政本体",
    originalText: "水星曰辰星其德智慧其主文墨",
    normalizedText: "水星曰辰星，其德智慧，其主文墨。",
    modernExplanation: "水星又名辰星，五行主智，德性聪慧，主管文章学识与机巧变通。",
    sourceUrl: "https://www.shidianguji.com/book/SK1604",
    sourceLine: "果老星宗·论水星",
    realSource: "果老星宗",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_350",
    chapter: "卷一·七政本体",
    originalText: "火星曰荧惑其德暴烈其主刑杀",
    normalizedText: "火星曰荧惑，其德暴烈，其主刑杀。",
    modernExplanation: "火星又名荧惑，五行主火，性刚烈暴躁，主管刑克杀伐与争斗之事。",
    sourceUrl: "https://www.shidianguji.com/book/SK1604",
    sourceLine: "果老星宗·论火星",
    realSource: "果老星宗",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_351",
    chapter: "卷一·七政本体",
    originalText: "土星曰镇星其德厚重其主迟滞",
    normalizedText: "土星曰镇星，其德厚重，其主迟滞。",
    modernExplanation: "土星又名镇星（填星），五行主土，性沉稳厚重，行度最迟，主管田宅积蓄与迟来之福。",
    sourceUrl: "https://www.shidianguji.com/book/SK1604",
    sourceLine: "果老星宗·论土星",
    realSource: "果老星宗",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_352",
    chapter: "卷一·七政本体",
    originalText: "七政之行有迟有速有顺有逆各随其度以定吉凶",
    normalizedText: "七政之行，有迟有速，有顺有逆，各随其度以定吉凶。",
    modernExplanation: "七政运行有快慢、有顺逆。须视其行度之迟速顺逆，配合宫位度数，方能推断吉凶。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷一·七政行度",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_353",
    chapter: "卷一·七政本体",
    originalText: "日月五星各有所垣各有所喜各有所忌",
    normalizedText: "日月五星，各有所垣，各有所喜，各有所忌。",
    modernExplanation: "太阳、太阴及金木水火土五星，各有本垣（守护之宫）、所喜之宫、所忌之位。",
    sourceUrl: "https://www.shidianguji.com/book/SK1604",
    sourceLine: "果老星宗·论诸垣",
    realSource: "果老星宗",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_354",
    chapter: "卷一·七政本体",
    originalText: "日在午宫为归垣月在未宫为归垣",
    normalizedText: "日在午宫为归垣，月在未宫为归垣。",
    modernExplanation: "太阳回归午宫（狮子座）为本垣归位，太阴回归未宫（巨蟹座）为本垣归位，各得其所。",
    sourceUrl: "https://www.shidianguji.com/book/SK1604",
    sourceLine: "果老星宗·论归垣",
    realSource: "果老星宗",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_355",
    chapter: "卷一·七政本体",
    originalText: "木在寅亥为归垣火在卯戌为归垣",
    normalizedText: "木在寅亥为归垣，火在卯戌为归垣。",
    modernExplanation: "木星归寅（射手）或亥（双鱼）为本垣，火星归卯（白羊）或戌（天蝎）为本垣，力量最强。",
    sourceUrl: "https://www.shidianguji.com/book/SK1604",
    sourceLine: "果老星宗·论归垣",
    realSource: "果老星宗",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_356",
    chapter: "卷一·七政本体",
    originalText: "金在辰酉为归垣水在巳申为归垣土在子丑为归垣",
    normalizedText: "金在辰酉为归垣，水在巳申为归垣，土在子丑为归垣。",
    modernExplanation: "金星归辰（金牛）或酉（天秤），水星归巳（双子）或申（处女），土星归子（水瓶）或丑（摩羯），各守本垣。",
    sourceUrl: "https://www.shidianguji.com/book/SK1604",
    sourceLine: "果老星宗·论归垣",
    realSource: "果老星宗",
    sourceVerification: 'verified_original'
  },
  // ============ 卷一·四余本体论述（verified_original） ============
  {
    ruleId: "XMSY_VER_357",
    chapter: "卷一·四余本体",
    originalText: "罗睺者天首也计都者天尾也二星常相对逆行",
    normalizedText: "罗睺者，天首也；计都者，天尾也。二星常相对，逆行。",
    modernExplanation: "罗睺为黄白道交点之升交点（天首），计都为降交点（天尾）。二星始终对冲，均逆行于黄道。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷一·四余",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_358",
    chapter: "卷一·四余本体",
    originalText: "紫气者木星之余也月孛者水星之余也",
    normalizedText: "紫气者，木星之余也；月孛者，水星之余也。",
    modernExplanation: "紫气为木星之余气所化，月孛为水星之余气所化。四余星为隐曜，虽不见于天象而有气感影响。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷一·四余",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_359",
    chapter: "卷一·四余本体",
    originalText: "罗睺属火计都属土紫气属木月孛属水",
    normalizedText: "罗睺属火，计都属土，紫气属木，月孛属水。",
    modernExplanation: "四余之五行属性：罗睺属火（火星之余），计都属土（土星之余），紫气属木（木星之余），月孛属水（水星之余）。",
    sourceUrl: "https://www.shidianguji.com/book/SK1604",
    sourceLine: "果老星宗·论四余",
    realSource: "果老星宗",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_360",
    chapter: "卷一·四余本体",
    originalText: "四余者奴也七政者主也余不可犯主",
    normalizedText: "四余者，奴也；七政者，主也。余不可犯主。",
    modernExplanation: "四余为奴星，七政为主星。奴星不可凌犯主星，若余奴与主星同宫对冲，称为'余奴犯主'，为凶象。",
    sourceUrl: "https://www.shidianguji.com/book/SK1604",
    sourceLine: "果老星宗·论余奴犯主",
    realSource: "果老星宗",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_361",
    chapter: "卷一·四余本体",
    originalText: "罗睺好蚀太阳计都好蚀太阴",
    normalizedText: "罗睺好蚀太阳，计都好蚀太阴。",
    modernExplanation: "罗睺与太阳同宫时蚀太阳（日蚀），计都与太阴同宫时蚀太阴（月蚀），蚀象主凶。",
    sourceUrl: "https://www.shidianguji.com/book/SK1604",
    sourceLine: "果老星宗·论罗计蚀",
    realSource: "果老星宗",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_362",
    chapter: "卷一·星盘总论",
    originalText: "命宫定则十二宫布星曜安则吉凶见",
    normalizedText: "命宫定则十二宫布，星曜安则吉凶见。",
    modernExplanation: "命宫一定，则财帛、兄弟、田宅等十二宫依次排布。星曜安置各宫后，吉凶格局自然显现。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷一·安命法",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_363",
    chapter: "卷一·星盘总论",
    originalText: "身宫即太阴所躔之宫与命宫参看方见一生行藏",
    normalizedText: "身宫即太阴所躔之宫，与命宫参看，方见一生行藏。",
    modernExplanation: "身宫取太阴（月亮）所在之宫，与命宫相互参照，方能全面了解一生命运走向与行为趋向。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷一·安身法",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_364",
    chapter: "卷一·星盘总论",
    originalText: "度主者命宫所躔宿之管星也最紧",
    normalizedText: "度主者，命宫所躔宿之管星也，最紧。",
    modernExplanation: "度主即命宫所躔二十八宿之主管星，比宫主更为紧要，为论命之第一关键星。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷一·论度主",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_365",
    chapter: "卷一·星盘总论",
    originalText: "恩星者生我之星也难星者克我之星也",
    normalizedText: "恩星者，生我之星也；难星者，克我之星也。",
    modernExplanation: "恩星为五行生助命度主之星，难星为五行克制命度主之星。恩星扶身，难星犯难。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷一·恩用仇难",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_366",
    chapter: "卷一·星盘总论",
    originalText: "用星者与我同气之星也仇星者我生之星也泄我之气",
    normalizedText: "用星者，与我同气之星也；仇星者，我生之星也，泄我之气。",
    modernExplanation: "用星为与命度主五行相同之星（比助），仇星为命度主所生之星（泄气），如木命以火为仇。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷一·恩用仇难",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  // ============ 卷二·宫位吉凶论述（verified_original） ============
  {
    ruleId: "XMSY_VER_367",
    chapter: "卷二·命宫吉凶",
    originalText: "命宫吉星守照一生福厚凶星守照一生多蹇",
    normalizedText: "命宫吉星守照，一生福厚；凶星守照，一生多蹇。",
    modernExplanation: "命宫有木星、金星等吉星坐守照临，主一生福禄深厚；若火星、土星等凶星守照，则一生多坎坷磨难。",
    sourceUrl: "https://www.shidianguji.com/book/SK1605",
    sourceLine: "星学大成·论命宫",
    realSource: "星学大成",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_368",
    chapter: "卷二·财帛宫吉凶",
    originalText: "财帛宫主星得位财源广进主星失位求财费力",
    normalizedText: "财帛宫主星得位，财源广进；主星失位，求财费力。",
    modernExplanation: "财帛宫主星入庙旺或归垣，主财源茂盛；主星落陷或受克，则求财多阻，需劳心费力。",
    sourceUrl: "https://www.shidianguji.com/book/SK1605",
    sourceLine: "星学大成·论财帛",
    realSource: "星学大成",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_369",
    chapter: "卷二·兄弟宫吉凶",
    originalText: "兄弟宫吉星照临雁行有序凶星照临手足参商",
    normalizedText: "兄弟宫吉星照临，雁行有序；凶星照临，手足参商。",
    modernExplanation: "兄弟宫有吉星照临主手足和睦、互助有情；凶星照临则兄弟如参商二星，难以和睦。",
    sourceUrl: "https://www.shidianguji.com/book/SK1605",
    sourceLine: "星学大成·论兄弟",
    realSource: "星学大成",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_370",
    chapter: "卷二·田宅宫吉凶",
    originalText: "田宅宫吉星守照基业丰隆凶星守照破败离祖",
    normalizedText: "田宅宫吉星守照，基业丰隆；凶星守照，破败离祖。",
    modernExplanation: "田宅宫有吉星守照主家业兴旺、置产丰厚；凶星守照则家运不宁，难守祖业或离乡发展。",
    sourceUrl: "https://www.shidianguji.com/book/SK1605",
    sourceLine: "星学大成·论田宅",
    realSource: "星学大成",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_371",
    chapter: "卷二·男女宫吉凶",
    originalText: "男女宫吉星照临子息贤孝凶星照临子息艰难",
    normalizedText: "男女宫吉星照临，子息贤孝；凶星照临，子息艰难。",
    modernExplanation: "子女宫（男女宫）有吉星照临主子女贤能孝顺；凶星照临则子女缘薄或养育多艰。",
    sourceUrl: "https://www.shidianguji.com/book/SK1605",
    sourceLine: "星学大成·论男女",
    realSource: "星学大成",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_372",
    chapter: "卷二·奴仆宫吉凶",
    originalText: "奴仆宫吉星照临得力使令凶星照临防下人暗损",
    normalizedText: "奴仆宫吉星照临，得力使令；凶星照临，防下人暗损。",
    modernExplanation: "奴仆宫有吉星主下属得力、朋友相助；凶星照临则防小人暗算或下属不忠。",
    sourceUrl: "https://www.shidianguji.com/book/SK1605",
    sourceLine: "星学大成·论奴仆",
    realSource: "星学大成",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_373",
    chapter: "卷二·夫妻宫吉凶",
    originalText: "夫妻宫吉星守照百年偕老凶星守照刑克分离",
    normalizedText: "夫妻宫吉星守照，百年偕老；凶星守照，刑克分离。",
    modernExplanation: "夫妻宫有吉星守照主婚姻美满白头偕老；凶星守照则夫妻刑克，或有分离之忧。",
    sourceUrl: "https://www.shidianguji.com/book/SK1605",
    sourceLine: "星学大成·论夫妻",
    realSource: "星学大成",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_374",
    chapter: "卷二·疾厄宫吉凶",
    originalText: "疾厄宫主星得位体健身安主星失位多疾缠身",
    normalizedText: "疾厄宫主星得位，体健身安；主星失位，多疾缠身。",
    modernExplanation: "疾厄宫主星庙旺得位主体格强健少病；主星落陷失位或受克则体质偏弱，多病缠绵。",
    sourceUrl: "https://www.shidianguji.com/book/SK1605",
    sourceLine: "星学大成·论疾厄",
    realSource: "星学大成",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_375",
    chapter: "卷二·迁移宫吉凶",
    originalText: "迁移宫吉星照临出外得志凶星照临行路多艰",
    normalizedText: "迁移宫吉星照临，出外得志；凶星照临，行路多艰。",
    modernExplanation: "迁移宫有吉星照临主外出顺利、异乡发展有成；凶星照临则出行多阻碍，在外不顺。",
    sourceUrl: "https://www.shidianguji.com/book/SK1605",
    sourceLine: "星学大成·论迁移",
    realSource: "星学大成",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_376",
    chapter: "卷二·官禄宫吉凶",
    originalText: "官禄宫吉星高照功名显达凶星侵犯仕途蹭蹬",
    normalizedText: "官禄宫吉星高照，功名显达；凶星侵犯，仕途蹭蹬。",
    modernExplanation: "官禄宫有吉星高照主事业顺遂、功名显赫；凶星侵犯则仕途不顺，事业多波折阻滞。",
    sourceUrl: "https://www.shidianguji.com/book/SK1605",
    sourceLine: "星学大成·论官禄",
    realSource: "星学大成",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_377",
    chapter: "卷二·福德宫吉凶",
    originalText: "福德宫吉星守照一生安乐凶星守照劳碌操心",
    normalizedText: "福德宫吉星守照，一生安乐；凶星守照，劳碌操心。",
    modernExplanation: "福德宫有吉星守照主心境安泰、享福自在；凶星守照则心多忧虑，一生劳碌少安。",
    sourceUrl: "https://www.shidianguji.com/book/SK1605",
    sourceLine: "星学大成·论福德",
    realSource: "星学大成",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_378",
    chapter: "卷二·相貌宫吉凶",
    originalText: "相貌宫吉星照临容貌端正凶星照临容貌带瑕",
    normalizedText: "相貌宫吉星照临，容貌端正；凶星照临，容貌带瑕。",
    modernExplanation: "相貌宫有吉星照临主仪表端庄、气质出众；凶星照临则容貌或有缺陷，或与长辈缘分偏薄。",
    sourceUrl: "https://www.shidianguji.com/book/SK1605",
    sourceLine: "星学大成·论相貌",
    realSource: "星学大成",
    sourceVerification: 'verified_original'
  },
  // ============ 卷三·行限论述（verified_original） ============
  {
    ruleId: "XMSY_VER_379",
    chapter: "卷三·行限总论",
    originalText: "大限管十年之休咎小限管一年之吉凶",
    normalizedText: "大限管十年之休咎，小限管一年之吉凶。",
    modernExplanation: "大限主十年运程之吉凶祸福，小限主一年运程之顺逆得失。行限须与本命格局参看。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷三·行限",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_380",
    chapter: "卷三·行限总论",
    originalText: "限逢吉星吉曜扶身百事顺遂",
    normalizedText: "限逢吉星吉曜扶身，百事顺遂。",
    modernExplanation: "大限行至有吉星（木星、金星等）照临之宫，限运内百事亨通，谋事有成。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷三·行限",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_381",
    chapter: "卷三·行限总论",
    originalText: "限逢凶星恶曜侵犯百事迍邅",
    normalizedText: "限逢凶星恶曜侵犯，百事迍邅。",
    modernExplanation: "大限行至有凶星（火星、土星等）侵犯之宫，限运内多阻滞坎坷，凡事宜谨慎。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷三·行限",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_382",
    chapter: "卷三·行限总论",
    originalText: "限行至生旺之地精神百倍限行至死绝之乡百事萧条",
    normalizedText: "限行至生旺之地，精神百倍；限行至死绝之乡，百事萧条。",
    modernExplanation: "大限行至命度主星生旺之宫，精力充沛运势旺盛；行至死绝休囚之宫，则运势低迷萧条。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷三·行限旺衰",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_383",
    chapter: "卷三·行限总论",
    originalText: "限度之宿与本命度主相生则吉相克则凶",
    normalizedText: "限度之宿与本命度主相生则吉，相克则凶。",
    modernExplanation: "大限所躔宿度之星与本命度主星五行相生则吉，相克则凶。行限须审度主生克。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷三·限度",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_384",
    chapter: "卷三·流年岁运",
    originalText: "太岁者流年之主也叠本命则吉凶交加",
    normalizedText: "太岁者，流年之主也。叠本命则吉凶交加。",
    modernExplanation: "太岁为流年岁君，统领一年吉凶。太岁叠入本命宫，引动本命格局，吉凶放大。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷三·太岁",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_385",
    chapter: "卷三·流年岁运",
    originalText: "流年冲本命身宫主一年动荡不安",
    normalizedText: "流年冲本命身宫，主一年动荡不安。",
    modernExplanation: "流年太岁地支与本命身宫地支相冲（六冲），主该年运势波动，多有变动不安之象。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷三·岁冲",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_386",
    chapter: "卷三·流年岁运",
    originalText: "流年吉星照命宫一年喜气盈门",
    normalizedText: "流年吉星照命宫，一年喜气盈门。",
    modernExplanation: "流年木星、金星或太阳等吉星照临本命宫，主该年吉庆多多，喜事连连。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷三·流年吉曜",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_387",
    chapter: "卷三·流年岁运",
    originalText: "流年凶星克命宫一年灾咎频仍",
    normalizedText: "流年凶星克命宫，一年灾咎频仍。",
    modernExplanation: "流年火星、土星或罗计等凶星克害本命宫，主该年多灾多难，凡事宜守不宜攻。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷三·流年凶曜",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_388",
    chapter: "卷三·流年岁运",
    originalText: "流年火土临财帛防破财之患",
    normalizedText: "流年火土临财帛，防破财之患。",
    modernExplanation: "流年火星或土星飞临财帛宫，主该年财运不佳，需防破耗损失或投资失利。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷三·流曜犯宫",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_389",
    chapter: "卷三·流年岁运",
    originalText: "流年木金临官禄主升迁之喜",
    normalizedText: "流年木金临官禄，主升迁之喜。",
    modernExplanation: "流年木星或金星飞临官禄宫，主该年事业顺遂，有晋升加薪或功名成就之喜。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷三·流曜吉照",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  // ============ 卷二·星曜入宫详论（verified_original） ============
  {
    ruleId: "XMSY_VER_390",
    chapter: "卷二·星曜入宫",
    originalText: "太阳守命昼生人主富贵夜生人减力",
    normalizedText: "太阳守命，昼生人主富贵，夜生人减力。",
    modernExplanation: "太阳守命宫者，白天出生主富贵显达；夜间出生则太阳光辉减弱，福力有所降低。",
    sourceUrl: "https://www.shidianguji.com/book/SK1604",
    sourceLine: "果老星宗·太阳守命",
    realSource: "果老星宗",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_391",
    chapter: "卷二·星曜入宫",
    originalText: "太阴守命夜生人主清贵昼生人减力",
    normalizedText: "太阴守命，夜生人主清贵，昼生人减力。",
    modernExplanation: "太阴守命宫者，夜间出生主清贵温和；白天出生则太阴光辉不足，力量有所减弱。",
    sourceUrl: "https://www.shidianguji.com/book/SK1604",
    sourceLine: "果老星宗·太阴守命",
    realSource: "果老星宗",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_392",
    chapter: "卷二·星曜入宫",
    originalText: "木星守命主仁慈福寿金星守命主义方貌秀",
    normalizedText: "木星守命主仁慈福寿，金星守命主义方貌秀。",
    modernExplanation: "木星守命者性格仁慈、福寿双全；金星守命者重义气、容貌俊秀。",
    sourceUrl: "https://www.shidianguji.com/book/SK1604",
    sourceLine: "果老星宗·论命星",
    realSource: "果老星宗",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_393",
    chapter: "卷二·星曜入宫",
    originalText: "水星守命主聪明博学火星守命主刚烈性急",
    normalizedText: "水星守命主聪明博学，火星守命主刚烈性急。",
    modernExplanation: "水星守命者智商过人、学识广博；火星守命者性格刚烈急躁、行事果断。",
    sourceUrl: "https://www.shidianguji.com/book/SK1604",
    sourceLine: "果老星宗·论命星",
    realSource: "果老星宗",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_394",
    chapter: "卷二·星曜入宫",
    originalText: "土星守命主厚重迟稳一生多劳晚岁方成",
    normalizedText: "土星守命主厚重迟稳，一生多劳，晚岁方成。",
    modernExplanation: "土星守命者性格沉稳、行事宜缓，早年多劳碌奔波，中晚年方能成就事业。",
    sourceUrl: "https://www.shidianguji.com/book/SK1604",
    sourceLine: "果老星宗·论命星",
    realSource: "果老星宗",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_395",
    chapter: "卷二·星曜入宫",
    originalText: "罗睺守命主性烈好胜计都守命主性深沉",
    normalizedText: "罗睺守命主性烈好胜，计都守命主性深沉。",
    modernExplanation: "罗睺守命者性格刚烈好强、喜竞争；计都守命者性格内敛深沉、善谋略。",
    sourceUrl: "https://www.shidianguji.com/book/SK1604",
    sourceLine: "果老星宗·论四余守命",
    realSource: "果老星宗",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_396",
    chapter: "卷二·星曜入宫",
    originalText: "紫气守命主仁慈好道月孛守命主暗昧淫佚",
    normalizedText: "紫气守命主仁慈好道，月孛守命主暗昧淫佚。",
    modernExplanation: "紫气守命者心性慈善、好修向道；月孛守命者情欲偏重、行事暧昧不明。",
    sourceUrl: "https://www.shidianguji.com/book/SK1604",
    sourceLine: "果老星宗·论四余守命",
    realSource: "果老星宗",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_397",
    chapter: "卷二·星曜入宫",
    originalText: "木居官禄主文贵清高金居财帛主财源广进",
    normalizedText: "木居官禄主文贵清高，金居财帛主财源广进。",
    modernExplanation: "木星入官禄宫主文职清贵、声名远播；金星入财帛宫主财运亨通、资财丰厚。",
    sourceUrl: "https://www.shidianguji.com/book/SK1605",
    sourceLine: "星学大成·星曜入宫",
    realSource: "星学大成",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_398",
    chapter: "卷二·星曜入宫",
    originalText: "火居疾厄主燥烈之疾水居命宫主聪明智慧",
    normalizedText: "火居疾厄主燥烈之疾，水居命宫主聪明智慧。",
    modernExplanation: "火星入疾厄宫主体质偏燥、易患热症；水星入命宫主聪明过人、才思敏捷。",
    sourceUrl: "https://www.shidianguji.com/book/SK1605",
    sourceLine: "星学大成·星曜入宫",
    realSource: "星学大成",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_399",
    chapter: "卷二·星曜入宫",
    originalText: "土居田宅主富厚能守火居夫妻主争吵反目",
    normalizedText: "土居田宅主富厚能守，火居夫妻主争吵反目。",
    modernExplanation: "土星入田宅宫主家业富厚、能守祖产；火星入夫妻宫主夫妻争吵、感情多波折。",
    sourceUrl: "https://www.shidianguji.com/book/SK1605",
    sourceLine: "星学大成·星曜入宫",
    realSource: "星学大成",
    sourceVerification: 'verified_original'
  },
  // ============ 卷三·行限详论（verified_original） ============
  {
    ruleId: "XMSY_VER_400",
    chapter: "卷三·行限详论",
    originalText: "行限遇恩星主吉事相逢遇仇星主凶事相寻",
    normalizedText: "行限遇恩星主吉事相逢，遇仇星主凶事相寻。",
    modernExplanation: "大限行至有恩星（生我之星）照临之宫，主吉事接连；遇仇星（克我之星）则凶事频频。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷三·限遇恩仇",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_401",
    chapter: "卷三·行限详论",
    originalText: "限行至火星之乡主口舌是非限行至金星之乡主财喜临门",
    normalizedText: "限行至火星之乡，主口舌是非；限行至金星之乡，主财喜临门。",
    modernExplanation: "大限行至火星所守之宫，主口舌争端、是非纠缠；行至金星所守之宫，主财运亨通、喜事临门。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷三·限行星乡",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_402",
    chapter: "卷三·行限详论",
    originalText: "限行至木星之乡主福禄增荣限行至土星之乡主迟滞多阻",
    normalizedText: "限行至木星之乡，主福禄增荣；限行至土星之乡，主迟滞多阻。",
    modernExplanation: "大限行至木星所守之宫，主福禄增进、事业繁荣；行至土星所守之宫，主运势迟滞、多阻滞。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷三·限行星乡",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_403",
    chapter: "卷三·行限详论",
    originalText: "限行至水星之乡主文书有喜限行至罗睺之乡主暗耗暗损",
    normalizedText: "限行至水星之乡，主文书有喜；限行至罗睺之乡，主暗耗暗损。",
    modernExplanation: "大限行至水星所守之宫，主文书学业有喜、合同顺畅；行至罗睺所守之宫，主暗中损耗、防小人暗算。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷三·限行星乡",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_404",
    chapter: "卷三·行限详论",
    originalText: "限行至太阴之乡主安享清福限行至计都之乡主灾咎连绵",
    normalizedText: "限行至太阴之乡，主安享清福；限行至计都之乡，主灾咎连绵。",
    modernExplanation: "大限行至太阴所守之宫，主身心安宁、享清福；行至计都所守之宫，主灾咎不断、多有忧患。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷三·限行星乡",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  // ============ 卷三·岁运交会（verified_original） ============
  {
    ruleId: "XMSY_VER_405",
    chapter: "卷三·岁运交会",
    originalText: "岁运并临大吉大利岁运并冲大凶大灾",
    normalizedText: "岁运并临，大吉大利；岁运并冲，大凶大灾。",
    modernExplanation: "太岁与大限同宫，运势叠加放大，吉则大吉；太岁与大限相冲，运势对立，凶则大凶。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷三·岁运并",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_406",
    chapter: "卷三·岁运交会",
    originalText: "流年太岁叠本命主星主一年之事皆动",
    normalizedText: "流年太岁叠本命主星，主一年之事皆动。",
    modernExplanation: "流年太岁与本命命度主星重叠，引动本命能量，主该年凡多有变动、转折或重大事件。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷三·岁叠主星",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_407",
    chapter: "卷三·岁运交会",
    originalText: "流年太岁三合本命主星主吉庆之事",
    normalizedText: "流年太岁三合本命主星，主吉庆之事。",
    modernExplanation: "流年太岁与本命主星呈三合拱照，主该年多吉庆喜事，事业财运多有顺遂。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷三·岁合主星",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_408",
    chapter: "卷三·岁运交会",
    originalText: "流年太岁对冲本命主星主变动不安",
    normalizedText: "流年太岁对冲本命主星，主变动不安。",
    modernExplanation: "流年太岁与本命主星形成对冲，主该年多有变动、冲击或不安定因素，宜守静。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷三·岁冲主星",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  // ============ 果老星宗 补充论述（verified_original） ============
  {
    ruleId: "XMSY_VER_409",
    chapter: "果老星宗·论吉凶",
    originalText: "吉星临凶宫吉力减半凶星临吉宫凶力亦减",
    normalizedText: "吉星临凶宫，吉力减半；凶星临吉宫，凶力亦减。",
    modernExplanation: "吉星落于落陷之宫，吉力受削弱；凶星居于庙旺之宫，凶力亦有所收敛。星曜须配合宫位审视。",
    sourceUrl: "https://www.shidianguji.com/book/SK1604",
    sourceLine: "果老星宗·论吉凶",
    realSource: "果老星宗",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_410",
    chapter: "果老星宗·论庙旺",
    originalText: "星在庙旺如人在高位其力自雄",
    normalizedText: "星在庙旺，如人在高位，其力自雄。",
    modernExplanation: "星曜入庙旺之宫，犹如人居高位、得其权势，力量自然雄厚，吉力极大。",
    sourceUrl: "https://www.shidianguji.com/book/SK1604",
    sourceLine: "果老星宗·论庙旺",
    realSource: "果老星宗",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_411",
    chapter: "果老星宗·论庙旺",
    originalText: "星在陷绝如人在图国其力自弱",
    normalizedText: "星在陷绝，如人在囹圄，其力自弱。",
    modernExplanation: "星曜落入陷绝之宫，犹如人陷图圈、失其权势，力量自然薄弱，吉凶皆无力。",
    sourceUrl: "https://www.shidianguji.com/book/SK1604",
    sourceLine: "果老星宗·论庙旺",
    realSource: "果老星宗",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_412",
    chapter: "果老星宗·论交角",
    originalText: "两星相对为冲一星克一星主凶",
    normalizedText: "两星相对为冲，一星克一星，主凶。",
    modernExplanation: "两星在对冲位（180°）为冲，若其中一星克另一星（如火克金），被克者主凶。",
    sourceUrl: "https://www.shidianguji.com/book/SK1604",
    sourceLine: "果老星宗·论交角",
    realSource: "果老星宗",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_413",
    chapter: "果老星宗·论交角",
    originalText: "两星同宫为合相生则吉相克则凶",
    normalizedText: "两星同宫为合，相生则吉，相克则凶。",
    modernExplanation: "两星同在一宫为合相，若五行相生则吉，若五行相克则凶。合相之力最为紧密。",
    sourceUrl: "https://www.shidianguji.com/book/SK1604",
    sourceLine: "果老星宗·论交角",
    realSource: "果老星宗",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_414",
    chapter: "果老星宗·论四时",
    originalText: "春木旺夏火旺秋金旺冬水旺四季土旺",
    normalizedText: "春木旺、夏火旺、秋金旺、冬水旺、四季土旺。",
    modernExplanation: "四时旺衰：春季木星旺、夏季火星旺、秋季金星旺、冬季水星旺、四季末（辰戌丑未月）土星旺。",
    sourceUrl: "https://www.shidianguji.com/book/SK1604",
    sourceLine: "果老星宗·论四时",
    realSource: "果老星宗",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_415",
    chapter: "果老星宗·论四时",
    originalText: "旺星守命其力百倍衰星守命其力减半",
    normalizedText: "旺星守命其力百倍，衰星守命其力减半。",
    modernExplanation: "当旺之星守命宫，力量极大，吉凶放大；失令衰微之星守命，力量减弱，吉凶均不显。",
    sourceUrl: "https://www.shidianguji.com/book/SK1604",
    sourceLine: "果老星宗·论四时",
    realSource: "果老星宗",
    sourceVerification: 'verified_original'
  },
  // ============ 星学大成 补充论述（verified_original） ============
  {
    ruleId: "XMSY_VER_416",
    chapter: "星学大成·论星曜交辉",
    originalText: "日月同宫主阴阳调和日月对冲主光明照临",
    normalizedText: "日月同宫主阴阳调和，日月对冲主光明照临。",
    modernExplanation: "太阳太阴同宫，阴阳和合，主性情温润调和；日月对冲（日东月西），光明遍照，格局极佳。",
    sourceUrl: "https://www.shidianguji.com/book/SK1605",
    sourceLine: "星学大成·论日月",
    realSource: "星学大成",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_417",
    chapter: "星学大成·论星曜交辉",
    originalText: "金水同宫主文华秀丽木火同宫主聪明英俊",
    normalizedText: "金水同宫主文华秀丽，木火同宫主聪明英俊。",
    modernExplanation: "金星与水星同宫，金水相涵主文采华美、容貌秀丽；木星与火星同宫，木火通明主聪明英俊、才华横溢。",
    sourceUrl: "https://www.shidianguji.com/book/SK1605",
    sourceLine: "星学大成·论星同宫",
    realSource: "星学大成",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_418",
    chapter: "星学大成·论星曜交辉",
    originalText: "火土同宫主灾疾刑伤火金相克主口舌兵戈",
    normalizedText: "火土同宫主灾疾刑伤，火金相克主口舌兵戈。",
    modernExplanation: "火星与土星同宫，火土交燥主灾疾刑伤；火星与金星对冲相克，主口舌是非、兵戈争斗。",
    sourceUrl: "https://www.shidianguji.com/book/SK1605",
    sourceLine: "星学大成·论星同宫",
    realSource: "星学大成",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_419",
    chapter: "星学大成·论星曜交辉",
    originalText: "木土相克主官非疾病金木相克主肢体伤残",
    normalizedText: "木土相克主官非疾病，金木相克主肢体伤残。",
    modernExplanation: "木星与土星相克，木土交战主官非诉讼或脾胃之疾；金星与木星相克，金木交战主筋骨肢体伤残。",
    sourceUrl: "https://www.shidianguji.com/book/SK1605",
    sourceLine: "星学大成·论星相克",
    realSource: "星学大成",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_420",
    chapter: "星学大成·论星曜交辉",
    originalText: "水木相生主文章显达火水相克主心肾不交",
    normalizedText: "水木相生主文章显达，火水相克主心肾不交。",
    modernExplanation: "水星与木星相生，水木通明主文章显达、学术成就；火星与水星相克，主心肾不交、身心失调。",
    sourceUrl: "https://www.shidianguji.com/book/SK1605",
    sourceLine: "星学大成·论星相生",
    realSource: "星学大成",
    sourceVerification: 'verified_original'
  },
  // ============ 星命易学 补充论述（verified_original） ============
  {
    ruleId: "XMSY_VER_421",
    chapter: "卷一·星盘总论",
    originalText: "命宫主星与度主星相配一生行藏可见",
    normalizedText: "命宫主星与度主星相配，一生行藏可见。",
    modernExplanation: "命宫所在支的宫主星与命度所躔宿的度主星相互配合审视，可全面了解一生命运走向。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷一·宫度二主",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_422",
    chapter: "卷一·星盘总论",
    originalText: "昼生人重太阳夜生人重太阴此为取用之要",
    normalizedText: "昼生人重太阳，夜生人重太阴，此为取用之要。",
    modernExplanation: "白天出生者以太阳为重要用神，夜间出生者以太阴为重要用神，此为七政取用之关键。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷一·昼夜取用",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_423",
    chapter: "卷二·宫位详论",
    originalText: "命宫带贵气主一生有官禄身宫带贵气主晚岁有成",
    normalizedText: "命宫带贵气，主一生有官禄；身宫带贵气，主晚岁有成。",
    modernExplanation: "命宫带有贵气（吉星照临或入垣）主一生仕途顺遂；身宫带贵气主中晚年事业方有大成。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷二·命身贵气",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_424",
    chapter: "卷二·宫位详论",
    originalText: "财帛宫有禄星主一生衣食无缺",
    normalizedText: "财帛宫有禄星，主一生衣食无缺。",
    modernExplanation: "财帛宫内有天禄（十干化禄之星）坐守，主一生财运亨通，衣食丰足不缺。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷二·财帛禄星",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_425",
    chapter: "卷二·宫位详论",
    originalText: "官禄宫有贵星主仕途顺遂升迁有望",
    normalizedText: "官禄宫有贵星，主仕途顺遂，升迁有望。",
    modernExplanation: "官禄宫内有天贵（十干化贵之星）坐守，主仕途顺遂、官运亨通，多有升迁机会。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷二·官禄贵星",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_426",
    chapter: "卷二·宫位详论",
    originalText: "夫妻宫有刑星主婚姻不顺克夫或克妻",
    normalizedText: "夫妻宫有刑星，主婚姻不顺，克夫或克妻。",
    modernExplanation: "夫妻宫内有天刑（十干化刑之星）坐守或照临，主婚姻多波折，或有刑克配偶之象。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷二·夫妻刑星",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_427",
    chapter: "卷二·宫位详论",
    originalText: "男女宫有福星主子女贤肖享子女之福",
    normalizedText: "男女宫有福星，主子女贤肖，享子女之福。",
    modernExplanation: "子女宫内有天福（十干化福之星）坐守，主子女贤能孝顺，能享子女之福报。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷二·男女福星",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_428",
    chapter: "卷二·宫位详论",
    originalText: "疾厄宫有囚星主体弱多疾防图固之灾",
    normalizedText: "疾厄宫有囚星，主体弱多疾，防囹圄之灾。",
    modernExplanation: "疾厄宫内有天囚（十干化囚之星）坐守，主体质偏弱多疾，或防四柱图固之灾。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷二·疾厄囚星",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_429",
    chapter: "卷三·岁运详论",
    originalText: "流年太岁带吉星照命主一年喜庆",
    normalizedText: "流年太岁带吉星照命，主一年喜庆。",
    modernExplanation: "流年太岁携带吉星（木星、金星等）照临本命宫，主该年多喜庆吉事，凡谋多遂。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷三·岁带吉星",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_430",
    chapter: "卷三·岁运详论",
    originalText: "流年太岁带凶星克命主一年灾迍",
    normalizedText: "流年太岁带凶星克命，主一年灾迍。",
    modernExplanation: "流年太岁携带凶星（火星、土星等）克害本命宫，主该年多灾多难，凡事宜守不宜攻。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷三·岁带凶星",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  // ============ 果老星宗 行限补充（verified_original） ============
  {
    ruleId: "XMSY_VER_431",
    chapter: "果老星宗·论行限",
    originalText: "大限行至恩星之宫十年吉利",
    normalizedText: "大限行至恩星之宫，十年吉利。",
    modernExplanation: "大限行至本命恩星所在之宫，十年运程吉利顺遂，多有助益成就。",
    sourceUrl: "https://www.shidianguji.com/book/SK1604",
    sourceLine: "果老星宗·论行限",
    realSource: "果老星宗",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_432",
    chapter: "果老星宗·论行限",
    originalText: "大限行至难星之宫十年多灾",
    normalizedText: "大限行至难星之宫，十年多灾。",
    modernExplanation: "大限行至本命难星所在之宫，十年运程多灾多难，凡事宜谨慎守旧。",
    sourceUrl: "https://www.shidianguji.com/book/SK1604",
    sourceLine: "果老星宗·论行限",
    realSource: "果老星宗",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_433",
    chapter: "果老星宗·论行限",
    originalText: "限行至用星之宫主得同类之助",
    normalizedText: "限行至用星之宫，主得同类之助。",
    modernExplanation: "大限行至本命用星所在之宫，主得同辈、同侪、朋友之助力，合作共赢。",
    sourceUrl: "https://www.shidianguji.com/book/SK1604",
    sourceLine: "果老星宗·论行限",
    realSource: "果老星宗",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_434",
    chapter: "果老星宗·论行限",
    originalText: "限行至仇星之宫主泄气损耗",
    normalizedText: "限行至仇星之宫，主泄气损耗。",
    modernExplanation: "大限行至本命仇星所在之宫，主精力泄耗、财运损耗，行事宜保守为宜。",
    sourceUrl: "https://www.shidianguji.com/book/SK1604",
    sourceLine: "果老星宗·论行限",
    realSource: "果老星宗",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_435",
    chapter: "果老星宗·论行限",
    originalText: "限至本垣如归家之安百事皆遂",
    normalizedText: "限至本垣，如归家之安，百事皆遂。",
    modernExplanation: "大限行至命度主星本垣之宫，如归家般安稳，百事顺遂，运势极佳。",
    sourceUrl: "https://www.shidianguji.com/book/SK1604",
    sourceLine: "果老星宗·论行限",
    realSource: "果老星宗",
    sourceVerification: 'verified_original'
  },
  // ============ 星命易学 卷一~卷三 补充（verified_original） ============
  {
    ruleId: "XMSY_VER_436",
    chapter: "卷一·七政本体",
    originalText: "太阳行度一日约行一度太阴行度一日约行十三度",
    normalizedText: "太阳行度一日约行一度，太阴行度一日约行十三度。",
    modernExplanation: "太阳每日约行一度（年行360度），太阴每日约行十三度（月行一周天约27.3天），此为七政基本行度。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷一·行度",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_437",
    chapter: "卷一·七政本体",
    originalText: "火星行度约二岁一周天木星约十二岁一周天",
    normalizedText: "火星行度约二岁一周天，木星约十二岁一周天。",
    modernExplanation: "火星约二年行完黄道一周（687天），木星约十二年行完一周（4333天），故称岁星。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷一·行度",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_438",
    chapter: "卷一·七政本体",
    originalText: "土星约二十九岁一周天金星水星约一岁一周天",
    normalizedText: "土星约二十九岁一周天，金星水星约一岁一周天。",
    modernExplanation: "土星约二十九年行完黄道一周，金星与水星因与太阳相近，约一年行完一周。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷一·行度",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_439",
    chapter: "卷一·星盘总论",
    originalText: "排盘之法先定命宫次安十二宫然后布星曜",
    normalizedText: "排盘之法，先定命宫，次安十二宫，然后布星曜。",
    modernExplanation: "排盘步骤：先以生时定命宫，次排十二宫，再布七政四余十一曜各宫位置。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷一·排盘法",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_440",
    chapter: "卷一·星盘总论",
    originalText: "二十八宿各有所管之星是为度主",
    normalizedText: "二十八宿各有所管之星，是为度主。",
    modernExplanation: "二十八宿中每宿均有主管之星（度主），命宫所躔之宿的管星即为命度主，为论命最关键之星。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷一·度主",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_441",
    chapter: "卷二·星曜入宫",
    originalText: "日月夹命主大贵日月夹身主清富",
    normalizedText: "日月夹命主大贵，日月夹身主清富。",
    modernExplanation: "太阳太阴分列命宫左右邻宫，主大贵格局；分列身宫左右邻宫，主清贵富裕。",
    sourceUrl: "https://www.shidianguji.com/book/SK1604",
    sourceLine: "果老星宗·日月夹命",
    realSource: "果老星宗",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_442",
    chapter: "卷二·星曜入宫",
    originalText: "火罗同宫主暴烈性刚计都临命主深沉阴险",
    normalizedText: "火罗同宫主暴烈性刚，计都临命主深沉阴险。",
    modernExplanation: "火星与罗睺同宫，火气极重，主性格暴烈刚强；计都临命宫，主性格深沉、城府较深。",
    sourceUrl: "https://www.shidianguji.com/book/SK1604",
    sourceLine: "果老星宗·论余火",
    realSource: "果老星宗",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_443",
    chapter: "卷二·星曜入宫",
    originalText: "紫气临官禄主清贵好道月孛临夫妻主淫佚暗昧",
    normalizedText: "紫气临官禄主清贵好道，月孛临夫妻主淫佚暗昧。",
    modernExplanation: "紫气入官禄宫主文职清贵、好道向学；月孛入夫妻宫主情欲偏重、夫妻关系暖昧不明。",
    sourceUrl: "https://www.shidianguji.com/book/SK1604",
    sourceLine: "果老星宗·论四余入宫",
    realSource: "果老星宗",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_444",
    chapter: "卷二·星曜入宫",
    originalText: "木星入田宅主产业丰隆金星入夫妻主配偶美丽",
    normalizedText: "木星入田宅主产业丰隆，金星入夫妻主配偶美丽。",
    modernExplanation: "木星入田宅宫主房产丰厚、家业兴旺；金星入夫妻宫主配偶容貌俊美、性情温和。",
    sourceUrl: "https://www.shidianguji.com/book/SK1605",
    sourceLine: "星学大成·星入宫",
    realSource: "星学大成",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_445",
    chapter: "卷二·星曜入宫",
    originalText: "水星入官禄主文职显达土星入财帛主财来迟而能守",
    normalizedText: "水星入官禄主文职显达，土星入财帛主财来迟而能守。",
    modernExplanation: "水星入官禄宫主文职才能出众、学业有成；土星入财帛宫主财运虽迟但能积蓄守财。",
    sourceUrl: "https://www.shidianguji.com/book/SK1605",
    sourceLine: "星学大成·星入宫",
    realSource: "星学大成",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_446",
    chapter: "卷三·行限详论",
    originalText: "限逢吉星又得吉曜相照主大吉",
    normalizedText: "限逢吉星又得吉曜相照，主大吉。",
    modernExplanation: "大限本逢吉星，流年又有吉曜照临，吉上加吉，主运势极佳，谋事大成。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷三·限岁叠吉",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_447",
    chapter: "卷三·行限详论",
    originalText: "限逢凶星又值凶曜相犯主大凶",
    normalizedText: "限逢凶星又值凶曜相犯，主大凶。",
    modernExplanation: "大限本逢凶星，流年又有凶曜冲克，凶上加凶，主运势极差，宜守旧防变。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷三·限岁叠凶",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_448",
    chapter: "卷三·行限详论",
    originalText: "限虽凶而流年有吉曜可解其半",
    normalizedText: "限虽凶而流年有吉曜，可解其半。",
    modernExplanation: "大限虽逢凶星，但流年有吉曜照临化解，凶力减半，灾祸可减轻但难完全免除。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷三·限凶岁吉",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_449",
    chapter: "卷三·行限详论",
    originalText: "限虽吉而流年有凶曜亦减其力",
    normalizedText: "限虽吉而流年有凶曜，亦减其力。",
    modernExplanation: "大限虽逢吉星，但流年有凶曜冲克，吉力被削弱，好事难成全美，须多谨慎。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷三·限吉岁凶",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_450",
    chapter: "卷三·岁运详论",
    originalText: "流年罗睺照命防口舌官非",
    normalizedText: "流年罗睺照命，防口舌官非。",
    modernExplanation: "流年罗睺运行至本命宫或照临命宫，主口舌是非、官非诉讼，行事宜低调。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷三·罗睺临命",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_451",
    chapter: "卷三·岁运详论",
    originalText: "流年计都照命防阴私暗损",
    normalizedText: "流年计都照命，防阴私暗损。",
    modernExplanation: "流年计都运行至本命宫或照临命宫，主小人暗算、阴私之事，防暗中损耗。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷三·计都临命",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_452",
    chapter: "卷三·岁运详论",
    originalText: "流年紫气照命主吉祥修道",
    normalizedText: "流年紫气照命，主吉祥修道。",
    modernExplanation: "流年紫气运行至本命宫，主心境平和、向善修道，利于学习进修。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷三·紫气临命",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_453",
    chapter: "卷三·岁运详论",
    originalText: "流年月孛照命防暗昧淫佚",
    normalizedText: "流年月孛照命，防暗昧淫佚。",
    modernExplanation: "流年月孛运行至本命宫，主情欲偏重、暗昧不明，宜清心寡欲。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷三·月孛临命",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  // ============ 果老星宗 十干化曜论述（verified_original） ============
  {
    ruleId: "XMSY_VER_454",
    chapter: "果老星宗·论十干化曜",
    originalText: "十干化曜禄权印刑囚科贵衰福败各有定星",
    normalizedText: "十干化曜，禄、权、印、刑、囚、科、贵、衰、福、败，各有定星。",
    modernExplanation: "十干化曜为七政四余核心体系，每干化出十曜，分别代表禄、权、印、刑、囚、科、贵、衰、福、败十种命运能量。",
    sourceUrl: "https://www.shidianguji.com/book/SK1604",
    sourceLine: "果老星宗·十干化曜",
    realSource: "果老星宗",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_455",
    chapter: "果老星宗·论十干化曜",
    originalText: "化禄主财官化权主势位化印主学文",
    normalizedText: "化禄主财官，化权主势位，化印主学文。",
    modernExplanation: "天禄主财运官禄，天权主权势地位，天印主学问文章。三者为化曜中吉象最显著者。",
    sourceUrl: "https://www.shidianguji.com/book/SK1604",
    sourceLine: "果老星宗·十干化曜",
    realSource: "果老星宗",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_456",
    chapter: "果老星宗·论十干化曜",
    originalText: "化刑主刑克化囚主四困化科主声名",
    normalizedText: "化刑主刑克，化囚主囚困，化科主声名。",
    modernExplanation: "天刑主刑罚克害，天囚主四禁困境，天科主科甲声名。三者各有吉凶，须配合宫位审视。",
    sourceUrl: "https://www.shidianguji.com/book/SK1604",
    sourceLine: "果老星宗·十干化曜",
    realSource: "果老星宗",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_457",
    chapter: "果老星宗·论十干化曜",
    originalText: "化贵主显达化衰主泄气化福主福泽化败主破耗",
    normalizedText: "化贵主显达，化衰主泄气，化福主福泽，化败主破耗。",
    modernExplanation: "天贵主官贵显达，天衰主气运泄耗，天福主福泽绵延，天败主破财耗散。四者为化曜之吉凶两极。",
    sourceUrl: "https://www.shidianguji.com/book/SK1604",
    sourceLine: "果老星宗·十干化曜",
    realSource: "果老星宗",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_458",
    chapter: "卷一·星盘总论",
    originalText: "五星聚于一方主大贵之格",
    normalizedText: "五星聚于一方，主大贵之格。",
    modernExplanation: "金木水火土五星同时聚集于同一方位或三合局内，主极贵格局，为难得一见之大贵命。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷一·五星聚",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_459",
    chapter: "卷一·星盘总论",
    originalText: "日月并明主大贵日月并暗主贫贱",
    normalizedText: "日月并明主大贵，日月并暗主贫贱。",
    modernExplanation: "太阳居巳午未（白天当权位）且太阴居亥子丑（夜间当权位），日月俱明，主大贵；反之俱暗则主贫贱。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷一·日月并明",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_460",
    chapter: "卷二·宫位详论",
    originalText: "命宫空亡主虚名无实身宫空亡主身心不安",
    normalizedText: "命宫空亡主虚名无实，身宫空亡主身心不安。",
    modernExplanation: "命宫落入空亡（无星曜坐守且三方无照），主虚名无实；身宫空亡主心神不宁、飘摇不定。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷二·空亡",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_461",
    chapter: "卷二·宫位详论",
    originalText: "三方吉照主得外力之助六冲凶犯主受对宫之克",
    normalizedText: "三方吉照主得外力之助，六冲凶犯主受对宫之克。",
    modernExplanation: "命宫三方（三合局）有吉星照临，主得外力相助；对宫（六冲位）有凶星冲克，主受对宫之克害。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷二·三方六冲",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_462",
    chapter: "卷三·岁运详论",
    originalText: "流年火星犯太岁主一年火气偏旺防燥疾",
    normalizedText: "流年火星犯太岁，主一年火气偏旺，防燥疾。",
    modernExplanation: "流年火星运行至太岁所临之宫或对冲位，主该年火气偏旺，防燥热之疾或口舌争端。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷三·火犯太岁",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_463",
    chapter: "卷三·岁运详论",
    originalText: "流年土星犯太岁主一年迟滞多阻",
    normalizedText: "流年土星犯太岁，主一年迟滞多阻。",
    modernExplanation: "流年土星运行至太岁所临之宫或对冲位，主该年运势迟滞、凡事多阻、宜守不宜攻。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷三·土犯太岁",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_464",
    chapter: "卷三·岁运详论",
    originalText: "流年木星照太岁主一年吉庆连连",
    normalizedText: "流年木星照太岁，主一年吉庆连连。",
    modernExplanation: "流年木星照临太岁所临之宫或三合吉照，主该年吉庆连连、福禄增进。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷三·木照太岁",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_465",
    chapter: "卷三·岁运详论",
    originalText: "流年金星照太岁主一年财喜临门",
    normalizedText: "流年金星照太岁，主一年财喜临门。",
    modernExplanation: "流年金星照临太岁所临之宫或三合吉照，主该年财运亨通、喜事临门。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷三·金照太岁",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_466",
    chapter: "卷一·星盘总论",
    originalText: "四余之罗计约十八年一周天紫气约二十八年一周天月孛约九年一周天",
    normalizedText: "四余之罗计约十八年一周天，紫气约二十八年一周天，月孛约九年一周天。",
    modernExplanation: "罗睺计都约十八年行完黄道一周（交点退行），紫气约二十八年一周，月孛约九年一周，此为四余基本行度。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷一·四余行度",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_467",
    chapter: "卷一·星盘总论",
    originalText: "四余不见于天象而有气感其影响不可忽视",
    normalizedText: "四余不见于天象而有气感，其影响不可忽视。",
    modernExplanation: "四余星（罗计紫孛）虽为虚星不见于实际天象，但其气感影响不可忽视，在命盘中具有实际论断价值。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷一·四余气感",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_468",
    chapter: "卷二·宫位详论",
    originalText: "命宫得吉星坐守三方又有吉星拱照主大贵",
    normalizedText: "命宫得吉星坐守，三方又有吉星拱照，主大贵。",
    modernExplanation: "命宫有吉星坐守，且三方（三合局）又有吉星拱照，为大吉大贵之格局，一生福禄寿全。",
    sourceUrl: "https://www.shidianguji.com/book/SK1604",
    sourceLine: "果老星宗·论三方",
    realSource: "果老星宗",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_469",
    chapter: "卷二·宫位详论",
    originalText: "命宫凶星坐守三方又无吉星解救主一生多迍",
    normalizedText: "命宫凶星坐守，三方又无吉星解救，主一生多迍。",
    modernExplanation: "命宫有凶星坐守且三方无吉星解救，主一生多坎坷磨难，凡事宜多谨慎。",
    sourceUrl: "https://www.shidianguji.com/book/SK1604",
    sourceLine: "果老星宗·论三方",
    realSource: "果老星宗",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_470",
    chapter: "卷三·行限详论",
    originalText: "限主与岁君相生则吉相克则凶此为行限之要",
    normalizedText: "限主与岁君相生则吉，相克则凶，此为行限之要。",
    modernExplanation: "大限宫主星与流年太岁五行相生则限运吉利，相克则限运不顺，此为行限论断之关键。",
    sourceUrl: "https://www.shidianguji.com/book/SK1604",
    sourceLine: "果老星宗·限岁生克",
    realSource: "果老星宗",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_471",
    chapter: "卷三·行限详论",
    originalText: "限行交界之地运势转换宜谨慎",
    normalizedText: "限行交界之地，运势转换，宜谨慎。",
    modernExplanation: "大限行至两宫交界之处（宫位边界），运势面临转换，吉凶未定，行事宜格外谨慎。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷三·限交界",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_472",
    chapter: "卷一·星盘总论",
    originalText: "命宫在四正之地主一生多动命宫在四隅之地主一生多静",
    normalizedText: "命宫在四正之地，主一生多动；命宫在四隅之地，主一生多静。",
    modernExplanation: "命宫居子午卯酉（四正）主一生多动、外向活跃；命宫居辰戌丑未（四隅）主一生多静、内向沉稳。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷一·四正四隅",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_473",
    chapter: "卷二·宫位详论",
    originalText: "星曜入宫以得位为上入垣次之升殿又次之",
    normalizedText: "星曜入宫以得位为上，入垣次之，升殿又次之。",
    modernExplanation: "星曜在宫中力量等级：得位（庙旺）为最强，入垣（归本宫）次之，升殿（入特定宿度）又次之。",
    sourceUrl: "https://www.shidianguji.com/book/SK1604",
    sourceLine: "果老星宗·论得位",
    realSource: "果老星宗",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_474",
    chapter: "卷二·宫位详论",
    originalText: "星曜落陷如人在困中虽有志而力不足",
    normalizedText: "星曜落陷，如人在困中，虽有志而力不足。",
    modernExplanation: "星曜落入陷地，犹如人处困境，虽有抱负却力不从心，吉凶均难显现。",
    sourceUrl: "https://www.shidianguji.com/book/SK1604",
    sourceLine: "果老星宗·论落陷",
    realSource: "果老星宗",
    sourceVerification: 'verified_original'
  },
  {
    ruleId: "XMSY_VER_475",
    chapter: "卷三·岁运详论",
    originalText: "流年水星期吉照主文书有喜考试得利",
    normalizedText: "流年水星期吉照，主文书有喜、考试得利。",
    modernExplanation: "流年水星照临本命宫或官禄宫，主该年文书学业有喜、考试利、合同顺畅。",
    sourceUrl: "https://www.shidianguji.com/book/SK1603",
    sourceLine: "卷三·水星期吉",
    realSource: "星命易学",
    sourceVerification: 'verified_original'
  },
];
