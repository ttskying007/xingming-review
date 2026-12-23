/**
 * B1739 五合性情释义（《三命通会》论十干合 @docs/gj/txt/sanming_tonghui.txt L367-380）
 * 原文：「甲与己何名为中正之合…带此合主人尊崇重大寛厚平直」「乙庚…仁义之合…主人果敢有守
 * 不惑柔侫」「丙辛…威制之合…主人仪表威肃人多畏惧」「丁壬…淫慝之合…主人眼明神娇多情易动」
 * 「戊癸…无情之合…主人或好或丑」。
 * 口径（诚实登记，台账二百九十三）：
 * ①触发=日干与月干五合（与 B1738 化格分等口径衔接）；「带此合」泛四柱任合的扩触发不装（保守口径）；
 * ②仅实装「五行生旺基础性情句」；「死绝带煞」分支（如「带煞而五行无气则多嗔好怒」）判定口径
 *   需寄生十二宫+煞位联合校验，本轮登记不臆造；
 * ③女命分支句（丁壬「妇人淫邪奸慝」/丙辛「妇人…貌美声卑…而淫」）属女命敏感句红线，只登记不实装；
 * ④戊癸婚配句（娶少妇/嫁老夫）属六亲/婚域，登记不在此实装。
 */
import type { BaziChart } from './bazi_engine.ts';

export interface WuheXingqingResult {
  /** 五合对（固定序，如「甲己」） */
  pair: string;
  /** 合名（《三命通会》五合性情名） */
  name: string;
  /** 生旺基础性情句（原文摘句） */
  reading: string;
  /** 原文（完整句，供语证展示） */
  sourceQuote: string;
  /** 本轮登记未实装的分支说明 */
  registeredExclusions: string[];
}

/** 五组五合性情表（key=固定序干对；评估时双序对称查） */
const WUHE_XINGQING_TABLE: Record<string, Omit<WuheXingqingResult, 'pair'>> = {
  '甲己': {
    name: '中正之合',
    reading: '主人尊崇重大，宽厚平直',
    sourceQuote: '甲己为中正之合，带此合主人尊崇重大，宽厚平直',
    registeredExclusions: ['带煞而五行无气则多嗔好怒（死绝带煞分支，判定口径未定登记）'],
  },
  '乙庚': {
    name: '仁义之合',
    reading: '主人果敢有守，不惑柔佞，进退惟义',
    sourceQuote: '乙庚为仁义之合，主人果敢有守，不惑柔佞，周旋惟仁，进退惟义',
    registeredExclusions: ['五行死绝带煞则使气好勇（分支登记）'],
  },
  '丙辛': {
    name: '威制之合',
    reading: '主人仪表威肃，人多畏惧',
    sourceQuote: '丙辛为威制之合，主人仪表威肃，人多畏惧',
    registeredExclusions: ['酷毒好贿喜淫分支；妇人天中大耗咸池相并句（女命敏感句红线登记）'],
  },
  '丁壬': {
    name: '淫慝之合',
    reading: '主人眼明神娇，多情易动',
    sourceQuote: '丁壬为淫慝之合，主人眼明神娇，多情易动',
    registeredExclusions: [
      '耽欢昵色/贪吝分支；死绝带煞见咸池大耗天中句；妇人淫邪奸慝句（女命敏感句红线登记）',
    ],
  },
  '戊癸': {
    name: '无情之合',
    reading: '主人或好或丑',
    sourceQuote: '戊癸为无情之合，主人或好或丑',
    registeredExclusions: ['戊得癸娇媚/癸得戊古朴分支；娶少妇嫁老夫婚配句（六亲婚域登记）'],
  },
};

function pairKey(a: string, b: string): string | null {
  if (WUHE_XINGQING_TABLE[a + b]) return a + b;
  if (WUHE_XINGQING_TABLE[b + a]) return b + a;
  return null;
}

export function assessWuheXingqing(chart: BaziChart): WuheXingqingResult | null {
  const key = pairKey(chart.day.gan, chart.month.gan);
  if (!key) return null;
  return { pair: key, ...WUHE_XINGQING_TABLE[key] };
}
