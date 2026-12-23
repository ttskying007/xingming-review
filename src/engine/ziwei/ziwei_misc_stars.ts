/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 紫微斗数杂曜安星表
 * 包含：中天星系、吉曜、空亡系、凶曜、博士十二神、流年将前十二神、岁前诸星
 * 
 * 安星规则来源：《紫微斗数全书》《太微赋》《骨髓赋》
 */

// ============================================================================
// 一、中天星系（按时辰/年支/五行局）
// ============================================================================

// 天刑：从酉宫(9)起正月，顺数至生月
// 天刑 = (9 + month - 1) % 12
export const TIANXING_TABLE: number[] = [9, 10, 11, 0, 1, 2, 3, 4, 5, 6, 7, 8];

// 天姚：从丑宫(1)起正月，顺数至生月
// 天姚 = (1 + month - 1) % 12
export const TIANYAO_TABLE: number[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 0];

// 天哭：《全书》诀第三十七「论本生年支……天哭天虚起午宫，午宫起子两分踪，哭逆兮虚顺未，
// 数到生年便居中」——从午宫(6)起子年，逆数至本生年支（批次60 修正，旧注「按生时」误）
// 天哭 = (6 - yearZhi + 12) % 12
export const TIANKU_TABLE: number[] = [6, 5, 4, 3, 2, 1, 0, 11, 10, 9, 8, 7];

// 天虚：从午宫(6)起子年，顺数至本生年支（论年支，同上诀）
// 天虚 = (6 + yearZhi) % 12
export const TIANXU_TABLE: number[] = [6, 7, 8, 9, 10, 11, 0, 1, 2, 3, 4, 5];

// 龙池：《全书》诀第三十八「论本生年支：龙池子顺辰，凤阁子戌逆」——从辰宫(4)起子年，
// 顺数至本生年支（批次60 修正，旧注「按生时」误）
// 龙池 = (4 + yearZhi) % 12
export const LONGCHI_TABLE: number[] = [4, 5, 6, 7, 8, 9, 10, 11, 0, 1, 2, 3];

// 凤阁：从戌宫(10)起子年，逆数至本生年支（论年支，同上诀）
// 凤阁 = (10 - yearZhi + 12) % 12
export const FENGGE_TABLE: number[] = [10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0, 11];

// 解神（月系）：协纪辨方书·歷例「正二月申三四月戌五六月子七八月寅九十月辰十一十二月午」
// （docs/gj/txt/xieli_bianfang.txt L819 语料锚，月建对冲之阳辰）+ iztro getMonthlyStarIndex
// ['shen','xu','zi','yin','chen','woo'][⌊月/2⌋] 同式——两月一宫，非逐月顺行
// 解神 = [申,戌,子,寅,辰,午][⌊(month−1)/2⌋]
export const JIESHEN_TABLE: number[] = [8, 8, 10, 10, 0, 0, 2, 2, 4, 4, 6, 6];

// 天巫（月系）：安天巫诀「正五九月在巳，二六十月在申，三七十一在寅，四八十二在亥」
// （laiboyee 紫微安星诀 + iztro getMonthlyStarIndex ['si','shen','yin','hai'][月%4] 同式）；
// 旧「年支三合局（同天马规则）」系类比推测无古籍锚，B236 勘误废置
export const TIANWU_TABLE: number[] = [5, 8, 2, 11, 5, 8, 2, 11, 5, 8, 2, 11];

// 天月：从戌宫(10)起正月，顺数至生月
// 天月 = (10 + month - 1) % 12
export const TIANYUE_MISC_TABLE: number[] = [10, 5, 4, 2, 7, 3, 11, 7, 2, 6, 10, 2];
// 天月（月系）安天月诀：「一犬二蛇三在龙，四虎五羊六兔宫，七猪八羊九在虎，十马冬犬腊寅中」
// （laiboyee 安星诀 + iztro getMonthlyStarIndex 同式逐字互证）；
// 旧「戌宫起正月逐月顺行」与诀不符（仅正月戌同），B236 勘误废置

// 阴煞（月系）：安阴煞诀「正七月在寅，二八月在子，三九月在戌，四十月在申，五十一在午，六十二在辰」
// （laiboyee 安星诀 + iztro getMonthlyStarIndex ['yin','zi','xu','shen','woo','chen'][月%6] 同式逐字互证）；
// 卷二无此星（通行系补星，B236 补建安放），五行/评分无古籍明文暂不计分
export const YINSHA_TABLE: number[] = [2, 0, 10, 8, 6, 4, 2, 0, 10, 8, 6, 4];

// 天厨：按年干（甲丁→巳, 乙戊辛→午, 丙→子, 己→申, 庚→寅, 壬→酉, 癸→亥）
export const TIANCHU_TABLE: Record<string, number> = {
  "甲": 5, "乙": 6, "丙": 0, "丁": 5, "戊": 6,
  "己": 8, "庚": 2, "辛": 6, "壬": 9, "癸": 11,
};

// 天福：按年干（甲→酉, 乙→申, 丙→子, 丁→亥, 戊→卯, 己→寅, 庚→午, 辛→巳, 壬→戌, 癸→酉）
export const TIANFU_MISC_TABLE: Record<string, number> = {
  "甲": 9, "乙": 8, "丙": 0, "丁": 11, "戊": 3,
  "己": 2, "庚": 6, "辛": 5, "壬": 10, "癸": 9,
};

// 天官：按年干（甲→未, 乙→辰, 丙→巳, 丁→寅, 戊→卯, 己→酉, 庚→亥, 辛→戌, 壬→午, 癸→午）
export const TIANGUAN_TABLE: Record<string, number> = {
  "甲": 7, "乙": 4, "丙": 5, "丁": 2, "戊": 3,
  "己": 9, "庚": 11, "辛": 10, "壬": 6, "癸": 6,
};

// ============================================================================
// 二、吉曜系
// ============================================================================

// [废弃·批次61] 三台/八座静态月表系误实现：《紫微斗数全书》安三台八座二星诀
// 为「三台寻左辅将初一日加在左辅宫，顺数至本生日安之。八座寻右弼将初一加
// 右弼宫逆数至本生日安之」——依赖左辅/右弼宫位+生日，无法静态查表。
// 正确实现在 ziwei_engine.ts 杂曜段；本表仅为兼容旧导出保留，勿再使用。
export const SANTAI_TABLE: number[] = [4, 5, 6, 7, 8, 9, 10, 11, 0, 1, 2, 3];
export const BAZUO_TABLE: number[] = [10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0, 11];

// 恩光：按年干（甲丙戊庚壬→丑, 乙丁己辛癸→未）
export const EN_GUANG_TABLE: Record<string, number> = {
  "甲": 1, "乙": 7, "丙": 1, "丁": 7, "戊": 1,
  "己": 7, "庚": 1, "辛": 7, "壬": 1, "癸": 7,
};

// 天贵：按年干（甲→丑, 乙→子, 丙→亥, 丁→戌, 戊→酉, 己→申, 庚→未, 辛→午, 壬→巳, 癸→辰）
export const TIANGUI_TABLE: Record<string, number> = {
  "甲": 1, "乙": 0, "丙": 11, "丁": 10, "戊": 9,
  "己": 8, "庚": 7, "辛": 6, "壬": 5, "癸": 4,
};

// 台辅：按时辰（子→午, 丑→未, 寅→申, 卯→酉, 辰→戌, 巳→亥, 午→子, 未→丑, 申→寅, 酉→卯, 戌→辰, 亥→巳）
export const TAIFU_TABLE: number[] = [6, 7, 8, 9, 10, 11, 0, 1, 2, 3, 4, 5];

// 封诰：按时辰（子→寅, 丑→卯, 寅→辰, 卯→巳, 辰→午, 巳→未, 午→申, 未→酉, 申→戌, 酉→亥, 戌→子, 亥→丑）
// 《全书》安台辅封诰二星诀第三十九：「由寅起宫子顺数至本生时安之」（封诰由寅宫起子时顺行；
// B229 修正——旧表辰起无古籍依据，与诀文及 iztro fenggaoIndex=yin+timeIndex 均不符）
export const FENGGAO_TABLE: number[] = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 0, 1];

// ============================================================================
// 三、空亡系
// ============================================================================

// 天空：《全书》卷二·天空地劫诀第三十二「逆向便是天空乡」——从亥宫(11)起子时，
// 【逆】数至生时（B225 对勘校正）。三源一致：《全书》原文+注文（古文岛 B225 批次）、
// 清云居安时系诸星诀、iztro 排盘库。Bob Yeh 逐宫讲解亦同：「丑时生者劫顺在子宫，
// 空逆在戌宫」。旧实现「丑起子时顺行」无古籍出处（既非《全书》亥起逆行，
// 也非《全集》系驾前一位年支诀的误落时辰维度），已校正。
export const TIANKONG_TABLE: number[] = [11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0];

// 截空：按年干（甲己→申酉, 乙庚→午未, 丙辛→辰巳, 丁壬→寅卯, 戊癸→子丑）
// 返回两个宫位索引
export const JIEKONG_TABLE: Record<string, [number, number]> = {
  "甲": [8, 9],   // 申酉
  "乙": [6, 7],   // 午未
  "丙": [4, 5],   // 辰巳
  "丁": [2, 3],   // 寅卯
  "戊": [0, 1],   // 子丑
  "己": [8, 9],   // 申酉
  "庚": [6, 7],   // 午未
  "辛": [4, 5],   // 辰巳
  "壬": [2, 3],   // 寅卯
  "癸": [0, 1],   // 子丑
};

// 旬空：按年干支旬首（甲子旬→戌亥, 甲戌旬→申酉, 甲申旬→午未, 甲午旬→辰巳, 甲辰旬→寅卯, 甲寅旬→子丑）
export const XUNKONG_TABLE: Record<string, [number, number]> = {
  "甲子": [10, 11], // 戌亥
  "甲戌": [8, 9],   // 申酉
  "甲申": [6, 7],   // 午未
  "甲午": [4, 5],   // 辰巳
  "甲辰": [2, 3],   // 寅卯
  "甲寅": [0, 1],   // 子丑
};

// 截路：按时辰（子丑→申酉, 寅卯→午未, 辰巳→辰巳, 午未→寅卯, 申酉→子丑, 戌亥→戌亥）
export const JIELU_TABLE: Record<number, [number, number]> = {
  0: [8, 9],   // 子时→申酉
  1: [8, 9],   // 丑时→申酉
  2: [6, 7],   // 寅时→午未
  3: [6, 7],   // 卯时→午未
  4: [4, 5],   // 辰时→辰巳
  5: [4, 5],   // 巳时→辰巳
  6: [2, 3],   // 午时→寅卯
  7: [2, 3],   // 未时→寅卯
  8: [0, 1],   // 申时→子丑
  9: [0, 1],   // 酉时→子丑
  10: [10, 11], // 戌时→戌亥
  11: [10, 11], // 亥时→戌亥
};

// ============================================================================
// 四、凶曜系
// ============================================================================

// 破碎：按年支（子午卯酉→巳, 寅申巳亥→酉, 辰戌丑未→丑）
export const POSUI_TABLE: Record<number, number> = {
  // 通行诀「破碎」：子午卯酉年→巳，辰戌丑未年→丑，寅申巳亥年→酉
  // （原表四库/四生两组对调，已修正；ziwei_misc_stars 要素层审计 2026-08-30）
  0: 5, 1: 1, 2: 9, 3: 5, 4: 1, 5: 9,
  6: 5, 7: 1, 8: 9, 9: 5, 10: 1, 11: 9,
};

// 天伤/天使：《全书》安天伤天使诀第三十三「天伤安在奴仆宫，天使安在疾厄宫」——由命宫定，
// 正确实现在 ziwei_engine.ts（placeStar(mingGong+5/+7)）。旧「按年支」静态表无古籍锚、
// 全库零调用（B430 审计 2026-09-14 删除，防未来误用；同型孤岛先例=B183④ 行限引擎）。

// 天德：按年支——《全书》安天德月德解神诀：「天德星从酉上起子，顺数至流年太岁上
// 是也」——从酉(9)起子顺数至生年支，天德位=年支+9；与岁前十二神天德位（岁建+9）、
// iztro suiqian12 天德位互证（B232）。B232 勘误：旧表 [9,8,…,10] 系「酉起子逆数」
// 方向反置（子/午年两向同值故此前未暴露）；天德合（=天德六合，z+4）随新天德自洽
export const TIANDE_TABLE: number[] = [9, 10, 11, 0, 1, 2, 3, 4, 5, 6, 7, 8];

// 【B234 勘误废置】月德三合局表（申子辰→亥/巳酉丑→申/寅午戌→巳/亥卯未→寅）无《全书》古籍锚，
// 与安天德月德解神诀明文「月德星从子上起子顺数至流年太岁」（=年支本宫，维基文库/古文岛/识典
// 三源一致）冲突，已废——月德改按 ziwei_engine.ts 内联 placeStar(zhiIdx)；iztro 巳起（z+5）
// 系中州派现代变体未采。若后续采得《全集》另传「驾前一位」类年系月德诀再专项重考

// 天乙贵人：按年干（甲戊庚→丑未, 乙己→子申, 丙丁→亥酉, 辛→寅午, 壬癸→卯巳）取第一个
export const TIANYI_GUIREN_TABLE: Record<string, number> = {
  "甲": 1, "乙": 0, "丙": 11, "丁": 11, "戊": 1,
  "己": 0, "庚": 1, "辛": 2, "壬": 3, "癸": 3,
};

// 红艳：按年干（甲→午, 乙→申, 丙→寅, 丁→未, 戊→辰, 己→辰, 庚→戌, 辛→酉, 壬→子, 癸→申）
export const HONGYAN_TABLE: Record<string, number> = {
  "甲": 6, "乙": 8, "丙": 2, "丁": 7, "戊": 4,
  "己": 4, "庚": 10, "辛": 9, "壬": 0, "癸": 8,
};

// 年解（年系）：B235 裁决——《全书》卷二安天德月德解神诀「解神从戌上起子，逆数至当生年太岁上是也」
// （维基文库/古文岛/识典三源一致）+ iztro getNianjieIndex ['xu','you',...][z] 同式，
// 别名映射到既有年解星（卷二诀此星属年系，与月系解神不同星）；旧「申起正月逆数」无古籍锚废置
// 年解 = (10 − 年支序) % 12
export const NIANJIE_TABLE: number[] = [10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0, 11];

// 天官贵人：按年干（与天乙贵人同取第一贵人位）
export const TIANGUAN_GUIREN_TABLE: Record<string, number> = {
  "甲": 7, "乙": 6, "丙": 8, "丁": 9, "戊": 1,
  "己": 0, "庚": 1, "辛": 5, "壬": 3, "癸": 4,
};

// 红鸾（独立桃花星，按年支）：从卯起子年逆行
export const HONGLUAN_MISC_TABLE: number[] = [3, 2, 1, 0, 11, 10, 9, 8, 7, 6, 5, 4];

// 天才：从命宫起子年，顺数至生年支
// 天才 = (mingGong + yearZhiIndex) % 12
// （在引擎中动态计算）

// 天寿：从身宫起子年，顺数至生年支
// 天寿 = (shenGong + yearZhiIndex) % 12
// （在引擎中动态计算）

// 寡宿：按年支三合局（亥子丑→戌, 寅卯辰→丑, 巳午未→辰, 申酉戌→未）
// B580 错位修复：原表注释键序「亥子丑寅卯辰…」（0=亥）而消费端 zhiIdx 0=子，
// 整体错位一格（寅年寡宿落戌，应丑）；经典律+iztro getGuGuaIndex 佐证，
// 七政 getGuchenGuasu/八字 GUSU_MAP 均为正确律
export const GUSU_TABLE: Record<number, number> = {
  0: 10,  // 子→戌
  1: 10,  // 丑→戌
  2: 1,   // 寅→丑
  3: 1,   // 卯→丑
  4: 1,   // 辰→丑
  5: 4,   // 巳→辰
  6: 4,   // 午→辰
  7: 4,   // 未→辰
  8: 7,   // 申→未
  9: 7,   // 酉→未
  10: 7,  // 戌→未
  11: 10, // 亥→戌
};

// 孤辰：按年支三合局（亥子丑→寅, 寅卯辰→巳, 巳午未→申, 申酉戌→亥）
// B580 错位修复：原表整体错位一格（寅年孤辰落寅，应巳），键序重排后全等
// iztro getGuGuaIndex（寅卯辰→巳/丑、巳午未→申/辰、申酉戌→亥/未）+ 七政/八字正确律
export const GUCHEN_TABLE: Record<number, number> = {
  0: 2,   // 子→寅
  1: 2,   // 丑→寅
  2: 5,   // 寅→巳
  3: 5,   // 卯→巳
  4: 5,   // 辰→巳
  5: 8,   // 巳→申
  6: 8,   // 午→申
  7: 8,   // 未→申
  8: 11,  // 申→亥
  9: 11,  // 酉→亥
  10: 11, // 戌→亥
  11: 2,  // 亥→寅
};

// 蜚廉（飞廉）：按年支（子→申, 丑→酉, 寅→戌, 卯→亥, 辰→子, 巳→丑, 午→寅, 未→卯, 申→辰, 酉→巳, 戌→午, 亥→未）
export const FEILIAN_TABLE: number[] = [8, 9, 10, 11, 0, 1, 2, 3, 4, 5, 6, 7];

// ============================================================================
// 五、博士十二神（按年干，阳男阴女顺行，阴男阳女逆行）
// 博士、力士、青龙、小耗、将军、奏书、飞廉、喜神、病符、大耗、伏兵、官府
// ============================================================================

// 博士起始位置：通行《紫微斗数全书·安博士十二神》从禄存宫起博士
// （甲→寅2, 乙→卯3, 丙戊→巳5, 丁己→午6, 庚→申8, 辛→酉9, 壬→亥11, 癸→子0）
// 原表与通行「禄存起」「长生起」两派均不符（疑似臆造残留），已按禄存起修正
// （三系审计·紫微要素层 2026-08-30 批次18）
export const BOSHI_START: Record<string, number> = {
  "甲": 2, "乙": 3, "丙": 5, "丁": 6, "戊": 5,
  "己": 6, "庚": 8, "辛": 9, "壬": 11, "癸": 0,
};

// 博士十二神名称（博士、力士、青龙、小耗、将军、奏书、飞廉、喜神、病符、大耗、伏兵、官府）
export const BOSHI_STARS = [
  "博士", "力士", "青龙", "小耗", "将军", "奏书",
  "飞廉", "喜神", "病符", "大耗", "伏兵", "官府",
];

// ============================================================================
// 六、流年将前十二神（按年支三合局）
// 将星、攀鞍、岁驿、息神、华盖、劫煞、灾煞、天煞、指背、咸池、月煞、亡神
// ============================================================================

// 将星起始位置：按年支三合局（申子辰→子, 巳酉丑→酉, 寅午戌→午, 亥卯未→卯）
export const JIANGXING_START: Record<number, number> = {
  0: 0,   // 申子辰→子
  1: 9,   // 巳酉丑→酉
  2: 6,   // 寅午戌→午
  3: 3,   // 亥卯未→卯
};

// 流年将前十二神名称
export const LIUNIAN_JIANGQIAN_STARS = [
  "将星", "攀鞍", "岁驿", "息神", "华盖", "劫煞",
  "灾煞", "天煞", "指背", "咸池", "月煞", "亡神",
];

// ============================================================================
// 七、岁前十二神（B232 重大修正：通行《紫微斗数全书》口径）
// 旧序列「太岁太阳丧门太阴官符死符岁破龙德白虎福德天狗吊客」系八字流年十二神煞
// （果老流年论诸家说/子平系），非紫微《全书》岁前十二神，已废——紫微通行序列三源
// 互证：①《全书》卷二安流年岁前诸星诀：「太岁一年一替换，岁前首先是晦气，丧门贯
// 索及官符，小耗大耗龙德继，白虎天德连吊客，病符居后须当记」（清云居转录+iztro
// v2.6.1 源注逐字互证）；②《全书》卷二安丧门白虎吊客官府四飞星诀：「流年太岁前二
// 位是丧门，后二位是吊客，丧门对照安白虎，吊客对照安官府」（丧门+2/官符+4/白虎
// +8/吊客+10，与①序列自洽）；③iztro getYearly12 岁建/晦气/丧门/贯索/官符/小耗/
// 大耗/龙德/白虎/天德/吊客/病符（年支起岁建顺行）。旧序列天狗@+10 与果老注「吊客
// 即天狗」（吊客应在+10、+11 位=病符）冲突，且与四飞星诀吊客位相悖。
// ============================================================================

// 岁前十二神起始位置：岁建在生年支本位，顺行排列
export const SUIQIAN_STARS = [
  "岁建", "晦气", "丧门", "贯索", "官符", "小耗",
  "大耗", "龙德", "白虎", "天德", "吊客", "病符",
];

// ============================================================================
// 八、杂曜属性表（用于评分和分类）
// ============================================================================

export interface MiscStarProperty {
  name: string;
  type: "zhongtian" | "ji" | "kongwang" | "xiong" | "boshi" | "liunian" | "suiqian";
  element?: string;    // 五行属性
  yinYang?: string;    // 阴阳
}

// 主要杂曜属性（30+颗）
export const MISC_STAR_PROPERTIES: MiscStarProperty[] = [
  // 长生十二神（批次64 补全，《全书》卷二，随五行局起、男顺女逆）
  { name: "长生", type: "zhongtian", element: "木", yinYang: "阳" },
  { name: "沐浴", type: "zhongtian", element: "水", yinYang: "阴" },
  { name: "冠带", type: "zhongtian", element: "木", yinYang: "阳" },
  { name: "临官", type: "zhongtian", element: "木", yinYang: "阳" },
  { name: "帝旺", type: "zhongtian", element: "火", yinYang: "阳" },
  { name: "衰", type: "zhongtian", element: "土", yinYang: "阴" },
  { name: "病", type: "zhongtian", element: "水", yinYang: "阴" },
  { name: "死", type: "zhongtian", element: "土", yinYang: "阴" },
  { name: "墓", type: "zhongtian", element: "土", yinYang: "阳" },
  { name: "绝", type: "zhongtian", element: "金", yinYang: "阳" },
  { name: "胎", type: "zhongtian", element: "金", yinYang: "阳" },
  { name: "养", type: "zhongtian", element: "土", yinYang: "阳" },
  // 中天星系
  { name: "天刑", type: "zhongtian", element: "火", yinYang: "阳" },
  { name: "天姚", type: "zhongtian", element: "水", yinYang: "阴" },
  { name: "天哭", type: "zhongtian", element: "金", yinYang: "阴" },
  { name: "天虚", type: "zhongtian", element: "水", yinYang: "阳" },
  { name: "龙池", type: "zhongtian", element: "水", yinYang: "阳" },
  { name: "凤阁", type: "zhongtian", element: "土", yinYang: "阳" },
  { name: "解神", type: "zhongtian", element: "木", yinYang: "阳" },
  { name: "天巫", type: "zhongtian", element: "火", yinYang: "阳" },
  { name: "天月", type: "zhongtian", element: "土", yinYang: "阴" },
  { name: "阴煞", type: "xiong", element: "火", yinYang: "阴" }, // 通行口径（卷二无载），评分待补
  { name: "天厨", type: "zhongtian", element: "火", yinYang: "阳" },
  { name: "天福", type: "zhongtian", element: "土", yinYang: "阳" },
  { name: "天官", type: "zhongtian", element: "火", yinYang: "阳" },
  
  // 吉曜
  { name: "三台", type: "ji", element: "土", yinYang: "阳" },
  { name: "八座", type: "ji", element: "土", yinYang: "阴" },
  { name: "恩光", type: "ji", element: "火", yinYang: "阳" },
  { name: "天贵", type: "ji", element: "土", yinYang: "阳" },
  { name: "台辅", type: "ji", element: "金", yinYang: "阳" },
  { name: "封诰", type: "ji", element: "土", yinYang: "阳" },
  
  // 空亡系
  { name: "天空", type: "kongwang", element: "火", yinYang: "阳" },
  { name: "截空", type: "kongwang", element: "水", yinYang: "阴" },
  { name: "旬空", type: "kongwang", element: "火", yinYang: "阳" },
  { name: "截路", type: "kongwang", element: "水", yinYang: "阴" },
  
  // 凶曜
  { name: "破碎", type: "xiong", element: "火", yinYang: "阴" },
  { name: "天才", type: "xiong", element: "木", yinYang: "阳" },
  { name: "天寿", type: "xiong", element: "土", yinYang: "阳" },
  { name: "寡宿", type: "xiong", element: "火", yinYang: "阴" },
  { name: "孤辰", type: "xiong", element: "火", yinYang: "阳" },
  { name: "蜚廉", type: "xiong", element: "火", yinYang: "阴" },
  
  // 博士十二神
  { name: "博士", type: "boshi", element: "水", yinYang: "阳" },
  { name: "力士", type: "boshi", element: "火", yinYang: "阳" },
  { name: "青龙", type: "boshi", element: "木", yinYang: "阳" },
  { name: "小耗", type: "boshi", element: "水", yinYang: "阴" },
  { name: "将军", type: "boshi", element: "金", yinYang: "阳" },
  { name: "奏书", type: "boshi", element: "木", yinYang: "阳" },
  { name: "飞廉", type: "boshi", element: "火", yinYang: "阴" },
  { name: "喜神", type: "boshi", element: "火", yinYang: "阳" },
  { name: "病符", type: "boshi", element: "土", yinYang: "阴" },
  { name: "大耗", type: "boshi", element: "水", yinYang: "阴" },
  { name: "伏兵", type: "boshi", element: "金", yinYang: "阴" },
  { name: "官府", type: "boshi", element: "金", yinYang: "阳" },
  
  // 流年将前十二神
  { name: "将星", type: "liunian", element: "金", yinYang: "阳" },
  { name: "攀鞍", type: "liunian", element: "土", yinYang: "阳" },
  { name: "岁驿", type: "liunian", element: "火", yinYang: "阳" },
  { name: "息神", type: "liunian", element: "水", yinYang: "阴" },
  { name: "华盖", type: "liunian", element: "土", yinYang: "阳" },
  { name: "劫煞", type: "liunian", element: "火", yinYang: "阴" },
  { name: "灾煞", type: "liunian", element: "火", yinYang: "阴" },
  { name: "天煞", type: "liunian", element: "火", yinYang: "阴" },
  { name: "指背", type: "liunian", element: "金", yinYang: "阴" },
  { name: "咸池", type: "liunian", element: "水", yinYang: "阴" },
  { name: "月煞", type: "liunian", element: "水", yinYang: "阴" },
  { name: "亡神", type: "liunian", element: "水", yinYang: "阴" },
  
  // 岁前十二神（B232 通行《全书》口径；小耗/大耗/天德/病符已有博士系/吉星条目同名
  // 共条不重复建；丧门木/官符火/吊客火据卷二五行属段「丧门木，吊客火，白虎金，官符火」）
  { name: "岁建", type: "suiqian", element: "火", yinYang: "阳" },
  { name: "晦气", type: "suiqian", element: "火", yinYang: "阴" },
  { name: "丧门", type: "suiqian", element: "木", yinYang: "阴" },
  { name: "贯索", type: "suiqian", element: "土", yinYang: "阴" },
  { name: "官符", type: "suiqian", element: "火", yinYang: "阳" },
  { name: "龙德", type: "suiqian", element: "土", yinYang: "阳" },
  { name: "白虎", type: "suiqian", element: "金", yinYang: "阴" },
  { name: "吊客", type: "suiqian", element: "火", yinYang: "阴" },

  // 新增常用杂曜（20颗）
  { name: "天伤", type: "xiong", element: "火", yinYang: "阳" },
  { name: "天使", type: "xiong", element: "水", yinYang: "阴" },
  { name: "天德", type: "ji", element: "火", yinYang: "阳" },
  { name: "月德", type: "ji", element: "水", yinYang: "阴" },
  { name: "天乙贵人", type: "ji", element: "土", yinYang: "阳" },
  { name: "红艳", type: "zhongtian", element: "水", yinYang: "阴" },
  { name: "年解", type: "ji", element: "木", yinYang: "阳" },
  { name: "天官贵人", type: "ji", element: "火", yinYang: "阳" },
  { name: "天医", type: "ji", element: "木", yinYang: "阳" },
  { name: "金匮", type: "ji", element: "金", yinYang: "阳" },
  { name: "禄勋", type: "ji", element: "土", yinYang: "阳" },
  { name: "天德合", type: "ji", element: "火", yinYang: "阳" },
  { name: "月德合", type: "ji", element: "水", yinYang: "阴" },
  { name: "天耗", type: "xiong", element: "水", yinYang: "阴" },
  { name: "红鸾", type: "zhongtian", element: "水", yinYang: "阴" },
  { name: "天喜", type: "zhongtian", element: "火", yinYang: "阳" },
];

// 杂曜评分表（用于命盘评分）
export const MISC_STAR_SCORES: Record<string, number> = {
  // 吉曜加分
  "三台": 3, "八座": 3, "恩光": 4, "天贵": 4,
  "台辅": 2, "封诰": 2, "龙池": 3, "凤阁": 3,
  "天厨": 2, "天福": 3, "天官": 3, "解神": 2,
  
  // 凶曜扣分
  "天刑": -5, "天姚": -3, "天哭": -4, "天虚": -4,
  "破碎": -6, "寡宿": -3, "孤辰": -3, "蜚廉": -5,
  
  // 空亡扣分
  "天空": -8, "截空": -6, "旬空": -6, "截路": -5,

  // 博士十二神
  "博士": 3, "力士": 2, "青龙": 5, "小耗": -3,
  "将军": 4, "奏书": 2, "飞廉": -3, "喜神": 4,
  "病符": -4, "大耗": -5, "伏兵": -2, "官府": -3,

  // 流年将前十二神
  "将星": 5, "攀鞍": 3, "岁驿": 2, "息神": -2,
  "华盖": 3, "劫煞": -4, "灾煞": -4, "天煞": -3,
  "指背": -2, "咸池": -3, "月煞": -2, "亡神": -4,

  // 岁前诸星（B232 通行口径；小耗/大耗/病符/天德分值在博士区/吉星区同名共用）
  "岁建": 0, "晦气": -2, "丧门": -4, "贯索": -4,
  "官符": -3, "龙德": 4, "白虎": -4, "吊客": -3,

  // 新增常用杂曜
  "天伤": -4, "天使": -3,
  "天德": 5, "月德": 5,
  "天乙贵人": 6, "红艳": -2,
  "年解": 2, "天官贵人": 5,
  "红鸾": 4, "天喜": 4,
  "天医": 4, // B267：地解移除（紫微侧两年一宫表无出处；果老年系六阴位在八字引擎 B240）
  "金匮": 4, "禄勋": 4,
  "天德合": 5, "月德合": 5, // B266：月空/天财/天赦均移除（协纪天宝历月干日神需日柱承载，紫微宫位层不可表达）
  "天耗": -4, // B266：天财移除（张果月宿化名异系）；天耗评分保留（博士十二神本体）
};
