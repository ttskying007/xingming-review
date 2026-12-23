/**
 * B2151 三命通会·精防论批一（10 判据·十神透干结构域）
 * 语证：@458940~@459600 段——①「官煞混杂身弱则贫」②「年月官星早年出仕」
 * ③「财旺生官者乃贵少而富多」④「伤官见财者又官高而财足」⑤「伤官见官妙遇财印之地」
 * ⑥「正财被刼频见妻灾」⑦「煞重有印逢食伤荣而有凖」⑧「食神生财」（段尾）⑨
 * 「癸日癸时兼丑亥魁名及第入翰林」⑩「壬日壬时叠寅辰髙爵承恩登御问」。
 * 十神 parity 用 GAN_SEQ 序数（教训）；「身弱/身旺/财轻」评分域不评（登记）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Jingfang1Hit { rank: string; verdict: string; quote: string; }
export interface Jingfang1Report { hits: Jingfang1Hit[]; summary: string | null; }

const GAN_SEQ: Record<string, number> = { 甲: 0, 乙: 1, 丙: 2, 丁: 3, 戊: 4, 己: 5, 庚: 6, 辛: 7, 壬: 8, 癸: 9 };
const WX_SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const WX_KE: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
const GAN_WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };

export function shiShen(dayGan: string, g: string): string {
  const d = GAN_SEQ[dayGan], x = GAN_SEQ[g];
  const same = (d - x) % 2 === 0;
  const dwx = GAN_WX[dayGan], gwx = GAN_WX[g];
  if (dwx === gwx) return same ? '比肩' : '劫财';
  if (WX_SHENG[dwx] === gwx) return same ? '食神' : '伤官';
  if (WX_KE[dwx] === gwx) return same ? '偏财' : '正财';
  if (WX_KE[gwx] === dwx) return same ? '七煞' : '正官';
  return same ? '偏印' : '正印';
}

export function assessJingfang1(pillars: PillarLite[], dayGan: string): Jingfang1Report {
  const empty: Jingfang1Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const other = pillars.map((p) => p.gan).filter((g, i) => i !== 2);
  const ss = other.map((g) => shiShen(dayGan, g));
  const cnt = (name: string) => ss.filter((s) => s === name).length;
  const cntIn = (names: string[]) => ss.filter((s) => names.includes(s)).length;
  const zhis = pillars.map((p) => p.zhi);
  const hits: Jingfang1Hit[] = [];
  const push = (rank: string, verdict: string, quote: string) => hits.push({ rank, verdict, quote });
  // ① 官煞混杂（正官+七煞同透；身弱评分域不评）
  if (cnt('正官') >= 1 && cnt('七煞') >= 1) push('官煞混杂', '官煞混杂，身弱则贫（身弱评分域不评）', '官煞混杂身弱则贫');
  // ② 年月官星（年/月干正官）
  if (shiShen(dayGan, pillars[0].gan) === '正官' || shiShen(dayGan, pillars[1].gan) === '正官') push('年月官星', '年月官星，早年出仕', '年月官星早年出仕');
  // ③ 财旺生官（财透+正官透）
  if (cntIn(['正财', '偏财']) >= 1 && cnt('正官') >= 1) push('财旺生官', '财旺生官，乃贵少而富多', '财旺生官者乃贵少而富多');
  // ④ 伤官见财
  if (cnt('伤官') >= 1 && cntIn(['正财', '偏财']) >= 1) push('伤官见财', '伤官见财，又官高而财足', '伤官见财者又官高而财足');
  // ⑤ 伤官见官
  if (cnt('伤官') >= 1 && cnt('正官') >= 1) push('伤官见官', '伤官见官，妙遇财印之地（遇财印注记不评）', '伤官见官妙遇财印之地');
  // ⑥ 正财逢劫
  if (cnt('正财') >= 1 && cnt('劫财') >= 1) push('正财逢劫', '正财被劫，频见妻灾（刼=劫异体）', '正财被刼频见妻灾');
  // ⑦ 煞重印食
  if (cnt('七煞') >= 1 && cntIn(['正印', '偏印']) >= 1 && cntIn(['食神', '伤官']) >= 1) push('煞重印食', '煞重有印逢食伤，荣而有准（凖=准异体）', '煞重有印逢食伤荣而有凖');
  // ⑧ 食神生财
  if (cnt('食神') >= 1 && cntIn(['正财', '偏财']) >= 1) push('食神生财', '食神生旺，胜似财官', '食神生旺胜似财官');
  // ⑨ 癸日癸时兼丑亥
  if (dayGan === '癸' && pillars[3].gan === '癸' && (zhis.includes('丑') || zhis.includes('亥'))) push('癸日癸时', '癸日癸时兼丑亥，魁名及第入翰林', '癸日癸时兼丑亥魁名及第入翰林');
  // ⑩ 壬日壬时叠寅辰
  if (dayGan === '壬' && pillars[3].gan === '壬' && (zhis.includes('寅') || zhis.includes('辰'))) push('壬日壬时', '壬日壬时叠寅辰，高爵承恩登御问（髙=高异体）', '壬日壬时叠寅辰髙爵承恩登御问');
  if (hits.length === 0) return empty;
  const summary = '精防论批一（十神透干结构域，定性注记不评总分）：官煞混杂/年月官星/财旺生官/伤官见财/伤官见官/正财逢劫/煞重印食/食神生财/癸日癸时/壬日壬时';
  return { hits, summary };
}
