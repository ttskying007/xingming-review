/**
 * B3131 三命通会·骨髓歌（通会版@460438）对拍批一 4 判
 * 语证（简体混排照录）：
 *  ①「官星怕行七煞运偏官尤畏正官临」——静态面：正官与七煞并透（官煞混杂链， mingtong_geju5 混杂有制为吉面，本判=混杂无制凶面注记）
 *  ②「煞运重逢人亦夭孰知偏正是为灾」——岁运域不装；改装静态面「偏正财同透必争竞」：①兄弟同分是祸媒②运到正财必争竞——正财+偏财并透
 *  ③「官运财乡是福胎只怕日干元自弱财多生鬼赶身衰」——财多身弱：正偏财计≥3+日干坐下无印比帮扶（长生域简化=印比全无透）
 *  ④「大怕财官临死绝伤官命运再逢官」——静态面：正官坐死绝（getTwelveChangsheng 单源，youwei_fu 同款坐基判定）
 * 查重：悬梁落水/印不逢财=gusui_ge1 已装；日贵日德逢冲=jingshen_2 已装；飞天拱禄=juan6_zage/B1682 已装；
 *   官煞混杂有制=mingtong_geju5 已装（本判①只记无制凶面）；去煞留官=liushi_rishiduan 条文域已装；
 *   岁运逐宫干支祸福段（子运岁逢辰…八宫包四季）=岁运域+逐支枚举域诚实不装。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';
import { shiShen } from './bazi_jingfang_1.ts';
import { getTwelveChangsheng } from './bazi_engine.ts';

export interface GusuiTgHit { rank: string; verdict: string; quote: string; }
export interface GusuiTgReport { hits: GusuiTgHit[]; summary: string | null; }

export function assessGusuiTonghui(pillars: PillarLite[], dayGan: string): GusuiTgReport {
  const empty: GusuiTgReport = { hits: [], summary: null };
  if (pillars.length < 4 || !dayGan) return empty;
  const hits: GusuiTgHit[] = [];
  const push = (rank: string, verdict: string, quote: string) => hits.push({ rank, verdict, quote });
  const tuGans = [pillars[0].gan, pillars[1].gan, pillars[3].gan]; // 非日干三柱
  const god = (g: string) => shiShen(dayGan, g);
  const godsTu = tuGans.map(god);
  const cnt = (s: string) => godsTu.filter((x) => x === s).length;

  // ① 官煞混杂无制：正官+七煞并透，且无印透通关、无比劫合煞（简化：印比全无透=无制）
  const guan = cnt('正官'), sha = cnt('七煞');
  const yinBi = godsTu.filter((s) => ['正印', '偏印', '比肩', '劫财'].includes(s)).length;
  if (guan >= 1 && sha >= 1 && yinBi === 0) {
    push('官煞混杂无制', `正官${guan}七煞${sha}并透且印比全无透——官星怕行七煞运，偏官尤畏正官临（混杂无制凶面；有制吉面 mingtong_geju5 已装；岁运面「怕行/尤畏」不评）`, '官星怕行七煞运偏官尤畏正官临');
  }
  // ② 偏正财同透必争竞
  const zc = cnt('正财'), pc = cnt('偏财');
  if (zc >= 1 && pc >= 1) {
    push('偏正财争竞', `正财${zc}偏财${pc}并透——兄弟同分是祸媒，运到正财必争竞（岁运触发面不评，静态面记同透）`, '兄弟同分是祸媒运到正财必争竞');
  }
  // ③ 财多身弱：正偏财合计≥3（频次口径 youwei_fu 同款）+印比全无透
  const caiTotal = zc + pc;
  if (caiTotal >= 3 && yinBi === 0) {
    push('财多身弱', `正偏财计${caiTotal}且印比全无透——官运财乡是福胎，只怕日干元自弱，财多生鬼赶身衰（长生域简化=帮扶面）`, '财多生鬼赶身衰');
  }
  // ④ 正官坐死绝：任一透官干坐下支为死/绝（getTwelveChangsheng 单源）
  const guanTou = tuGans.map((g, i) => ({ g, z: [pillars[0].zhi, pillars[1].zhi, pillars[3].zhi][i] })).filter((x) => god(x.g) === '正官');
  for (const { g, z } of guanTou) {
    const st = getTwelveChangsheng(g, z);
    if (st === '死' || st === '绝') {
      push('官临死绝', `正官${g}坐${z}（${st}地）——大怕财官临死绝（伤官岁运再逢官面不评）`, '大怕财官临死绝伤官命运再逢官');
      break;
    }
  }

  const summary = hits.length > 0 ? '骨髓歌对拍批一命中 ' + hits.length + ' 条（B3131 简化口径）' : null;
  return { hits, summary };
}
