/**
 * B1979 明通赋·地支局批（三命通会·明通赋【东海徐子平撰易水万育吾解】第二段）
 * 语证①（@423062）：「全备藏蓄于辰戌丑未长生镇居于巳亥寅申子午则成败相逆卯酉乃出入交互」
 *   （注：辰戌丑未四库之局寅申巳亥四生之局子午卯酉四败之局；财官印绶全备藏蓄于四季之中官星财气长生镇居于寅申巳亥）
 * 语证②（@423350）：「善恶相交却喜化恶崇善吉凶混杂至怕害吉添凶」
 *   （注：如甲日见丙丁背禄为恶见戊巳财星为善而丙丁化木助财是谓化恶崇善怕乙木尅害财星是谓害吉添凶）
 * 判据（四柱结构可计算项；遥巳拱夹格/节气时分沿例不实装）：
 * ①四库局全备——四柱地支辰戌丑未全（财官印绶全备藏蓄四季）
 * ②四生局镇居——四柱地支寅申巳亥≥3（官星财气长生镇居四生）
 * ③四败局交互——四柱地支子午卯酉≥3（成败相逆出入交互）
 * ④化恶崇善——凶神透干（背禄）而凶神五行生财星（化木助财）；或吉凶混杂而见制化
 * 诚实不实装：①遥巳拱夹等无中取有格（非四柱直取）；②子初三刻属壬水等节气时分（须历法）；
 * ③「子午为天地之基卯酉为日月之门户」比喻句；④官煞混杂喜印化/财马资化/羊刃合之细法。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface MingTongDjHit {
  rank: string;
  verdict: string;
  quote: string;
}

export interface MingTongDjReport {
  hits: MingTongDjHit[];
  summary: string | null;
}

const DJ_Q1 = '全备藏蓄于辰戌丑未长生镇居于巳亥寅申子午则成败相逆卯酉乃出入交互';
const DJ_Q2 = '善恶相交却喜化恶崇善吉凶混杂至怕害吉添凶';

const DJ_CANG: Record<string, string> = {
  子: '癸', 丑: '己', 寅: '甲', 卯: '乙', 辰: '戊', 巳: '丙',
  午: '丁', 未: '己', 申: '庚', 酉: '辛', 戌: '戊', 亥: '壬',
};
const DJ_ZHU: Record<string, string> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};
const DJ_SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const DJ_KE: Record<string, string> = { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' };

export function assessMingTongDizhiJu(
  pillars: PillarLite[],
  dayGan: string,
  _monthZhi: string,
): MingTongDjReport {
  const empty: MingTongDjReport = { hits: [], summary: null };
  if (pillars.length < 4) return empty;

  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const dayWu = DJ_ZHU[dayGan];

  const hits: MingTongDjHit[] = [];

  // ①四库局全备：辰戌丑未四支全
  const ku = ['辰', '戌', '丑', '未'];
  const kuCount = new Set(zhis.filter((z) => ku.includes(z))).size;
  if (kuCount === 4) {
    hits.push({
      rank: '四库局全备',
      verdict: '四库局全备——辰戌丑未四支全（财官印绶全备藏蓄于四季之中）',
      quote: DJ_Q1,
    });
  }

  // ②四生局镇居：寅申巳亥≥3
  const sheng = ['寅', '申', '巳', '亥'];
  const shengCount = zhis.filter((z) => sheng.includes(z)).length;
  if (shengCount >= 3) {
    hits.push({
      rank: '四生局镇居',
      verdict: `四生局镇居——寅申巳亥见${shengCount}位（官星财气长生镇居于寅申巳亥）`,
      quote: DJ_Q1,
    });
  }

  // ③四败局交互：子午卯酉≥3
  const bai = ['子', '午', '卯', '酉'];
  const baiCount = zhis.filter((z) => bai.includes(z)).length;
  if (baiCount >= 3) {
    hits.push({
      rank: '四败局交互',
      verdict: `四败局交互——子午卯酉见${baiCount}位（成败相逆出入交互）`,
      quote: DJ_Q1,
    });
  }

  // ④化恶崇善：凶神透干而其五行生财星（如甲日丙丁透而财为戊巳土——火生土）
  const caiWu = DJ_KE[dayWu];
  const xiongShengCai = gans.some((g, i) => {
    if (i === 2) return false;
    const w = DJ_ZHU[g];
    const isXiong = DJ_KE[w] === dayWu || (DJ_SHENG[dayWu] === w && w !== dayWu);
    return isXiong && DJ_SHENG[w] === caiWu;
  });
  if (xiongShengCai) {
    hits.push({
      rank: '化恶崇善',
      verdict: '化恶崇善——凶神透干而其五行顺生财星（丙丁化木助财之象，化恶为善）',
      quote: DJ_Q2,
    });
  }

  if (hits.length === 0) return empty;
  const summary =
    '明通赋地支局篇（定性注记不评总分）：四库局全备/四生局镇居/四败局交互/化恶崇善';
  return { hits, summary };
}
