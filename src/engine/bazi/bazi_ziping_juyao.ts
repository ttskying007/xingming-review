/**
 * B2341：渊海子平《子平举要歌》（yuanhai_ziping.txt @22498）6 判
 *  - luGuanCangSha 露官藏杀：官透杀不透 →「露官藏杀方为福」
 *  - luShaCangGuan 露杀藏官：杀透官不透 →「露杀藏官是祸胎」
 *  - shaGuanJuLu 杀官俱露：官杀均透 →「杀官俱露将何拟，混杂财官取财议」（附财透否）
 *  - tanHeWangGuan 贪合忘官：官透且被他干五合 →「贪合忘官荣不足」
 *  - tanHeWangSha 贪合忘杀：杀透且被他干五合 →「贪合忘杀为己福」
 *  - nianShangShangGuan 年上伤官：年干伤官 →「年上伤官最可嫌」
 * 口径：透=年月时三干（getTenGod，日主同干跳过）；五合简化判（未判贴邻/争合/日主自合化气，诚实注记）。
 * 诚实不装（查重结论）：财多身弱食神会杀（bazi_liuqin_jieyao W5 财多身弱域）；官轻见财/官旺忌刑冲（bazi_zhengguan_lun B1837 正官域）；伤官用财（bazi_shishen_lun/B1847 论伤官域）；身弱怕财多（kanming_rushi 身衰财旺域）。
 */
import { getTenGod } from './bazi_engine.ts';

export interface JuYaoNote { verse: string; verdict: string; quote: string }

export const WUHE: Record<string, string> = { 甲: '己', 己: '甲', 乙: '庚', 庚: '乙', 丙: '辛', 辛: '丙', 丁: '壬', 壬: '丁', 戊: '癸', 癸: '戊' };

export function assessZiPingJuYao(pillars: Array<{ gan: string; zhi: string }>, dayGan: string): JuYaoNote[] {
  const out: JuYaoNote[] = [];
  if (!dayGan || !pillars || pillars.length < 4) return out;
  const god = (g: string) => getTenGod(dayGan, g) || '';
  const tgs = [pillars[0]?.gan, pillars[1]?.gan, pillars[3]?.gan].filter((g) => g && g !== dayGan) as string[];
  const guan = tgs.filter((g) => god(g) === '正官');
  const sha = tgs.filter((g) => god(g) === '七杀');
  const cai = tgs.filter((g) => god(g) === '正财' || god(g) === '偏财');
  const heZou = (star: string[]) => {
    for (const g of star) {
      const peer = WUHE[g];
      if (peer && peer !== dayGan && tgs.includes(peer)) return g;
    }
    return null;
  };
  if (guan.length && !sha.length) {
    out.push({ verse: '露官藏杀', quote: '露官藏杀方为福，露杀藏官是祸胎', verdict: `正官透干（${guan.join('、')}）七杀不透——露官藏杀方为福` });
  }
  if (sha.length && !guan.length) {
    out.push({ verse: '露杀藏官', quote: '露官藏杀方为福，露杀藏官是祸胎', verdict: `七杀透干（${sha.join('、')}）正官不透——露杀藏官是祸胎` });
  }
  if (guan.length && sha.length) {
    out.push({ verse: '杀官俱露', quote: '杀官俱露将何拟，混杂财官取财议', verdict: `官（${guan.join('、')}）杀（${sha.join('、')}）俱露混杂——${cai.length ? '财星透干（' + cai.join('、') + '），取财议之' : '财星不透，混杂无情'}` });
  }
  const gHe = heZou(guan);
  if (guan.length && gHe) {
    out.push({ verse: '贪合忘官', quote: '贪合忘官荣不足，贪合忘杀为己福', verdict: `正官${gHe}被${WUHE[gHe]}合（简化：未判贴邻/争合/日主自合化气）——贪合忘官荣不足` });
  }
  const sHe = heZou(sha);
  if (sha.length && sHe) {
    out.push({ verse: '贪合忘杀', quote: '贪合忘官荣不足，贪合忘杀为己福', verdict: `七杀${sHe}被${WUHE[sHe]}合（简化：未判贴邻/争合）——贪合忘杀为己福` });
  }
  if (pillars[0]?.gan && god(pillars[0].gan) === '伤官') {
    out.push({ verse: '年上伤官', quote: '年上伤官最可嫌', verdict: '年干伤官——年上伤官最可嫌，重怕伤官不可蠲' });
  }
  return out;
}
