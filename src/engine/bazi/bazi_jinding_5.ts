/**
 * B2079 金鼎神秘赋批五（三命通会卷十二·金鼎神秘赋第五批五判据）
 * 语证①@449955「年中无气防而散失元基」②@449965「月内逢空门户消索不立」③@449986「时在墓中后嗣有时也不顺」
 * 语证④@449997「合地秀者贵得天时者荣」⑤@450007「五行无气者贫四柱有伤者贱」
 * 判据（定性注记不评总分）：①年中无气（年干无根+月支克泄）②月内逢空（月支落日柱旬空）③时在墓中（时支=日干墓库）
 * ④合地秀（地支六合≥2组→贵）+得天生（月支旺气生/同日干→荣，双 rank）⑤五行无气（缺整行+日主无印无根→贫/贱）。
 * 查重：无气（wuxing_shidi 四时域）——年干断语首批；月逢空——kongwang+jinding_2——月支单点门户断语首批；墓库——shishen 域——时支断语首批；
 * 六合——合婚域总表——「合地秀者贵」断语首批；五行缺行——wuxing 域——贫贱断语首批。
 * 诚实不实装：阴阳纯一孤/支干刑害疾/用神休囚/秀气浅薄/金水闲慢/驿马/魁罡/酉戌/纯阳独尅/满盘印绶/六亲冲/禄马朝元/财富段——批六候选。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Jinding5Hit { rank: string; verdict: string; quote: string; }
export interface Jinding5Report { hits: Jinding5Hit[]; summary: string | null; }

const Q1 = '年中无气防而散失元基';
const Q2 = '月内逢空门户消索';
const Q3 = '时在墓中后嗣';
const Q4 = '合地秀者贵';
const Q5 = '五行无气者贫';

const GAN_WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const ZHI_WX: Record<string, string> = { 寅: '木', 卯: '木', 巳: '火', 午: '火', 辰: '土', 戌: '土', 丑: '土', 未: '土', 申: '金', 酉: '金', 亥: '水', 子: '水' };
const MU_KU: Record<string, string> = { 甲: '未', 乙: '戌', 丙: '戌', 丁: '丑', 戊: '戌', 己: '丑', 庚: '丑', 辛: '辰', 壬: '辰', 癸: '未' };
const LIU_HE: Record<string, string> = { 子: '丑', 丑: '子', 寅: '亥', 亥: '寅', 卯: '戌', 戌: '卯', 辰: '酉', 酉: '辰', 巳: '申', 申: '巳', 午: '未', 未: '午' };
const KE_XIE: Record<string, string[]> = { 金: ['木'], 木: ['土'], 土: ['水'], 水: ['火'], 火: ['金'] };

export function assessJinding5(pillars: PillarLite[], dayGan: string, monthZhi: string): Jinding5Report {
  const empty: Jinding5Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const hits: Jinding5Hit[] = [];
  // ①年中无气
  const yWx = GAN_WX[gans[0]];
  const rooted = zhis.some((z) => ZHI_WX[z] === yWx) || gans.slice(1).some((g) => GAN_WX[g] === yWx);
  const mWx = ZHI_WX[monthZhi];
  if (yWx && !rooted && (KE_XIE[mWx] || []).includes(yWx)) {
    hits.push({ rank: '年中无气', verdict: '年干' + gans[0] + '（' + yWx + '）四柱无根+月支' + monthZhi + '克泄——散失元基定性', quote: Q1 });
  }
  // ②月内逢空（月支落日柱旬空）
  const ZHI_C = '子丑寅卯辰巳午未申酉戌亥';
  const GAN_C = '甲乙丙丁戊己庚辛壬癸';
  const dGi = GAN_C.indexOf(dayGan);
  const dZi = ZHI_C.indexOf(zhis[2]);
  if (dGi >= 0 && dZi >= 0 && (dZi - dGi + 12) % 2 === 0) {
    const xunIdx = (((dZi - dGi + 12) % 12) / 2) % 6;
    const kong = [ZHI_C[(10 + xunIdx * 2) % 12], ZHI_C[(11 + xunIdx * 2) % 12]];
    if (kong.includes(zhis[1])) {
      hits.push({ rank: '月内逢空', verdict: '月支' + zhis[1] + '落日柱旬空（空' + kong.join('') + '）——门户消索不立定性', quote: Q2 });
    }
  }
  // ③时在墓中
  if (MU_KU[dayGan] === zhis[3]) {
    hits.push({ rank: '时在墓中', verdict: '时支' + zhis[3] + '为日干' + dayGan + '墓库——后嗣有时也不顺定性', quote: Q3 });
  }
  // ④合地秀+得天生
  let hePairs = 0;
  const used = new Set<number>();
  for (let i = 0; i < 4; i++) {
    if (used.has(i)) continue;
    for (let j = i + 1; j < 4; j++) {
      if (used.has(j)) continue;
      if (LIU_HE[zhis[i]] === zhis[j]) { hePairs++; used.add(i); used.add(j); break; }
    }
  }
  if (hePairs >= 2) hits.push({ rank: '合地秀', verdict: '地支六合 ' + hePairs + ' 组——合地秀者贵定性', quote: Q4 });
  const dWx = GAN_WX[dayGan];
  const WANG: Record<string, string[]> = { 木: ['寅', '卯'], 火: ['巳', '午'], 土: ['辰', '戌', '丑', '未'], 金: ['申', '酉'], 水: ['亥', '子'] };
  if ((WANG[dWx] || []).includes(monthZhi) || mWx === dWx) {
    hits.push({ rank: '得天生', verdict: '月支' + monthZhi + '得' + dayGan + '（' + dWx + '）时令旺气——得天时者荣定性', quote: Q4 });
  }
  // ⑤五行无气（缺整行+无印+无根）
  const wxSet = new Set<string>();
  gans.forEach((g) => wxSet.add(GAN_WX[g]));
  zhis.forEach((z) => wxSet.add(ZHI_WX[z]));
  const missing = ['木', '火', '土', '金', '水'].filter((w) => !wxSet.has(w));
  const yinWx = dWx === '木' ? '水' : dWx === '火' ? '木' : dWx === '土' ? '火' : dWx === '金' ? '土' : '金';
  const hasYin = gans.some((g, i) => i !== 2 && GAN_WX[g] === yinWx) || zhis.some((z) => ZHI_WX[z] === yinWx);
  const hasRoot = gans.some((g, i) => i !== 2 && GAN_WX[g] === dWx) || zhis.some((z) => ZHI_WX[z] === dWx);
  if (missing.length >= 1 && !hasYin && !hasRoot) {
    hits.push({ rank: '五行无气', verdict: '四柱缺' + missing.join('') + '行+日主无印无比劫根——五行无气者贫/四柱有伤者贱定性', quote: Q5 });
  }
  if (hits.length === 0) return empty;
  const summary = '金鼎神秘赋批五（定性注记不评总分）：年中无气/月内逢空/时在墓中/合地秀得天生/五行无气';
  return { hits, summary };
}
