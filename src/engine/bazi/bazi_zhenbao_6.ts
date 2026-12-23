/**
 * B2053 真宝赋批六（三命通会卷十二·真宝赋财资七煞/金神带煞/岁德逢财/月煞印时伤官/丙时亥段五判据）
 * 语证①@444101「财资七煞子仪司将相之髙权」
 * 语证②@444140「金神带煞冠凖擅庙堂之大噐」
 * 语证③@444173「歳徳逢财煞栽根早登显仕更加印刃无妬合预擢髙科」
 * 语证④@444341「月煞印而时伤官受凤阁龙楼之厚宠」
 * 语证⑤@444390「日丙火而时入亥宫丽乎天而文眀四海」
 * 判据（定性注记不评总分）：
 * ①财资七煞——财透+煞透+印透（财生煞/煞生印连环）+日干坐长生支 → 大贵定性（格局纯/长生地简化为日干长生支）。
 * ②金神带煞——金神（乙丑/己巳/癸酉）岁时月三支任见二（重犯）+七煞透干 → 庙堂大噐定性（忌刑冲不注）。
 * ③岁德逢财——年干为日干七煞（岁德）+戊己财透资煞+支见巳酉丑任一（栽根）→ 早登显仕；年干七煞+刃支（阳刃）→ 岁德带刃早成名（二分支）。
 * ④月煞印时伤官——月支藏七煞+岁干或干透印+时透伤官 → 凤阁龙楼大贵定性。
 * ⑤丙时亥——丙日+时柱辛亥（亥属干为天，火在天上）→ 文明四海自少至老贵显定性；忌刑冲破害不注。
 * 查重（2026-10-03）：金神已有 ganshen_bianti/comprehensive_report 域——本批「金神重犯+七煞透」真宝赋语境不同首批；时上偏官已有 liushi_rishiduan/pianguan_lun/yuegan 域——本批「财资七煞长生纯格」「月煞印时伤官」语境不同；岁德逢财无实现（B2045 岁德扶干为「年干七煞+财印刃三支线」——本批③细化为栽根巳酉丑+带刃分支，语境续进不重复实装）；丙时亥（时上三奇域 liushi_rishiduan——本批丙日辛亥口径语境不同）。
 * 诚实不实装：①「忌刑冲」「格局纯」完整判定②「更加印刃无妬合预擢髙科」妬合细法③「假如甲日见庚年」岁德原注全文推演（岁德=年干七煞简化口径诚实登记）④「食神制煞」（月七煞时食神句与 B2049 食神制煞域语境近另批）⑤姚涞状元命例逐柱推演⑥时上三奇丁日辛亥（三奇域另批）⑦月建申岁时子坤坎卦象。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Zhenbao6Hit { rank: string; verdict: string; quote: string; }
export interface Zhenbao6Report { hits: Zhenbao6Hit[]; summary: string | null; }

const Q1 = '财资七煞子仪司将相之髙权';
const Q2 = '金神带煞冠凖擅庙堂之大噐';
const Q3 = '歳徳逢财煞栽根早登显仕更加印刃无妬合预擢髙科';
const Q4 = '月煞印而时伤官受凤阁龙楼之厚宠';
const Q5 = '日丙火而时入亥宫丽乎天而文眀四海';

const WU: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const KE: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const YIN_YANG: Record<string, number> = { 甲: 1, 丙: 1, 戊: 1, 庚: 1, 壬: 1, 乙: 0, 丁: 0, 己: 0, 辛: 0, 癸: 0 };
// 日干长生支（五行寄生十二宫长生位，阳干口径）
const CHANG_SHENG: Record<string, string> = { 甲: '亥', 丙: '寅', 戊: '寅', 庚: '巳', 壬: '申', 乙: '午', 丁: '酉', 己: '酉', 辛: '子', 癸: '卯' };
const YANGREN: Record<string, string> = { 甲: '卯', 丙: '午', 戊: '午', 庚: '酉', 壬: '子' };
// 地支藏干表（简化）
const ZHI_CANG: Record<string, string[]> = {
  子: ['癸'], 丑: ['己', '癸'], 寅: ['甲', '丙'], 卯: ['乙'], 辰: ['戊', '乙'],
  巳: ['丙', '庚'], 午: ['丁', '己'], 未: ['己', '丁'], 申: ['庚', '壬'], 酉: ['辛'],
  戌: ['戊', '辛'], 亥: ['壬', '甲'],
};
const JINSHEN = ['丑', '巳', '酉']; // 金神支（乙丑/己巳/癸酉取支）

function shiShen(dayGan: string, other: string): string {
  const dw = WU[dayGan], ow = WU[other];
  const same = YIN_YANG[dayGan] === YIN_YANG[other];
  if (ow === dw) return same ? '比肩' : '劫财';
  if (SHENG[dw] === ow) return same ? '食神' : '伤官';
  if (KE[dw] === ow) return same ? '偏财' : '正财';
  if (KE[ow] === dw) return same ? '七煞' : '正官';
  return same ? '偏印' : '正印';
}

export function assessZhenbao6(pillars: PillarLite[], dayGan: string, monthZhi: string): Zhenbao6Report {
  const empty: Zhenbao6Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const otherGans = gans.filter((_, i) => i !== 2);
  const shiShens = otherGans.map((g) => shiShen(dayGan, g));
  const hits: Zhenbao6Hit[] = [];
  const count = (s: string) => shiShens.filter((x) => x === s).length;
  const has = (s: string) => count(s) > 0;
  const hasCai = has('正财') || has('偏财');
  const hasYin = has('正印') || has('偏印');
  const hasSha = has('七煞');
  void monthZhi;

  // ①财资七煞（财+煞+印连环透+日干坐长生支）
  if (hasCai && hasSha && hasYin && zhis[2] === CHANG_SHENG[dayGan]) {
    hits.push({ rank: '财资七煞', verdict: '财旺生煞+煞生印连环透+日干坐长生（' + zhis[2] + '）——子仪司将相髙权大贵定性', quote: Q1 });
  }
  // ②金神带煞（金神支岁时月任二+七煞透）
  const jinShenCnt = [zhis[0], zhis[1], zhis[3]].filter((z) => JINSHEN.includes(z)).length;
  if (jinShenCnt >= 2 && hasSha) {
    hits.push({ rank: '金神带煞', verdict: '金神重犯（' + jinShenCnt + '见）+七煞透干——冠凖擅庙堂大噐定性（忌刑冲不注）', quote: Q2 });
  }
  // ③岁德逢财（年干=日干七煞=岁德；财透资煞+支见巳酉丑栽根→显仕；带刃→早成名）
  if (gans[0] !== dayGan && shiShen(dayGan, gans[0]) === '七煞') {
    const caiTou = otherGans.some((g) => g === '戊' || g === '己');
    const zaiGen = zhis.some((z) => ['巳', '酉', '丑'].includes(z));
    const renZhi = zhis.some((z) => z === YANGREN[dayGan]);
    if (caiTou && zaiGen && renZhi) {
      hits.push({ rank: '岁德带刃', verdict: '年干岁德（七煞）+财透资煞+巳酉丑栽根+刃支——早歳成名定性', quote: Q3 });
    } else if (caiTou && zaiGen) {
      hits.push({ rank: '岁德逢财', verdict: '年干岁德（七煞）+财透资煞+巳酉丑栽根——早登显仕定性（印刃妬合细法不注）', quote: Q3 });
    }
  }
  // ④月煞印时伤官（月支藏七煞+印透（岁/月干）+时透伤官）
  const yueSha = (ZHI_CANG[zhis[1]] || []).some((c) => shiShen(dayGan, c) === '七煞');
  const yinTou = gans[0] !== dayGan && (shiShen(dayGan, gans[0]) === '正印' || shiShen(dayGan, gans[0]) === '偏印');
  const shiShang = gans[3] !== dayGan && shiShen(dayGan, gans[3]) === '伤官';
  if (yueSha && yinTou && shiShang) {
    hits.push({ rank: '月煞印时伤官', verdict: '月令藏煞+岁干印+时透伤官（印之妻年煞之制）——凤阁龙楼厚宠定性', quote: Q4 });
  }
  // ⑤丙时亥（丙日+时柱辛亥）
  if (dayGan === '丙' && gans[3] === '辛' && zhis[3] === '亥') {
    hits.push({ rank: '丙时入亥', verdict: '六丙日辛亥时（亥属干为天火在天上）——文明四海自少至老贵显定性（忌刑冲不注）', quote: Q5 });
  }

  if (hits.length === 0) return empty;
  const summary = '真宝赋批六（定性注记不评总分）：财资七煞/金神带煞/岁德逢财/月煞印时伤官/丙时入亥';
  return { hits, summary };
}
