/**
 * B2121 三命通会·络绎赋批一（六亲结构 6 判据）
 * 语证：@453405「年干父兮支母」@453423「时支女兮干儿」@453429「后煞尅年父母早丧」
 * @453437「前煞尅后子息必」@453445「马入妻宫必得能家之妇」及同段「禄入妻宫食妻之禄/印临子位受子之荣/枭居祖位破祖之基」。
 * 判据（结构域，定性注记不评总分）：①时干克年干→父母早丧 ②年干克时干→子息必损
 * ③驿马（年支三合查）==日支→能家之妇 ④日干禄支==日支→食妻之禄
 * ⑤时支五行生日干→受子之荣 ⑥年支偏印（生我+支阴阳同日干）→破祖之基。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Luoyi1Hit { rank: string; verdict: string; quote: string; }
export interface Luoyi1Report { hits: Luoyi1Hit[]; summary: string | null; }

const GAN_WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const KE: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const ZHI_WX: Record<string, string> = { 子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火', 午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水' };
const ZHI_YANG: Record<string, boolean> = { 子: true, 丑: false, 寅: true, 卯: false, 辰: true, 巳: false, 午: true, 未: false, 申: true, 酉: false, 戌: true, 亥: false };
const LU: Record<string, string> = { 甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳', 己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子' };
const SANTOU: Record<string, string> = { 申: '子', 子: '子', 辰: '子', 巳: '酉', 酉: '酉', 丑: '酉', 寅: '午', 午: '午', 戌: '午', 亥: '卯', 卯: '卯', 未: '卯' };
const MA: Record<string, string> = { 子: '寅', 酉: '亥', 午: '申', 卯: '巳' };
const GAN_YANG: Record<string, boolean> = { 甲: true, 丙: true, 戊: true, 庚: true, 壬: true, 乙: false, 丁: false, 己: false, 辛: false, 癸: false };

export function assessLuoyi1(pillars: PillarLite[], dayGan: string): Luoyi1Report {
  const empty: Luoyi1Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const yG = pillars[0].gan, yZ = pillars[0].zhi, dZ = pillars[2].zhi, hG = pillars[3].gan, hZ = pillars[3].zhi;
  const hits: Luoyi1Hit[] = [];
  // ①时干克年干（KE[时]==年）
  if (KE[GAN_WX[hG]] === GAN_WX[yG]) {
    hits.push({ rank: '后煞克年', verdict: '时干' + hG + '克年干' + yG + '——父母早丧', quote: '後煞尅年父母早喪' });
  }
  // ②年干克时干（KE[年]==时）
  if (KE[GAN_WX[yG]] === GAN_WX[hG]) {
    hits.push({ rank: '前煞克后', verdict: '年干' + yG + '克时干' + hG + '——子息必损', quote: '前煞尅后子息必损' });
  }
  // ③驿马在日支
  const ma = MA[SANTOU[yZ]];
  if (ma === dZ) {
    hits.push({ rank: '马入妻宫', verdict: '驿马' + ma + '临日支——必得能家之妇', quote: '馬入妻宮必得能家之婦' });
  }
  // ④禄入妻宫
  if (LU[dayGan] === dZ) {
    hits.push({ rank: '禄入妻宫', verdict: dayGan + '禄' + LU[dayGan] + '临日支——食妻之禄', quote: '祿入妻宮食妻之祿' });
  }
  // ⑤印临子位
  if (SHENG[ZHI_WX[hZ]] === GAN_WX[dayGan]) {
    hits.push({ rank: '印临子位', verdict: '时支' + hZ + '生日干' + dayGan + '——受子之荣', quote: '印臨子位受子之榮' });
  }
  // ⑥枭居祖位
  const yWX = ZHI_WX[yZ];
  if (SHENG[yWX] === GAN_WX[dayGan] && ZHI_YANG[yZ] === GAN_YANG[dayGan]) {
    hits.push({ rank: '枭居祖位', verdict: '年支' + yZ + '为' + dayGan + '枭（偏印）——破祖之基', quote: '梟居祖位破祖之基' });
  }
  if (hits.length === 0) return empty;
  const summary = '络绎赋批一（六亲结构，定性注记不评总分）：后煞克年/前煞克后/马入妻宫/禄入妻宫/印临子位/枭居祖位';
  return { hits, summary };
}
