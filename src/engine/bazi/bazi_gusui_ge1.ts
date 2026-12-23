/**
 * B2159 三命通会·明津先生骨髓歌批一（4 判据·十神结构域）
 * 语证：@460438 起段——①「自专偏正皆为福兄弟同分是祸媒」（正偏财同透）
 * ②「若是逢财来害印悬梁落水恶中亡」（财印同透）③「印不逢财人不死」（印透财无）
 * ④「官不受伤财不刼夀山髙耸岂能頺」（正官+财透+比劫七煞不透；刼=劫 頺=颓）。
 * 简化口径：害印=财透+印透（财克印）；官不受伤=正官透且七煞不透；岁运域/死绝域/拱格/藏干域不实装。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';
import { shiShen } from './bazi_jingfang_1.ts';

export interface GusuiGe1Hit { rank: string; verdict: string; quote: string; }
export interface GusuiGe1Report { hits: GusuiGe1Hit[]; summary: string | null; }

export function assessGusuiGe1(pillars: PillarLite[], dayGan: string): GusuiGe1Report {
  const empty: GusuiGe1Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const gans = pillars.map((p) => p.gan);
  const other = gans.filter((g, i) => i !== 2);
  const ss = other.map((g) => shiShen(dayGan, g));
  const cnt = (name: string) => ss.filter((s) => s === name).length;
  const hits: GusuiGe1Hit[] = [];
  const push = (rank: string, verdict: string, quote: string) => hits.push({ rank, verdict, quote });
  // ① 偏正财混：正财+偏财同透（兄弟同分是祸媒）
  if (cnt('正财') >= 1 && cnt('偏财') >= 1) push('偏正财混', '自专偏正皆为福，兄弟同分是祸媒（正财偏财同透）', '自专偏正皆为福兄弟同分是祸媒');
  // ② 财来害印：财透+印透
  const hasCai = cnt('正财') + cnt('偏财') >= 1;
  const hasYin = cnt('正印') + cnt('偏印') >= 1;
  if (hasCai && hasYin) push('财来害印', '若是逢财来害印，悬梁落水恶中亡（财印同透，财克印）', '若是逢财来害印悬梁落水恶中亡');
  // ③ 印不逢财：印透+财全无
  if (hasYin && !hasCai) push('印不逢财', '印不逢财人不死（印透而四柱无财）', '印不逢财人不死');
  // ④ 官财保全：正官透+财透+比劫/七煞不透
  if (cnt('正官') >= 1 && hasCai && cnt('比肩') === 0 && cnt('劫财') === 0 && cnt('七煞') === 0) push('官财保全', '官不受伤财不刼，夀山髙耸岂能頺（正官财透而比劫七煞不透）', '官不受伤财不刼夀山髙耸岂能頺');
  const summary = hits.length > 0 ? '骨髓歌批一命中 ' + hits.length + ' 条（B2159 简化口径）' : null;
  return { hits, summary };
}
