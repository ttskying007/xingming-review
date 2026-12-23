/**
 * B2145 三命通会·元妙论批二（4+2 判据·四方局+交辉相涵）
 * 语证：@457882 段——①「木全寅卯辰之方功名自有」②「金备申酉戌之地富贵无」（疑脱「疑」字，语料逐字登记）③「水归亥子丑之源利名之客」④「火临巳午未之域显达之人」⑤「木旺宜火之交辉秋闱可试」⑥「金坚爱水之相涵文学堪夸」。
 * 判据（结构域，定性注记不评总分）：①~④四方局三支全在柱且日干∈干组；⑤木旺宜火=日干属木+木干透≥1（非日干）+火干透；⑥金坚爱水=日干属金+金干透≥1（非日干）+水干透。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Yuanmiao2Hit { rank: string; verdict: string; quote: string; }
export interface Yuanmiao2Report { hits: Yuanmiao2Hit[]; summary: string | null; }

const GAN_WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };

const SIFANG: Array<{ gans: string[]; zhis: string[]; rank: string; verdict: string; quote: string }> = [
  { gans: ['甲', '乙'], zhis: ['寅', '卯', '辰'], rank: '木方功名', verdict: '寅卯辰东方全逢甲乙——功名自有', quote: '木全寅卯辰之方功名自有' },
  { gans: ['庚', '辛'], zhis: ['申', '酉', '戌'], rank: '金方富贵', verdict: '申酉戌西方全逢庚辛——富贵无疑（语料作「富贵无」疑脱「疑」）', quote: '金备申酉戌之地富贵无' },
  { gans: ['壬', '癸'], zhis: ['亥', '子', '丑'], rank: '水方利名', verdict: '亥子丑北方全逢壬癸——利名之客', quote: '水归亥子丑之源利名之客' },
  { gans: ['丙', '丁'], zhis: ['巳', '午', '未'], rank: '火方显达', verdict: '巳午未南方全逢丙丁——显达之人', quote: '火临巳午未之域显达之人' },
];

export function assessYuanmiao2(pillars: PillarLite[], dayGan: string): Yuanmiao2Report {
  const empty: Yuanmiao2Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const zhis = pillars.map((p) => p.zhi);
  const gans = pillars.map((p) => p.gan);
  const otherGans = gans.filter((g, i) => i !== 2);
  const hits: Yuanmiao2Hit[] = [];
  for (const sf of SIFANG) {
    if (!sf.gans.includes(dayGan)) continue;
    if (sf.zhis.every((z) => zhis.includes(z))) {
      hits.push({ rank: sf.rank, verdict: sf.verdict, quote: sf.quote });
    }
  }
  const dayWx = GAN_WX[dayGan];
  if (dayWx === '木' && otherGans.some((g) => GAN_WX[g] === '木') && otherGans.some((g) => GAN_WX[g] === '火')) {
    hits.push({ rank: '木火交辉', verdict: '木旺宜火之交辉——秋闱可试', quote: '木旺宜火之交輝秋闱可試' });
  }
  if (dayWx === '金' && otherGans.some((g) => GAN_WX[g] === '金') && otherGans.some((g) => GAN_WX[g] === '水')) {
    hits.push({ rank: '金水相涵', verdict: '金坚爱水之相涵——文学堪夸', quote: '金堅愛水之相涵文學堪誇' });
  }
  if (hits.length === 0) return empty;
  const summary = '元妙论批二（四方局+交辉相涵结构域，定性注记不评总分）：木方/金方/水方/火方/木火交辉/金水相涵';
  return { hits, summary };
}
