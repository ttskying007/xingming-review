/**
 * B2135 三命通会·心镜五七赋批一（6 判据）
 * 语证：@455419 段——①「日逢贵地见禄马壮歳登科甲」②「时日若逢夹禄位为官必清贵」
 * ③「五行时日无相杂为官多显达」④「羊刃重重又见煞大贵登科甲」
 * ⑤「日坐食支又合干九卿三公」⑥「时遇官星生旺位子孙成行队」。
 * 判据（结构域，定性注记不评总分）：①日支==日干禄支 ②日时支夹禄支 ③时柱干支同五行且与日干五行同
 * ④羊刃支≥2+七煞透 ⑤日支==食神五行支+天干五合在柱 ⑥时干官透+时支==官五行。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Xinjing1Hit { rank: string; verdict: string; quote: string; }
export interface Xinjing1Report { hits: Xinjing1Hit[]; summary: string | null; }

const GAN_WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const GAN_SEQ = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const ZHI_WX: Record<string, string> = { 子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火', 午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水' };
const ZHI_SEQ = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const LU: Record<string, string> = { 甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳', 己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子' };
const YANGREN: Record<string, string> = { 甲: '卯', 丙: '午', 戊: '午', 庚: '酉', 壬: '子' };
const HE: Array<[string, string]> = [['甲', '己'], ['乙', '庚'], ['丙', '辛'], ['丁', '壬'], ['戊', '癸']];

export function assessXinjing1(pillars: PillarLite[], dayGan: string): Xinjing1Report {
  const empty: Xinjing1Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const dayWx = GAN_WX[dayGan];
  const dayIdx = GAN_SEQ.indexOf(dayGan);
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const otherGans = gans.filter((g) => g !== dayGan);
  const hits: Xinjing1Hit[] = [];
  const shishenWx = SHENG[dayWx];
  const KE: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
  const guanWx = Object.keys(KE).find((k) => KE[k] === dayWx);
  // ①日坐禄
  if (zhis[2] === LU[dayGan]) {
    hits.push({ rank: '日坐禄', verdict: '日干自坐禄支' + LU[dayGan] + '——壮岁登科甲之象', quote: '日逢貴地見祿馬壯歳登科甲' });
  }
  // ②时日夹禄
  const luZ = LU[dayGan];
  const luI = ZHI_SEQ.indexOf(luZ);
  const prev = ZHI_SEQ[(luI + 11) % 12], next = ZHI_SEQ[(luI + 1) % 12];
  const clamped = (zhis[2] === prev && zhis[3] === next) || (zhis[2] === next && zhis[3] === prev);
  if (clamped) {
    hits.push({ rank: '时日夹禄', verdict: '日时支夹禄支' + luZ + '——为官必清贵', quote: '時日若逢夾祿位為官必清貴' });
  }
  // ③时日一气（时柱干支同五行且与日干五行同）
  const hourGanWx = GAN_WX[gans[3]];
  if (hourGanWx === dayWx && ZHI_WX[zhis[3]] === dayWx) {
    hits.push({ rank: '时日一气', verdict: '时柱干支与日干同一' + dayWx + '行——为官多显达', quote: '五行時日無相雜為官多顯達' });
  }
  // ④羊刃重重又见煞
  const renZhi = YANGREN[dayGan];
  const renCount = zhis.filter((z) => z === renZhi).length;
  const shaTou = otherGans.some((g) => GAN_WX[g] === guanWx && GAN_SEQ.indexOf(g) % 2 === dayIdx % 2);
  if (renCount >= 2 && shaTou) {
    hits.push({ rank: '羊刃煞', verdict: '羊刃重重又见七煞——大贵登科甲之象', quote: '羊刃重重又見煞大貴登科甲' });
  }
  // ⑤日坐食支又合干
  const heGan = gans.some((g, i) => i !== 2 && HE.some(([a, b]) => (g === a && dayGan === b) || (g === b && dayGan === a)));
  if (ZHI_WX[zhis[2]] === shishenWx && heGan) {
    hits.push({ rank: '日坐食合', verdict: '日坐食神支又逢干合——九卿三公之象', quote: '日坐食支又合干九卿三公' });
  }
  // ⑥时官坐旺
  if (GAN_WX[gans[3]] === guanWx && ZHI_WX[zhis[3]] === guanWx) {
    hits.push({ rank: '时官坐旺', verdict: '时干官星坐官旺之支——子孙成行之象', quote: '時遇官星生旺位子孫成行隊' });
  }
  if (hits.length === 0) return empty;
  const summary = '心镜五七赋批一（结构域，定性注记不评总分）：日坐禄/时日夹禄/时日一气/羊刃煞/日坐食合/时官坐旺';
  return { hits, summary };
}
