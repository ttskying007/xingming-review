/**
 * B2139 三命通会·造化论批一（4 判据）
 * 语证：@456052 段——①「印旺官生必秉钧衡之任」②「六合正逢家富又能増业」
 * ③「空亡亲于寡宿孤独躘踵」④「日逢空寡其妻多致生离」；收官句「名曰造化岂云小补」（后接「人鉴论」）。
 * 判据（结构域，定性注记不评总分）：①印透+官透（官印相生）②支六合对在柱 ③寡宿支（按月支三合组）落空亡且非日支 ④日支坐寡宿且柱中含旬空支（日支永不落本旬空亡——同 B2111 旬首教训，故「日逢空寡」诠释为妻宫坐寡宿+旬空在柱，诚实登记）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';
import { dayKong } from './bazi_luoyi_2.ts';

export interface Zaohua1Hit { rank: string; verdict: string; quote: string; }
export interface Zaohua1Report { hits: Zaohua1Hit[]; summary: string | null; }

const GAN_WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const SHENG: Record<string, string> = { 木: '水', 火: '木', 土: '火', 金: '土', 水: '金' };
const KE: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
const LIUHE: Record<string, string> = { 子: '丑', 丑: '子', 寅: '亥', 亥: '寅', 卯: '戌', 戌: '卯', 辰: '酉', 酉: '辰', 巳: '申', 申: '巳', 午: '未', 未: '午' };
const GUA: Record<string, string> = { 亥: '戌', 子: '戌', 丑: '戌', 寅: '丑', 卯: '丑', 辰: '丑', 巳: '辰', 午: '辰', 未: '辰', 申: '未', 酉: '未', 戌: '未' };

export function assessZaohua1(pillars: PillarLite[], dayGan: string): Zaohua1Report {
  const empty: Zaohua1Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const dayWx = GAN_WX[dayGan];
  const yinWx = SHENG[dayWx];
  const guanWx = Object.keys(KE).find((k) => KE[k] === dayWx);
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const otherGans = gans.filter((g) => g !== dayGan);
  const kong = dayKong(pillars, dayGan);
  const gua = GUA[zhis[1]] || '';
  const hits: Zaohua1Hit[] = [];
  // ①官印相生
  const yinTou = otherGans.some((g) => GAN_WX[g] === yinWx);
  const guanTou = otherGans.some((g) => GAN_WX[g] === guanWx);
  if (yinTou && guanTou) {
    hits.push({ rank: '官印相生', verdict: '印绶与官星并透——印旺官生必秉钧衡之任', quote: '印旺官生必秉鈞衡之任' });
  }
  // ②六合在柱
  const liuhePair = zhis.some((z) => zhis.includes(LIUHE[z]));
  if (liuhePair) {
    hits.push({ rank: '六合増业', verdict: '六合正逢于柱——家富又能增业', quote: '六合正逢家富又能増業' });
  }
  // ③空亡亲寡宿（非日支）
  const guaElsewhere = zhis.some((z, i) => i !== 2 && z === gua);
  if (gua && guaElsewhere && kong.includes(gua)) {
    hits.push({ rank: '空亡寡宿', verdict: '寡宿' + gua + '落空亡（非日支）——孤独躘踵之象', quote: '空亡親於寡宿孤獨躘踵' });
  }
  // ④日逢空寡（日支永不落本旬空亡，改判：日支坐寡宿+旬空支在柱）
  if (gua && zhis[2] === gua && zhis.some((z, i) => i !== 2 && kong.includes(z))) {
    hits.push({ rank: '日空寡妻', verdict: '日支坐寡宿又落空亡——其妻多致生离', quote: '日逢空寡其妻多致生離' });
  }
  if (hits.length === 0) return empty;
  const summary = '造化论批一（结构域，定性注记不评总分）：官印相生/六合増业/空亡寡宿/日空寡妻';
  return { hits, summary };
}
