/**
 * B2155 三命通会·惊神论批一（8 判据·阴阳干/十神结构域）
 * 语证：@459689~@460438 段——①「男少女多只为隂神太重」②「男多女少定是纯阳有托」
 * ③「官遇亡刼兼七煞当为武将」（刼=劫；亡神神煞域不实装）④「衣食丰盈乃是财星无尅破」
 * ⑤「戊午戊午贵因化刃生身」⑥「日逢刃煞妻必产亡」⑦「禄多则活计难停」
 * ⑧「悭吝者正官正财」。
 * 简化口径：①②只数四柱天干阴阳；④财星尅破简化=比肩劫财透（比劫克财）；
 * ⑥刃=阳干四正羊刃表（阴干刃歧义不评）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';
import { shiShen } from './bazi_jingfang_1.ts';

export interface Jingshen1Hit { rank: string; verdict: string; quote: string; }
export interface Jingshen1Report { hits: Jingshen1Hit[]; summary: string | null; }

const GAN_SEQ: Record<string, number> = { 甲: 0, 乙: 1, 丙: 2, 丁: 3, 戊: 4, 己: 5, 庚: 6, 辛: 7, 壬: 8, 癸: 9 };
const LU: Record<string, string> = { 甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳', 己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子' };
const REN: Record<string, string> = { 甲: '卯', 丙: '午', 戊: '午', 庚: '酉', 壬: '子' };

export function assessJingshen1(pillars: PillarLite[], dayGan: string): Jingshen1Report {
  const empty: Jingshen1Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const other = gans.filter((g, i) => i !== 2);
  const ss = other.map((g) => shiShen(dayGan, g));
  const cnt = (name: string) => ss.filter((s) => s === name).length;
  const cntIn = (names: string[]) => ss.filter((s) => names.includes(s)).length;
  const hits: Jingshen1Hit[] = [];
  const push = (rank: string, verdict: string, quote: string) => hits.push({ rank, verdict, quote });
  // ① 隂神太重：四干阴干≥3
  const yinCnt = gans.filter((g) => GAN_SEQ[g] % 2 === 1).length;
  if (yinCnt >= 3) push('隂神太重', '男少女多，只为隂神太重（四柱天干阴干' + yinCnt + '位）', '男少女多只为隂神太重');
  // ② 纯阳有托：四干全阳
  const yangCnt = gans.filter((g) => GAN_SEQ[g] % 2 === 0).length;
  if (yangCnt === 4) push('纯阳有托', '男多女少，定是纯阳有托（四柱天干全阳）', '男多女少定是纯阳有托');
  // ③ 武将：劫财透+七煞透（亡神不评）
  if (cnt('劫财') >= 1 && cnt('七煞') >= 1) push('武将', '官遇亡刼兼七煞，当为武将（劫财七煞同透；亡神神煞域不评）', '官遇亡刼兼七煞当为武将');
  // ④ 衣食丰盈：财透+比劫不透（财星无尅破）
  if (cntIn(['正财', '偏财']) >= 1 && cnt('比肩') === 0 && cnt('劫财') === 0) push('衣食丰盈', '衣食丰盈，乃是财星无尅破（财透而比劫不透）', '衣食丰盈乃是财星无尅破');
  // ⑤ 戊午戊午：日柱时柱皆戊午
  if (gans[2] === '戊' && zhis[2] === '午' && gans[3] === '戊' && zhis[3] === '午') push('戊午戊午', '戊午戊午，贵因化刃生身', '戊午戊午贵因化刃生身');
  // ⑥ 日逢刃煞：日支=阳刃支+七煞透
  if (REN[dayGan] && zhis[2] === REN[dayGan] && cnt('七煞') >= 1) push('日逢刃煞', '日逢刃煞，妻必产亡（日坐阳刃+七煞透）', '日逢刃煞妻必产亡');
  // ⑦ 禄多：四支中禄支≥2
  const lu = LU[dayGan];
  const luCnt = zhis.filter((z) => z === lu).length;
  if (luCnt >= 2) push('禄多', '禄多则活计难停（四支禄支' + luCnt + '见）', '禄多则活计难停');
  // ⑧ 悭吝：正财透+正官透
  if (cnt('正财') >= 1 && cnt('正官') >= 1) push('悭吝', '悭吝者，正官正财（正官正财同透）', '悭吝者正官正财');
  const summary = hits.length > 0 ? '惊神论批一命中 ' + hits.length + ' 条（B2155 简化口径）' : null;
  return { hits, summary };
}
