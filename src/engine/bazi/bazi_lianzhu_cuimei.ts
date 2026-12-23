/**
 * B3266：《五行精纪·连珠粹美格》查表机判（注记级不评分）。
 * 语源：wuxing_jingji.txt @13828【连珠粹美格】（引《广信集》）：
 *   「甲丙辛己 甲丙戊庚 甲己辛癸 甲辛庚丙 甲辛癸丙 / 乙庚壬甲 乙庚丁己 乙癸丁壬
 *    乙庚丁辛 乙戊甲癸<一癸作庚> / 丙戊癸辛 丙辛癸乙 丙戊庚壬 丙癸壬戊 丙乙丁辛 /
 *    丁己辛壬 丁癸壬己 丁己癸乙 丁乙己戊 丁壬己辛 / 戊癸丁乙 戊庚壬甲 戊庚乙癸
 *    己辛甲癸 己甲丙戊 / 己甲丁壬 己甲丁辛 己辛癸乙 庚乙丁己 庚壬甲丙 /
 *    庚丁丙壬 辛癸乙丙 辛丙庚戊 辛壬丙甲 辛癸乙丁 / 辛丙丁癸 壬甲丙戊 壬己戊甲
 *    壬丁己辛 癸戊庚壬 / 癸乙丁己 癸戊己乙<己作丙>」
 *   「以上年月日时，一句唤就者为贵，更有吉杀，定为卿相。（广信集）」
 * 表结构：9 行（甲~癸年干分组）×5 组（癸行 2 组）=42 个「年月日时」天干四元组；
 * 机判口径：四柱天干依序（年月日时）精确匹配表中任一四元组即命中。
 * 版本异文照录（不入主表、做并列读法）：乙行末组「乙戊甲癸」一本作「乙戊甲庚」；
 *   癸行末组「癸戊己乙」一本作「癸戊丙乙」——命中时 verdict 注记所据读法。
 * 重叠域声明：bazi_lu_huhuan 连珠系=B2285 禄连珠（干支互换禄对）与本格（四干连读查表）判据不同源不混装。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface LianzhuCuimeiHit {
  grid: '连珠粹美格';
  /** 命中四元组（主表读法） */
  seq: string;
  /** 命中读法：主表 | 异文 */
  reading: '主表' | '异文';
  quote: string;
}

/** 主表 42 组（行=年干分组，逐组=年月日时四干） */
export const LIANZHU_CUIMEI_TABLE: readonly string[] = [
  // 甲行
  '甲丙辛己', '甲丙戊庚', '甲己辛癸', '甲辛庚丙', '甲辛癸丙',
  // 乙行
  '乙庚壬甲', '乙庚丁己', '乙癸丁壬', '乙庚丁辛', '乙戊甲癸',
  // 丙行
  '丙戊癸辛', '丙辛癸乙', '丙戊庚壬', '丙癸壬戊', '丙乙丁辛',
  // 丁行
  '丁己辛壬', '丁癸壬己', '丁己癸乙', '丁乙己戊', '丁壬己辛',
  // 戊行
  '戊癸丁乙', '戊庚壬甲', '戊庚乙癸', '己辛甲癸', '己甲丙戊',
  // 己行
  '己甲丁壬', '己甲丁辛', '己辛癸乙', '庚乙丁己', '庚壬甲丙',
  // 庚行
  '庚丁丙壬', '辛癸乙丙', '辛丙庚戊', '辛壬丙甲', '辛癸乙丁',
  // 辛行
  '辛丙丁癸', '壬甲丙戊', '壬己戊甲', '壬丁己辛', '癸戊庚壬',
  // 癸行
  '癸乙丁己', '癸戊己乙',
] as const;

/** 版本异文并列读法（<一癸作庚>/<己作丙>） */
export const LIANZHU_CUIMEI_VARIANTS: readonly string[] = ['乙戊甲庚', '癸戊丙乙'] as const;

export const LIANZHU_CUIMEI_QUOTE =
  '以上年月日时，一句唤就者为贵，更有吉杀，定为卿相。（广信集）';

/** 连珠粹美格查表机判（四柱天干依序匹配） */
export function assessLianzhuCuimei(pillars: PillarLite[]): LianzhuCuimeiHit | null {
  if (pillars.length < 4) return null;
  const seq = pillars.slice(0, 4).map(p => p.gan).join('');
  if (LIANZHU_CUIMEI_TABLE.includes(seq)) {
    return { grid: '连珠粹美格', seq, reading: '主表', quote: LIANZHU_CUIMEI_QUOTE };
  }
  if (LIANZHU_CUIMEI_VARIANTS.includes(seq)) {
    return { grid: '连珠粹美格', seq, reading: '异文', quote: LIANZHU_CUIMEI_QUOTE };
  }
  return null;
}
