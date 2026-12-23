/**
 * B2081 金鼎神秘赋批六（三命通会卷十二·金鼎神秘赋第六批五判据）
 * 语证①@450019「隂阳纯一者孤」②@450025「支干刑害者疾」③@450031「用神休囚者难求富贵」
 * 语证④@450040「秀气浅薄者多是艺术」⑤@450079「驿马冲击驰驱红尘之客」
 * 判据（定性注记不评总分）：
 * ①阴阳纯一——四柱天干全阴（乙丁己辛癸）或全阳（甲丙戊庚壬）且地支对应全阴支/全阳支（干支阴阳纯一）→孤定性。注意：jinding_2 累犯纯阳（四干全阳→空门）与 jinding_1 纯阳语境——本条干支**同气纯一**口径更严（支也须全同阴/阳），首批。
 * ②支干刑害——柱中地支相刑（寅巳申/丑戌未不全但二支刑：寅巳/巳申/丑戌/戌未）或相害（子未/丑午/寅巳/卯辰/申亥/酉戌）≥2 组→疾定性。
 * ③用神休囚——日主休囚（月支克泄日干五行+无根）→难求富贵定性。
 * ④秀气浅薄——四柱仅日支一点生扶日主（印或根仅 1 处）且其余全克泄→多是艺术定性。
 * ⑤驿马冲击——年支或日支驿马（申子辰马寅/寅午戌马申/巳酉丑马亥/亥卯未马巳）与月支/时支相冲→驰驱红尘定性。
 * 查重（2026-10-04）：纯阳——jinding_2（四干全阳）/liushi_rishiduan——干支同气纯一口径首批；刑害——xiaoxi/kongwang 域总表——「支干刑害者疾」断语首批；休囚——wuxing_shidi 四时旺衰域——「用神休囚难求富贵」断语首批；秀气——geju 域——「秀气浅薄艺术」断语首批；驿马——jiechi_qianlima/shensha 域——「驿马冲击红尘」冲位断语首批。
 * 诚实不实装：①金水闲慢落魄清贫（@450069 五行气质域批七候选）②魁罡重犯屠宰（@450089 魁罡域批七候选）③酉戌重逢奴仆（@450099 批七候选）④纯阳独尅/满盘印绶（批七候选）⑤年月并伤/年时并伤/年冲日/时冲年/破命破月破日破时破胎（六亲冲域批七候选）⑥官印弱强/禄马朝元鼎鼐神仙（@450300 批七候选）⑦财富段（@450430 批七候选）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Jinding6Hit { rank: string; verdict: string; quote: string; }
export interface Jinding6Report { hits: Jinding6Hit[]; summary: string | null; }

const Q1 = '隂阳纯一者孤';
const Q2 = '支干刑害者疾';
const Q3 = '用神休囚者难求富贵';
const Q4 = '秀气浅薄者多是艺术';
const Q5 = '驿马冲击驰驱红尘';

const GAN_WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const ZHI_WX: Record<string, string> = { 寅: '木', 卯: '木', 巳: '火', 午: '火', 辰: '土', 戌: '土', 丑: '土', 未: '土', 申: '金', 酉: '金', 亥: '水', 子: '水' };
const YANG_GAN = ['甲', '丙', '戊', '庚', '壬'];
const YIN_GAN = ['乙', '丁', '己', '辛', '癸'];
const YANG_ZHI = ['子', '寅', '辰', '午', '申', '戌'];
const YIN_ZHI = ['丑', '卯', '巳', '未', '酉', '亥'];
const XING_PAIR = ['寅巳', '巳申', '丑戌', '戌未'];
const HAI_PAIR = ['子未', '丑午', '寅巳', '卯辰', '申亥', '酉戌'];
const YI_MA: Record<string, string> = { 子: '寅', 辰: '寅', 申: '寅', 午: '申', 寅: '申', 戌: '申', 巳: '亥', 酉: '亥', 丑: '亥', 卯: '巳', 未: '巳', 亥: '巳' };

export function assessJinding6(pillars: PillarLite[], dayGan: string, monthZhi: string): Jinding6Report {
  const empty: Jinding6Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const hits: Jinding6Hit[] = [];
  // ①阴阳纯一（干支同气全阳或全阴）
  const allYang = gans.every((g) => YANG_GAN.includes(g)) && zhis.every((z) => YANG_ZHI.includes(z));
  const allYin = gans.every((g) => YIN_GAN.includes(g)) && zhis.every((z) => YIN_ZHI.includes(z));
  if (allYang || allYin) {
    hits.push({ rank: '阴阳纯一', verdict: (allYang ? '四柱干支全阳' : '四柱干支全阴') + '——阴阳纯一者孤定性', quote: Q1 });
  }
  // ②支干刑害（二支刑或害 ≥2 组）
  let xhCount = 0;
  for (let i = 0; i < 4; i++) {
    for (let j = i + 1; j < 4; j++) {
      const p1 = zhis[i] + zhis[j], p2 = zhis[j] + zhis[i];
      if (XING_PAIR.includes(p1) || XING_PAIR.includes(p2) || HAI_PAIR.includes(p1) || HAI_PAIR.includes(p2)) xhCount++;
    }
  }
  if (xhCount >= 2) {
    hits.push({ rank: '支干刑害', verdict: '地支刑/害 ' + xhCount + ' 组——支干刑害者疾定性', quote: Q2 });
  }
  // ③用神休囚（月支克泄日干+日主无根）
  const dWx = GAN_WX[dayGan];
  const mWx = ZHI_WX[monthZhi];
  const keXie = (mWx === '金' && dWx === '木') || (mWx === '木' && dWx === '土') || (mWx === '土' && dWx === '水') || (mWx === '水' && dWx === '火') || (mWx === '火' && dWx === '金') || (mWx === '木' && dWx === '木') || (dWx === '木' && mWx === '水') || (dWx === '火' && mWx === '木') || (dWx === '土' && mWx === '火') || (dWx === '金' && mWx === '土') || (dWx === '水' && mWx === '金');
  const hasRoot = gans.some((g, i) => i !== 2 && GAN_WX[g] === dWx) || zhis.some((z) => ZHI_WX[z] === dWx);
  if (keXie && !hasRoot) {
    hits.push({ rank: '用神休囚', verdict: '日主' + dayGan + '（' + dWx + '）月支' + monthZhi + '休囚无根——用神休囚难求富贵定性', quote: Q3 });
  }
  // ④秀气浅薄（生扶日主仅 1 处+其余克泄）
  const yinWx = dWx === '木' ? '水' : dWx === '火' ? '木' : dWx === '土' ? '火' : dWx === '金' ? '土' : '金';
  let support = 0;
  gans.forEach((g, i) => { if (i !== 2 && (GAN_WX[g] === yinWx || GAN_WX[g] === dWx)) support++; });
  zhis.forEach((z) => { if (ZHI_WX[z] === yinWx || ZHI_WX[z] === dWx) support++; });
  if (support === 1) {
    hits.push({ rank: '秀气浅薄', verdict: '四柱生扶日主仅 ' + support + ' 处——秀气浅薄多是艺术定性', quote: Q4 });
  }
  // ⑤驿马冲击（年/日驿马被月/时冲）
  const ZHI_C = '子丑寅卯辰巳午未申酉戌亥';
  const ma1 = YI_MA[zhis[0]], ma2 = YI_MA[zhis[2]];
  let maChong = '';
  for (const ma of [ma1, ma2]) {
    if (!ma) continue;
    for (const z of [zhis[1], zhis[3]]) {
      if ((ZHI_C.indexOf(ma) + 6) % 12 === ZHI_C.indexOf(z)) maChong = ma + '被' + z + '冲';
    }
  }
  if (maChong) {
    hits.push({ rank: '驿马冲击', verdict: '驿马' + maChong + '——驰驱红尘之客定性', quote: Q5 });
  }
  if (hits.length === 0) return empty;
  const summary = '金鼎神秘赋批六（定性注记不评总分）：阴阳纯一/支干刑害/用神休囚/秀气浅薄/驿马冲击';
  return { hits, summary };
}
