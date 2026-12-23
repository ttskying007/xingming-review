/**
 * B2143 三命通会·元妙论（一名碧渊赋一名千里马）批一（5 判据·三合局）
 * 语证：@457100 段——①「亥卯未逢于甲乙富贵无疑」②「寅午戌逢于丙丁荣华有准」③「庚辛局全巳酉丑位重权髙」
 * ④「壬癸格得申子辰禄优财足」⑤「戊巳局全四季荣冠诸曹」（巳=己 形近异体）。
 * 判据（结构域，定性注记不评总分）：对应三合局三支全在柱（任意柱）且日干∈对应干组。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Yuanmiao1Hit { rank: string; verdict: string; quote: string; }
export interface Yuanmiao1Report { hits: Yuanmiao1Hit[]; summary: string | null; }

const SANHE: Array<{ gans: string[]; zhis: string[]; rank: string; verdict: string; quote: string }> = [
  { gans: ['甲', '乙'], zhis: ['亥', '卯', '未'], rank: '木局富贵', verdict: '亥卯未木局全逢甲乙——富贵无疑', quote: '亥卯未逢于甲乙富貴無疑' },
  { gans: ['丙', '丁'], zhis: ['寅', '午', '戌'], rank: '火局荣华', verdict: '寅午戌火局全逢丙丁——荣华有准', quote: '寅午戌逢于丙丁榮華有準' },
  { gans: ['庚', '辛'], zhis: ['巳', '酉', '丑'], rank: '金局权高', verdict: '巳酉丑金局全逢庚辛——位重权高', quote: '庚辛局全巳酉丑位重權髙' },
  { gans: ['壬', '癸'], zhis: ['申', '子', '辰'], rank: '水局禄优', verdict: '申子辰水局全逢壬癸——禄优财足', quote: '壬癸格得申子辰祿優財足' },
  { gans: ['戊', '己'], zhis: ['辰', '戌', '丑', '未'], rank: '土局荣冠', verdict: '辰戌丑未四季局全逢戊己——荣冠诸曹', quote: '戊巳局全四季榮冠諸曹' },
];

export function assessYuanmiao1(pillars: PillarLite[], dayGan: string): Yuanmiao1Report {
  const empty: Yuanmiao1Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const zhis = pillars.map((p) => p.zhi);
  const hits: Yuanmiao1Hit[] = [];
  for (const sh of SANHE) {
    if (!sh.gans.includes(dayGan)) continue;
    if (sh.zhis.every((z) => zhis.includes(z))) {
      hits.push({ rank: sh.rank, verdict: sh.verdict, quote: sh.quote });
    }
  }
  if (hits.length === 0) return empty;
  const summary = '元妙论批一（三合局结构域，定性注记不评总分）：木局/火局/金局/水局/土局';
  return { hits, summary };
}
