/**
 * B2083 金鼎神秘赋批七（三命通会卷十二·金鼎神秘赋第七批四判据）
 * 语证①@450069「金水闲慢落魄清贫之人」②@450089「魁罡重犯生于屠宰之家」
 * 语证③@450099「酉戌重逢身作奴仆之下」④@450040「秀气浅薄者多是艺术」（五行气质段收尾并入：金水日主+无火炼/无土生→闲慢清贫）
 * 判据（定性注记不评总分）：
 * ①金水闲慢——日干或日支属金或水，四柱无火（金无炼/水无暖）且无土印生扶→落魄清贫定性（五行气质域首批；wuxing_shidi 四时域语境不同）。
 * ②魁罡重犯——庚辰/庚戌/壬辰/戊戌四魁罡日，四柱中魁罡干支组合（庚辰/庚戌/壬辰/戊戌 柱）≥2 →屠宰定性（魁罡域首批；shensha 域单点语境不同）。
 * ③酉戌重逢——四柱地支酉+戌同见且≥2 支（酉戌或 2 酉 1 戌/1 酉 2 戌）→奴仆定性（六冲总表/害表——「酉戌重逢身作奴仆」断语首批）。
 * ④纯阳独尅——四柱全阳且日主无印无根（独受克泄）→孤尅定性（jinding_2 纯阳空门语境不同；jinding_6 阴阳纯一含支；本条全阳+独尅双条件首批）。
 * 查重（2026-10-04）：金水气质——wuxing_shidi——无火无土+清贫断语首批；魁罡——shensha 库单点——重犯≥2 口径首批；酉戌——害/穿表——奴仆断语首批；纯阳——jinding_2（空门）/jinding_6（干支同气纯一）——独尅双条件首批。
 * 诚实不实装：①满盘印绶（@4501xx 后段批八候选）②年月并伤/年时并伤/年冲日/时冲年/破命破月破日破时破胎（六亲冲域批八候选）③官印弱强/禄马朝元（@450300 批八候选）④财富段（@450430 批八候选）⑤子午双包/干支一气（B2075 已实装勿重复）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Jinding7Hit { rank: string; verdict: string; quote: string; }
export interface Jinding7Report { hits: Jinding7Hit[]; summary: string | null; }

const Q1 = '金水闲慢落魄清贫';
const Q2 = '魁罡重犯生于屠宰';
const Q3 = '酉戌重逢身作奴仆';
const Q4 = '隂阳纯一者孤';

const GAN_WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const ZHI_WX: Record<string, string> = { 寅: '木', 卯: '木', 巳: '火', 午: '火', 辰: '土', 戌: '土', 丑: '土', 未: '土', 申: '金', 酉: '金', 亥: '水', 子: '水' };
const KUI_GANG = ['庚辰', '庚戌', '壬辰', '戊戌'];
const YANG_GAN = ['甲', '丙', '戊', '庚', '壬'];

export function assessJinding7(pillars: PillarLite[], dayGan: string, monthZhi: string): Jinding7Report {
  const empty: Jinding7Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const hits: Jinding7Hit[] = [];
  // ①金水闲慢（日主金/水+四柱无火+无土印）
  const dWx = GAN_WX[dayGan];
  const wxSet = new Set<string>();
  gans.forEach((g) => wxSet.add(GAN_WX[g]));
  zhis.forEach((z) => wxSet.add(ZHI_WX[z]));
  if ((dWx === '金' || dWx === '水') && !wxSet.has('火') && !wxSet.has('土')) {
    hits.push({ rank: '金水闲慢', verdict: '日主' + dayGan + '（' + dWx + '）四柱无火无土——金水闲慢落魄清贫定性', quote: Q1 });
  }
  // ②魁罡重犯（魁罡柱≥2）
  const kgCount = pillars.filter((p) => KUI_GANG.includes(p.gan + p.zhi)).length;
  if (kgCount >= 2) {
    hits.push({ rank: '魁罡重犯', verdict: '魁罡柱 ' + kgCount + ' 重——魁罡重犯生于屠宰定性', quote: Q2 });
  }
  // ③酉戌重逢（酉+戌≥2 支）
  const youCount = zhis.filter((z) => z === '酉').length;
  const xuCount = zhis.filter((z) => z === '戌').length;
  if (youCount >= 1 && xuCount >= 1 && youCount + xuCount >= 2) {
    hits.push({ rank: '酉戌重逢', verdict: '酉 ' + youCount + ' 支+戌 ' + xuCount + ' 支——酉戌重逢身作奴仆定性', quote: Q3 });
  }
  // ④纯阳独尅（四干全阳+日主无印无根）
  const allYangGan = gans.every((g) => YANG_GAN.includes(g));
  const yinWx = dWx === '木' ? '水' : dWx === '火' ? '木' : dWx === '土' ? '火' : dWx === '金' ? '土' : '金';
  const hasYin = gans.some((g, i) => i !== 2 && GAN_WX[g] === yinWx) || zhis.some((z) => ZHI_WX[z] === yinWx);
  const hasRoot = gans.some((g, i) => i !== 2 && GAN_WX[g] === dWx) || zhis.some((z) => ZHI_WX[z] === dWx);
  if (allYangGan && !hasYin && !hasRoot) {
    hits.push({ rank: '纯阳独尅', verdict: '四干全阳+日主' + dayGan + '无印无根独受克泄——孤尅定性', quote: Q4 });
  }
  if (hits.length === 0) return empty;
  const summary = '金鼎神秘赋批七（定性注记不评总分）：金水闲慢/魁罡重犯/酉戌重逢/纯阳独尅';
  return { hits, summary };
}
