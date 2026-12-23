/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 邵子神数独立算法模块（陈抟神数秘旨第二章）
 *
 * 与现有 shaozi_engine.ts 的差异：
 * - shaozi_engine.ts 使用单值地支体系（ZHI_NUMBER，按奇偶分天数/地数）
 * - 本模块使用双值地支体系（SZ_ZHI_ODD/SZ_ZHI_EVEN，每支同时贡献天数和地数）
 * - 本模块完整实现性情条文(xingQing)和祖业条文(zuYe)
 *
 * 核心算法：
 * 1. 五项资料起数 — 先天命卦(xianTian)
 * 2. 天命数/地命数 — 父母年龄推导
 * 3. 人命数 — 月日卦位+声音+气数
 * 4. 后天命卦 — 连山卦序+动爻
 * 5. 性情条文 — 世爻地支+人命数
 * 6. 祖业条文 — 父母爻五行+人命数
 * 7. 父母生肖反推 — 12年周期候选年龄
 *
 * 锚点验证（女命 壬午/丁未/庚辰/辛巳，父28母27，农历六月十四）：
 * - tianMing(28) = 4522
 * - diMing(27) = 3562
 * - renMing('六月', 14) = 9544
 * - xingQing = 9568
 */

// ======================== 附表1 邵子64卦数表 ========================
/** 邵子64卦数表：数 = 下卦序*100 + 上卦序（先天八卦序：乾1兑2离3震4巽5坎6艮7坤8） */
export const SZ_NUM: Record<string, number> = {
  乾: 101, 夬: 102, 大有: 103, 大壮: 104, 履: 201, 兑: 202, 睽: 203, 归妹: 204,
  同人: 301, 革: 302, 离: 303, 丰: 304, 无妄: 401, 随: 402, 噬嗑: 403, 震: 404,
  姤: 501, 大过: 502, 鼎: 503, 恒: 504, 讼: 601, 困: 602, 未济: 603, 解: 604,
  遁: 701, 咸: 702, 旅: 703, 小过: 704, 否: 801, 萃: 802, 晋: 803, 豫: 804,
  小畜: 105, 需: 106, 大畜: 107, 泰: 108, 中孚: 205, 节: 206, 损: 207, 临: 208,
  家人: 305, 既济: 306, 贲: 307, 明夷: 308, 益: 405, 屯: 406, 颐: 407, 复: 408,
  巽: 505, 井: 506, 蛊: 507, 升: 508, 涣: 605, 坎: 606, 蒙: 607, 师: 608,
  渐: 705, 蹇: 706, 艮: 707, 谦: 708, 观: 805, 比: 806, 剥: 807, 坤: 808,
};

/** 卦序号（1乾2兑3离4震5巽6坎7艮8坤） */
const SEQ = ['', '乾', '兑', '离', '震', '巽', '坎', '艮', '坤'];

/** 从卦名取上卦 */
function upOf(name: string): string {
  return SEQ[SZ_NUM[name] % 100];
}

/** 从卦名取下卦 */
function downOf(name: string): string {
  return SEQ[Math.floor(SZ_NUM[name] / 100)];
}

/** 从上下卦序号查卦名 */
function guaByUpDown(upIdx: number, downIdx: number): string | null {
  const n = downIdx * 100 + upIdx;
  for (const k in SZ_NUM) if (SZ_NUM[k] === n) return k;
  return null;
}

/** 从上下卦名查卦名 */
function guaName(upGua: string, downGua: string): string {
  return guaByUpDown(SEQ.indexOf(upGua), SEQ.indexOf(downGua)) ?? '坤';
}

// ======================== 附表2 邵子96气数表 ========================
/** 96气数表（按 PDF 3326~3349 重录） */
export const SZ_QI: Record<string, number> = {
  明: 1010, 介: 4010, 花: 7010, 葵: 10010,
  知: 1020, 宫: 4020, 定: 7020, 艮: 10020,
  刁: 1030, 向: 4030, 退: 7030, 黄: 10030,
  清: 1040, 心: 4040, 审: 7040, 去: 10040,
  喻: 1050, 思: 4050, 百: 7050, 匣: 10050,
  奉: 1060, 禾: 4060, 牙: 7060, 寺: 10060,
  彻: 1070, 兑: 4070, 泥: 7070, 玉: 10070,
  夫: 1080, 用: 4080, 法: 7080, 内: 10080,
  可: 2010, 来: 5010, 斗: 8010, 龙: 11010,
  端: 2020, 乃: 5020, 土: 8020, 凡: 11020,
  古: 2030, 坎: 5030, 群: 8030, 口: 11030,
  晓: 2040, 精: 5040, 床: 8040, 穿: 11040,
  良: 2050, 日: 5050, 影: 8050, 化: 11050,
  非: 2060, 山: 5060, 欠: 8060, 老: 11060,
  透: 2070, 巽: 5070, 象: 8070, 近: 11070,
  敷: 2080, 走: 5080, 疑: 8080, 贤: 11080,
  黑: 3010, 滂: 6010, 元: 9010, 尾: 12010,
  多: 3020, 莹: 6020, 澄: 9020, 文: 12020,
  见: 3030, 丹: 6030, 香: 9030, 离: 12030,
  从: 3040, 邪: 6040, 照: 9040, 禅: 12040,
  卜: 3050, 旦: 6050, 宝: 9050, 平: 12050,
  孔: 3060, 微: 6060, 邦: 9060, 未: 12060,
  安: 3070, 甲: 6070, 娘: 9070, 坤: 12070,
  溪: 3080, 北: 6080, 并: 9080, 同: 12080,
};

// ======================== 附表3 天干配数表 ========================
/** 天干配数（邵子神数起数秘诀） */
export const SZ_GAN: Record<string, number> = {
  甲: 6, 乙: 2, 丙: 8, 丁: 7, 戊: 1, 己: 9, 庚: 3, 辛: 4, 壬: 6, 癸: 2,
};

// ======================== 附表4 地支配数表（双值体系） ========================
/** 地支奇数值（入天数）：亥子1, 寅卯3, 巳午7, 申酉9, 辰戌丑未5 */
export const SZ_ZHI_ODD: Record<string, number> = {
  亥: 1, 子: 1, 寅: 3, 卯: 3, 巳: 7, 午: 7, 申: 9, 酉: 9, 辰: 5, 戌: 5, 丑: 5, 未: 5,
};

/** 地支偶数值（入地数）：亥子6, 寅卯8, 巳午2, 申酉4, 辰戌丑未10 */
export const SZ_ZHI_EVEN: Record<string, number> = {
  亥: 6, 子: 6, 寅: 8, 卯: 8, 巳: 2, 午: 2, 申: 4, 酉: 4, 辰: 10, 戌: 10, 丑: 10, 未: 10,
};

// ======================== 附表5 河洛配卦表 ========================
/** 河洛配卦：余数→卦 */
export const HELO: Record<number, string> = {
  1: '坎', 2: '坤', 3: '震', 4: '巽', 6: '乾', 7: '兑', 8: '艮', 9: '离',
};

/** 三元判定 */
function yuanOf(year: number): '上' | '中' | '下' {
  if (year >= 1984) return '下';
  if (year >= 1924) return '中';
  return '上';
}

/** 判断天干是否为阳干 */
function isYangGan(g: string): boolean {
  return '甲丙戊庚壬'.includes(g);
}

/** 余数5特例配卦 */
function heluo5(yuan: '上' | '中' | '下', sex: '男' | '女', yearGan: string): string {
  if (yuan === '上') return sex === '男' ? '艮' : '坤';
  if (yuan === '中') {
    const shun = (sex === '男' && isYangGan(yearGan)) || (sex === '女' && !isYangGan(yearGan));
    return shun ? '艮' : '坤';
  }
  return sex === '男' ? '离' : '兑';
}

/** 天数余数计算 */
function tianYu(n: number): number {
  if (n === 25) return 5;
  let m = n > 25 ? n - 25 : n;
  if (m === 10) return 1;
  if (m === 20) return 2;
  return m % 10;
}

/** 地数余数计算 */
function diYu(n: number): number {
  if (n === 30) return 3;
  let m = n > 30 ? n - 30 : n;
  if (m === 10) return 1;
  if (m === 20) return 2;
  return m % 10;
}

// ======================== 附表6 人命数生辰卦位表 ========================
/** 农历月份→卦名 */
export const SZ_MONTH_GUA: Record<string, string> = {
  '正月': '丰', '二月': '丰', '闰正月': '明夷', '闰二月': '明夷',
  '三月': '震', '四月': '震', '闰三月': '复', '闰四月': '复',
  '五月': '恒', '六月': '恒', '闰五月': '升', '闰六月': '升',
  '七月': '解', '八月': '解', '闰七月': '师', '闰八月': '师',
  '九月': '小过', '十月': '小过', '闰九月': '谦', '闰十月': '谦',
  '十一月': '豫', '十二月': '豫', '闰十一月': '坤', '闰十二月': '坤',
};

/** 月份序号表 */
const MONTH_IDX: Record<string, number> = {
  '正月': 1, '二月': 2, '三月': 3, '四月': 4, '五月': 5, '六月': 6,
  '七月': 7, '八月': 8, '九月': 9, '十月': 10, '十一月': 11, '十二月': 12,
};

// ======================== 附表7 人命数生辰声音表 ========================
/** 农历日→声音字母（按月序数单双） */
export const SZ_DAY_SOUND: Record<'单' | '双', Record<number, string>> = {
  单: {
    1: '明', 2: '知', 3: '刁', 4: '清', 5: '喻', 6: '可', 7: '端', 8: '古', 9: '晓', 10: '良',
    11: '黑', 12: '多', 13: '见', 14: '从', 15: '卜', 16: '介', 17: '宫', 18: '向', 19: '心', 20: '思',
    21: '来', 22: '乃', 23: '坎', 24: '精', 25: '日', 26: '滂', 27: '莹', 28: '丹', 29: '邪', 30: '旦',
  },
  双: {
    1: '花', 2: '定', 3: '退', 4: '审', 5: '百', 6: '斗', 7: '土', 8: '群', 9: '床', 10: '影',
    11: '元', 12: '澄', 13: '香', 14: '照', 15: '宝', 16: '葵', 17: '艮', 18: '黄', 19: '去', 20: '匣',
    21: '龙', 22: '凡', 23: '口', 24: '穿', 25: '化', 26: '尾', 27: '文', 28: '离', 29: '禅', 30: '平',
  },
};

// ======================== 附表8 连山卦序数表 ========================
/** 连山卦序：1艮2兑3坎4离5震6巽7巽8坤9乾（巽占6、7两位） */
export const LIANSHAN = ['', '艮', '兑', '坎', '离', '震', '巽', '巽', '坤', '乾'];

// ======================== 附表9 五行本数 / 附表13 五行生数 ========================
/** 五行本数 */
export const SZ_WX_BEN: Record<string, number> = { 水: 1, 火: 2, 木: 3, 金: 4, 土: 5 };

/** 五行生数 */
export const SZ_WX_SHENG: Record<string, number> = { 水: 7, 火: 14, 木: 21, 金: 28, 土: 35 };

// ======================== 八卦三爻表 ========================
/** 八卦三爻（从下到上，1阳0阴） */
const BAGUA_YAO: Record<string, number[]> = {
  乾: [1, 1, 1], 兑: [1, 1, 0], 离: [1, 0, 1], 震: [1, 0, 0],
  巽: [0, 1, 1], 坎: [0, 1, 0], 艮: [0, 0, 1], 坤: [0, 0, 0],
};

/** 三爻反查八卦 */
const YAO_BAGUA: Record<string, string> = {
  '111': '乾', '110': '兑', '101': '离', '100': '震',
  '011': '巽', '010': '坎', '001': '艮', '000': '坤',
};

// ======================== 纳甲表 ========================
/** 纳甲：八卦六爻地支（内卦用前3，外卦用后3） */
export const NAJIA: Record<string, string[]> = {
  乾: ['子', '寅', '辰', '午', '申', '戌'],
  坤: ['未', '巳', '卯', '丑', '亥', '酉'],
  震: ['子', '寅', '辰', '午', '申', '戌'],
  坎: ['寅', '辰', '午', '申', '戌', '子'],
  艮: ['辰', '午', '申', '戌', '子', '寅'],
  巽: ['丑', '亥', '酉', '未', '巳', '卯'],
  离: ['卯', '丑', '亥', '酉', '未', '巳'],
  兑: ['巳', '卯', '丑', '亥', '酉', '未'],
};

// ======================== 京房八宫世爻表 ========================
/** 世爻位置（1-6） */
export const SHIWEI: Record<string, number> = {
  乾: 6, 姤: 1, 遁: 2, 否: 3, 观: 4, 剥: 5, 晋: 4, 大有: 3,
  坎: 6, 节: 1, 屯: 2, 既济: 3, 革: 4, 丰: 5, 明夷: 4, 师: 3,
  艮: 6, 贲: 1, 大畜: 2, 损: 3, 睽: 4, 履: 5, 中孚: 4, 渐: 3,
  震: 6, 豫: 1, 解: 2, 恒: 3, 升: 4, 井: 5, 大过: 4, 随: 3,
  巽: 6, 小畜: 1, 家人: 2, 益: 3, 无妄: 4, 噬嗑: 5, 颐: 4, 蛊: 3,
  离: 6, 旅: 1, 鼎: 2, 未济: 3, 蒙: 4, 涣: 5, 讼: 4, 同人: 3,
  坤: 6, 复: 1, 临: 2, 泰: 3, 大壮: 4, 夬: 5, 需: 4, 比: 3,
  兑: 6, 困: 1, 萃: 2, 咸: 3, 蹇: 4, 谦: 5, 小过: 4, 归妹: 3,
};

/** 宫五行 */
export const GONG_WX: Record<string, string> = {
  乾: '金', 兑: '金', 坎: '水', 艮: '土', 坤: '土', 震: '木', 巽: '木', 离: '火',
};

/** 父母五行（生我者） */
export const PARENT_WX: Record<string, string> = { 金: '土', 水: '金', 木: '水', 火: '木', 土: '火' };

/** 地支五行 */
export const ZHI_WX: Record<string, string> = {
  子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火',
  午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水',
};

// ======================== 附表10 性情声音卦位表 ========================
/** 性情表：行=余数1~12, 列=动爻1~6; 卦位 初三五爻→离, 二四六爻→升 */
export const XING_TAB: Record<number, string[]> = {
  1: ['奉', '安', '山', '巽', '禾', '玉'],
  2: ['巽', '象', '透', '奉', '用', '微'],
  3: ['泥', '宫', '微', '疑', '甲', '老'],
  4: ['夫', '彻', '巽', '莹', '敷', '夫'],
  5: ['非', '用', '法', '非', '安', '山'],
  6: ['兑', '走', '彻', '泥', '微', '用'],
  7: ['彻', '兑', '安', '寺', '透', '欠'],
  8: ['甲', '北', '禾', '溪', '走', '滂'],
  9: ['溪', '同', '非', '邦', '巽', '敷'],
  10: ['孔', '透', '奉', '禾', '法', '坤'],
  11: ['敷', '娘', '宫', '近', '北', '孔'],
  12: ['安', '莹', '泥', '甲', '孔', '走'],
};

// ======================== 附表11 祖业卦位表 ========================
/** 祖业卦位表：行=余数1~12, 列=[水,火,木,金,土] */
export const ZUYE_TAB: Record<number, string[]> = {
  1: ['萃', '咸', '萃', '萃', '咸'],
  2: ['咸', '萃', '咸', '萃', '萃'],
  3: ['萃', '萃', '萃', '咸', '咸'],
  4: ['萃', '萃', '萃', '咸', '咸'],
  5: ['咸', '萃', '咸', '萃', '萃'],
  6: ['咸', '萃', '萃', '咸', '萃'],
  7: ['咸', '萃', '萃', '咸', '萃'],
  8: ['咸', '萃', '咸', '萃', '萃'],
  9: ['萃', '咸', '咸', '萃', '萃'],
  10: ['萃', '咸', '咸', '萃', '萃'],
  11: ['咸', '萃', '咸', '萃', '萃'],
  12: ['萃', '咸', '萃', '萃', '咸'],
};

// ======================== 附表12 祖业声音表 ========================
/** 祖业声音表：卦位→月支声音 */
export const ZUYE_SOUND: Record<string, string[]> = {
  咸: ['夫', '敷', '溪', '用', '走', '北', '法', '疑', '并', '内', '贤', '同'],
  萃: ['彻', '透', '安', '兑', '巽', '甲', '泥', '象', '娘', '玉', '近', '坤'],
};

// ======================== 生肖表 ========================
/** 十二生肖顺序 */
export const SZ_SHENGXIAO = ['鼠', '牛', '虎', '兔', '龙', '蛇', '马', '羊', '猴', '鸡', '狗', '猪'];

// ======================== 类型定义 ========================

export interface Pillars {
  year: string;
  month: string;
  day: string;
  hour: string;
}

export interface XiantianResult {
  tian: number;
  di: number;
  ty: number;
  dy: number;
  tianGua: string;
  diGua: string;
  up: string;
  dn: string;
  gua: string;
}

export interface RenmingResult {
  gua: string;
  gNum: number;
  sound: string;
  qNum: number;
  num: number;
}

export interface HoutianResult {
  tR: number;
  dR: number;
  tGua: string;
  dGua: string;
  up: string;
  dn: string;
  gua: string;
  dong: number;
  bian: string;
}

export interface XingqingResult {
  shi: number;
  shiZhi: string;
  wx: string;
  ben: number;
  yu: number;
  sound: string;
  gw: string;
  num: number;
}

export interface ZuyeResult {
  gong: string;
  pwx: string;
  sheng: number;
  yu: number;
  gwPos: string;
  sound: string;
  num: number;
}

export interface ParentAgeCandidate {
  year: number;
  age: number;
}

// ======================== 核心计算函数 ========================

/**
 * 先天命卦（河洛理数起卦）
 *
 * 双值地支体系：每个地支同时贡献天数(奇数值)和地数(偶数值)。
 * 天干按奇偶分归天数或地数。
 */
export function xianTian(p: Pillars, sex: '男' | '女', birthYear?: number): XiantianResult {
  const pillars = [p.year, p.month, p.day, p.hour];
  let tian = 0, di = 0;

  pillars.forEach(gz => {
    const g = gz[0], z = gz[1];
    if (SZ_GAN[g] % 2 === 1) tian += SZ_GAN[g]; else di += SZ_GAN[g];
    tian += SZ_ZHI_ODD[z];
    di += SZ_ZHI_EVEN[z];
  });

  const ty = tianYu(tian), dy = diYu(di);
  const yuan = yuanOf(birthYear ?? 2000);
  const tg = ty === 5 ? heluo5(yuan, sex, p.year[0]) : HELO[ty];
  const dg = dy === 5 ? heluo5(yuan, sex, p.year[0]) : HELO[dy];

  const shun = (sex === '男' && isYangGan(p.year[0])) || (sex === '女' && !isYangGan(p.year[0]));
  const up = shun ? tg : dg, dn = shun ? dg : tg;

  return { tian, di, ty, dy, tianGua: tg, diGua: dg, up, dn, gua: guaName(up, dn) };
}

/**
 * 天命数
 *
 * 公式：余数×1000 + 商×10 + 502
 * 余0时：(商-1)×10 + 12502
 */
export function tianMing(fatherAge: number): number {
  const shang = Math.floor(fatherAge / 12), yu = fatherAge % 12;
  if (yu === 0) return (shang - 1) * 10 + 12502;
  return yu * 1000 + shang * 10 + 502;
}

/**
 * 地命数
 *
 * 公式：余数×1000 + (商+4)×10 + 502
 * 余0时：(商+3)×10 + 12502
 */
export function diMing(motherAge: number): number {
  const shang = Math.floor(motherAge / 12), yu = motherAge % 12;
  if (yu === 0) return (shang + 3) * 10 + 12502;
  return yu * 1000 + (shang + 4) * 10 + 502;
}

/**
 * 人命数
 *
 * 月查卦位表得卦数 + 日查声音表得气数
 */
export function renMing(lunarMonth: string, lunarDay: number): RenmingResult {
  const gua = SZ_MONTH_GUA[lunarMonth];
  if (!gua) throw new Error('未知农历月份: ' + lunarMonth);

  const gNum = SZ_NUM[gua];
  const mBase = lunarMonth.replace('闰', '');
  const parity = MONTH_IDX[mBase] % 2 === 1 ? '单' : '双';
  const sound = SZ_DAY_SOUND[parity][lunarDay];
  const qNum = SZ_QI[sound];

  return { gua, gNum, sound, qNum, num: gNum + qNum };
}

/** 数字各位之和 */
function digitSum(n: number): number {
  return String(n).split('').reduce((a, b) => a + Number(b), 0);
}

/**
 * 后天命卦
 *
 * 天命数四位和+天数 %9→连山卦；地命数四位和+地数 %9→连山卦；人命数四位和 %6→动爻
 */
/**
 * **后天命卦**（邵子河洛理数：先天/中天/后天三卦之一，返回 `HoutianResult`）。
 *
 * B3935：原名 `houTian`，与 `dading_yuncheng.houTian`（**后天数**，`zhongTianValue + 纳音成数之和`）
 * 同名不同义（入参/返回/所属体系都不同）⇒ 改名 `houTianGua`。
 */
export function houTianGua(
  p: Pillars,
  sex: '男' | '女',
  tianMingNum: number,
  diMingNum: number,
  renMingNum: number,
  tian: number,
  di: number,
): HoutianResult {
  let tR = (digitSum(tianMingNum) + tian) % 9;
  if (tR === 0) tR = 9;

  let dR = (digitSum(diMingNum) + di) % 9;
  if (dR === 0) dR = 9;

  const tGua = LIANSHAN[tR], dGua = LIANSHAN[dR];
  const shun = (sex === '男' && isYangGan(p.year[0])) || (sex === '女' && !isYangGan(p.year[0]));
  const up = shun ? tGua : dGua, dn = shun ? dGua : tGua;

  let dong = digitSum(renMingNum) % 6;
  if (dong === 0) dong = 6;

  const gua = guaName(up, dn);
  const bian = applyDong(up, dn, dong);

  return { tR, dR, tGua, dGua, up, dn, gua, dong, bian };
}

/** 动爻变卦 */
function applyDong(up: string, dn: string, dong: number): string {
  const inLower = dong <= 3;
  const target = inLower ? dn : up;
  const idx = inLower ? dong - 1 : dong - 4;
  const yao = BAGUA_YAO[target].slice();
  yao[idx] = yao[idx] ? 0 : 1;
  const nv = YAO_BAGUA[yao.join('')];
  return inLower ? guaName(up, nv) : guaName(nv, dn);
}

/** 64卦→所属宫映射（京房八宫） */
const GUA_GONG: Record<string, string> = {
  乾: '乾', 姤: '乾', 遁: '乾', 否: '乾', 观: '乾', 剥: '乾', 晋: '乾', 大有: '乾',
  坎: '坎', 节: '坎', 屯: '坎', 既济: '坎', 革: '坎', 丰: '坎', 明夷: '坎', 师: '坎',
  艮: '艮', 贲: '艮', 大畜: '艮', 损: '艮', 睽: '艮', 履: '艮', 中孚: '艮', 渐: '艮',
  震: '震', 豫: '震', 解: '震', 恒: '震', 升: '震', 井: '震', 大过: '震', 随: '震',
  巽: '巽', 小畜: '巽', 家人: '巽', 益: '巽', 无妄: '巽', 噬嗑: '巽', 颐: '巽', 蛊: '巽',
  离: '离', 旅: '离', 鼎: '离', 未济: '离', 蒙: '离', 涣: '离', 讼: '离', 同人: '离',
  坤: '坤', 复: '坤', 临: '坤', 泰: '坤', 大壮: '坤', 夬: '坤', 需: '坤', 比: '坤',
  兑: '兑', 困: '兑', 萃: '兑', 咸: '兑', 蹇: '兑', 谦: '兑', 小过: '兑', 归妹: '兑',
};

/** 卦名→所属宫 */
function gongOfGua(name: string): string {
  // B3968：卦名缺表 ⇒ 空串（旧写法兜「乾」：未知卦会按乾宫定五行/纳甲/世应，整套祖业数错位）
  return GUA_GONG[name] ?? '';
}

/** 卦名→六爻地支（初~上） */
function sixYao(name: string): string[] {
  const up = upOf(name), dn = downOf(name);
  return NAJIA[dn].slice(0, 3).concat(NAJIA[up].slice(3, 6));
}

/**
 * 性情条文
 *
 * 世爻地支五行本数 + 人命数，%12取余；余数×动爻位查表 → 声音+卦位
 */
export function xingQing(renMingNum: number, ht: HoutianResult): XingqingResult {
  const shi = SHIWEI[ht.gua];
  const shiZhi = sixYao(ht.gua)[shi - 1];
  const wx = ZHI_WX[shiZhi];
  const ben = SZ_WX_BEN[wx];

  let yu = (ben + renMingNum) % 12;
  if (yu === 0) yu = 12;

  const sound = XING_TAB[yu][ht.dong - 1];
  const gw = ht.dong % 2 === 1 ? '离' : '升';
  const num = SZ_NUM[gw] + SZ_QI[sound];

  return { shi, shiZhi, wx, ben, yu, sound, gw, num };
}

/**
 * 祖业条文
 *
 * 父母爻五行生数 + 人命数，%12取余；余数×父母爻五行查卦位表；卦位×月支查声音表
 */
export function zuYe(p: Pillars, renMingNum: number, ht: HoutianResult): ZuyeResult {
  const gong = gongOfGua(ht.gua);
  // B3968：宫未解析 ⇒ 显式拒算（不再按乾宫算出一整套祖业条文）
  if (!gong) {
    throw new Error(`祖业条文计算失败：后天卦「${ht.gua}」不在八宫归属表内`);
  }
  const pwx = PARENT_WX[GONG_WX[gong]];
  const sheng = SZ_WX_SHENG[pwx];

  let yu = (sheng + renMingNum) % 12;
  if (yu === 0) yu = 12;

  const col = ['水', '火', '木', '金', '土'].indexOf(pwx);
  const gwPos = ZUYE_TAB[yu][col];

  const mIdx = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'].indexOf(p.month[1]);
  const sound = ZUYE_SOUND[gwPos][mIdx];
  const num = SZ_NUM[gwPos] + SZ_QI[sound];

  return { gong, pwx, sheng, yu, gwPos, sound, num };
}

/**
 * 父母生肖反推出生时年龄（虚岁）
 *
 * 邵子神数需"出生时父母年龄"，很多求测者只记得父母生肖。
 * 反推：生肖12年一轮，列出合理生育年龄区间(16~60虚岁)内的全部候选。
 */
export function parentAgeFromZodiac(
  birthYear: number,
  zodiac: string,
  minAge: number = 16,
  maxAge: number = 60,
): ParentAgeCandidate[] {
  const zi = SZ_SHENGXIAO.indexOf(zodiac);
  if (zi < 0 || !birthYear) return [];

  const out: ParentAgeCandidate[] = [];
  for (let py = birthYear - maxAge; py <= birthYear - minAge + 1; py++) {
    if ((((py - 4) % 12) + 12) % 12 === zi) {
      const age = birthYear - py + 1; // 虚岁
      if (age >= minAge && age <= maxAge) out.push({ year: py, age });
    }
  }
  return out.sort((a, b) => a.age - b.age);
}
