/**
 * B2077 金鼎神秘赋批四（三命通会卷十二·金鼎神秘赋第四批五判据）
 * 语证①@449935「宅墓受煞门户多破」②@449943「时落天中子少」③@449949「合逢干头妻多」
 * 语证④@449975「日临絶位纵妻无恙亦多离」⑤@450049「刑尅互见身旺定作军徒」
 * 判据（定性注记不评总分）：
 * ①宅墓受煞——年支（宅墓位）与日支相冲（受煞）→门户多破定性。
 * ②时落天中——时支为旬空（天中=空亡）→子少定性（kongwang 统一域+jinding_2 日时空亡——本条「时落天中」单指时支单点口径首批）。
 * ③合逢干头——日干与他柱天干五合（甲己/乙庚/丙辛/丁壬/戊癸）≥2 组→妻多定性。
 * ④日临絶位——日支为日干十二长生絶位（甲絶申/乙絶酉/丙戊絶亥/丁己絶子/庚絶寅/辛絶卯/壬絶巳/癸絶午）→纵妻无恙亦多离定性。
 * ⑤刑尅互见身旺军徒——柱中寅巳申或丑戌未三刑全+日主得令/禄旺（身旺）→定作军徒定性；辰戌相加（辰+戌同见）→狱吏定性（双 rank）。
 * 查重（2026-10-04）：宅墓——jinsheng 域无宅墓受煞细法——首批；天中——kongwang 统一域（B1871）+jinding_2（B2073）——「时落天中子少」单点断语首批；干五合——xiaoxi/合婚域总表——「合逢干头妻多」断语首批；絶位——shishen/十二长生域——「日临絶位多离」断语首批；三刑——jinsheng_4 三刑失合（B2067）——「身旺定作军徒」断语首批；辰戌——jinding_1 已有魁罡？无——辰戌相加狱吏首批。
 * 诚实不实装：①年中无气防散失元基（@449955 无气域批五候选）②月内逢空门户消索（@449965 批五候选）③时在墓中后嗣不顺（@449986 批五候选）④合地秀贵/得天时荣/五行无气贫/四柱有伤贱/阴阳纯一孤/支干刑害疾/用神休囚难/秀气浅薄艺术（@450007~ 批五候选）⑤金水闲慢清贫/驿马冲击红尘/魁罡屠宰/酉戌奴仆（@450069~ 批五候选）⑥子午双包/干支一气/纯阳独尅/满盘印绶（已装/批五候选）⑦年月并伤/年时并伤/年冲日/时冲年/破命破月破日破时破胎（六亲冲域批五候选）⑧官印弱强/禄马朝元（@450300 批五候选）⑨财富段（@450430 批五候选）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Jinding4Hit { rank: string; verdict: string; quote: string; }
export interface Jinding4Report { hits: Jinding4Hit[]; summary: string | null; }

const Q1 = '宅墓受煞门户多破';
const Q2 = '时落天中';
const Q3 = '合逢干头妻多';
const Q4 = '日临絶位纵妻无恙亦多离';
const Q5 = '刑尅互见身旺定作军徒';

const JUE: Record<string, string> = { 甲: '申', 乙: '酉', 丙: '亥', 戊: '亥', 丁: '子', 己: '子', 庚: '寅', 辛: '卯', 壬: '巳', 癸: '午' };
const SAN_XING_1 = ['寅', '巳', '申'];
const SAN_XING_2 = ['丑', '戌', '未'];
const GAN_HE: Record<string, string> = { 甲: '己', 己: '甲', 乙: '庚', 庚: '乙', 丙: '辛', 辛: '丙', 丁: '壬', 壬: '丁', 戊: '癸', 癸: '戊' };

export function assessJinding4(pillars: PillarLite[], dayGan: string, monthZhi: string): Jinding4Report {
  const empty: Jinding4Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const hits: Jinding4Hit[] = [];
  void monthZhi;

  // ①宅墓受煞（年支与日支相冲）
  const ZHI_C = '子丑寅卯辰巳午未申酉戌亥';
  if ((ZHI_C.indexOf(zhis[0]) + 6) % 12 === ZHI_C.indexOf(zhis[2])) {
    hits.push({ rank: '宅墓受煞', verdict: '年支' + zhis[0] + '冲日支' + zhis[2] + '（宅墓位受煞）——门户多破定性', quote: Q1 });
  }
  // ②时落天中（时支落旬空，旬空由日柱推）
  const dGi = '甲乙丙丁戊己庚辛壬癸'.indexOf(dayGan);
  const dZi = ZHI_C.indexOf(zhis[2]);
  if (dGi >= 0 && dZi >= 0 && (dZi - dGi + 12) % 2 === 0) {
    const xunIdx = (((dZi - dGi + 12) % 12) / 2) % 6;
    const kong = [ZHI_C[(10 + xunIdx * 2) % 12], ZHI_C[(11 + xunIdx * 2) % 12]];
    if (kong.includes(zhis[3])) {
      hits.push({ rank: '时落天中', verdict: '时支' + zhis[3] + '落日柱旬空（空' + kong.join('') + '）——时落天中子少定性', quote: Q2 });
    }
  }
  // ③合逢干头（日干与他柱干五合≥2 组）
  const hePartners = GAN_HE[dayGan];
  const heCount = gans.filter((g, i) => i !== 2 && g === hePartners).length;
  if (hePartners && heCount >= 2) {
    hits.push({ rank: '合逢干头', verdict: '日干' + dayGan + '与他柱天干五合 ' + heCount + ' 组——合逢干头妻多定性', quote: Q3 });
  }
  // ④日临絶位（日支为日干絶位）
  if (JUE[dayGan] === zhis[2]) {
    hits.push({ rank: '日临絶位', verdict: '日干' + dayGan + '坐絶位' + zhis[2] + '——纵妻无恙亦多离定性', quote: Q4 });
  }
  // ⑤刑尅互见身旺军徒 + 辰戌相加狱吏
  const sx1 = SAN_XING_1.every((z) => zhis.includes(z));
  const sx2 = SAN_XING_2.every((z) => zhis.includes(z));
  // B4004：日干禄位三元链尾部不再兜「子」—— 未知日干会被判“身旺”（旧写法：癸→子，但**非法日干也落子**），
  // 而“身旺”会直接推出「刑尅互见」这类结论。现未知日干 ⇒ 禄位空 ⇒ 不判身旺。
  const luZhi = dayGan === '甲' ? '寅' : dayGan === '乙' ? '卯' : dayGan === '丙' || dayGan === '戊' ? '巳'
    : dayGan === '丁' || dayGan === '己' ? '午' : dayGan === '庚' ? '申' : dayGan === '辛' ? '酉'
      : dayGan === '壬' ? '亥' : dayGan === '癸' ? '子' : '';
  const shenWang = !!luZhi && zhis.includes(luZhi);
  if ((sx1 || sx2) && shenWang) {
    hits.push({ rank: '刑尅互见', verdict: (sx1 ? '寅巳申' : '丑戌未') + '三刑全+日主禄旺（身旺）——刑尅互见定作军徒定性', quote: Q5 });
  }
  if (zhis.includes('辰') && zhis.includes('戌')) {
    hits.push({ rank: '辰戌相加', verdict: '辰戌同见（天罗地网）——有损断为狱吏定性', quote: Q5 });
  }

  if (hits.length === 0) return empty;
  const summary = '金鼎神秘赋批四（定性注记不评总分）：宅墓受煞/时落天中/合逢干头/日临絶位/刑尅互见/辰戌相加';
  return { hits, summary };
}
