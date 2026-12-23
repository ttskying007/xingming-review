/**
 * B2433：渊海子平《四言独步》@49887 时杀根气 2 判
 * ①时杀无根：时干透七杀且四柱支主气无杀五行根→「时杀无根，杀旺取贵」
 * ②时杀多根：时干透七杀且支主气杀根≥2→「时杀多根，杀旺不利」
 * 口径：根气=支主气（非藏干）；0 根→①、≥2 根→②、1 根→中间态不判。
 * 排重（grep 实证）：时杀喜冲=zalun_koujue3（B2361）；时杀年杀=shishang_gui；
 * 干支同/月令建禄/印财先后/时上偏财/天元一气/官杀重逢=bazi_siyan_dubu（B1661）；
 * 三命通会版=siyandu1-3（B2163-2167）。
 */
export interface SiyanduYhHit { verse: string; verdict: string; quote: string }

const WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const YY: Record<string, number> = { 甲: 0, 丙: 0, 戊: 0, 庚: 0, 壬: 0, 乙: 1, 丁: 1, 己: 1, 辛: 1, 癸: 1 };
const ZHI_WX: Record<string, string> = {
  子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火',
  午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水',
};

export function assessSiyanduYuanhai(pillars: Array<{ gan: string; zhi: string }>): SiyanduYhHit[] {
  const out: SiyanduYhHit[] = [];
  if (pillars.length < 4) return out;
  const day = pillars[2].gan;
  const dayWx = WX[day];
  const dayYy = YY[day];
  const ke: Record<string, string> = { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' };
  const hourGan = pillars[3].gan;
  const hWx = WX[hourGan];
  const isSha = ke[hWx] === dayWx && YY[hourGan] === dayYy; // 权克日干且同阴阳=七杀
  if (!isSha) return out;
  const roots = pillars.filter((p) => ZHI_WX[p.zhi] === hWx).length;
  if (roots === 0) {
    out.push({ verse: '时杀无根', verdict: '时杀无根，杀旺取贵——七杀透时干而支无根，杀清而贵。', quote: '时杀无根，杀旺取贵' });
  } else if (roots >= 2) {
    out.push({ verse: '时杀多根', verdict: '时杀多根，杀旺不利——七杀透时干而支根重重，杀旺身难任。', quote: '时杀多根，杀旺不利' });
  }
  return out;
}
