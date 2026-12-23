/**
 * B2093 金鼎神秘赋批十二（兵卒段 4 判据）
 * 语证①@450614「局中煞重而干支不等象内贵轻而主夲破伤」②@450632「甲见卯支丙临三丁之地辛向亥地壬家二癸之乡」③@450652「乙丁逢蛇戊土奔马此乃悬针羊刃」④@450680「悬针遇吉煞相扶羊刃有贵神相助」⑤@450696「从行伍而有权禄自兵卒而任总戎」
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Jinding12Hit { rank: string; verdict: string; quote: string; }
export interface Jinding12Report { hits: Jinding12Hit[]; summary: string | null; }

const GAN_WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
// 七杀：克我同性（日干阳→克我阳；日干阴→克我阴）
const QISHA: Record<string, string> = { 甲: '庚', 乙: '辛', 丙: '壬', 丁: '癸', 戊: '甲', 己: '乙', 庚: '丙', 辛: '丁', 壬: '戊', 癸: '己' };
// 五阳干阳刃支（阴干无刃不判）
const YANGREN: Record<string, string> = { 甲: '卯', 丙: '午', 戊: '午', 庚: '酉', 壬: '子' };
// 天乙贵人支（按日干）
const GUIZHI: Record<string, string[]> = { 甲: ['丑', '未'], 戊: ['丑', '未'], 庚: ['丑', '未'], 乙: ['子', '申'], 己: ['子', '申'], 丙: ['亥', '酉'], 丁: ['亥', '酉'], 辛: ['寅', '午'], 壬: ['巳', '卯'], 癸: ['巳', '卯'] };
// 悬针支（甲辛干见批十一，此批取支位）：卯午申
const XUANZHEN_ZHI = ['卯', '午', '申'];

export function assessJinding12(pillars: PillarLite[], dayGan: string, monthZhi: string): Jinding12Report {
  const empty: Jinding12Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const dayWx = GAN_WX[dayGan];
  const shaGan = QISHA[dayGan];
  const shaCnt = gans.filter((g) => g === shaGan).length;
  const hits: Jinding12Hit[] = [];
  // ①局中煞重：七杀干透 ≥2
  const shaHeavy = shaCnt >= 2;
  if (shaHeavy) {
    hits.push({ rank: '局中煞重', verdict: '七杀' + shaGan + '干透 ' + shaCnt + ' 位——局中煞重而干支不等', quote: '局中煞重而干支不等' });
  }
  // ②主本破伤：煞重成立且日主无印无比劫（他柱）——印五行=生我者（反查 SHENG）
  if (shaHeavy) {
    const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
    const yinWx2 = Object.keys(SHENG).find((k) => SHENG[k] === dayWx) || '';
    const hasYin = gans.filter((g) => g !== dayGan && GAN_WX[g] === yinWx2).length >= 1;
    const hasBiJie = gans.filter((g) => g !== dayGan && GAN_WX[g] === dayWx).length >= 1;
    if (!hasYin && !hasBiJie) {
      hits.push({ rank: '主本破伤', verdict: '煞重而日主无印比帮身——象内贵轻而主夲破伤', quote: '象内贵轻而主夲破伤' });
    }
  }
  // ③羊刃有贵神相助：阳刃支在柱+天乙贵支在柱（五阳干）
  const renZhi = YANGREN[dayGan] || '';
  const guiList = GUIZHI[dayGan] || [];
  const hasRen = renZhi ? zhis.includes(renZhi) : false;
  const hasGui = zhis.some((z) => guiList.includes(z));
  if (hasRen && hasGui) {
    hits.push({ rank: '羊刃贵助', verdict: '阳刃' + renZhi + '与贵支' + guiList.filter((z) => zhis.includes(z)).join('') + '同柱组——羊刃有贵神相助，从行伍而有权禄', quote: '羊刃有贵神相助' });
  }
  // ④悬针遇吉煞相扶：悬针支在柱+七杀透 ≥1
  const hasXzZhi = zhis.some((z) => XUANZHEN_ZHI.includes(z));
  if (hasXzZhi && shaCnt >= 1) {
    hits.push({ rank: '悬针煞扶', verdict: '悬针支在柱而七杀透干——悬针遇吉煞相扶，防中有吉', quote: '悬针遇吉煞相扶' });
  }
  if (hits.length === 0) return empty;
  const summary = '金鼎神秘赋批十二（定性注记不评总分）：局中煞重/主本破伤/羊刃贵助/悬针煞扶';
  return { hits, summary };
}
