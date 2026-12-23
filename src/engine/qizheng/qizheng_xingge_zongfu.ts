/**
 * 《张果星宗》【星格贵贱总赋】章全量落表（B292）
 *
 * 语料锚：zhangguo_xingzong.txt @42235 起（【星格贵贱总赋】至【附指迷歌】前，1697 字），
 * 章体为「格名，断语（赋文）。义注（散文注解）。」连排 57 具名格 + 序论 + 尾论。
 * 逐条：name 格名 + condition 断语（raw 第一句赋文，义注不入 condition，红线 2 不臆造判定）
 * + raw 该格全文直录（赋文+义注）+ taboo（原文无「此系忌格」明文，57 条均 false；
 * 雪压寒梅/梨花带雨/移干就湿/太乙抱蟾等凶断以断语自明）。
 *
 * 说明：
 * ①「照水梅花」原文格名被逗号切断为「照水梅，花万轴五车之学」，本表以义校正名与断语
 *   （condition 作「照水梅花，万轴五车之学」），raw 照录原文不校改（B265 校勘律）；
 * ②同名重出并行（B239 先例）：日月合璧/君臣庆会/勾陈镇殿/太乙抱蟾见于 B289 灵台星格或
 *   B285 十一曜定格（七政系），月中仙桂/金马嘶风/蚌珠吸月/珠藏渊海/风雨作霖见于 B281/B284
 *   八字妙选（纳音系）——义理互异各归其表，测试互参断言；
 * ③解释型数据本体不计分（红线 5），无 score 字段。
 */

export interface XinggeZongfu {
  /** 格名 */
  name: string;
  /** 断语（raw 第一句赋文，依原文直录） */
  condition: string;
  /** 章内该格全文直录（赋文+义注） */
  raw: string;
  /** 原文无「此系忌格」明文；凶断格以断语自明（统一 false，字段对齐 LingtaiDingge） */
  taboo: boolean;
}

/** 序论（两仪奠位……贤愚之禀） */
export const ZONGFU_PREFACE = '两仪奠位，无非清浊之分。两仪者，天地也，清而上者，为天，浊而下者，为地，有轻清重浊之分。二气赋人，各有贤愚之禀。天气下降，地气上升，二气交感，故人命有贤、愚之禀。';

export const XINGGE_ZONGFU: XinggeZongfu[] = [
  { name: '日月合璧', taboo: false, // 同名重出：B289 灵台星格已有日月合璧（星曜合璧总纲），本格为赋文缩略断语并行（B239 先例）
    condition: '日月合璧，龙楼凤阁之人',
    raw: '日月合璧，龙楼凤阁之人。' },
  { name: '日虚月危', taboo: false,
    condition: '日虚月危，日星月张，日房月心，日昴月毕，得用者贵',
    raw: '日虚月危，日星月张，日房月心，日昴月毕，得用者贵。' },
  { name: '禄马朝元', taboo: false,
    condition: '禄马朝元，鹭序鸳行之士',
    raw: '禄马朝元，鹭序鸳行之士。禄马拱身夹命，及禄马主起拱夹身命者亦贵也。' },
  { name: '日边红杏', taboo: false,
    condition: '日边红杏，早占鳌头',
    raw: '日边红杏，早占鳌头。红杏者木星也，木为官恩命令等用者，与太阳同行。' },
  { name: '雪压寒梅', taboo: false,
    condition: '雪压寒梅，终身饿莩',
    raw: '雪压寒梅，终身饿莩。寒梅者木星也，木水同躔，夜生冬值倘或在子丑地及水宫、水度者亦是。' },
  { name: '向阳花木', taboo: false,
    condition: '向阳花木，三台八座之荣',
    raw: '向阳花木，三台八座之荣。木为官恩命令顺行，见日昼生春夏者佳。' },
  { name: '照水梅花', taboo: false,
    condition: '照水梅花，万轴五车之学',
    raw: '照水梅，花万轴五车之学。木在巳申，冬生逢昼，为美。' },
  { name: '春生杨柳', taboo: false,
    condition: '春生杨柳，合作妓娼',
    raw: '春生杨柳，合作妓娼。杨柳喻木也，春生木躔箕度。' },
  { name: '秋日梧桐', taboo: false,
    condition: '秋日梧桐，堪为僧道',
    raw: '秋日梧桐，堪为僧道。梧桐喻木也，秋生木遇孤寡羊刃。' },
  { name: '月中仙桂', taboo: false, // 八字系同名格见于 B281 妙选（纳音系），本格七政星躔系并行（B239 先例）
    condition: '月中仙桂，少年平步青云',
    raw: '月中仙桂，少年平步青云。木躔心、张危毕月度，或秋生本月同宫亦是。' },
  { name: '日晒花枝', taboo: false,
    condition: '日晒花枝，壮岁趋朝丹阙',
    raw: '日晒花枝，壮岁趋朝丹阙。木临星虚房、昴日度、或春生木日同宫皆是。' },
  { name: '君臣庆会', taboo: false, // 同名重出：B285 十一曜定格已有君臣庆会，本格赋文断语并行（B239 先例）
    condition: '君臣庆会，钟鸣鼎食之家',
    raw: '君臣庆会，钟鸣鼎食之家。金水为官福恩令命元，朝辅太阳者是。' },
  { name: '子母重逢', taboo: false,
    condition: '子母重逢，贯朽粟陈之宅',
    raw: '子母重逢，贯朽粟陈之宅。命主会恩须得位、得时合格。' },
  { name: '梅梢横月', taboo: false,
    condition: '梅梢横月，箪瓢陋巷之人',
    raw: '梅梢横月，箪瓢陋巷之人。木月会子宫，生于秋冬。' },
  { name: '柳絮随风', taboo: false,
    condition: '柳絮随风，萍水他乡之客',
    raw: '柳絮随风，萍水他乡之客。木星秉令躔箕度，或在巳宫巽地。' },
  { name: '雨骤花残', taboo: false,
    condition: '雨骤花残，穷愁万种',
    raw: '雨骤花残，穷愁万种。春生木躔毕度，盖毕宿好雨故也。' },
  { name: '风摇叶落', taboo: false, // 同名重出：B289 灵台星格风生浪击义近，本格赋文名独立照录
    condition: '风摇叶落，辛苦无闲',
    raw: '风摇叶落，辛苦无闲。秋生木躔箕度，盖箕好风故耳。' },
  { name: '朱衣驰日', taboo: false,
    condition: '朱衣驰日，朝廷宣使奏差',
    raw: '朱衣驰日，朝廷宣使奏差。朱衣即火也，火会日与马元同行。' },
  { name: '安车蒲轮', taboo: false,
    condition: '安车蒲轮，翰苑编修集撰',
    raw: '安车蒲轮，翰苑编修集撰。安车即木也，木会日与马元同宫。' },
  { name: '梅影横窗', taboo: false,
    condition: '梅影横窗，一生清贵',
    raw: '梅影横窗，一生清贵。梅影喻木也，木月冬生，同在壁府。' },
  { name: '桃花浪暖', taboo: false,
    condition: '桃花浪暖，昭代文章',
    raw: '桃花浪暖，昭代文章。桃花譬木也，木水会命，在奎度尢妙。' },
  { name: '金马嘶风', taboo: false, // 八字系同名格见于 B281 妙选（纳音系），本格七政星躔系并行（B239 先例）
    condition: '金马嘶风，仕路铨除之速',
    raw: '金马嘶风，仕路铨除之速。马元会身命，而行限在辰巳。' },
  { name: '蚌珠吸月', taboo: false, // 与 B281 蚌珠照月（妙选纳音系）名近义异，七政赋文照录并行（B239 先例）
    condition: '蚌珠吸月，儒林取选之高',
    raw: '蚌珠吸月，儒林取选之高。' },
  { name: '勾陈镇殿', taboo: false, // 同名重出：B285 十一曜定格已有勾陈镇殿，本格赋文断语并行（B239 先例）
    condition: '勾陈镇殿，佩玉腰金',
    raw: '勾陈镇殿，佩玉腰金。土掌官恩、命令，同太阳躔虚星房、昴日度。' },
  { name: '花里停骖', taboo: false,
    condition: '花里停骖，封侯列仕',
    raw: '花里停骖，封侯列仕。木为命宫、恩令，同太阴与马元在张心危、毕月度。' },
  { name: '丹桂飘香', taboo: false,
    condition: '丹桂飘香，或贫寒尤当食禄',
    raw: '丹桂飘香，或贫寒尤当食禄。秋木为用神，在巽巳地。' },
  { name: '梨花带雨', taboo: false,
    condition: '梨花带雨，纵富贵亦主重夫',
    raw: '梨花带雨，纵富贵亦主重夫。女人之命。春木为夫，元命主，在酉申毕度。' },
  { name: '马头带剑', taboo: false,
    condition: '马头带剑，广辟封侯',
    raw: '马头带剑，广辟封侯。马元会刃宫或遇刃星。' },
  { name: '北海挑灯', taboo: false,
    condition: '北海挑灯，位居宰辅',
    raw: '北海挑灯，位居宰辅。夜火为用神，居于亥上。' },
  { name: '山啸呈宝', taboo: false,
    condition: '山啸呈宝殿前，作赋声摩空',
    raw: '山啸呈宝殿前，作赋声摩空。土金同落空亡。' },
  { name: '石砺剑锋', taboo: false,
    condition: '石砺剑锋塞上，封侯建功节',
    raw: '石砺剑锋塞上，封侯建功节。土金带刃同行。' },
  { name: '南枝向暖', taboo: false,
    condition: '南枝向暖，相国经邦',
    raw: '南枝向暖，相国经邦。南乃午宫，枝言木也，冬木为用神，喜居午上，或太阳合格。' },
  { name: '北苑回春', taboo: false,
    condition: '北苑回春，状元及第',
    raw: '北苑回春，状元及第。北子位苑，指火也，冬火为用，星居子照，值命身与太阳。' },
  { name: '珠藏渊海', taboo: false, // 八字系同名格见于 B281 妙选（纳音系），本格七政星躔系并行（B239 先例）
    condition: '珠藏渊海，万人头上之英雄',
    raw: '珠藏渊海，万人头上之英雄。土金为用星，在亥子宫。' },
  { name: '水凑天池', taboo: false,
    condition: '水凑天池三峡，词源之豪迈',
    raw: '水凑天池三峡，词源之豪迈。春生水为用神，躔壁度，以亥为天池。' },
  { name: '干旋坤转', taboo: false,
    condition: '干旋坤转，有庆之人',
    raw: '干旋坤转，有庆之人。水木为乾坤之星，扶日月于官禄，盖干在亥，亥属木，坤在申，申属水。' },
  { name: '虎踞龙蟠', taboo: false,
    condition: '虎踞龙蟠，当朝之士',
    raw: '虎踞龙蟠，当朝之士。金木为龙虎之星，各得其用，而照守命宫者，佳。' },
  { name: '云间鸑鷟', taboo: false,
    condition: '云间鸑鷟，当为邸省之贤',
    raw: '云间鸑鷟，当为邸省之贤。午宫坐命，金气二星入宫坐命。' },
  { name: '天上麒麟', taboo: false,
    condition: '天上麒麟，定数东宫之贵',
    raw: '天上麒麟，定数东宫之贵。金在辰，木在卯，而在卯辰坐命者是。' },
  { name: '金冠顶翠', taboo: false,
    condition: '金冠顶翠，紫诰金花',
    raw: '金冠顶翠，紫诰金花。金冠指金也，顶翠指木也，金宫会木以合此格也。' },
  { name: '玉出昆冈', taboo: false,
    condition: '玉出昆冈，罗帏绣幕',
    raw: '玉出昆冈，罗帏绣幕。玉指金也，昆冈指土也，金土斗度逢空为合格。' },
  { name: '鸾轝南幸', taboo: false,
    condition: '鸾轝南幸，人主之尊',
    raw: '鸾轝南幸，人主之尊。金水拱日，在星房度。' },
  { name: '凤驾北归', taboo: false,
    condition: '凤驾北归，帝王之象',
    raw: '凤驾北归，帝王之象。金水辅日，在虚昴度。' },
  { name: '据巽归干', taboo: false,
    condition: '据巽归干，应当富贵',
    raw: '据巽归干，应当富贵。巽居巳，干居亥，如命在亥，而主在巳合格。' },
  { name: '移干就湿', taboo: false,
    condition: '移干就湿，必主贫寒',
    raw: '移干就湿，必主贫寒。干指午，湿指子，如命在午，而月金水在子。' },
  { name: '玉兔东升', taboo: false,
    condition: '玉兔东升，利名双实',
    raw: '玉兔东升，利名双实。\n木为宫恩，与月在心。' }, // raw 含语料原换行（录）
  { name: '金乌呈瑞', taboo: false,
    condition: '金乌呈瑞，富贵两全',
    raw: '金乌呈瑞，富贵两全。金为恩官，与月在毕。' },
  { name: '风雨作霖', taboo: false, // 八字系同名格见于 B281 妙选（纳音系），本格七政星躔系并行（B239 先例）
    condition: '风雨作霖，有济世安民之略',
    raw: '风雨作霖，有济世安民之略。箕风毕雨，金水太阳躔毕箕度是也。' },
  { name: '中流砥柱', taboo: false,
    condition: '中流砥柱，展扶颠拯难之才',
    raw: '中流砥柱，展扶颠拯难之才。诸星皆衰，惟一星有用为贵。' },
  { name: '老蚌含珠', taboo: false,
    condition: '老蚌含珠，乡闾望重',
    raw: '老蚌含珠，乡闾望重。土金在亥子及辰巳宫，须金土为用神者。' },
  { name: '寒潭浸月', taboo: false,
    condition: '寒潭浸月，台宪驰名',
    raw: '寒潭浸月，台宪驰名。月在巳午二宫为美，不宜冬生，则寒蟾矣。' },
  { name: '河洛呈祥', taboo: false,
    condition: '河洛呈祥，巳出鸳行之后序',
    raw: '河洛呈祥，巳出鸳行之后序。木气金水，拱太阴于午。' },
  { name: '丹墀独步', taboo: false,
    condition: '丹墀独步，定主虎榜之名题',
    raw: '丹墀独步，定主虎榜之名题。身命躔柳度，而太阳在星。' },
  { name: '长虹贯日', taboo: false,
    condition: '长虹贯日，早冠判臣',
    raw: '长虹贯日，早冠判臣。火日争光，以太阳为用神者乃是。' },
  { name: '太乙抱蟾', taboo: false, // 同名重出：B285/B289 已有太乙抱蟾（吉格），本格赋文断「孤儿寡妇」以月为夫子星则忌，义理异视并行注记（B239 先例）
    condition: '太乙抱蟾，孤儿寡妇',
    raw: '太乙抱蟾，孤儿寡妇。月孛同躔，以月为夫子星则忌。' },
  { name: '素月流天', taboo: false,
    condition: '素月流天见金，而官居极品',
    raw: '素月流天见金，而官居极品。月在午未，而遇金助。' },
  { name: '寒云出岫', taboo: false,
    condition: '寒云出岫遇土，而身隐空山',
    raw: '寒云出岫遇土，而身隐空山。命在奎壁，而逢气土。' },
];

/** 尾论（要官恩之明健……秘此天机） */
export const ZONGFU_EPILOGUE = '要官恩之明健，惟身令之高强。须要官福恩星明旺、强健身，星令星高明者，荣贵。不离顺逆伏留，细辨盈虚消息。或盈或虚，当以消息而推之可也。剖券合符，心领神会，后之君子，秘此天机。';

export function getXinggeZongfu(name: string): XinggeZongfu | undefined {
  return XINGGE_ZONGFU.find((g) => g.name === name);
}

export function listXinggeZongfuNames(): string[] {
  return XINGGE_ZONGFU.map((g) => g.name);
}
