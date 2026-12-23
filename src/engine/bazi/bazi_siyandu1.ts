/**
 * B2163 三命通会·四言独歩批一（4 判据·结构域）
 * 语证：@462100~ 起段——①「天元一气　地物相同　人命得此　位列三公」（四柱天干全同；简化口径只取干全同）
 * ②「先财后印　反成其福　先印后财　反成其辱」（财干首现位置<印干首现位置→先财后印；反之先印后财；排除日干）
 * ③「时上偏财　怕逢兄弟」（时干=偏财+年月干比肩/劫财透）
 * ④「伤官用财　无官有子　伤官无财　子宫有死」（伤官透+财透+正官不透→伤官用财；伤官透+财不透→伤官无财）。
 * 排重注记：伤官见官已 B1847 实装不重复；女命域/拱格/禄居时（B1863 已及）/列举计数域（壬骑龙背/卯多须夭/金神系列）不实装。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';
import { shiShen } from './bazi_jingfang_1.ts';

export interface Siyandu1Hit { rank: string; verdict: string; quote: string; }
export interface Siyandu1Report { hits: Siyandu1Hit[]; summary: string | null; }

export function assessSiyandu1(pillars: PillarLite[], dayGan: string): Siyandu1Report {
  const empty: Siyandu1Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const hits: Siyandu1Hit[] = [];
  const push = (rank: string, verdict: string, quote: string) => hits.push({ rank, verdict, quote });
  // ① 天元一气：四柱天干全同
  if (pillars.every((p) => p.gan === pillars[0].gan)) {
    push('天元一气', '天元一气，地物相同，人命得此，位列三公（四柱天干全同）', '天元一气　地物相同　人命得此　位列三公');
  }
  // ② 先财后印 / 先印后财（柱序比较首现位置，排除日干）
  const idx = pillars.map((p, i) => ({ i, ss: shiShen(dayGan, p.gan) })).filter((x) => x.i !== 2);
  const cai = idx.filter((x) => x.ss.includes('财')).map((x) => x.i);
  const yin = idx.filter((x) => x.ss.includes('印')).map((x) => x.i);
  if (cai.length > 0 && yin.length > 0) {
    if (Math.min(...cai) < Math.min(...yin)) push('先财后印', '先财后印，反成其福（财透在印前）', '先财后印　反成其福　先印后财　反成其辱');
    else push('先印后财', '先印后财，反成其辱（印透在财前）', '先财后印　反成其福　先印后财　反成其辱');
  }
  // ③ 时上偏财怕兄弟
  const ssY = [0, 1].map((i) => shiShen(dayGan, pillars[i].gan));
  if (shiShen(dayGan, pillars[3].gan) === '偏财' && (ssY.includes('比肩') || ssY.includes('劫财'))) {
    push('时上偏财怕兄弟', '时上偏财，怕逢兄弟（时干偏财而年月比劫透）', '时上偏财　怕逢兄弟');
  }
  // ④ 伤官用财 / 伤官无财
  const all = [0, 1, 3].map((i) => shiShen(dayGan, pillars[i].gan));
  const hasSG = all.includes('伤官');
  const hasCai = all.some((s) => s.includes('财'));
  const hasGuan = all.includes('正官');
  if (hasSG && hasCai && !hasGuan) push('伤官用财', '伤官用财，无官有子（伤官财透而官不透）', '伤官用财　无官有子　伤官无财　子宫有死');
  else if (hasSG && !hasCai) push('伤官无财', '伤官无财，子宫有死（伤官透而财不透）', '伤官用财　无官有子　伤官无财　子宫有死');
  const summary = hits.length > 0 ? '四言独歩批一命中 ' + hits.length + ' 条（B2163 简化口径）' : null;
  return { hits, summary };
}
