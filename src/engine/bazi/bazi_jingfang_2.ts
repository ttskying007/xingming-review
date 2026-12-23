/**
 * B2153 三命通会·精防论批二（13 判据·禄刑破合空亡域）
 * 语证：@459560~@460400 段——①「财冲禄破市井屠儿」②「日居专禄支神全合贵无疑」
 * ③「早年无子皆因时日刑身」④「子卯之中逢一癸富且不贫」⑤「时上偏官有制晚子英竒」
 * ⑥「刑多则终有残疾」⑦「破多则一生苦恨」⑧「六合会财兴贩经营之軰」
 * ⑨「有印无官享见成清髙之命」（髙=高）⑩「七煞无制乃为防恶之徒」
 * ⑪「时日俱空妻儿不力」⑫「慷慨者偏财刼刃」（刼=劫）⑬「食神生旺胜似财官」（补 B2151 ⑧ quote）。
 * 旬空由日柱定（B2139 教训：日支永不落本旬空亡，故「时日俱空」实装为时支空亡）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';
import { shiShen } from './bazi_jingfang_1.ts';

export interface Jingfang2Hit { rank: string; verdict: string; quote: string; }
export interface Jingfang2Report { hits: Jingfang2Hit[]; summary: string | null; }

const GAN_WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const GAN_SEQ: Record<string, number> = { 甲: 0, 乙: 1, 丙: 2, 丁: 3, 戊: 4, 己: 5, 庚: 6, 辛: 7, 壬: 8, 癸: 9 };
const ZHI_SEQ: Record<string, number> = { 子: 0, 丑: 1, 寅: 2, 卯: 3, 辰: 4, 巳: 5, 午: 6, 未: 7, 申: 8, 酉: 9, 戌: 10, 亥: 11 };
const LU: Record<string, string> = { 甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳', 己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子' };
const CHONG: Record<string, string> = { 子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅', 卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳' };
const HUXING: string[][] = [['子', '卯'], ['寅', '巳'], ['寅', '申'], ['巳', '申'], ['丑', '戌'], ['丑', '未'], ['戌', '未']];
const PO: string[][] = [['子', '酉'], ['午', '卯'], ['申', '巳'], ['寅', '亥'], ['辰', '丑'], ['戌', '未']];
const LIUHE: string[][] = [['子', '丑'], ['寅', '亥'], ['卯', '戌'], ['辰', '酉'], ['巳', '申'], ['午', '未']];

export function xunKong(dayGan: string, dayZhi: string): string[] {
  const g = GAN_SEQ[dayGan], z = ZHI_SEQ[dayZhi];
  for (let k = 0; k <= 5; k++) {
    if ((g + 10 * k) % 12 === z) {
      const a = (10 * k + 10) % 12, b = (10 * k + 11) % 12;
      return [Object.keys(ZHI_SEQ).find((x) => ZHI_SEQ[x] === a)!, Object.keys(ZHI_SEQ).find((x) => ZHI_SEQ[x] === b)!];
    }
  }
  return [];
}

export function assessJingfang2(pillars: PillarLite[], dayGan: string): Jingfang2Report {
  const empty: Jingfang2Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const other = pillars.map((p) => p.gan).filter((g, i) => i !== 2);
  const ss = other.map((g) => shiShen(dayGan, g));
  const cnt = (name: string) => ss.filter((s) => s === name).length;
  const cntIn = (names: string[]) => ss.filter((s) => names.includes(s)).length;
  const zhis = pillars.map((p) => p.zhi);
  const hits: Jingfang2Hit[] = [];
  const push = (rank: string, verdict: string, quote: string) => hits.push({ rank, verdict, quote });
  const pairCount = (tbl: string[][]) => {
    const seen = new Set<string>();
    let n = 0;
    for (let i = 0; i < zhis.length; i++) for (let j = i + 1; j < zhis.length; j++) {
      const key = [zhis[i], zhis[j]].sort().join(',');
      for (const [a, b] of tbl) {
        if ((zhis[i] === a && zhis[j] === b) || (zhis[i] === b && zhis[j] === a)) {
          if (!seen.has(key)) { seen.add(key); n++; }
        }
      }
    }
    return n;
  };
  // ① 禄冲财破
  const lu = LU[dayGan];
  if (zhis.includes(lu) && zhis.includes(CHONG[lu]) && cntIn(['正财', '偏财']) >= 1) push('禄冲财破', '财冲禄破，市井屠儿', '财冲禄破市井屠儿');
  // ② 日居专禄
  if (zhis[2] === LU[dayGan]) push('日居专禄', '日居专禄，支神全合贵无疑（全合注记不评）', '日居专禄支神全合贵无疑');
  // ③ 时日刑身
  if (HUXING.some(([a, b]) => (zhis[3] === a && zhis[2] === b) || (zhis[3] === b && zhis[2] === a))) push('时日刑身', '早年无子皆因时日刑身', '早年无子皆因时日刑身');
  // ④ 子卯逢癸
  if (zhis.includes('子') && zhis.includes('卯') && pillars.some((p) => p.gan === '癸')) push('子卯逢癸', '子卯之中逢一癸，富且不贫', '子卯之中逢一癸富且不贫');
  // ⑤ 时上偏官有制
  if (shiShen(dayGan, pillars[3].gan) === '七煞' && cnt('食神') >= 1) push('时上偏官有制', '时上偏官有制，晚子英奇（竒=奇）', '时上偏官有制晚子英竒');
  // ⑥ 刑多 / ⑦ 破多
  if (pairCount(HUXING) >= 2) push('刑多', '刑多则终有残疾', '刑多则终有残疾');
  if (pairCount(PO) >= 2) push('破多', '破多则一生苦恨', '破多则一生苦恨');
  // ⑧ 六合会财
  if (pairCount(LIUHE) >= 1 && cntIn(['正财', '偏财']) >= 1) push('六合会财', '六合会财，兴贩经营之辈（軰=辈）', '六合会财兴贩经营之軰');
  // ⑨ 有印无官
  if (cntIn(['正印', '偏印']) >= 1 && cnt('正官') === 0) push('有印无官', '有印无官，享见成清高之命（髙=高）', '有印无官享见成清髙之命');
  // ⑩ 七煞无制
  if (cnt('七煞') >= 1 && cntIn(['食神', '伤官']) === 0) push('七煞无制', '七煞无制，乃为凶恶之徒（防=凶，语料形近）', '七煞无制乃为防恶之徒');
  // ⑪ 时值空亡
  if (xunKong(dayGan, zhis[2]).includes(zhis[3])) push('时值空亡', '时日俱空，妻儿不力（日支永不落本旬空亡，实装为时支空亡）', '时日俱空妻儿不力');
  // ⑫ 慷慨偏财
  if (cnt('偏财') >= 1 && cnt('劫财') >= 1) push('慷慨偏财', '慷慨者偏财劫刃（刼=劫）', '慷慨者偏财刼刃');
  if (hits.length === 0) return empty;
  const summary = '精防论批二（禄刑破合空亡域，定性注记不评总分）：禄冲财破/日居专禄/时日刑身/子卯逢癸/时上偏官有制/刑多/破多/六合会财/有印无官/七煞无制/时值空亡/慷慨偏财+食神生旺胜似财官（补 B2151 ⑧ quote）';
  return { hits, summary };
}
