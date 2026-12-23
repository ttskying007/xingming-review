/**
 * B3130 三命通会·搜髓歌（通会版@461241）对拍批二 4 判（女命域+干支日柱列举域）
 * 语证（简体混排照录）：
 *  ①「女人枭食非为吉产难惊人病亦危」——女命枭食（偏印+食神同透，男命句 B2161 已装）
 *  ②「女命官旺兼财旺招得贤夫更好儿」——官透+财透（女命吉面）
 *  ③「女命若也伤官旺坐下伤官会骂夫朝暮喃喃口不绝」——伤官透（女命凶面）
 *  ④「乙巳庚午与辛未日干带之最为美」——日柱列举（乙巳/庚午/辛未三日干支直查）
 * 查重：枭食重见男命句=bazi_sousui_ge1（B2161）已装——本批①为女命域同源异判；
 *   干支列举段 cunjin_sousui3 已装甲子丙寅/丁亥戊子/己巳壬辰等——本批只装乙巳庚午辛未。
 * 简化口径：①②③以 female=true 入参启效（同引擎可复用于任意性别盘面注记层）；
 *   ④纯日柱干支直查不分性别；「日干带之最为美」不细分月令扶抑歧义。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';
import { shiShen } from './bazi_jingfang_1.ts';

export interface SousuiTg2Hit { rank: string; verdict: string; quote: string; }
export interface SousuiTg2Report { hits: SousuiTg2Hit[]; summary: string | null; }

/** 搜髓歌女命/日柱美日列举（④） */
const MEI_DAYS = new Set(['乙巳', '庚午', '辛未']);

export function assessSousuiTonghui2(pillars: PillarLite[], dayGan: string, female: boolean): SousuiTg2Report {
  const empty: SousuiTg2Report = { hits: [], summary: null };
  if (pillars.length < 4 || !dayGan) return empty;
  const hits: SousuiTg2Hit[] = [];
  const push = (rank: string, verdict: string, quote: string) => hits.push({ rank, verdict, quote });
  const tuGans = [pillars[0].gan, pillars[1].gan, pillars[3].gan]; // 非日干三柱
  const god = (g: string) => shiShen(dayGan, g);
  const godsTu = tuGans.map(god);
  const has = (s: string) => godsTu.includes(s);

  if (female) {
    // ① 女命枭食产难
    if (has('偏印') && has('食神')) {
      push('女命枭食', '女人枭食非为吉，产难惊人病亦危（偏印食神同透；男命句 B2161 已装另判）', '女人枭食非为吉产难惊人病亦危');
    }
    // ② 女命官财两旺
    if (has('正官') && (has('正财') || has('偏财'))) {
      push('女命官财两旺', '女命官旺兼财旺，招得贤夫更好儿（官财并透吉面）', '女命官旺兼财旺招得贤夫更好儿');
    }
    // ③ 女命伤官骂夫
    if (has('伤官')) {
      push('女命伤官', '女命若也伤官旺，坐下伤官会骂夫，朝暮喃喃口不绝（伤官透凶面）', '女命若也伤官旺坐下伤官会骂夫朝暮喃喃口不绝');
    }
  }
  // ④ 美日列举：日柱干支直查
  const dayPillar = dayGan + pillars[2].zhi;
  if (MEI_DAYS.has(dayPillar)) {
    push('搜髓美日', `日柱${dayPillar}——乙巳庚午与辛未，日干带之最为美（月令扶抑歧义不细分）`, '乙巳庚午与辛未日干带之最为美');
  }

  const summary = hits.length > 0 ? '搜髓歌对拍批二命中 ' + hits.length + ' 条（B3130 简化口径）' : null;
  return { hits, summary };
}
