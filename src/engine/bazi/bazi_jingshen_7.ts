/**
 * B3128 三命通会·惊神论批七（收尾清点 4 判·五行/驿马计数泛判）
 * 语证：sanming_tonghui.txt @459849 段（惊神论）——
 *  ①「水多則氾濫之軰作事無成」（軰=辈）
 *  ②「土多乃愚濁之徒化生須福」——《造微论》BWJF_032 同义（土重无木疏通遂归愚浊）
 *    →透木=化生须福缓和面注记
 *  ③「馬多則終年奔走」（禄多句 jingshen_1 已装，本批补马多半句）
 *  ④「愚痴無知皆因洩氣傷身」（泄气=食伤多且无印比帮扶）
 * 计数简化口径（诚实登记）：五行计数=天干+支本气（辰戌丑未全归土、亥子归水、
 *   寅卯归木、巳午归火、申酉归金，不展支藏杂气——杂气歧义注记）；
 *   合计 ≥4 记「多」；驿马以年支/日支两起位计（SANHE_TABLE.yima 同源），现 ≥2 记马多；
 *   泄气伤身=食伤透干≥2 且印比全无透（身弱歧义不评，只记泄气面）。
 * 诚实登记：「吊客防门岁运并临方孝服」=岁运流年域，本命静态面不装。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';
import { shiShen } from './bazi_jingfang_1.ts';

export interface Jingshen7Hit { rank: string; verdict: string; quote: string; }
export interface Jingshen7Report { hits: Jingshen7Hit[]; summary: string | null; }

/** 干五行（与 bazi_jingfang_1 GAN_WX 同口径） */
const GAN_WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
/** 支本气五行（简化口径：不展杂气） */
const ZHI_WX: Record<string, string> = { 寅: '木', 卯: '木', 辰: '土', 巳: '火', 午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水', 子: '水', 丑: '土' };
/** 驿马表（与 shensha_calc SANHE_TABLE.yima 同源） */
const YIMA: Record<string, string> = { 申: '寅', 寅: '申', 巳: '亥', 亥: '巳' };
/** 组首归位（辰戌丑未回三合首） */
const GROUP_OF: Record<string, string> = { 子: '申', 午: '寅', 酉: '巳', 卯: '亥', 辰: '申', 戌: '寅', 丑: '巳', 未: '亥' };

export function assessJingshen7(pillars: PillarLite[], dayGan: string): Jingshen7Report {
  const empty: Jingshen7Report = { hits: [], summary: null };
  if (pillars.length < 4 || !dayGan) return empty;
  const hits: Jingshen7Hit[] = [];
  const push = (rank: string, verdict: string, quote: string) => hits.push({ rank, verdict, quote });
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const god = (g: string) => shiShen(dayGan, g);
  const tuGans = [pillars[0].gan, pillars[1].gan, pillars[3].gan]; // 非日干三柱

  // ① 水多泛滥（干+支本气合计 ≥4）
  const water = gans.filter((g) => GAN_WX[g] === '水').length + zhis.filter((z) => ZHI_WX[z] === '水').length;
  if (water >= 4) push('水多泛滥', `水五行计${water}（干支本气简化口径）——水多则泛滥之辈，作事无成（杂气歧义注记）`, '水多则泛滥之軰作事无成');
  // ② 土多愚浊（≥4；透木=化生须福缓和面）
  const earth = gans.filter((g) => GAN_WX[g] === '土').length + zhis.filter((z) => ZHI_WX[z] === '土').length;
  const woodTu = tuGans.filter((g) => GAN_WX[g] === '木').length;
  if (earth >= 4) {
    push('土多愚浊', woodTu >= 1
      ? `土五行计${earth}且透木——土多乃愚浊之徒，化生须福（木疏土缓和面，《造微论》土重无木疏通遂归愚浊同义参证）`
      : `土五行计${earth}且无木疏——土多乃愚浊之徒（《造微论》土重无木疏通遂归愚浊同义参证）`, '土多乃愚浊之徒化生须福');
  }
  // ③ 马多奔走（年支/日支两起位，四支现驿马 ≥2）
  const yimaSet = new Set<string>();
  for (const q of new Set([pillars[0].zhi, pillars[2].zhi])) {
    const g0 = GROUP_OF[q] || q; // 寅申巳亥本身即组首
    if (g0 && YIMA[g0]) yimaSet.add(YIMA[g0]);
  }
  const maCnt = zhis.filter((z) => yimaSet.has(z)).length;
  if (maCnt >= 2) push('马多奔走', `驿马现${maCnt}位（年支/日支双起位）——马多则终年奔走（禄多半句 jingshen_1 已装）`, '马多则终年奔走');
  // ④ 泄气伤身（食伤透≥2 且印比全无透——非日干三柱）
  const sgTu = tuGans.filter((g) => ['食神', '伤官'].includes(god(g))).length;
  const yinBiTu = tuGans.filter((g) => ['正印', '偏印', '比肩', '劫财'].includes(god(g))).length;
  if (sgTu >= 2 && yinBiTu === 0) push('泄气伤身', `食伤透${sgTu}位且印比全无——愚痴无知皆因泄气伤身（身弱歧义不评，只记泄气面）`, '愚痴无知皆因泄气伤身');

  const summary = hits.length > 0 ? '惊神论批七命中 ' + hits.length + ' 条（B3128 简化口径）' : null;
  return { hits, summary };
}
