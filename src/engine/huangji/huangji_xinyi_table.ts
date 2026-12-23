/**
 * 《皇极经世心易发微》十二会闰爻节候表（B157，2026-09-03）
 *
 * 语料来源：docs/gj/txt/huangji_xinyi.txt（B155a 采集自 daizhige，明·杨向春）。
 * 挖掘裁定：docs/古籍挖掘报告_B155b_20260903.md（对拍候选→B157 实装）。
 *
 * 内容一：十二会节候闰爻表——【以元经会说】逐会给出会主卦（十二消息卦）、
 * 节交闰爻卦与截点干支（huangji_xinyi.txt 26-35 行）。
 * 内容二：历史锚点——原文以历代纪年标注运世，用于引擎 EPOCH 回归对拍。
 *
 * 诚实化：古籍原表落档（非脚本生成规则，不标 verified_original）；
 * 原文文字讹误（"大蓄"=大畜/"壬戍"=壬戌/"图"衍字）按上下文校正并登记；
 * 秋分闰爻与白露重复、小雪缺文，原文存疑如实标记，不臆补。
 */

export interface HuiEntry {
  /** 会序 1-12（子→亥） */
  hui: number;
  yueZhi: string;
  xing: number;
  /** 会主卦（十二消息卦） */
  gua: string;
  yunTotal: number;
  yearTotal: number;
  note?: string;
}

export interface JiehouEntry {
  jie: string;
  /** 节交闰爻卦名 */
  runYaoGua: string;
  /** 归属会（1-12） */
  hui: number;
  /** 原文存疑标记 */
  flag?: '疑讹' | '缺文';
  note?: string;
}

export interface XinyiAnchor {
  label: string;
  /** 公历年（负=BC） */
  year: number;
  /** 原文标注：元内全局运序（1-360）；原文仅给世序时为 null */
  yun: number | null;
  /** 原文标注：元内全局世序（1-4320）；存疑项可为 null */
  shi: number | null;
  /** 原文标注干支（运/世干支，甲子=第1） */
  ganzhi: string;
  /** 对拍置信（exact=引擎命中；diff=边界差异登记；存疑=原文讹误不参与断言） */
  confidence: 'exact' | 'diff' | '存疑';
  note?: string;
}

/** 十二会主卦表（原文：复临泰大壮夬乾姤遁否观剥坤） */
export const XINYI_HUI_GUA: HuiEntry[] = [
  { hui: 1, yueZhi: '子', xing: 1, gua: '复', yunTotal: 30, yearTotal: 10800, note: '但有天耳未有地' },
  { hui: 2, yueZhi: '丑', xing: 2, gua: '临', yunTotal: 60, yearTotal: 21600, note: '但有地耳未有人' },
  { hui: 3, yueZhi: '寅', xing: 3, gua: '泰', yunTotal: 90, yearTotal: 32400, note: '当此一会之半既已有人亦复有物（三皇开物）' },
  { hui: 4, yueZhi: '卯', xing: 4, gua: '大壮', yunTotal: 120, yearTotal: 43200 },
  { hui: 5, yueZhi: '辰', xing: 5, gua: '夬', yunTotal: 150, yearTotal: 54000 },
  { hui: 6, yueZhi: '巳', xing: 6, gua: '乾', yunTotal: 180, yearTotal: 64800, note: '黄帝/少昊/尧/舜即位锚点所在会' },
  { hui: 7, yueZhi: '午', xing: 7, gua: '姤', yunTotal: 210, yearTotal: 75600, note: '夏禹八年=午会第1运（181运甲子）；洪武锚点' },
  { hui: 8, yueZhi: '未', xing: 8, gua: '遁', yunTotal: 240, yearTotal: 86400 },
  { hui: 9, yueZhi: '申', xing: 9, gua: '否', yunTotal: 270, yearTotal: 97200 },
  { hui: 10, yueZhi: '酉', xing: 10, gua: '观', yunTotal: 300, yearTotal: 108000 },
  { hui: 11, yueZhi: '戌', xing: 11, gua: '剥', yunTotal: 330, yearTotal: 118800, note: '戌会之半从有入无谓之闭物' },
  { hui: 12, yueZhi: '亥', xing: 12, gua: '坤', yunTotal: 360, yearTotal: 129600, note: '混沌之世，经子会又复开天' },
];

/**
 * 二十四节气闰爻表（自冬至起，原文节交顺序）
 * 原文：大运皆起泰损大畜节（泰/损/大畜/节为四节卦首）；每一气之首藏四爻准闰。
 */
export const XINYI_JIEHOU_RUNYAO: JiehouEntry[] = [
  { jie: '冬至', runYaoGua: '泰', hui: 1 },
  { jie: '小寒', runYaoGua: '大有', hui: 1 },
  { jie: '大寒', runYaoGua: '涣', hui: 2 },
  { jie: '立春', runYaoGua: '晋', hui: 2 },
  { jie: '雨水', runYaoGua: '屯', hui: 3 },
  { jie: '惊蛰', runYaoGua: '震', hui: 3 },
  { jie: '春分', runYaoGua: '损', hui: 4 },
  { jie: '清明', runYaoGua: '夬', hui: 4 },
  { jie: '谷雨', runYaoGua: '坎', hui: 5 },
  { jie: '立夏', runYaoGua: '蛊', hui: 5 },
  { jie: '小满', runYaoGua: '比', hui: 6 },
  { jie: '芒种', runYaoGua: '颐', hui: 6 },
  { jie: '夏至', runYaoGua: '大畜', hui: 7, note: '原文"大蓄"，即大畜；当甲子第181运即夏禹王八年' },
  { jie: '小暑', runYaoGua: '履', hui: 7 },
  { jie: '大暑', runYaoGua: '随', hui: 8 },
  { jie: '立秋', runYaoGua: '渐', hui: 8 },
  { jie: '处暑', runYaoGua: '剥', hui: 9 },
  { jie: '白露', runYaoGua: '升', hui: 9 },
  { jie: '秋分', runYaoGua: '升', hui: 10, flag: '疑讹', note: '原文与白露同为升卦，疑抄本重文，不臆改' },
  { jie: '寒露', runYaoGua: '鼎', hui: 10 },
  { jie: '霜降', runYaoGua: '否', hui: 11 },
  { jie: '立冬', runYaoGua: '益', hui: 11 },
  { jie: '小雪', runYaoGua: '阙', hui: 12, flag: '缺文', note: '原文"节交小雪图闰爻戊申"文字讹乱无卦名，诚实登记缺文' },
  { jie: '大雪', runYaoGua: '比', hui: 12 },
];

/**
 * 历史锚点表（原文自注，引擎 locateCosmicPosition 对拍基准）
 * 运干支=(yun-1) mod 60；世干支=(shi-1) mod 60（甲子=第1）。
 */
export const XINYI_ANCHORS: XinyiAnchor[] = [
  { label: '黄帝即位', year: -2697, yun: null, shi: 2145, ganzhi: '戊申世甲子年', confidence: 'exact', note: '原文"此运二千一百四十五，在戊申世甲子年"（原文以"运"称世序）；BC2697 甲子年为黄帝纪元元年' },
  { label: '少昊即位', year: -2598, yun: null, shi: 2148, ganzhi: '辛亥世', confidence: 'exact', note: '原文"二千一百四十八辛亥世甲辰年"；世序+世干支双验' },
  { label: '帝尧即位', year: -2356, yun: null, shi: 2156, ganzhi: '己未世甲辰年', confidence: 'exact', note: 'BC2356 甲辰年（邵雍系尧即位年）落于 2156 世内' },
  { label: '夏禹王八年', year: -2217, yun: 181, shi: 2161, ganzhi: '甲子运甲子世', confidence: 'exact', note: '午会第1运第1世第1年；原文"当甲子第一百八十一运二千一百六十一世甲子年即夏禹王八年"' },
  { label: '汉高祖元年', year: -205, yun: 186, shi: 2228, ganzhi: '己巳运', confidence: 'exact', note: '原文"至二千二百二十八世乙未年汉高祖元年"' },
  { label: '唐高祖武德元年', year: 618, yun: 188, shi: 2255, ganzhi: '辛未运', confidence: 'exact', note: '原文"至二千二百五十五世戊寅年唐高祖武德元年"（原文"内戊寅"衍）' },
  { label: '宋太祖建隆元年', year: 960, yun: 189, shi: 2266, ganzhi: '壬申运', confidence: 'exact', note: '原文"至二千二百六十六世宋太祖元年"' },
  { label: '宋仁宗天圣二年', year: 1024, yun: 190, shi: 2269, ganzhi: '癸酉运', confidence: 'exact', note: '原文"癸酉第一百九十运"；1024 甲子年' },
  { label: '元至元元年', year: 1264, yun: 190, shi: 2277, ganzhi: '癸酉运', confidence: 'exact', note: '原文"二千二百七十七世甲子年元至元元年"；1264 甲子年' },
  { label: '明洪武十七年', year: 1384, yun: 191, shi: 2281, ganzhi: '甲戌运甲子世', confidence: 'exact', note: '原文"甲戌第一百九十一运…甲子入此运"；1384 甲子年' },
  { label: '明洪武元年', year: 1368, yun: 190, shi: 2280, ganzhi: '癸亥世', confidence: 'diff', note: '原文"午会第十一运甲子世戊申年夬卦九五爻直事"；引擎 1368 属 2280 世（癸亥）第 190 运，与书差 1 世——书将 1368 归甲子世（2281 世 1383 年起），边界差异诚实登记' },
  { label: '帝舜即位', year: -2255, yun: null, shi: null, ganzhi: '原文记二千二百二十八辛酉世丙辰年', confidence: '存疑', note: '原文世序 2228 与帝舜时代明显不符（2228 世同文又系汉高祖元年至），判为抄本讹误，不臆改不改引擎；引擎帝舜时代（BC2255）得世 2159 壬戌' },
];

/** 按节气名查闰爻卦（无匹配返回 null） */
export function getXinyiRunYao(jie: string): JiehouEntry | null {
  return XINYI_JIEHOU_RUNYAO.find((e) => e.jie === jie) ?? null;
}

/** 按会序查会主卦 */
export function getXinyiHuiGua(hui: number): HuiEntry | null {
  return XINYI_HUI_GUA.find((e) => e.hui === hui) ?? null;
}
