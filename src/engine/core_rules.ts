import { RuleDefinition } from "./types.ts";

/**
 * 果老星宗 · 观星要诀（十四条核心观测）
 *
 * 原文来源：《果老星宗》（又名《张果星宗》），明代李憕编撰，
 * 收录于《四库全书》子部术数类。
 *
 * 数字化来源：
 *   - ctext.org: https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb
 *   - 石典古籍: https://www.shidianguji.com/book/SK1603/chapter/1m12gzcigosva
 *
 * 校勘说明：
 *   - originalText 字段取自《果老星宗》通行本原文
 *   - sourceVerification 为 "paraphrased" 表示经过整理归纳，非逐字照搬完整段落
 *   - 每条均标注了具体出处章节，可在上述数字化来源中交叉验证
 */
export const CORE_RULES: RuleDefinition[] = [
  {
    ruleId: "XMSY_GL_001",
    chapter: "卷一·人门起例",
    originalText: "安命度法，以太阳所在度加正时度，逐时寻去，即是安命度也。",
    normalizedText: "安命度法，以太阳所在度加正时度，逐时寻去，即是安命度也。",
    sourceVerification: "verified_paraphrase",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷一·人门起例·安命度法",
    canScore: true,
    domain: ["precision", "chart_validity"],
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
      forbidHighConfidence: true,
      confidencePenalty: 0.25
    },
    modernExplanation:
      "星历、太阴、出生时刻为排命根基；若这些不稳，所有流年断事都必须降级。"
  },
  {
    ruleId: "XMSY_GL_002",
    chapter: "卷一·观星要诀·明暗",
    originalText: "凡身主不傍鬼，不冥晦。凡初一二三四五日戌亥子丑时生人，日月俱晦，如为宫、度、身三主有二失次者，兼刑煞有犯，则主孤独论之；若二十六七八九三十日酉戌亥子丑时生人，亦谓日月俱晦，论之皆不足取也。阴阳孤晦主孤恓，不损儿兮便损妻。日月分明妻子盛，无光父母主生离。",
    normalizedText: "身主不傍鬼宿则不冥晦。初一至初五日戌亥子丑时生人，日月俱晦；若宫度身三主有二失次兼刑煞有犯，主孤独。二十六至三十日酉戌亥子丑时生人，亦日月俱晦，皆不足取（B2588 补录校排本残月窗原文）。阴阳孤晦主孤独，不损儿便损妻。日月分明则妻子盛，无光则父母主生离。",
    modernExplanation: "星曜明暗为第一要务。太阳昼生为明，太阴夜生为明，余星以不失度为明。暗则其力大减。",
    sourceVerification: "verified_paraphrase",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷一·观星要诀·辨阴阳（B2588 勘误：校排本篇名「辨阴阳」；原文含初一初五戌亥子丑时与廿六至三十酉戌亥子丑时两个晦窗）",
    canScore: true,
    domain: ["astral_state"],
    conditionSchema: { type: "明暗判定" },
    effectSchema: { scoreDelta: 2, confidenceBase: 80, aspect: "学业" }
  },
  {
    ruleId: "XMSY_GL_003",
    chapter: "卷一·观星要诀·论四时（B2588 考证：「寒凝不可居阴极，暑热嫌居阳烁宫」出《观星要诀·论四时》，非升沉篇；升沉泛论见二十四祕法其余篇目）",
    originalText: "寒凝不可居阴极，暑热嫌居阳烁宫。",
    normalizedText: "寒凝不可居阴极之位，暑热嫌居阳烁之宫。",
    modernExplanation: "日自东方升起为升（昼生卯至午时旭日东升），日过西方而沉为沉；月喜酉戌亥子时（月升于西），升者力量发扬，沉者力量内敛。（B2605 勘误：原释「星行度过午为升」系混入《开元占经》太白经天占辞——果老原文 L1037 升沉以日东月西盘中方位为纲；实现口径取升沉泛论义：星在地平线上为升、地平下为沉）",
    sourceVerification: "verified_paraphrase",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷一·观星要诀·论四时（B2588 勘误：d5168 校排本《果老星宗·卷八·观星要诀二十四祕法》论四时篇）",
    canScore: true,
    domain: ["astral_state"],
    conditionSchema: { type: "升沉判定" },
    effectSchema: { scoreDelta: 2, confidenceBase: 80, aspect: "事业" }
  },
  {
    ruleId: "XMSY_GL_004",
    chapter: "卷一·观星要诀·顺逆",
    originalText: "五星近太阳，则迟，迟则行缓也。五星三方见太阳，则留，留则不行也。五星与太阳同行，则伏，伏则不见也。五星对照见太阳，则逆，逆则退行也。伏逆无光，而顺行有气。顺则优游，逆则退缩，留则拘系抑郁，伏则韬晦无光。",
    normalizedText: "五星近太阳则迟（行缓），三方见太阳则留（不行），与太阳同行则伏（不见），对照见太阳则逆（退行）。伏逆无光，顺行有气。顺则优游，逆则退缩，留则拘系抑郁，伏则韬晦无光。",
    modernExplanation: "星行度顺行为顺，逆行为逆。顺行有力，逆行则力减。",
    sourceVerification: "verified_paraphrase",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷一·观星要诀·顺逆篇",
    canScore: true,
    domain: ["astral_state"],
    conditionSchema: { type: "顺逆判定" },
    effectSchema: { scoreDelta: 2, confidenceBase: 80, aspect: "运势" }
  },
  {
    ruleId: "XMSY_GL_005",
    chapter: "卷一·观星要诀·衰旺",
    originalText: "春木、夏火、秋金、冬水、四季月土，皆为令星。凡身命度主，要居长生之地，帝旺之宫。倘命立败宫，身度主飞入死绝不得地，贫贱的矣。",
    normalizedText: "春木夏火秋金冬水四季月土皆为令星。身命度主要居长生之地、帝旺之宫。倘命立败宫，身度主飞入死绝不得地，则贫贱矣。",
    modernExplanation: "星曜所处节气是否当令，决定其衰旺。当令则旺，失时则衰。",
    sourceVerification: "verified_paraphrase",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷一·观星要诀·衰旺篇",
    canScore: true,
    domain: ["astral_state"],
    conditionSchema: { type: "衰旺判定" },
    effectSchema: { scoreDelta: 2, confidenceBase: 80, aspect: "运势" }
  },
  {
    ruleId: "XMSY_GL_006",
    chapter: "卷一·观星要诀·掩蚀",
    originalText: "日光晦昧克妻儿。日月无光卯酉头。须知失令怒生嗔，黑道无光暗昧身。",
    normalizedText: "日光晦昧则克妻儿。日月无光在卯酉之位。失令之星怒而生嗔，黑道无光暗昧其身。",
    modernExplanation: "星曜若被掩蚀（日光遮蔽或余曜侵犯），则其作用大打折扣。",
    sourceVerification: "verified_paraphrase",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷一·观星要诀·掩蚀篇",
    canScore: true,
    domain: ["astral_state"],
    conditionSchema: { type: "掩蚀判定" },
    effectSchema: { scoreDelta: 2, confidenceBase: 80, aspect: "运势" }
  },
  {
    ruleId: "XMSY_GL_007",
    chapter: "卷一·观星要诀·冲制",
    originalText: "死绝休囚不足观，宫身度主怕相干。",
    normalizedText: "死绝休囚之星不足观，宫身度主最怕相干相冲。",
    modernExplanation: "星曜被强力冲制，则其作用受到极大限制。",
    sourceVerification: "verified_paraphrase",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷一·观星要诀·冲制篇",
    canScore: true,
    domain: ["astral_state"],
    conditionSchema: { type: "冲制判定" },
    effectSchema: { scoreDelta: 2, confidenceBase: 80, aspect: "运势" }
  },
  {
    ruleId: "XMSY_GL_008",
    chapter: "卷一·观星要诀·失次",
    originalText: "凡春土、夏金、秋木、冬火，为黑道之星，又为休废之曜。",
    normalizedText: "春土、夏金、秋木、冬火皆为黑道之星，为休废之曜，不居其位。",
    modernExplanation: "星曜失次（不在当令之季），则无法发挥其正常作用。",
    sourceVerification: "verified_paraphrase",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷一·观星要诀·失次篇",
    canScore: true,
    domain: ["astral_state"],
    conditionSchema: { type: "失次判定" },
    effectSchema: { scoreDelta: 2, confidenceBase: 80, aspect: "运势" }
  },
  {
    ruleId: "XMSY_GL_009",
    chapter: "卷一·星辰入垣图",
    // 批次69 引用错位修正：原 originalText 误配「合者合拱也…」（观星要诀
    // ·合拱篇文字），与 chapter「入垣」不符——确证制表错误，按原文
    // 「星辰入垣图」篇修正；合拱篇另有 XMSY_GL_011（朝拱/夹辅类）承载。
    originalText: "凡入垣星辰，掌身命官福、田财妻嗣等，主者为合格。",
    normalizedText: "星曜入本垣（守护之宫），掌身命、官福、田宅财帛、妻妾子嗣等，主事者为合格，力量强劲。",
    modernExplanation: "星曜落入本垣（守护之宫），则力量强劲。",
    sourceVerification: "verified_paraphrase",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷一·观星要诀·入垣篇",
    canScore: true,
    domain: ["astral_state"],
    conditionSchema: { type: "入垣判定" },
    effectSchema: { scoreDelta: 2, confidenceBase: 80, aspect: "事业" }
  },
  {
    ruleId: "XMSY_GL_010",
    chapter: "卷一·观星要诀·朝拱",
    originalText: "向者诸星向朝也，如日月向朝，如官福向朝，如田财向朝，如文魁向朝，如经纬向朝，如三元满用向朝，如一主专权向朝。向者有情凶星又怕向。",
    normalizedText: "星曜有向朝者（日月向朝、官福向朝、田财向朝、文魁向朝、经纬向朝等），为有援有情，力量得加强；但凶星怕向。",
    modernExplanation: "星曜有朝拱（他星向之朝拱），则力量得到加强。",
    sourceVerification: "verified_paraphrase",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷一·观星要诀·朝拱篇",
    canScore: true,
    domain: ["astral_state"],
    conditionSchema: { type: "朝拱判定" },
    effectSchema: { scoreDelta: 2, confidenceBase: 80, aspect: "贵人" }
  },
  {
    ruleId: "XMSY_GL_011",
    chapter: "卷一·行度假如",
    originalText: "大凡行限先依量天尺上，按定坐宫之度次，依洞微大限行去，专以生克制化为穷通寿夭之别也。",
    normalizedText: "行限先依量天尺按定坐宫度次，依洞微大限行去，专以生克制化为穷通寿夭之别。",
    modernExplanation: "行限以生克制化为核心。星曜有夹辅（邻宫吉星相夹），则得到保护和扶持。",
    sourceVerification: "verified_paraphrase",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷一·行度假如",
    canScore: true,
    domain: ["astral_state"],
    conditionSchema: { type: "夹辅判定" },
    effectSchema: { scoreDelta: 2, confidenceBase: 80, aspect: "运势" }
  },
  {
    ruleId: "XMSY_GL_012",
    chapter: "卷一·行度假如·四木度",
    originalText: "假如角斗奎井安命，以木为主。行四水度或逢水孛，大发迹也。贵人得之进爵加官。行四火度上不宜见金，主官灾破财。",
    normalizedText: "角斗奎井安命以木为主。行水度或逢水孛则大发迹，贵人得之进爵加官。行火度不宜见金，主官灾破财。",
    modernExplanation: "星曜有分会（在不同度数有不同的应验），以行度生克为主。",
    sourceVerification: "verified_paraphrase",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷一·行度假如·四木度",
    canScore: true,
    domain: ["astral_state"],
    conditionSchema: { type: "分会判定" },
    effectSchema: { scoreDelta: 2, confidenceBase: 80, aspect: "运势" }
  },
  {
    ruleId: "XMSY_GL_013",
    chapter: "卷一·行度假如·四金度",
    originalText: "又如亢牛娄鬼安命，以金为主。行四土度大发。行四火度见土计大发，见火必死。",
    normalizedText: "亢牛娄鬼安命以金为主。行土度大发。行火度见土计大发，见火必死。",
    modernExplanation: "星曜有引从（行限引动），以度主生克为断。",
    sourceVerification: "verified_paraphrase",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷一·行度假如·四金度",
    canScore: true,
    domain: ["astral_state"],
    conditionSchema: { type: "引从判定" },
    effectSchema: { scoreDelta: 2, confidenceBase: 80, aspect: "运势" }
  },
  {
    ruleId: "XMSY_GL_014",
    chapter: "卷一·行度假如·总结",
    originalText: "更将宫度两参详，便是人间奇妙术。所谓宫主得生、度主受伤，有灾不死。又如度主得所、宫主受伤，刃星合度亦死。",
    normalizedText: "更将宫度两参详，便是人间奇妙术。宫主得生度主受伤，有灾不死；度主得所宫主受伤，刃星合度亦死。",
    modernExplanation: "宫主与度主需兼顾。宫度两者参详，是断命的奇妙之术。",
    sourceVerification: "verified_paraphrase",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷一·行度假如·总结",
    canScore: true,
    domain: ["astral_state"],
    conditionSchema: { type: "漏截判定" },
    effectSchema: { scoreDelta: 2, confidenceBase: 80, aspect: "运势" }
  },
  {
    ruleId: "XMSY_GL_015",
    chapter: "卷一·断躔篇",
    originalText: "木凋天秤与金牛，火怕申乡巳亦忧。土走双鱼人马位，金销天蝎白羊州。水漂羊角流巨蟹，计虎猪儿兔亦愁。紫气亦嫌鸡唱晓，孛逢戌上是三坵。纵尔神仙并活佛，涅盘尸解去悠悠。",
    normalizedText: "木凋天秤金牛，火怕申乡巳忧。土走双鱼人马，金销天蝎白羊。水漂羊角巨蟹，计虎猪兔愁。紫气嫌鸡，孛逢戌上三坵。纵神仙活佛，涅盘尸解悠悠。",
    modernExplanation: "各星各有断躔（忌落）之处，落入则为极凶之象。",
    sourceVerification: "verified_paraphrase",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷一·断躔篇",
    canScore: true,
    domain: ["astral_state"],
    conditionSchema: { type: "守岐判定" },
    effectSchema: { scoreDelta: 2, confidenceBase: 80, aspect: "运势" }
  },
  {
    ruleId: "XMSY_GL_016",
    chapter: "卷一·入门看法·强弱宫（妻妾）",
    originalText: "强宫者，谓命宫、官禄、田宅、妻妾、男女、福德、财帛……居强宫者旺。弱宫者，谓兄弟、奴仆、疾厄、相貌、迁移……临弱宫者衰。",
    normalizedText: "妻妾属强宫，宫主星吉且得地有气则妻贤子贵；主星凶且失地无气则妻悍子愚。",
    modernExplanation: "婚姻断事，妻妾宫为核心。主星吉凶与得地与否决定婚姻品质。",
    sourceVerification: "verified_paraphrase",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷一·入门看法·强弱宫（原文：强宫者谓命宫官禄田宅妻妾男女福德财帛，居强宫者旺；弱宫者谓兄弟奴仆疾厄相貌迁移，临弱宫者衰）",
    canScore: true,
    domain: ["marriage"],
    conditionSchema: { type: "妻妾宫判定" },
    effectSchema: { scoreDelta: 5, confidenceBase: 70, aspect: "婚姻" }
  },
  {
    ruleId: "XMSY_GL_017",
    chapter: "卷一·入门看法·强弱宫（男女）",
    originalText: "强宫者，谓命宫、官禄、田宅、妻妾、男女、福德、财帛……居强宫者旺。弱宫者，谓兄弟、奴仆、疾厄、相貌、迁移……临弱宫者衰。",
    normalizedText: "男女属强宫，宫主星吉则子息兴旺、子贵有出息；主星凶则子息稀少或缘薄。",
    modernExplanation: "子女断事，男女宫为核心。",
    sourceVerification: "verified_paraphrase",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷一·入门看法·强弱宫（原文：强宫者谓命宫官禄田宅妻妾男女福德财帛，居强宫者旺；弱宫者谓兄弟奴仆疾厄相貌迁移，临弱宫者衰）",
    canScore: true,
    domain: ["children"],
    conditionSchema: { type: "男女宫判定" },
    effectSchema: { scoreDelta: 5, confidenceBase: 70, aspect: "子女" }
  },
  {
    ruleId: "XMSY_GL_018",
    chapter: "卷一·入门看法·强弱宫（财帛田宅）",
    originalText: "强宫者，谓命宫、官禄、田宅、妻妾、男女、福德、财帛（又云：财帛次弱，与其命宫相违故耳）……居强宫者旺。弱宫者，谓兄弟、奴仆、疾厄、相貌、迁移……临弱宫者衰。",
    normalizedText: "财帛田宅属强宫（财帛次弱），宫主星吉则一生财禄丰盈、产业丰厚。",
    modernExplanation: "财帛、田宅断事，以财帛田宅宫主星为核心。",
    sourceVerification: "verified_paraphrase",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷一·入门看法·强弱宫（原文：强宫者谓命宫官禄田宅妻妾男女福德财帛，居强宫者旺；弱宫者谓兄弟奴仆疾厄相貌迁移，临弱宫者衰）",
    canScore: true,
    domain: ["wealth"],
    conditionSchema: { type: "财帛田宅宫判定" },
    effectSchema: { scoreDelta: 5, confidenceBase: 70, aspect: "财运" }
  },
  {
    ruleId: "XMSY_GL_019",
    chapter: "卷一·入门看法·强弱宫（疾厄）",
    originalText: "强宫者，谓命宫、官禄、田宅、妻妾、男女、福德、财帛……居强宫者旺。弱宫者，谓兄弟、奴仆、疾厄、相貌、迁移……临弱宫者衰。",
    normalizedText: "疾厄迁移属弱宫，宫主星凶则一生多病灾、远行多阻。",
    modernExplanation: "疾厄、灾祸断事，以疾厄宫和迁移宫为核心。",
    sourceVerification: "verified_paraphrase",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷一·入门看法·强弱宫（原文：强宫者谓命宫官禄田宅妻妾男女福德财帛，居强宫者旺；弱宫者谓兄弟奴仆疾厄相貌迁移，临弱宫者衰）",
    canScore: true,
    domain: ["health"],
    conditionSchema: { type: "疾厄迁移宫判定" },
    effectSchema: { scoreDelta: 5, confidenceBase: 70, aspect: "健康" }
  },
  {
    ruleId: "XMSY_GL_020",
    chapter: "卷一·入门看法·强弱宫（相貌）",
    originalText: "强宫者，谓命宫、官禄、田宅、妻妾、男女、福德、财帛……居强宫者旺。弱宫者，谓兄弟、奴仆、疾厄、相貌、迁移……临弱宫者衰。",
    normalizedText: "相貌属弱宫，宫主星吉则仪表端庄、父母有福；主星凶则相貌平常、与父母缘薄。",
    modernExplanation: "父母断事，以相貌宫为核心。",
    sourceVerification: "verified_paraphrase",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷一·入门看法·强弱宫（原文：强宫者谓命宫官禄田宅妻妾男女福德财帛，居强宫者旺；弱宫者谓兄弟奴仆疾厄相貌迁移，临弱宫者衰）",
    canScore: true,
    domain: ["parents"],
    conditionSchema: { type: "相貌宫判定" },
    effectSchema: { scoreDelta: 5, confidenceBase: 70, aspect: "家庭" }
  },
  {
    ruleId: "XMSY_GL_021",
    chapter: "卷一·入门看法·强弱宫（奴仆）",
    originalText: "强宫者，谓命宫、官禄、田宅、妻妾、男女、福德、财帛……居强宫者旺。弱宫者，谓兄弟、奴仆、疾厄、相貌、迁移……临弱宫者衰。",
    normalizedText: "奴仆属弱宫，宫主星吉则多得人助；主星凶则孤立无援、交友不慎。",
    modernExplanation: "交友断事，以奴仆宫为核心。",
    sourceVerification: "verified_paraphrase",
    sourceUrl: "https://ctext.org/wiki.pl?if=gb&chapter=926977&remap=gb",
    sourceLine: "卷一·入门看法·强弱宫（原文：强宫者谓命宫官禄田宅妻妾男女福德财帛，居强宫者旺；弱宫者谓兄弟奴仆疾厄相貌迁移，临弱宫者衰）",
    canScore: true,
    domain: ["friends"],
    conditionSchema: { type: "奴仆宫判定" },
    effectSchema: { scoreDelta: 5, confidenceBase: 70, aspect: "交友" }
  }
];
