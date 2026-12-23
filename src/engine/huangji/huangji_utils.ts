/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 皇极经世 · 共享工具模块
 *
 * 提取各子模块重复定义的工具函数与常量，统一维护：
 *   - TRIGRAM_LINES / LINES_TO_TRIGRAM  八卦编码常量
 *   - SHENG / KE  五行生克常量
 *   - deriveChangedHexagram()  变爻推导新卦
 *   - deriveNatalGua()  本命卦推导（邵雍起卦法）
 *   - getDiZhiNumber()  年份地支序号
 *   - hourToShichenOrder()  公历小时转时辰序号
 */

import {
  HEXAGRAMS,
  XIANTIAN_ORDER,
  TRIGRAM_ELEMENT,
  type HexagramData,
  findHexagramByTrigrams,
} from './huangji_hexagrams.ts';

// ═══════════════════════════════════════════
// 八卦编码常量
// ═══════════════════════════════════════════

/**
 * 先天八卦爻象编码（bit0=初爻/下爻，bit1=中爻，bit2=上爻；1=阳 0=阴）
 *
 * 修正：原编码将 震↔艮、巽↔兑 的位模式写反，导致变卦推导错误（如鼎卦
 * 初爻变应得大有，原编码得到未济）。现按标准京房纳甲位序重新校正：
 *   乾 111, 兑 011, 离 101, 震 001, 巽 110, 坎 010, 艮 100, 坤 000
 *
 * 六爻整体位序（deriveChangedHexagram 用）：
 *   下卦 bit2=三爻, bit1=二爻, bit0=初爻
 *   上卦 bit5=上爻, bit4=五爻, bit3=四爻
 */
export const TRIGRAM_LINES: Record<string, number> = {
  '乾': 0b111, // 7: 上阳中阳下阳
  '兑': 0b011, // 3: 上阴中阳下阳
  '离': 0b101, // 5: 上阳中阴下阳
  '震': 0b001, // 1: 上阴中阴下阳
  '巽': 0b110, // 6: 上阳中阳下阴
  '坎': 0b010, // 2: 上阴中阳下阴
  '艮': 0b100, // 4: 上阳中阴下阴
  '坤': 0b000, // 0: 上阴中阴下阴
};

/** 反向映射：位模式 → 卦名（8种组合，无冲突） */
export const LINES_TO_TRIGRAM: Record<number, string> = {
  0b111: '乾', 0b011: '兑', 0b101: '离', 0b001: '震',
  0b110: '巽', 0b010: '坎', 0b100: '艮', 0b000: '坤',
};

// ═══════════════════════════════════════════
// 五行生克常量
// ═══════════════════════════════════════════

/** 五行相生：A生B */
export const SHENG: Record<string, string> = {
  '金': '水', '水': '木', '木': '火', '火': '土', '土': '金',
};

/** 五行相克：A克B */
export const KE: Record<string, string> = {
  '金': '木', '木': '土', '土': '水', '水': '火', '火': '金',
};

// ═══════════════════════════════════════════
// 出生数据接口（统一各模块 BirthData）
// ═══════════════════════════════════════════

/**
 * 皇极经世的出生数据。
 *
 * B4553 —— **`month` 的语义在仓内不统一（已登记，未改）**：
 * - `runners/huangji_runner.ts` 传的是 **公历月**（`birthDate.getMonth() + 1`）；
 * - 但多个公式按「**正月 = 1**」写：`huangji_engine.ts:530` `monthZhiIdx = (month + 1) % 12`
 *   （正月=1 ⇒ 寅；公历 1 月应是**丑**）、`huangji_utils.ts:207` 本命卦上卦用 `birth.month` 直接相加、
 *   `huangji_engine.ts:821` 月干 `(yearGanIdx + month + 1) % 10`（五虎遁只在"正月=1"时成立）。
 *
 * 影响：**立春/节气边界附近**（以及公历与农历月序错位的整月）皇极的月支/月干会偏一位；
 * 这会传导到"四柱与值年卦交互分"等派生结论，**但不影响值年卦本体**（走 `FANGYUAN_60` 查表，B4252）。
 *
 * 为什么没改：统一口径会改变**所有人的皇极结果**，属判据裁定类改动；且要同时决定
 * ①按农历月还是公历月 ②是否按节气换月。三者一起改才自洽，需单独立项。
 */
export interface BirthData {
  year: number;
  /** ⚠ 语义不统一：runner 传**公历月**，部分公式按"正月=1"解释（见上方 B4553 注释） */
  month: number;
  day: number;
  hour: number;
  minute?: number;
}

// ═══════════════════════════════════════════
// 核心工具函数
// ═══════════════════════════════════════════

/**
 * 变爻推导新卦（指定爻位阴阳反转）
 *
 * 将六爻表示为6位二进制（上卦高3位 bit3-5，下卦低3位 bit0-2），
 * 对指定爻位取反，再拆分回上下卦查找对应卦名。
 *
 * @param hex 原卦
 * @param yaoPos 变爻位 1-6（1=初爻/下爻，6=上爻）
 */
export function deriveChangedHexagram(hex: HexagramData, yaoPos: number): HexagramData {
  const upperBits = TRIGRAM_LINES[hex.upperTrigram];
  const lowerBits = TRIGRAM_LINES[hex.lowerTrigram];

  if (upperBits === undefined || lowerBits === undefined) return hex;

  // 6位二进制：上卦高3位(bit3-5)，下卦低3位(bit0-2)
  let bits = (upperBits << 3) | lowerBits;

  // 反转指定爻位 (1-6 → bit 0-5)
  const bitPos = yaoPos - 1;
  bits ^= (1 << bitPos);

  // 重新拆分上下卦
  const newLowerBits = bits & 0x7;
  const newUpperBits = (bits >> 3) & 0x7;

  const newUpperName = LINES_TO_TRIGRAM[newUpperBits];
  const newLowerName = LINES_TO_TRIGRAM[newLowerBits];

  if (!newUpperName || !newLowerName) return hex;

  return HEXAGRAMS.find(
    g => g.upperTrigram === newUpperName && g.lowerTrigram === newLowerName,
  ) || hex;
}

/**
 * 多爻变推导新卦
 * @param hex 原卦
 * @param yaoPositions 变爻位数组 1-6
 */
export function deriveMultiChangedHexagram(hex: HexagramData, yaoPositions: number[]): HexagramData {
  const upperBits = TRIGRAM_LINES[hex.upperTrigram];
  const lowerBits = TRIGRAM_LINES[hex.lowerTrigram];

  if (upperBits === undefined || lowerBits === undefined) return hex;

  let bits = (upperBits << 3) | lowerBits;
  for (const yao of yaoPositions) {
    bits ^= (1 << (yao - 1));
  }

  const newLowerBits = bits & 0x7;
  const newUpperBits = (bits >> 3) & 0x7;
  const newUpperName = LINES_TO_TRIGRAM[newUpperBits];
  const newLowerName = LINES_TO_TRIGRAM[newLowerBits];

  if (!newUpperName || !newLowerName) return hex;

  return HEXAGRAMS.find(
    g => g.upperTrigram === newUpperName && g.lowerTrigram === newLowerName,
  ) || hex;
}

/**
 * 获取年份的地支序号（1-12，子=1，丑=2...亥=12）
 * 甲子年地支=子(1)，乙丑年地支=丑(2)...
 */
export function getDiZhiNumber(year: number): number {
  const idx = ((year - 4) % 12 + 12) % 12;
  return idx + 1; // 子=1, 丑=2...
}

/**
 * 获取年份的天干序号（0-9，甲=0）
 */
export function getTianGanIndex(year: number): number {
  return ((year - 4) % 10 + 10) % 10;
}

/**
 * 将公历小时（0-23）转为时辰序号（子时=1, 丑时=2, ..., 亥时=12）
 *
 * 时辰划分（传统标准）：
 *   子时 23:00-00:59 → 1
 *   丑时 01:00-02:59 → 2
 *   寅时 03:00-04:59 → 3
 *   卯时 05:00-06:59 → 4
 *   辰时 07:00-08:59 → 5
 *   巳时 09:00-10:59 → 6
 *   午时 11:00-12:59 → 7
 *   未时 13:00-14:59 → 8
 *   申时 15:00-16:59 → 9
 *   酉时 17:00-18:59 → 10
 *   戌时 19:00-20:59 → 11
 *   亥时 21:00-22:59 → 12
 */
export function hourToShichenOrder(hour: number): number {
  // 子时跨越午夜：23-23:59 和 0:00-0:59 均属子时
  if (hour === 23 || hour === 0) return 1;
  // 其余时辰：每2小时一个，从丑时(1-2点)开始
  return Math.floor((hour + 1) / 2) + 1;
}

/**
 * 推导本命卦（邵雍起卦法）
 *
 * 算法（《梅花易数》邵雍先天起卦法）：
 *   上卦 = (年支序 + 月数 + 日数) % 8
 *   下卦 = (年支序 + 月数 + 日数 + 时辰序) % 8
 *   动爻 = (年支序 + 月数 + 日数 + 时辰序) % 6
 *   余数为0时取8（动爻取6）
 *
 * @param birth 出生数据
 * @returns 本命卦 HexagramData + 动爻位
 */
export function deriveNatalGua(birth: BirthData): HexagramData & { dongYao: number } {
  const dizhiNum = getDiZhiNumber(birth.year);    // 年支序 1-12
  const shichenOrder = hourToShichenOrder(birth.hour); // 时辰序 1-12

  // 上卦
  const upperSum = dizhiNum + birth.month + birth.day;
  const upperIdx = (upperSum % 8) || 8;

  // 下卦
  const lowerSum = upperSum + shichenOrder;
  const lowerIdx = (lowerSum % 8) || 8;

  // 动爻
  const dongYao = (lowerSum % 6) || 6;

  const upper = trigramByXiantianIndex(upperIdx);
  const lower = trigramByXiantianIndex(lowerIdx);

  const hex = findHexagramByTrigrams(upper, lower) || HEXAGRAMS[0];
  return { ...hex, dongYao };
}

/**
 * 先天八卦序号（1-8）获取卦名
 * 乾1 兑2 离3 震4 巽5 坎6 艮7 坤8
 */
export function trigramByXiantianIndex(idx: number): string {
  const i = ((idx - 1) % 8 + 8) % 8;
  return XIANTIAN_ORDER[i];
}

/**
 * 获取指定爻位的阴阳性（用于判断变爻正负）
 * @param hex 卦数据
 * @param yaoPos 爻位 1-6
 * @returns 'yang' | 'yin'
 */
export function getYaoYinyang(hex: HexagramData, yaoPos: number): 'yang' | 'yin' {
  const upperBits = TRIGRAM_LINES[hex.upperTrigram] ?? 0;
  const lowerBits = TRIGRAM_LINES[hex.lowerTrigram] ?? 0;
  const bits = (upperBits << 3) | lowerBits;
  const bitVal = (bits >> (yaoPos - 1)) & 1;
  return bitVal === 1 ? 'yang' : 'yin';
}

// ═══════════════════════════════════════════
// 京房纳甲与六亲推断（Task #314）
// ═══════════════════════════════════════════

/** 地支与属相映射 */
export const DIZHI_TO_ZODIAC: Record<string, string> = {
  '子': '鼠', '丑': '牛', '寅': '虎', '卯': '兔',
  '辰': '龙', '巳': '蛇', '午': '马', '未': '羊',
  '申': '猴', '酉': '鸡', '戌': '狗', '亥': '猪',
};

/** 地支五行（与 huangji_engine.ts 保持一致） */
export const DIZHI_ELEMENT: Record<string, string> = {
  '子': '水', '丑': '土', '寅': '木', '卯': '木', '辰': '土', '巳': '火',
  '午': '火', '未': '土', '申': '金', '酉': '金', '戌': '土', '亥': '水',
};

/**
 * 八宫卦序：每个卦属于哪一个宫（以八纯卦为首）。
 *
 * 京房八宫排列：每宫首卦为八纯卦，随后七卦按一世→五世、游魂、归魂排列。
 * 此表用于纳甲取支与六亲分类。
 */
export const HEXAGRAM_PALACE: Record<string, string> = {
  // 乾宫（金）
  '乾': '乾', '姤': '乾', '遁': '乾', '否': '乾',
  '观': '乾', '剥': '乾', '晋': '乾', '大有': '乾',
  // 兑宫（金）
  '兑': '兑', '困': '兑', '萃': '兑', '咸': '兑',
  '蹇': '兑', '谦': '兑', '小过': '兑', '归妹': '兑',
  // 离宫（火）
  '离': '离', '旅': '离', '鼎': '离', '未济': '离',
  '蒙': '离', '涣': '离', '讼': '离', '同人': '离',
  // 震宫（木）
  '震': '震', '豫': '震', '解': '震', '恒': '震',
  '升': '震', '井': '震', '大过': '震', '随': '震',
  // 巽宫（木）
  '巽': '巽', '小畜': '巽', '家人': '巽', '益': '巽',
  '无妄': '巽', '噬嗑': '巽', '颐': '巽', '蛊': '巽',
  // 坎宫（水）
  '坎': '坎', '节': '坎', '屯': '坎', '既济': '坎',
  '革': '坎', '丰': '坎', '明夷': '坎', '师': '坎',
  // 艮宫（土）
  '艮': '艮', '贲': '艮', '大畜': '艮', '损': '艮',
  '睽': '艮', '履': '艮', '中孚': '艮', '渐': '艮',
  // 坤宫（土）
  '坤': '坤', '复': '坤', '临': '坤', '泰': '坤',
  '大壮': '坤', '夬': '坤', '需': '坤', '比': '坤',
};

/**
 * 京房纳甲：八纯卦六爻所纳地支（初爻→上爻）。
 *
 * 文献依据：京房《京氏易传》纳甲法。
 *   乾纳甲壬：子寅辰午申戌
 *   坎纳戊：  寅辰午申戌子
 *   艮纳丙：  辰午申戌子寅
 *   震纳庚：  子寅辰午申戌
 *   巽纳辛：  丑亥酉未巳卯
 *   离纳己：  卯丑亥酉未巳
 *   坤纳乙癸：未巳卯丑亥酉
 *   兑纳丁：  巳卯丑亥酉未
 */
export const NA_JIA: Record<string, string[]> = {
  '乾': ['子', '寅', '辰', '午', '申', '戌'],
  '坎': ['寅', '辰', '午', '申', '戌', '子'],
  '艮': ['辰', '午', '申', '戌', '子', '寅'],
  '震': ['子', '寅', '辰', '午', '申', '戌'],
  '巽': ['丑', '亥', '酉', '未', '巳', '卯'],
  '离': ['卯', '丑', '亥', '酉', '未', '巳'],
  '坤': ['未', '巳', '卯', '丑', '亥', '酉'],
  '兑': ['巳', '卯', '丑', '亥', '酉', '未'],
};

export type LiuqinCategory = '父母' | '兄弟' | '子孙' | '妻财' | '官鬼';

/** 获取卦的八宫归属 */
export function getHexagramPalace(hexName: string): string {
  return HEXAGRAM_PALACE[hexName] || hexName;
}

/** 获取卦的六爻纳甲地支（初爻→上爻） */
export function getNajiaBranches(hexName: string): string[] {
  const palace = getHexagramPalace(hexName);
  return NA_JIA[palace]?.slice() || [];
}

/**
 * 根据地支五行与卦宫五行判定六亲。
 *
 * 规则（以卦宫五行为“我”）：
 *   生我者为父母，同我者为兄弟，我生者为子孙，克我者为官鬼，我克者为妻财。
 */
export function classifyLiuqin(branch: string, palaceElement: string): LiuqinCategory {
  const branchElement = DIZHI_ELEMENT[branch];
  if (!branchElement) return '兄弟';
  if (branchElement === palaceElement) return '兄弟';
  if (SHENG[branchElement] === palaceElement) return '父母'; // branch生palace
  if (SHENG[palaceElement] === branchElement) return '子孙'; // palace生branch
  if (KE[branchElement] === palaceElement) return '官鬼'; // branch克palace
  if (KE[palaceElement] === branchElement) return '妻财'; // palace克branch
  return '兄弟';
}

/**
 * 获取指定六亲类别的所有爻位及地支。
 *
 * @param hexName 卦名
 * @param category 六亲类别
 * @returns 匹配该六亲的爻位数组（yaoPos 1-6，branch 地支）
 */
export function getLiuqinYaoBranches(
  hexName: string,
  category: LiuqinCategory,
): { yaoPos: number; branch: string; element: string }[] {
  const palace = getHexagramPalace(hexName);
  // B3963：宫五行/牋五行查不到 ⇒ 空串（不再兜「土」）；宫五行未解析则不产出六亲牋位
  const palaceElement = TRIGRAM_ELEMENT[palace] ?? '';
  if (!palaceElement) return [];
  const branches = getNajiaBranches(hexName);
  return branches
    .map((branch, idx) => ({
      yaoPos: idx + 1,
      branch,
      element: DIZHI_ELEMENT[branch] ?? '',
    }))
    .filter(item => item.element && classifyLiuqin(item.branch, palaceElement) === category);
}

/**
 * 将地支数组格式化为“地支+属相”文本（如：子鼠、寅虎）。
 */
export function formatZodiacCandidates(branches: string[]): string {
  if (branches.length === 0) return '无明确候选';
  return branches
    .map(b => `${b}${DIZHI_TO_ZODIAC[b] || ''}`)
    .join('、');
}
