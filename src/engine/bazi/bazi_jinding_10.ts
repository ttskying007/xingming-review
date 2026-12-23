/**
 * B2089 金鼎神秘赋批十（财富段 4 判据）
 * 语证①@450392「先防财命有气次观禄马不贫」②@450404「木临四季向禄自然充裕」@450414「水到午上财旺必定丰隆」③@450458「身旺有气逢财化作官星」④@450468「身衰失时财多翻为贫汉」
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Jinding10Hit { rank: string; verdict: string; quote: string; }
export interface Jinding10Report { hits: Jinding10Hit[]; summary: string | null; }

const GAN_WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const KE: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
const SI_ZHI = ['辰', '戌', '丑', '未'];

export function assessJinding10(pillars: PillarLite[], dayGan: string, monthZhi: string): Jinding10Report {
  const empty: Jinding10Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const dayWx = GAN_WX[dayGan];
  const caiWx = KE[dayWx];
  const hits: Jinding10Hit[] = [];
  // ①财命有气（柱见财星天干）
  const caiHits = gans.filter((g) => GAN_WX[g] === caiWx);
  if (caiHits.length >= 1) {
    hits.push({ rank: '财命有气', verdict: '日干' + dayGan + '财星' + caiWx + '透干（' + caiHits.join('、') + '）——财命有气', quote: '先防财命有气' });
  }
  // ②向禄财丰（日干属木而四支全辰戌丑未——木临四季向禄）
  if (dayWx === '木' && zhis.every((z) => SI_ZHI.includes(z))) {
    hits.push({ rank: '向禄财丰', verdict: '木日四支全四季——向禄自然充裕', quote: '木临四季向禄自然充裕' });
  }
  // ③身旺财化官（日主有根：支藏同气 or 干见印比）+柱见财星
  const rootZhi = zhis.filter((z) => (dayWx === '木' && (z === '寅' || z === '卯' || z === '亥')) || (dayWx === '火' && (z === '巳' || z === '午' || z === '寅')) || (dayWx === '土' && (z === '辰' || z === '戌' || z === '丑' || z === '未')) || (dayWx === '金' && (z === '申' || z === '酉' || z === '巳')) || (dayWx === '水' && (z === '亥' || z === '子' || z === '申')));
  const yinBi = gans.filter((g) => g !== dayGan && (GAN_WX[g] === dayWx || SHENG[GAN_WX[g]] === dayWx));
  const hasCai = caiHits.length >= 1 || zhis.some((z) => (caiWx === '木' && (z === '寅' || z === '卯')) || (caiWx === '火' && (z === '巳' || z === '午')) || (caiWx === '土' && SI_ZHI.includes(z)) || (caiWx === '金' && (z === '申' || z === '酉')) || (caiWx === '水' && (z === '亥' || z === '子')));
  if (hasCai && rootZhi.length >= 1 && yinBi.length >= 1) {
    hits.push({ rank: '身旺财化官', verdict: '日主有根（支' + rootZhi.join('、') + '）+印比扶身+柱见财星——逢财化作官星', quote: '身旺有气逢财化作官星' });
  }
  // ④身衰财多贫（无根+无印比+财星透干或支见）
  if (hasCai && rootZhi.length === 0 && yinBi.length === 0) {
    hits.push({ rank: '身衰财贫', verdict: '日主无根无扶而柱见财星——身衰失时财多翻为贫汉', quote: '身衰失时财多翻为贫汉' });
  }
  if (hits.length === 0) return empty;
  const summary = '金鼎神秘赋批十（定性注记不评总分）：财命有气/向禄财丰/身旺财化官/身衰财贫';
  return { hits, summary };
}
