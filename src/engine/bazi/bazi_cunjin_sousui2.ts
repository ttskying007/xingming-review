/**
 * B2339：渊海子平《寸金搜髓论》后半补充 4 判（yuanhai_ziping.txt @29679+，B2291 前半 12 判未覆盖）
 * 判据口径：十神计数=年月时干+四支藏干（getTenGod，同 bazi_cunjin_sousui B2291 口径）。
 * 诚实不装（查重结论）：
 *  - 「冲破提纲多亏父母」——bazi_patterns.ts 提纲刑冲域已载（月令提纲被刑冲）；
 *  - 「财星入库主聚财」——bazi_sousui_ge1.ts（B2161）已装；
 *  - 「官杀重重不带财妻内助不和谐」「女人官旺财旺招贤夫」——性别域不装；
 *  - 「梟食癆病/血疾」——病域 bazi_bingyao / B2327 论疾病已覆盖；
 *  - 「身旺比肩坐驛马兄弟飘蓬」——驿马逐干乘变域（B1748）已覆盖驿马判据。
 */
import { ZHI_CANG_GAN, getTenGod } from './bazi_engine.ts';

export interface CunjinNote {
  verse: string;
  verdict: string;
  quote: string;
}

export interface CunjinInput {
  dayGan: string;
  pillars: Array<{ gan: string; zhi: string }>;
}

export function assessCunjinSousui2(input: CunjinInput): CunjinNote[] {
  const out: CunjinNote[] = [];
  const { dayGan, pillars } = input;
  if (!dayGan || !pillars || pillars.length < 4) return out;
  const god = (g: string) => getTenGod(dayGan, g) || '';
  const zhis = pillars.map((p) => p.zhi);
  const allGans = pillars.flatMap((p, i) => (i === 2 ? [] : [p.gan]).concat(ZHI_CANG_GAN[p.zhi] || []));

  // ① 三丘重见：辰戌丑未四支重见（去重≥2 类且计数≥3）
  const sq = ['辰', '戌', '丑', '未'];
  const sqHits = zhis.filter((z) => sq.includes(z));
  if (new Set(sqHits).size >= 2 && sqHits.length >= 3) {
    out.push({ verse: '三丘重见', quote: '三丘五行，辰戌丑未；若是重见，骨肉刑悲', verdict: `四支见${sqHits.join('、')}（三丘重见${sqHits.length}次）——骨肉刑悲、父母不足、兄弟异离` });
  }

  // ② 四马交驰：四支均为寅申巳亥
  const ma = ['寅', '申', '巳', '亥'];
  if (zhis.every((z) => ma.includes(z))) {
    out.push({ verse: '四马交驰', quote: '八字四马总交驰，身荣劳碌任东西', verdict: '四支寅申巳亥全见（四马交驰）——身荣劳碌任东西' });
  }

  // ③ 比劫伤官旺：比劫（比肩+劫财）≥3 且伤官≥2
  const cnt = (names: string[]) => allGans.filter((g) => names.includes(god(g))).length;
  const bijie = cnt(['比肩', '劫财']);
  const shang = cnt(['伤官']);
  if (bijie >= 3 && shang >= 2) {
    out.push({ verse: '比劫伤官旺', quote: '比劫伤官旺，伤妻更损儿', verdict: `比劫${bijie}次+伤官${shang}次——伤妻更损儿，养子多不肖` });
  }

  // ④ 官星时旺：时支藏官星（简化口径：藏干含正官，诚实注记未用十二长生详判）
  const shiZhiGuan = (ZHI_CANG_GAN[zhis[3]] || []).some((g) => god(g) === '正官');
  if (shiZhiGuan) {
    out.push({ verse: '官星时旺', quote: '官星若也逢生旺，更得长生旺在时', verdict: `时支${zhis[3]}藏官星——官星得时，子息聪明多俊秀（简化：藏干含官，未逐长生详判）` });
  }
  return out;
}
