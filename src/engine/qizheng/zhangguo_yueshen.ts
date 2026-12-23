/**
 * 张果星宗卷三·月建吉凶星例（B451 实装）
 *
 * 语料锚点：docs/gj/txt/zhangguo_xingzong.txt「月廉：申酉戌亥子丑寅卯辰巳午未。」段（正月起首列）。
 * 逐字照录月例表；星宗例表未附吉凶注解，故全部按 zero-effect neutral 存目实装
 * （不参与评分扰动，仅提供神煞覆盖与依据展示）——避免无据臆造吉凶（红线 4）。
 *
 * 未实装三项 → B767 值难已补建（ZHIDAO_NAN_YUELI 落表+getZhidaoNanStar 导出；
 * 值难拱夹/会刑囚等格判定仍待星盘合成，另登记）：
 * - 值难：原按月配难星（日月/火罗/水孛/木气/金），非地支神煞，须结合躔度体系另路实装；
 * - 斗标：「以戌时加月建宫顺数生时」依赖生时宫位合成，属命盘合成项；
 * - 卦气：「以卦逆昼日夜月何干禄宫」取法晦涩，语料无进一步疏注。
 */

import { BRANCHES } from '../constants.ts';

export interface ZhangguoYueshen {
  name: string;
  branch: string;
  /** 星宗例表未附吉凶注，恒 neutral */
  type: 'neutral';
  /** 例表未附注，恒 0（存目不评分） */
  effect: 0;
  basis: string;
}

/** 正月起首逐字月例（十二值顺列，idx 0 = 寅月正月） */
const YUE_LIAN = '申酉戌亥子丑寅卯辰巳午未';
const YUE_SHA = '戌巳午未寅卯辰亥子丑申酉';
const TIAN_HAO = '子寅辰午申戌子寅辰午申戌';
const DI_HAO = '酉亥丑卯巳未酉亥丑卯巳未'; // 原文「己未」按地支正字作「巳」（形讹订正）
const YUE_FU = '午未申酉戌亥子丑寅卯辰巳';
const ZHU_SHOU = '子亥戌酉戌亥子丑寅卯寅丑';

/** 六神逐字月例表（name → 正月起十二值） */
export const ZHANGGUO_YUESHEN_TABLE: Record<string, string> = {
  月廉: YUE_LIAN,
  月杀: YUE_SHA,
  天耗: TIAN_HAO,
  地耗: DI_HAO,
  月符: YUE_FU,
  注受: ZHU_SHOU,
};

/** 语料锚点（守门测试与 shenshaDetailed.basis 用） */
/**
 * B767 值难补建（原「未实装三项」之一消账）：张果星宗难星月例口诀逐字照录：
 * 「正二太阳三四月，五六火罗君莫说。七八水孛更为灾，九十木气为难绝。
 *   十一十二怕金星，此是神仙真口诀。」
 * 注：「正二月生人，以太阳为值难，忌见他煞尤凶。」
 * 语义：按农历月取值难主星（七政主星），罗/孛/气为余气注记；
 * 非地支神煞（无 branch），故不入月建六神表，独立导出。
 */
export interface ZhidaoNanEntry {
  months: number[];
  star: string;
  yuqi?: string;
  raw: string;
}

export const ZHIDAO_NAN_YUELI: ZhidaoNanEntry[] = [
  { months: [1, 2], star: '太阳', raw: '正二太阳' },
  { months: [3, 4], star: '太阴', raw: '三四月' },
  { months: [5, 6], star: '火星', yuqi: '罗', raw: '五六火罗君莫说' },
  { months: [7, 8], star: '水星', yuqi: '孛', raw: '七八水孛更为灾' },
  { months: [9, 10], star: '木星', yuqi: '气', raw: '九十木气为难绝' },
  { months: [11, 12], star: '金星', raw: '十一十二怕金星' },
];

export const ZHIDAO_NAN_BASIS =
  '《张果星宗》值难月例口诀：正二太阳三四月，五六火罗君莫说。七八水孛更为灾，九十木气为难绝。十一十二怕金星（注：正二月生人以太阳为值难，忌见他煞尤凶）';

/** 按农历月（1-12）取值难主星；非法月返回空串（诚实降级） */
export function getZhidaoNanStar(lunarMonth: number): string {
  return ZHIDAO_NAN_YUELI.find((e) => e.months.includes(lunarMonth))?.star ?? '';
}

export const ZHANGGUO_YUESHEN_BASIS =
  '《张果星宗》卷三月建吉凶星例：月廉申起顺行、月杀戌起、天耗子起隔阳、地耗酉起隔阴、月符午起顺行、注受子起';

/**
 * 按流月支取张果月建六神。
 * @param monthZhi 月支（寅=正月…丑=十二月）；非法值返回空数组。
 */
export function getZhangguoYueshen(monthZhi: string): ZhangguoYueshen[] {
  const idx = BRANCHES.indexOf(monthZhi);
  if (idx < 0) return [];
  // BRANCHES[0]=子；寅月起表 idx0 → 表索引 = (branchIdx - 2 + 12) % 12
  const ti = (idx - 2 + 12) % 12;
  const out: ZhangguoYueshen[] = [];
  for (const [name, seq] of Object.entries(ZHANGGUO_YUESHEN_TABLE)) {
    out.push({ name, branch: seq[ti], type: 'neutral', effect: 0, basis: ZHANGGUO_YUESHEN_BASIS });
  }
  return out;
}
