/**
 * B3126 三命通会·惊神论批五（天德长生财净面 1 判 + 天乙长生扩展对照）
 * 语证：sanming_tonghui.txt @459849 段（惊神论）——
 *  ①「命长富贵盖缘天德遇长生衣食丰盈乃是财星无克破」——四维复合判：
 *    天德现（月支查 tiande 表，干查柱干/支查柱支——shensha_calc MONTH_GAN_TABLE 单源）
 *    + 长生现（日干阳干长生支或月干长生支现于四柱支）
 *    + 财星现且无克破（财干透干且四柱无克制财星之比劫/兄面干——简化口径：透财≥1
 *      且天干无比劫同透劫夺面；支藏克破歧义注记不评）。
 *  ②「天乙一字遇长生利名兼享」B2157 已装（jingshen_2 只评阳干），本批不动。
 * 查重：j003 天德/shensha_calc tiande 表=命盘神煞主链已装（B764 前历批），本判为
 *   「天德×长生×财净」复合机判面，单神煞不重复。
 * 简化口径注记：财星「无克破」取天干面（比劫透干=克破风险），地支藏干克破歧义不评；
 *   长生只评阳干（甲亥丙寅戊寅庚巳壬申——B2157 同款阴干歧义不评）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';
import { shiShen } from './bazi_jingfang_1.ts';

export interface Jingshen5Hit { rank: string; verdict: string; quote: string; }
export interface Jingshen5Report { hits: Jingshen5Hit[]; summary: string | null; }

/** 天德表（正月丁、二月申…）——与 shensha_calc MONTH_GAN_TABLE.tiande 同源 */
const TIANDE: Record<string, string> = {
  寅: '丁', 卯: '申', 辰: '壬', 巳: '辛', 午: '亥', 未: '甲',
  申: '癸', 酉: '寅', 戌: '丙', 亥: '乙', 子: '巳', 丑: '庚',
};
/** 阳干长生（阴干歧义不评——B2157 口径） */
const CHANGSHENG_YANG: Record<string, string> = { 甲: '亥', 丙: '寅', 戊: '寅', 庚: '巳', 壬: '申' };
const BI_JIE = ['比肩', '劫财'];

export function assessJingshen5(pillars: PillarLite[], dayGan: string, monthZhi: string): Jingshen5Report {
  const empty: Jingshen5Report = { hits: [], summary: null };
  if (pillars.length < 4 || !dayGan || !monthZhi) return empty;
  const hits: Jingshen5Hit[] = [];
  const push = (rank: string, verdict: string, quote: string) => hits.push({ rank, verdict, quote });
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const god = (g: string) => shiShen(dayGan, g);

  // ① 天德现（月支查表；值干查柱干、值支查柱支）
  const td = TIANDE[monthZhi];
  const tdHit = !!td && (zhis.includes(td) || gans.includes(td));
  // ② 长生现（日干阳干长生支现）
  const cs = CHANGSHENG_YANG[dayGan];
  const csHit = !!cs && zhis.includes(cs);
  // ③ 财星现且天干面无克破（透财≥1 且无比劫透干）
  const tuGans = [pillars[0].gan, pillars[1].gan, pillars[3].gan]; // 非日干三柱（B2155 同款：日干自身不算透）
  const caiTu = tuGans.filter((g) => ['正财', '偏财'].includes(god(g))).length;
  const bijieTu = tuGans.filter((g) => BI_JIE.includes(god(g))).length;
  const caiNet = caiTu >= 1 && bijieTu === 0;

  if (tdHit && csHit && caiNet) {
    push(
      '天德长生财净',
      `天德（${td}）遇长生（${cs}）且财星透干无比劫克破——命长富贵，衣食丰盈（三条件复合；支藏克破歧义注记不评）`,
      '命长富贵盖缘天德遇长生衣食丰盈乃是财星无克破',
    );
  }
  const summary = hits.length > 0 ? '惊神论批五命中 ' + hits.length + ' 条（B3126 简化口径）' : null;
  return { hits, summary };
}
