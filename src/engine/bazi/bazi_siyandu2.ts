/**
 * B2165 三命通会·四言独歩批二（5 判据·结构域）
 * 语证：@462550~ 段——①「印绶比肩　喜行财乡」（印透+比劫透，喜行财乡作注记，岁运域不实装）
 * ②「印绶无比　忌见财伤」（印透+财透+年月时无比劫透）
 * ③「伤官七煞　反助为权」（伤官+七煞同透年月时）
 * ④「八月官星　大忌卯丁　卯丁尅破　有情无情」（月支酉+正官透+卯透支或丁透干）
 * ⑤「日徳金神　月逢土旺」（日柱∈五日德{甲寅,丙辰,戊辰,庚辰,壬戌}+时柱∈金神{乙丑,己巳,癸酉}，简化不评月令土旺）。
 * 排重注记：伤官见官 B1847 已实装；跨批共振（B2163 先印后财/伤官无财）为独立语证可并存。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';
import { shiShen } from './bazi_jingfang_1.ts';

export interface Siyandu2Hit { rank: string; verdict: string; quote: string; }
export interface Siyandu2Report { hits: Siyandu2Hit[]; summary: string | null; }

const RI_DE = ['甲寅', '丙辰', '戊辰', '庚辰', '壬戌'];
const JIN_SHEN = ['乙丑', '己巳', '癸酉'];

export function assessSiyandu2(pillars: PillarLite[], dayGan: string): Siyandu2Report {
  const empty: Siyandu2Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const hits: Siyandu2Hit[] = [];
  const push = (rank: string, verdict: string, quote: string) => hits.push({ rank, verdict, quote });
  const idx = [0, 1, 3].map((i) => ({ i, ss: shiShen(dayGan, pillars[i].gan) }));
  const has = (k: string) => idx.some((x) => x.ss === k);
  const hasK = (k: string) => idx.some((x) => x.ss.includes(k));
  const hasBiJie = idx.some((x) => x.ss === '比肩' || x.ss === '劫财');
  const hasCai = hasK('财');
  const hasYin = hasK('印');
  // ①② 印绶比肩 / 印绶无比忌财
  if (hasYin && hasBiJie) {
    push('印绶比肩', '印绶比肩，喜行财乡（印透比劫透，行财运为喜，岁运域不实装）', '印绶比肩　喜行财乡　印绶无比　忌见财伤');
  } else if (hasYin && hasCai && !hasBiJie) {
    push('印绶无比忌财', '印绶无比，忌见财伤（印透财透而无比劫透）', '印绶比肩　喜行财乡　印绶无比　忌见财伤');
  }
  // ③ 伤官七煞反助为权
  if (has('伤官') && has('七煞')) {
    push('伤官七煞', '伤官七煞，反助为权（伤官与七煞同透）', '伤官七煞　反助为权');
  }
  // ④ 八月官星大忌卯丁
  const zhis = pillars.map((p) => p.zhi);
  const hasDing = pillars.some((p, i) => i !== 2 && p.gan === '丁');
  if (pillars[1].zhi === '酉' && has('正官') && (zhis.includes('卯') || hasDing)) {
    push('八月官星忌卯丁', '八月官星，大忌卯丁（酉月正官透而卯丁尅破）', '八月官星　大忌卯丁　卯丁尅破　有情无情');
  }
  // ⑤ 日德金神
  const dayGZ = pillars[2].gan + pillars[2].zhi;
  const hourGZ = pillars[3].gan + pillars[3].zhi;
  if (RI_DE.includes(dayGZ) && JIN_SHEN.includes(hourGZ)) {
    push('日德金神', '日徳金神，月逢土旺（日坐五日德而时带金神，月令土旺不评）', '日徳金神　月逢土旺');
  }
  const summary = hits.length > 0 ? '四言独歩批二命中 ' + hits.length + ' 条（B2165 简化口径）' : null;
  return { hits, summary };
}
