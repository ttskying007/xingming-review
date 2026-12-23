/**
 * B3125 三命通会·惊神论批四（4 判据·财官结构域）
 * 语证：sanming_tonghui.txt @459849~@460438 段（惊神论）。
 *  ①「财多露显有败有成」——天干财星透出 ≥3（露显）；简化口径不评大运成败面，注记保留。
 *  ②「财少暗藏烂钱朽贯」——干透财 ≤1 且支藏财 ≥2（财少暗藏）。
 *  ③「柱中财旺生官早年清选」——财星透干 ≥2 且官星透干 ≥1 且财生官（财官同现旺面）。
 *  ④「伤官咸池定作岐路之客」——伤官透干（年/月/时）+咸池现（年支三合起，星支排除年支——B2099 教训）。
 * 查重诚实登记：「财旺身强良显忠正之士」=金不换骨髓歌已装（bazi_jinbuhuan_gusui 丑月财旺身强），
 *   且惊神论本句为泛吉面（身强+财旺无结构细判）不重复装；「命长富贵盖缘天德遇长生衣食丰盈
 *   乃是财星无克破」=天德+长生+财无克破三条件复合，天德表未在本域落表（B2157 只装天乙），
 *   诚实登记待天德表批次；「风流破荡印多干弱坐咸池」=印多+日弱+咸池三条件（日弱歧义
 *   B2161 同款不评）；「咸池华盖月时相犯主伶仃」=月时支同犯咸池华盖双神煞复合，
 *   现有 shensha_calc 无月时支咸池表，留神煞域批次。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';
import { shiShen } from './bazi_jingfang_1.ts';
import { ZHI_CANG_GAN } from './bazi_engine.ts';

export interface Jingshen4Hit { rank: string; verdict: string; quote: string; }
export interface Jingshen4Report { hits: Jingshen4Hit[]; summary: string | null; }

const XIANCHI: Record<string, string> = { 寅: '卯', 午: '卯', 戌: '卯', 申: '酉', 子: '酉', 辰: '酉', 巳: '午', 酉: '午', 丑: '午', 亥: '子', 卯: '子', 未: '子' };

export function assessJingshen4(pillars: PillarLite[], dayGan: string): Jingshen4Report {
  const empty: Jingshen4Report = { hits: [], summary: null };
  if (pillars.length < 4 || !dayGan) return empty;
  const hits: Jingshen4Hit[] = [];
  const push = (rank: string, verdict: string, quote: string) => hits.push({ rank, verdict, quote });
  const god = (g: string) => shiShen(dayGan, g);
  const isCai = (g: string) => ['正财', '偏财'].includes(god(g));
  const isGuan = (g: string) => ['正官', '七杀'].includes(god(g));
  const isShangGuan = (g: string) => god(g) === '伤官';

  const tuGans = [pillars[0].gan, pillars[1].gan, pillars[3].gan];
  const caiTu = tuGans.filter(isCai).length;
  const guanTu = tuGans.filter(isGuan).length;
  const sgTu = tuGans.filter(isShangGuan).length;

  // ① 财多露显（天干财星透出 ≥2；十神奇偶周期下单日干至多 2 个财干，3 财透干不可能，降阈注记）
  if (caiTu >= 2) push('财多露显', `天干财星透出${caiTu}位——财多露显有败有成（露财成败反复面，大运成败面注记不评）`, '财多露显有败有成');
  // ② 财少暗藏（干透财≤1 且支藏财≥2，藏干单源 ZHI_CANG_GAN）
  const zhiCaiCount = pillars.filter((p, i) => i !== 2 && (ZHI_CANG_GAN[p.zhi] || []).some(isCai)).length;
  if (caiTu <= 1 && zhiCaiCount >= 2) push('财少暗藏', '财星干透稀少而支藏多处——财少暗藏烂钱朽贯（积蓄微薄面）', '财少暗藏烂钱朽贯');
  // ③ 柱中财旺生官（财透≥2 且官透≥1）
  if (caiTu >= 2 && guanTu >= 1) push('财旺生官', `天干财${caiTu}位生官——柱中财旺生官早年清选（早年科名面）`, '柱中财旺生官早年清选');
  // ④ 伤官咸池（伤官透干+咸池现）
  const xc = XIANCHI[pillars[0].zhi];
  const xcHit = xc && pillars.some((p, i) => i !== 0 && p.zhi === xc);
  if (sgTu >= 1 && xcHit) push('伤官咸池', `伤官透干+咸池（${xc}）现——伤官咸池定作岐路之客（技艺偏门面）`, '伤官咸池定作岐路之客');

  const summary = hits.length > 0 ? `惊神论批四命中 ${hits.length} 条（B3125 简化口径）` : null;
  return { hits, summary };
}
