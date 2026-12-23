/**
 * B2063 金声玉振赋批二（三命通会卷十二·金声玉振赋五判据）
 * 语证①@447875「四柱尽归禄位享眉夀景福之人」②@447949「木衰火旺复行西天年夭折」
 * 语证③@447991「水冷金寒兼拱北身世浮沉」④@448017「甲春乙秋偏宜官煞重叠」
 * 语证⑤@448079「丙火卯月难资印绶生扶」
 * 判据（定性注记不评总分）：
 * ①四柱归禄——四支齐现四干之禄位配对≥3（原例丙寅甲午乙巳巳卯：丙巳甲寅乙卯丁午各归）→ 眉寿景福定性。
 * ②木衰火旺——木日（甲乙）+月支巳午未+金透 → 夭折凶格定性（行东北运则否，岁运不注）。
 * ③水冷金寒——金日（庚辛）+月支亥子丑（水令）→ 金水伤官身世浮沉定性（宜东南运不注）。
 * ④甲春乙秋——甲日+春月（寅卯辰）+官煞透支合计≥2 → 偏宜官煞定性；乙日+秋月（申酉戌）+煞≥1 同注。
 * ⑤丙火卯月——丙日+月支卯+印透（湿木不生火）→ 印绶难资凶格定性（乙卯癸卯尤甚分级不注）。
 * 查重（2026-10-04）：归禄已有 bazi_guilu_ge 域（日禄归时）——本批「四干各归禄位」语境不同首批；金水伤官总论域有提及——本批结构化凶格判据首批；甲春乙秋/丙火卯月均首批。
 * 诚实不实装：①消息赋享福五行归禄引注②行东北运则否（岁运）③宜东南运行吉（岁运）④甲生秋重受尅/乙生春煞多反向细法（另批）⑤乙卯癸卯尤甚丁卯庶几分级⑥水繁膀胱/金繁喉舌疾病断（另批）⑦财官双美透露极荣（另批）⑧火木通明见土则贵（另批）⑨壬趋艮甲趋干财印助福（另批）⑩子遥巳丑遥巳财印相成（另批）⑪三奇伏歳翰林/时位台阁（@448240 另批）⑫官星带刃屠沽/马疲印破刀笔（另批）⑬三奇再犯戌辰匠（另批）
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Jinsheng2Hit { rank: string; verdict: string; quote: string; }
export interface Jinsheng2Report { hits: Jinsheng2Hit[]; summary: string | null; }

const Q1 = '四柱尽归禄位享眉夀景福之人';
const Q2 = '木衰火旺复行西天年夭折';
const Q3 = '水冷金寒兼拱北身世浮沉';
const Q4 = '甲春乙秋偏宜官煞重叠';
const Q5 = '丙火卯月难资印绶生扶';

const WU: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
// 十干禄位
const LU: Record<string, string> = { 甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳', 己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子' };
// 官煞：克我者（阳克阴/阴克阳=正官，同性=七煞）
const GUAN_SHA: Record<string, string[]> = { 甲: ['辛', '庚'], 乙: ['庚', '辛'], 丙: ['癸', '壬'], 丁: ['壬', '癸'], 戊: ['乙', '甲'], 己: ['甲', '乙'], 庚: ['丁', '丙'], 辛: ['丙', '丁'], 壬: ['己', '戊'], 癸: ['戊', '己'] };
const YIN: Record<string, string[]> = { 甲: ['癸', '壬'], 乙: ['壬', '癸'], 丙: ['乙', '甲'], 丁: ['甲', '乙'], 戊: ['丁', '丙'], 己: ['丙', '丁'], 庚: ['己', '戊'], 辛: ['戊', '己'], 壬: ['辛', '庚'], 癸: ['庚', '辛'] };

export function assessJinsheng2(pillars: PillarLite[], dayGan: string, monthZhi: string): Jinsheng2Report {
  const empty: Jinsheng2Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const hits: Jinsheng2Hit[] = [];
  void monthZhi;

  // ①四柱归禄（四支齐现四干禄位配对≥3）
  let luCnt = 0;
  for (let i = 0; i < 4; i++) {
    if (LU[gans[i]] && zhis.some((z, j) => j !== i && z === LU[gans[i]])) luCnt++;
  }
  if (luCnt >= 3) {
    hits.push({ rank: '四柱归禄', verdict: luCnt + ' 干各归禄位（≥3）——眉寿景福定性（消息赋引注不注）', quote: Q1 });
  }
  // ②木衰火旺（木日+月巳午未+金透）
  const dw = WU[dayGan];
  if ((dw === '木') && ['巳', '午', '未'].includes(zhis[1]) && gans.some((g) => WU[g] === '金')) {
    hits.push({ rank: '木衰火旺', verdict: '木日' + zhis[1] + '月火旺+金透砍伐——天年夭折凶格定性（行东北运则否，岁运不注）', quote: Q2 });
  }
  // ③水冷金寒（金日+水月）
  if (dw === '金' && ['亥', '子', '丑'].includes(zhis[1])) {
    hits.push({ rank: '水冷金寒', verdict: '金日' + zhis[1] + '月（金水伤官）——身世浮沉定性（宜东南运，岁运不注）', quote: Q3 });
  }
  // ④甲春乙秋（甲日春月官煞≥2 / 乙日秋月煞≥1）
  const gsAll = gans.filter((g, i) => i !== 2 && GUAN_SHA[dayGan]?.includes(g)).length + zhis.filter((z, i) => i !== 2 && z === LU[GUAN_SHA[dayGan]?.[0] || '']).length;
  if (dayGan === '甲' && ['寅', '卯', '辰'].includes(zhis[1]) && gsAll >= 2) {
    hits.push({ rank: '甲春宜煞', verdict: '甲生春木旺+官煞重叠' + gsAll + ' 见——斵削成器定性（甲生秋重受尅反向另批）', quote: Q4 });
  }
  if (dayGan === '乙' && ['申', '酉', '戌'].includes(zhis[1]) && gsAll >= 1) {
    hits.push({ rank: '乙秋宜煞', verdict: '乙生秋或化或煞——宜官煞重叠定性（乙生春煞多不宜反向另批）', quote: Q4 });
  }
  // ⑤丙火卯月（丙日+月卯+印透）
  if (dayGan === '丙' && zhis[1] === '卯' && gans.some((g, i) => i !== 2 && YIN['丙']?.includes(g))) {
    hits.push({ rank: '丙卯难印', verdict: '丙火卯月+印透——湿木不生火印绶难资凶格定性（乙卯癸卯尤甚分级不注）', quote: Q5 });
  }

  if (hits.length === 0) return empty;
  const summary = '金声玉振赋批二（定性注记不评总分）：四柱归禄/木衰火旺/水冷金寒/甲春乙秋/丙卯难印';
  return { hits, summary };
}
