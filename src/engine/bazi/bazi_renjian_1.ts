/**
 * B2141 三命通会·人鉴论批一（5 判据）
 * 语证：@456827 段——①「煞印重旺而早入科名」②「比肩重遇宜嗟范子之贫」③「印绶叠逢可比老彭之夀」
 * ④「劫财夺马歳时逢而蓬门瓮牖」⑤「生时若遇刑冲一生屡空」；后接「元妙论（一名碧渊赋一名千里马）」。
 * 判据（结构域，定性注记不评总分）：①七煞（同阴阳克我）透+印透 ②比肩（同阴阳同五行）透≥2
 * ③印透≥2 ④劫财（异阴阳同五行）透于年或时干 ⑤时支与年/日支构成六冲或互刑。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Renjian1Hit { rank: string; verdict: string; quote: string; }
export interface Renjian1Report { hits: Renjian1Hit[]; summary: string | null; }

const GAN_WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const SHENG: Record<string, string> = { 木: '水', 火: '木', 土: '火', 金: '土', 水: '金' };
const KE: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
const GAN_SEQ = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const CHONG: Record<string, string> = { 子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅', 卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳' };
const HUXING: Record<string, string[]> = { 辰: ['辰'], 午: ['午'], 酉: ['酉'], 亥: ['亥'], 寅: ['巳'], 巳: ['寅', '申'], 申: ['巳'], 子: ['卯'], 卯: ['子'], 丑: ['戌', '未'], 戌: ['丑', '未'], 未: ['丑', '戌'] };

export function assessRenjian1(pillars: PillarLite[], dayGan: string): Renjian1Report {
  const empty: Renjian1Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const dayWx = GAN_WX[dayGan];
  const dayIdx = GAN_SEQ.indexOf(dayGan);
  const guanWx = Object.keys(KE).find((k) => KE[k] === dayWx);
  const yinWx = SHENG[dayWx];
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const otherGans = gans.filter((g, i) => i !== 2); // 按索引排除日柱（按值会滤掉所有同字干）
  const hits: Renjian1Hit[] = [];
  // ①杀印相生
  const shaTou = otherGans.some((g) => GAN_WX[g] === guanWx && GAN_SEQ.indexOf(g) % 2 === dayIdx % 2);
  const yinTou = otherGans.some((g) => GAN_WX[g] === yinWx);
  if (shaTou && yinTou) hits.push({ rank: '杀印相生', verdict: '七煞与印绶并透——煞印重旺早入科名', quote: '煞印重旺而早入科名' });
  // ②比肩重遇
  const biCount = otherGans.filter((g) => GAN_WX[g] === dayWx && GAN_SEQ.indexOf(g) % 2 === dayIdx % 2).length;
  if (biCount >= 2) hits.push({ rank: '比肩重遇', verdict: '比肩重遇' + biCount + '位——宜嗟范子之贫', quote: '比肩重遇宜嗟范子之贫' });
  // ③印绶叠逢
  const yinCount = otherGans.filter((g) => GAN_WX[g] === yinWx).length;
  if (yinCount >= 2) hits.push({ rank: '印绶叠逢', verdict: '印绶叠逢' + yinCount + '位——可比老彭之寿', quote: '印绶叠逢可比老彭之夀' });
  // ④劫财透年时
  const jieTou = [gans[0], gans[3]].some((g) => GAN_WX[g] === dayWx && GAN_SEQ.indexOf(g) % 2 !== dayIdx % 2);
  if (jieTou) hits.push({ rank: '劫财透年时', verdict: '劫财透于年/时干——劫财夺马蓬门瓮牖', quote: '劫財奪馬歳時逢而蓬門瓮牖' });
  // ⑤时支刑冲
  const hourZhi = zhis[3];
  const chongHit = [zhis[0], zhis[2]].some((z) => CHONG[z] === hourZhi);
  const xingHit = zhis.slice(0, 3).some((z, i) => (i === 2 ? false : HUXING[hourZhi] && HUXING[hourZhi].includes(z)) || (i !== 2 && HUXING[z] && HUXING[z].includes(hourZhi)));
  if (chongHit || xingHit) hits.push({ rank: '时支刑冲', verdict: '时支遇刑冲——生时刑冲一生屡空', quote: '生時若遇刑沖一生屢空' });
  if (hits.length === 0) return empty;
  const summary = '人鉴论批一（结构域，定性注记不评总分）：杀印相生/比肩重遇/印绶叠逢/劫财透年时/时支刑冲';
  return { hits, summary };
}
