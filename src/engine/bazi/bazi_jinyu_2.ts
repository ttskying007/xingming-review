/**
 * B2127 三命通会·金玉赋批二（6 判据）
 * 语证：@454245 段——①「辛逢乙木于南墓虽富而不仁」②「丙逢辛金于北镇纵贫而有德」
 * ③「阳日食神得地无冲损则暗合官星」④「羊刃善夺财化鬼」⑤「印绶被伤失祖业抛离故里」⑥「财星入墓必定刑妻」。
 * 判据（结构域，定性注记不评总分）：①辛日+乙透 ②丙日+辛透 ③阳日+食神透+食神五行支≥1（得地）
 * ④日干羊刃支在柱+财透 ⑤印透+财透同见（财克印）⑥财透+财墓支在柱。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Jinyu2Hit { rank: string; verdict: string; quote: string; }
export interface Jinyu2Report { hits: Jinyu2Hit[]; summary: string | null; }

const GAN_WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const KE: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const ZHI_WX: Record<string, string> = { 子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火', 午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水' };
const YANG: Record<string, boolean> = { 甲: true, 丙: true, 戊: true, 庚: true, 壬: true };
const YANGREN: Record<string, string> = { 甲: '卯', 丙: '午', 戊: '午', 庚: '酉', 壬: '子' };
const MU: Record<string, string> = { 木: '未', 火: '戌', 金: '丑', 水: '辰', 土: '辰' };

export function assessJinyu2(pillars: PillarLite[], dayGan: string): Jinyu2Report {
  const empty: Jinyu2Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const dayWx = GAN_WX[dayGan];
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const otherGans = gans.filter((g) => g !== dayGan);
  const hits: Jinyu2Hit[] = [];
  // ①辛逢乙木（辛日+乙透）
  if (dayGan === '辛' && otherGans.includes('乙')) {
    hits.push({ rank: '辛逢乙木', verdict: '辛日乙木偏财透——虽富而不仁', quote: '辛逢乙木於南墓雖富而不仁' });
  }
  // ②丙逢辛金（丙日+辛透）
  if (dayGan === '丙' && otherGans.includes('辛')) {
    hits.push({ rank: '丙逢辛金', verdict: '丙日辛金正财透（丙辛相合）——纵贫而有德', quote: '丙逢辛金於北鎮縱貧而有德' });
  }
  // ③阳日食神得地（食神透+食神五行支≥1）
  const shishenWx = SHENG[dayWx];
  if (YANG[dayGan] && otherGans.some((g) => GAN_WX[g] === shishenWx) && zhis.filter((z) => ZHI_WX[z] === shishenWx).length >= 1) {
    hits.push({ rank: '食神得地', verdict: '阳日' + dayGan + '食神透干得地支——暗合官星', quote: '陽日食神得地無沖損則暗合官星' });
  }
  // ④羊刃夺财（羊刃支在柱+财透）
  const caiWx = KE[dayWx];
  const renZhi = YANGREN[dayGan];
  if (renZhi && zhis.includes(renZhi) && otherGans.some((g) => GAN_WX[g] === caiWx)) {
    hits.push({ rank: '羊刃夺财', verdict: '日干' + dayGan + '羊刃' + renZhi + '在柱+财星透——善夺财化鬼', quote: '羊刃善奪財化鬼' });
  }
  // ⑤印绶被伤（印透+财透，财克印）
  const yinWx = Object.keys(SHENG).find((k) => SHENG[k] === dayWx);
  const yinTou = otherGans.find((g) => GAN_WX[g] === yinWx);
  const caiTou = otherGans.find((g) => GAN_WX[g] === caiWx);
  if (yinTou && caiTou && KE[GAN_WX[caiTou]] === yinWx) {
    hits.push({ rank: '印绶被伤', verdict: '印' + yinTou + '透被财' + caiTou + '克——失祖业抛离故里', quote: '印綬被傷失祖業拋離故里' });
  }
  // ⑥财星入墓（财透+财墓支在柱）
  const muZhi = MU[caiWx];
  if (otherGans.some((g) => GAN_WX[g] === caiWx) && zhis.includes(muZhi)) {
    hits.push({ rank: '财星入墓', verdict: '财星透干而' + muZhi + '墓支在柱——必定刑妻', quote: '財星入墓必定刑妻' });
  }
  if (hits.length === 0) return empty;
  const summary = '金玉赋批二（结构域，定性注记不评总分）：辛逢乙木/丙逢辛金/食神得地/羊刃夺财/印绶被伤/财星入墓';
  return { hits, summary };
}
