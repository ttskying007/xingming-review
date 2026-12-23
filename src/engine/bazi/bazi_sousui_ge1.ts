/**
 * B2161 三命通会·搜髓歌批一（4 判据·结构域）
 * 语证：@461380~462600 段——①「日时对冲妻子屯」（日支时支六冲）
 * ②「男子枭食重重见身弱多应痨病随」（偏印+食神同透；枭=偏印）
 * ③「若是财星坐驿马妻贤无处不悠悠」（驿马支上干为财，驿马以年支三合起）
 * ④「财星入库主聚财谨守资财不做人」（财干坐墓库支 辰戌丑未；简化口径任一库）。
 * 简化口径注记：②不含日干自身；③④为柱面干支直查；岁运域/女命域/身强歧义/日柱列举域不实装。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';
import { shiShen } from './bazi_jingfang_1.ts';

const YIMA: Record<string, string> = { 寅: '申', 午: '申', 戌: '申', 申: '寅', 子: '寅', 辰: '寅', 巳: '亥', 酉: '亥', 丑: '亥', 亥: '巳', 卯: '巳', 未: '巳' };
const MU = new Set(['辰', '戌', '丑', '未']);
const DUICHONG = new Set(['子午', '午子', '丑未', '未丑', '寅申', '申寅', '卯酉', '酉卯', '辰戌', '戌辰', '巳亥', '亥巳']);

export interface SousuiGe1Hit { rank: string; verdict: string; quote: string; }
export interface SousuiGe1Report { hits: SousuiGe1Hit[]; summary: string | null; }

export function assessSousuiGe1(pillars: PillarLite[], dayGan: string): SousuiGe1Report {
  const empty: SousuiGe1Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const hits: SousuiGe1Hit[] = [];
  const push = (rank: string, verdict: string, quote: string) => hits.push({ rank, verdict, quote });
  // ① 日时对冲
  if (DUICHONG.has(pillars[2].zhi + pillars[3].zhi)) push('日时对冲', '日时对冲妻子屯（日支时支六冲）', '日时对冲妻子屯');
  // ② 枭食重见：偏印+食神同透（非日干）
  const ss = [0, 1, 3].map((i) => shiShen(dayGan, pillars[i].gan));
  if (ss.includes('偏印') && ss.includes('食神')) push('枭食重见', '男子枭食重重见，身弱多应痨病随（偏印食神同透）', '男子枭食重重见身弱多应痨病随');
  // ③ 财坐驿马：驿马支上干为财
  const yima = YIMA[pillars[0].zhi];
  if (yima && pillars.some((p, i) => p.zhi === yima && i !== 2 && shiShen(dayGan, p.gan).includes('财'))) {
    push('财坐驿马', '若是财星坐驿马，妻贤无处不悠悠（财干坐驿马支）', '若是财星坐驿马妻贤无处不悠悠');
  }
  // ④ 财星入库：财干坐墓库支
  if (pillars.some((p, i) => i !== 2 && MU.has(p.zhi) && shiShen(dayGan, p.gan).includes('财'))) {
    push('财星入库', '财星入库主聚财，谨守资财不做人（财干坐辰戌丑未库支）', '财星入库主聚财谨守资财不做人');
  }
  const summary = hits.length > 0 ? '搜髓歌批一命中 ' + hits.length + ' 条（B2161 简化口径）' : null;
  return { hits, summary };
}
