/**
 * B2147 三命通会·元妙论批三（8 判据·刑冲破害结构域+月令透干组合）
 * 语证：@458048~@458400 段——①「柱中滚浪刑冲」②「命里交横破害」③「比肩多见官煞印是魁星」
 * ④「丙丁生于冬月贵于戊巳当头」（巳=己形近异体）⑤「庚辛产在夏间妙乎壬癸得局」
 * ⑥「庚辛夏长妙用勾陈」⑦「甲乙秋生贵宜元武」（元武=玄武，水）⑧「丙丁水多嫌北地逢戊巳反作贵推」。
 * 判据（结构域，定性注记不评总分）：
 * ①柱中滚浪刑冲=不同柱支对互刑/六冲计数≥2（自刑不计，登记简化）
 * ②命里交横破害=支对六破/六害计数≥2
 * ③官印魁星=比肩透≥1+官煞透≥1+印透≥1（「多」简化为透≥1，登记）
 * ④~⑧月令组合：月支∈方位支组+日干+对应干透；⑧水多简化为水干透≥2。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Yuanmiao3Hit { rank: string; verdict: string; quote: string; }
export interface Yuanmiao3Report { hits: Yuanmiao3Hit[]; summary: string | null; }

const GAN_WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const CHONG: Record<string, string> = { 子: '午', 午: '子', 卯: '酉', 酉: '卯', 寅: '申', 申: '寅', 巳: '亥', 亥: '巳', 辰: '戌', 戌: '辰', 丑: '未', 未: '丑' };
const HUXING_PAIRS: Array<[string, string]> = [['子', '卯'], ['寅', '巳'], ['寅', '申'], ['巳', '申'], ['丑', '戌'], ['丑', '未'], ['戌', '未']];
const PO_PAIRS: Array<[string, string]> = [['子', '酉'], ['午', '卯'], ['申', '巳'], ['寅', '亥'], ['辰', '丑'], ['戌', '未']];
const HAI_PAIRS: Array<[string, string]> = [['子', '未'], ['丑', '午'], ['寅', '巳'], ['卯', '辰'], ['申', '亥'], ['酉', '戌']];

function pairCount(zhis: string[], pairs: Array<[string, string]>): number {
  let n = 0;
  for (let i = 0; i < zhis.length; i++) {
    for (let j = i + 1; j < zhis.length; j++) {
      const a = zhis[i], b = zhis[j];
      if (pairs.some(([x, y]) => (a === x && b === y) || (a === y && b === x))) n++;
    }
  }
  return n;
}

export function assessYuanmiao3(pillars: PillarLite[], dayGan: string): Yuanmiao3Report {
  const empty: Yuanmiao3Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const zhis = pillars.map((p) => p.zhi);
  const gans = pillars.map((p) => p.gan);
  const otherGans = gans.filter((g, i) => i !== 2);
  const monthZhi = pillars[1].zhi;
  const hits: Yuanmiao3Hit[] = [];
  // ① 柱中滚浪刑冲（互刑/六冲，去重支对 ≥2）
  const xcKeys = new Set<string>();
  for (let i = 0; i < zhis.length; i++) {
    for (let j = i + 1; j < zhis.length; j++) {
      const a = zhis[i], b = zhis[j];
      const hit = HUXING_PAIRS.some(([x, y]) => (a === x && b === y) || (a === y && b === x)) || Object.values(CHONG).includes(b) === true && CHONG[a] === b;
      if (hit) xcKeys.add([a, b].sort()[0] + '|' + [a, b].sort()[1]);
    }
  }
  if (xcKeys.size >= 2) hits.push({ rank: '滚浪刑冲', verdict: '柱中滚浪刑冲——乍旺乍衰，一治一乱', quote: '柱中滚浪刑冲乍旺乍衰' });
  // ② 命里交横破害（六破/六害 ≥2）
  const pohai = pairCount(zhis, PO_PAIRS) + pairCount(zhis, HAI_PAIRS);
  if (pohai >= 2) hits.push({ rank: '交横破害', verdict: '命里交横破害——柱中滚浪之外更添交横', quote: '命里交横破害' });
  // ③ 官印魁星：比肩透≥1+官煞透≥1+印透≥1
  const dayWx = GAN_WX[dayGan];
  const hasBiJian = otherGans.some((g) => GAN_WX[g] === dayWx);
  const hasGuanSha = otherGans.some((g) => KEof(GAN_WX[g], dayWx));
  const hasYin = otherGans.some((g) => SHENGof(GAN_WX[g]) === dayWx);
  if (hasBiJian && hasGuanSha && hasYin) hits.push({ rank: '官印魁星', verdict: '比肩多见官煞印——是魁星，贵', quote: '比肩多见官煞印是魁星' });
  // ④~⑧ 月令组合
  if ((dayGan === '丙' || dayGan === '丁') && ['亥', '子', '丑'].includes(monthZhi) && otherGans.some((g) => g === '戊' || g === '己')) {
    hits.push({ rank: '冬月戊己当头', verdict: '丙丁生于冬月，贵于戊己当头（巳=己异体）', quote: '丙丁生于冬月贵于戊巳当头' });
  }
  if ((dayGan === '庚' || dayGan === '辛') && ['巳', '午', '未'].includes(monthZhi) && otherGans.some((g) => g === '壬' || g === '癸')) {
    hits.push({ rank: '夏产壬癸得局', verdict: '庚辛产在夏间，妙乎壬癸得局', quote: '庚辛产在夏间妙乎壬癸得局' });
  }
  if ((dayGan === '庚' || dayGan === '辛') && ['巳', '午', '未'].includes(monthZhi) && otherGans.some((g) => g === '戊' || g === '己')) {
    hits.push({ rank: '夏长勾陈', verdict: '庚辛夏长，妙用勾陈（戊己土）', quote: '庚辛夏长妙用勾陈' });
  }
  if ((dayGan === '甲' || dayGan === '乙') && ['申', '酉', '戌'].includes(monthZhi) && otherGans.some((g) => g === '壬' || g === '癸')) {
    hits.push({ rank: '秋生玄武', verdict: '甲乙秋生，贵宜元武（元武=玄武，壬癸水）', quote: '甲乙秋生贵宜元武' });
  }
  if ((dayGan === '丙' || dayGan === '丁') && otherGans.filter((g) => GAN_WX[g] === '水').length >= 2 && otherGans.some((g) => g === '戊' || g === '己')) {
    hits.push({ rank: '水多逢戊己反贵', verdict: '丙丁水多嫌北地，逢戊己反作贵推（巳=己异体）', quote: '丙丁水多嫌北地逢戊巳反作贵推' });
  }
  if (hits.length === 0) return empty;
  const summary = '元妙论批三（刑冲破害结构域+月令透干组合域，定性注记不评总分）：滚浪刑冲/交横破害/官印魁星/冬月戊己/夏产壬癸/夏长勾陈/秋生玄武/水多逢戊己';
  return { hits, summary };
}

/** X 克 Y？ */
function KEof(x: string, y: string): boolean {
  const KE: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
  return KE[x] === y;
}
/** X 生 Y？ */
function SHENGof(x: string): string {
  const SH: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
  return SH[x];
}
