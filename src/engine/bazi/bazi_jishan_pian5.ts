/**
 * B2023 继善篇批五（继善篇收尾相生太过段 + 元理赋开篇五行太过不及段五判据）
 * 语证①（@435921）：「水火递互相伤是非日有」
 * 语证②（@435932）：「木从水养水盛而木则漂流」
 * 语证③（@435944）：「金頼土生土厚而金遭埋没」
 * 语证④（@435958）：「是以五行不可偏枯务禀中和之气」
 * 语证⑤（@436494）：「煞无刃不威刃无煞不显」（元理赋开篇）
 * 判据（四柱结构可计算项·定性注记不评总分）：
 * ①水火交争——水日火透或火日水透+冲对（子午/巳亥）→是非日有定性
 * ②木漂——木日+水见≥3（水盛）→漂流定性
 * ③金埋——金日+土见≥3（土厚）→埋没定性
 * ④五行中和——四柱五行齐备（干支合计无缺）→务禀中和之气定性（吉）
 * ⑤煞刃单显——煞透无刃（煞无刃不威）或刃现无煞（刃无煞不显）；煞刃双显→威镇乾坤定性（吉）
 * 诚实不实装：①「絶虑忘思鉴命无差无悮」（心法箴言非命判）②「金衰遇火销镕/火弱逢水熄灭/水弱逢土淤塞/土衰遇木倾防/木弱逢金砍折」（衰遇尅评分项——qiongtong/readings 已有条文桶）③「强金得水挫锋…强土得金制害」（强遇泄化吉细法，需旺度评分）④「权刃双显均停位至王侯/刃煞轻重无制身为胥吏」（岁运轻重细法）⑤土多金埋正例（qiongtong/readings 条文桶已有，取「土厚埋没」负面定性仅金日支土≥3 语境）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface JishanPian5Hit {
  rank: string;
  verdict: string;
  quote: string;
}

export interface JishanPian5Report {
  hits: JishanPian5Hit[];
  summary: string | null;
}

const Q1 = '水火递互相伤是非日有';
const Q2 = '木从水养水盛而木则漂流';
const Q3 = '金頼土生土厚而金遭埋没';
const Q4 = '是以五行不可偏枯务禀中和之气';
const Q5 = '煞无刃不威刃无煞不显';

const WU: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const ZHI_WU: Record<string, string> = {
  子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火', 午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水',
};
const REN: Record<string, string> = { 甲: '卯', 丙: '午', 戊: '午', 庚: '酉', 壬: '子' }; // 阳干羊刃
const CHONG_PAIRS: string[][] = [['子', '午'], ['巳', '亥'], ['卯', '酉'], ['寅', '申'], ['辰', '戌'], ['丑', '未']];

export function assessJishanPian5(
  pillars: PillarLite[],
  dayGan: string,
  monthZhi: string,
): JishanPian5Report {
  const empty: JishanPian5Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;

  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const zhiSet = new Set(zhis);
  const ganSet = new Set(gans);
  const dw = WU[dayGan];
  const hits: JishanPian5Hit[] = [];

  const otherGans = gans.filter((_, i) => i !== 2);
  const countWu = (w: string) => zhis.filter((z) => ZHI_WU[z] === w).length + otherGans.filter((g) => WU[g] === w).length;

  // ①水火交争
  const shuiHuoChong = CHONG_PAIRS.slice(0, 2).some(([a, b]) => zhiSet.has(a) && zhiSet.has(b));
  const shuiDayHuoTou = dw === '水' && (ganSet.has('丙') || ganSet.has('丁'));
  const huoDayShuiTou = dw === '火' && (ganSet.has('壬') || ganSet.has('癸'));
  if ((shuiDayHuoTou || huoDayShuiTou) && shuiHuoChong) {
    hits.push({ rank: '水火交争', verdict: '水火递互相伤（递互透干+子午/巳亥冲）——是非日有', quote: Q1 });
  }
  // ②木漂
  if (dw === '木') {
    const shui = countWu('水');
    if (shui >= 3) {
      hits.push({ rank: '木漂', verdict: `木从水养（水${shui}见水盛）——木则漂流`, quote: Q2 });
    }
  }
  // ③金埋
  if (dw === '金') {
    const tu = countWu('土');
    if (tu >= 3) {
      hits.push({ rank: '金埋', verdict: `金頼土生（土${tu}见土厚）——金遭埋没`, quote: Q3 });
    }
  }
  // ④五行中和
  const allWu = new Set<string>();
  for (const g of gans) allWu.add(WU[g]);
  for (const z of zhis) allWu.add(ZHI_WU[z]);
  if (allWu.size >= 5) {
    hits.push({ rank: '五行中和', verdict: '五行不可偏枯（四柱五行齐备）——务禀中和之气（吉）', quote: Q4 });
  }
  // ⑤煞刃单显/双显
  const hasSha = (dayGan === '甲' && (ganSet.has('庚'))) || (dayGan === '乙' && (ganSet.has('辛')))
    || (dayGan === '丙' && (ganSet.has('壬'))) || (dayGan === '丁' && (ganSet.has('癸')))
    || (dayGan === '戊' && (ganSet.has('甲'))) || (dayGan === '己' && (ganSet.has('乙')))
    || (dayGan === '庚' && (ganSet.has('丙'))) || (dayGan === '辛' && (ganSet.has('丁')))
    || (dayGan === '壬' && (ganSet.has('戊'))) || (dayGan === '癸' && (ganSet.has('己')));
  const renZhi = REN[dayGan];
  const hasRen = renZhi ? zhiSet.has(renZhi) : false;
  if (hasSha && hasRen) {
    hits.push({ rank: '煞刃双显', verdict: '煞刃双显——威镇乾坤（刃为兵器煞为军令，吉）', quote: Q5 });
  } else if (hasSha && !hasRen) {
    hits.push({ rank: '煞无刃不威', verdict: '煞无刃不威（七煞透而柱无阳刃）', quote: Q5 });
  } else if (hasRen && !hasSha) {
    hits.push({ rank: '刃无煞不显', verdict: '刃无煞不显（阳刃现而柱无七煞）', quote: Q5 });
  }

  if (hits.length === 0) return empty;
  const summary = '继善篇批五（定性注记不评总分）：水火交争/木漂/金埋/五行中和/煞刃单显双显';
  return { hits, summary };
}
