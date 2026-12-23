/**
 * B2129 三命通会·金玉赋批三（6 判据）
 * 语证：@454509 段——①「食神多而好贪饮食」②「枭神兴早年夭折」③「定是刑冲妻妾位」
 * ④「暗合财星妻妾众」⑤「支下伏财偏房宠妾」⑥「寅申巳亥互依倚不迁徙必出他乡」。
 * 判据（结构域，定性注记不评总分）：①食神透干（同阴阳）≥2 ②偏印透干（同阴阳）≥2
 * ③日支逢六冲 ④日支与他支暗合（寅丑/午亥/卯申）+财透 ⑤日支五行==财星五行 ⑥寅申巳亥支≥2。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Jinyu3Hit { rank: string; verdict: string; quote: string; }
export interface Jinyu3Report { hits: Jinyu3Hit[]; summary: string | null; }

const GAN_WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const GAN_SEQ = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const KE: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const ZHI_WX: Record<string, string> = { 子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火', 午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水' };
const CHONG: Record<string, string> = { 子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅', 卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳' };
const ANHE: Record<string, string> = { 寅: '丑', 丑: '寅', 午: '亥', 亥: '午', 卯: '申', 申: '卯' };
const SISHENG = ['寅', '申', '巳', '亥'];

export function assessJinyu3(pillars: PillarLite[], dayGan: string): Jinyu3Report {
  const empty: Jinyu3Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const dayWx = GAN_WX[dayGan];
  const dayIdx = GAN_SEQ.indexOf(dayGan);
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const otherGans = gans.filter((g) => g !== dayGan);
  const hits: Jinyu3Hit[] = [];
  const shishenWx = SHENG[dayWx];
  const yinWx = Object.keys(SHENG).find((k) => SHENG[k] === dayWx);
  const caiWx = KE[dayWx];
  // ①食神贪食（食神=同阴阳所生，透干≥2）
  const shishenCnt = otherGans.filter((g) => GAN_WX[g] === shishenWx && GAN_SEQ.indexOf(g) % 2 === dayIdx % 2).length;
  if (shishenCnt >= 2) {
    hits.push({ rank: '食神贪食', verdict: '食神' + shishenCnt + '透——好贪饮食', quote: '食神多而好貪飲食' });
  }
  // ②枭神兴（偏印=同阴阳生我，透干≥2）
  const xiaoshenCnt = otherGans.filter((g) => GAN_WX[g] === yinWx && GAN_SEQ.indexOf(g) % 2 === dayIdx % 2).length;
  if (xiaoshenCnt >= 2) {
    hits.push({ rank: '枭神兴', verdict: '枭神（偏印）' + xiaoshenCnt + '透——早年夭折之象', quote: '梟神興早年夭折' });
  }
  // ③刑冲妻妾位（日支逢六冲）
  const dayZhi = zhis[2];
  if (zhis.some((z, i) => i !== 2 && z === CHONG[dayZhi])) {
    hits.push({ rank: '刑冲妻妾位', verdict: '日支' + dayZhi + '逢' + CHONG[dayZhi] + '冲——刑冲妻妾位', quote: '定是刑沖妻妾位' });
  }
  // ④暗合财星（日支与他支暗合+财透）
  const caiTou = otherGans.find((g) => GAN_WX[g] === caiWx);
  const anZhi = ANHE[dayZhi];
  if (caiTou && anZhi && zhis.some((z, i) => i !== 2 && z === anZhi)) {
    hits.push({ rank: '暗合财星', verdict: '日支' + dayZhi + '暗合' + anZhi + '+财' + caiTou + '透——妻妾众', quote: '暗合財星妻妾眾' });
  }
  // ⑤支下伏财（日支五行==财星五行）
  if (ZHI_WX[dayZhi] === caiWx) {
    hits.push({ rank: '支下伏财', verdict: '日支' + dayZhi + '本气为财——偏房宠妾', quote: '支下伏財偏房寵妾' });
  }
  // ⑥寅申巳亥互依倚（四生支≥2）
  const siCnt = zhis.filter((z) => SISHENG.includes(z)).length;
  if (siCnt >= 2) {
    hits.push({ rank: '寅申巳亥互依倚', verdict: '寅申巳亥支' + siCnt + '见——不迁徙必出他乡', quote: '寅申巳亥互依倚不遷徙必出他鄉' });
  }
  if (hits.length === 0) return empty;
  const summary = '金玉赋批三（结构域，定性注记不评总分）：食神贪食/枭神兴/刑冲妻妾位/暗合财星/支下伏财/寅申巳亥互依倚';
  return { hits, summary };
}
