/**
 * B2059 真宝赋批九（三命通会卷十二·真宝赋收尾批：土重厚载/木盛土厚/土居坤艮/刃禄马三奇/财星变德坐煞五判据）
 * 语证①@445969「土重而支神厚载畏元武而喜青龙格局茍逢必膺大贵」
 * 语证②@446048「木盛而土厚逢荧顺东方而行坤地柱运顺和定显功名」
 * 语证③@446124「土多而居坤艮之上则天道下济而光眀」
 * 语证④@446205「刃逢禄马三竒得令透财为公侯一品之贵」
 * 语证⑤@446260「财星变徳而坐煞李靖兼文武全材」
 * 判据（定性注记不评总分）：
 * ①土重厚载——戊己日+天干戊己再现（≥1）+支土重叠（辰戌丑未巳午≥2）→ 坤之大德合无疆大贵定性（忌壬癸喜甲乙运不注）。
 * ②木盛土厚——岁月干见甲乙一气+支土重叠（辰戌丑未巳午≥2）+支见寅午戌一字（原注「却得寅午戌一字顺东方」）→ 木愈盛土愈厚功名定性。
 * ③土居坤艮——戊己居岁月时干+支土有根≥1+月支寅（艮山）→ 山止内顺外谦贵显亨通定性。
 * ④刃禄马透财——刃支（阳刃）+禄支（日干禄）俱见+财透（原文三奇得令简化为禄刃俱见，诚实登记简化）→ 公侯一品定性。
 * ⑤财星变德坐煞——财透+日支藏煞（原文例：丙申日申藏壬煞；德秀变德细法诚实不实装，简化为财透坐煞）→ 文武全材定性（生旺无劫夺简化不注）。
 * 查重（2026-10-04）：德秀已有 bazi_dexiu_chongya 域——本批「财透+日支藏煞」真宝赋语境不同（德秀变德细法不实装诚实登记）；土厚/坤艮/刃禄马均首批。
 * 诚实不实装：①忌壬癸喜甲乙运（岁运）②「四九上下应之」数应③「畏元武喜青龙」方位吉凶细法④三奇得令完整定义（简化为禄刃俱见）⑤财星变德德秀气推演（dexiu_chongya 域另批细化）⑥「值生旺无劫夺武则锄强殄暴文则胙土分茅」⑦煞刃得印相资汲黯耳目（与 B2057 财生煞助印域近——印透+煞刃全另批）⑧伤带财印兼生旺持纲持纪（伤官格域另批）⑨柱均火土逢木气（食伤印官连环另批）⑩王曾官印带食/叶正印星自官自禄（命例另批）⑪身旺无财官技艺僧流（人格论断）⑫女人犯二德凤诰（二德域另批）⑬末段万公总评（非判据）——真宝赋至此收尾，下批转金声玉振赋。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Zhenbao9Hit { rank: string; verdict: string; quote: string; }
export interface Zhenbao9Report { hits: Zhenbao9Hit[]; summary: string | null; }

const Q1 = '土重而支神厚载畏元武而喜青龙格局茍逢必膺大贵';
const Q2 = '木盛而土厚逢荧顺东方而行坤地柱运顺和定显功名';
const Q3 = '土多而居坤艮之上则天道下济而光眀';
const Q4 = '刃逢禄马三竒得令透财为公侯一品之贵';
const Q5 = '财星变徳而坐煞李靖兼文武全材';

const WU: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const KE: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const YIN_YANG: Record<string, number> = { 甲: 1, 丙: 1, 戊: 1, 庚: 1, 壬: 1, 乙: 0, 丁: 0, 己: 0, 辛: 0, 癸: 0 };
const YANGREN: Record<string, string> = { 甲: '卯', 丙: '午', 戊: '午', 庚: '酉', 壬: '子' };
const LU: Record<string, string> = { 甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳', 己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子' };
const TU_ZHI = ['辰', '戌', '丑', '未', '巳', '午'];
const ZHI_CANG: Record<string, string[]> = {
  子: ['癸'], 丑: ['己', '癸'], 寅: ['甲', '丙'], 卯: ['乙'], 辰: ['戊', '乙'],
  巳: ['丙', '庚'], 午: ['丁', '己'], 未: ['己', '丁'], 申: ['庚', '壬'], 酉: ['辛'],
  戌: ['戊', '辛'], 亥: ['壬', '甲'],
};

function shiShen(dayGan: string, other: string): string {
  const dw = WU[dayGan], ow = WU[other];
  const same = YIN_YANG[dayGan] === YIN_YANG[other];
  if (ow === dw) return same ? '比肩' : '劫财';
  if (SHENG[dw] === ow) return same ? '食神' : '伤官';
  if (KE[dw] === ow) return same ? '偏财' : '正财';
  if (KE[ow] === dw) return same ? '七煞' : '正官';
  return same ? '偏印' : '正印';
}

export function assessZhenbao9(pillars: PillarLite[], dayGan: string, monthZhi: string): Zhenbao9Report {
  const empty: Zhenbao9Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const otherGans = gans.filter((_, i) => i !== 2);
  const shiShens = otherGans.map((g) => shiShen(dayGan, g));
  const hits: Zhenbao9Hit[] = [];
  const has = (s: string) => shiShens.includes(s);
  void monthZhi;
  const isWuJi = dayGan === '戊' || dayGan === '己';
  const tuZhiCnt = zhis.filter((z) => TU_ZHI.includes(z)).length;
  const ganWuJiCnt = otherGans.filter((g) => g === '戊' || g === '己').length;

  // ①土重厚载（戊己日+干戊己再现+支土≥2）
  if (isWuJi && ganWuJiCnt >= 1 && tuZhiCnt >= 2) {
    hits.push({ rank: '土重厚载', verdict: '戊己日+干戊己再现+' + tuZhiCnt + '支土重叠——德合无疆坤之大象大贵定性（忌壬癸喜甲乙运不注）', quote: Q1 });
  }
  // ②木盛土厚（岁月干甲乙+支土≥2+寅午戌一字）
  const muGan = (gans[0] === '甲' || gans[0] === '乙' ? 1 : 0) + (gans[1] === '甲' || gans[1] === '乙' ? 1 : 0);
  const xhd = ['寅', '午', '戌'].some((z) => zhis.includes(z));
  if (muGan >= 1 && tuZhiCnt >= 2 && xhd) {
    hits.push({ rank: '木盛土厚', verdict: '甲乙一气+' + tuZhiCnt + '支土重叠+寅午戌一字（顺东方木得地行坤地土得位）——功名定性', quote: Q2 });
  }
  // ③土居坤艮（戊己居岁月时干+支土根≥1+月支寅）
  if (ganWuJiCnt >= 1 && tuZhiCnt >= 1 && zhis[1] === '寅') {
    hits.push({ rank: '土居坤艮', verdict: '戊己居岁月时干+支土有根+月支寅（艮山坤地山止内顺外谦）——贵显亨通定性', quote: Q3 });
  }
  // ④刃禄马透财（刃支+禄支俱见+财透；三奇得令简化为禄刃俱见）
  const hasCai = has('正财') || has('偏财');
  const renZhi = YANGREN[dayGan] ? zhis.some((z, i) => i !== 2 && z === YANGREN[dayGan]) : false;
  const luZhi = LU[dayGan] ? zhis.some((z) => z === LU[dayGan]) : false;
  if (renZhi && luZhi && hasCai) {
    hits.push({ rank: '刃禄透财', verdict: '刃支+禄支俱见+财透（原文三奇得令简化为禄刃俱见）——公侯一品定性', quote: Q4 });
  }
  // ⑤财星变德坐煞（财透+日支藏煞；德秀细法不实装）
  const zuoSha = (ZHI_CANG[zhis[2]] || []).some((c) => shiShen(dayGan, c) === '七煞');
  if (hasCai && zuoSha) {
    hits.push({ rank: '财星坐煞', verdict: '财透+日支藏煞（原文例丙申日申藏壬煞；德秀变德细法不注）——李靖文武全材定性', quote: Q5 });
  }

  if (hits.length === 0) return empty;
  const summary = '真宝赋批九（定性注记不评总分）：土重厚载/木盛土厚/土居坤艮/刃禄透财/财星坐煞';
  return { hits, summary };
}
