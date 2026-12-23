/**
 * B1977 明通赋·开篇批（三命通会·明通赋【东海徐子平撰易水万育吾解】）
 * 语证①（@422745）：「凡看命以日干为主綂三元而配合八字干支」（注：専以日辰天干为命元之主）
 * 语证②（@422800）：「论运者以月支为首分四时而提起五行消长」（注：大运以月支起故月为提纲看月支节气浅深）
 * 语证③（@422850）：「向官旺以成功入格局而致贵官印财食为吉平定遂良煞伤枭败为凶转用为福」（注：官印财食本是吉神须无伤尅冲刑破败则为平定遂良乃入格也煞伤枭败本为凶煞若有制伏去留合化是谓转用为福亦入格也）
 * 判据（四柱结构可计算项；节气深浅/取用诸法沿例不实装）：
 * ①日干统三元——日柱天干透出者为命元之主（日干得月令生扶或通根则主气立）
 * ②月支提纲——月支藏干主气与日干成生克关系（提纲之气定格局雏形）
 * ③吉神平定遂良——官印财食透干无伤尅冲刑破败（吉神无伤乃入格）
 * ④凶神转用为福——煞伤枭透干而有制伏（煞见食制/伤见印制/枭见财制）
 * 诚实不实装：①节气浅深初气中气细分（须历法节气库）；②「取用诸法」后文（下文续编）；③去留合化
 * 细辨（合化条件全表）；④「屋有四柱各立规模」比喻句。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface MingTongKpHit {
  rank: string;
  verdict: string;
  quote: string;
}

export interface MingTongKpReport {
  hits: MingTongKpHit[];
  summary: string | null;
}

const MT_Q1 = '凡看命以日干为主綂三元而配合八字干支';
const MT_Q2 = '论运者以月支为首分四时而提起五行消长';
const MT_Q3 = '向官旺以成功入格局而致贵官印财食为吉平定遂良煞伤枭败为凶转用为福';

const MT_CANG: Record<string, string> = {
  子: '癸', 丑: '己', 寅: '甲', 卯: '乙', 辰: '戊', 巳: '丙',
  午: '丁', 未: '己', 申: '庚', 酉: '辛', 戌: '戊', 亥: '壬',
};
const MT_ZHU: Record<string, string> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};
const MT_SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const MT_KE: Record<string, string> = { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' };

export function assessMingTongKaipian(
  pillars: PillarLite[],
  dayGan: string,
  _monthZhi: string,
): MingTongKpReport {
  const empty: MingTongKpReport = { hits: [], summary: null };
  if (pillars.length < 4) return empty;

  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const dayWu = MT_ZHU[dayGan];
  const monthZhiZhu = MT_ZHU[MT_CANG[zhis[1]]];

  const hits: MingTongKpHit[] = [];

  // ①日干统三元：日干通根（日支藏干与日干同五行）或得月令生扶（生我或同我=得令）
  const hasRoot = MT_ZHU[MT_CANG[zhis[2]]] === dayWu;
  const monthSheng = MT_SHENG[monthZhiZhu] === dayWu || monthZhiZhu === dayWu;
  if (hasRoot || monthSheng) {
    hits.push({
      rank: '日干统三元',
      verdict: `日干统三元——日主${dayGan}（${dayWu}）${hasRoot ? `坐${zhis[2]}通根` : `得月令${monthZhiZhu}生扶`}，命元之主气立`,
      quote: MT_Q1,
    });
  }

  // ②月支提纲：月支主气与日干成生克（印/比/官煞/财皆算提纲有用）
  const rel =
    monthZhiZhu === dayWu ? '比'
    : MT_SHENG[monthZhiZhu] === dayWu ? '印'
    : MT_KE[dayWu] === monthZhiZhu ? '财'
    : MT_KE[monthZhiZhu] === dayWu ? '官煞'
    : null;
  if (rel) {
    hits.push({
      rank: '月支提纲',
      verdict: `月支提纲——月支${zhis[1]}主气${monthZhiZhu}与日主成${rel}（月为提纲定格局雏形）`,
      quote: MT_Q2,
    });
  }

  // ③吉神平定遂良：官印财食透干（年/月/时）且四柱无冲刑其坐下
  const jiShen = new Set(['官', '印', '财', '食']);
  const shiShenOf = (gan: string): string | null => {
    const w = MT_ZHU[gan];
    if (MT_SHENG[dayWu] === w) return '食';
    if (MT_SHENG[w] === dayWu) return '印';
    if (MT_KE[dayWu] === w) return '财';
    if (MT_KE[w] === dayWu) return '官';
    return null;
  };
  const jiTou = gans.filter((g, i) => i !== 2 && jiShen.has(shiShenOf(g) ?? ''));
  const CHONG: Record<string, string> = { 子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅', 卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳' };
  const chongCount = zhis.filter((z, i) => zhis.some((z2, j) => j !== i && CHONG[z2] === z)).length;
  if (jiTou.length >= 1 && chongCount === 0) {
    hits.push({
      rank: '吉神平定遂良',
      verdict: `吉神平定遂良——官印财食${jiTou.join('、')}透干而四柱无冲（无伤尅冲刑破败乃入格）`,
      quote: MT_Q3,
    });
  }

  // ④凶神转用为福：煞/伤/枭透干而有制（食制煞/印制伤/财制枭）
  const xiongTou = gans.filter((g, i) => {
    if (i === 2) return false;
    const w = MT_ZHU[g];
    const same = w === dayWu;
    if (MT_KE[w] === dayWu) return true; // 煞（含官）——以干克我者简化（官煞同断有制即福）
    if (MT_SHENG[dayWu] === w && !same) return true; // 食伤
    return false;
  });
  const hasShiZhi = gans.some((g, i) => {
    if (i === 2) return false;
    const w = MT_ZHU[g];
    return MT_SHENG[dayWu] === w && (g === dayGan ? false : true);
  });
  const hasYinZhi = gans.some((g, i) => i !== 2 && MT_SHENG[MT_ZHU[g]] === dayWu);
  const hasCaiZhi = gans.some((g, i) => i !== 2 && MT_KE[dayWu] === MT_ZHU[g]);
  if (xiongTou.length >= 1 && (hasShiZhi || hasYinZhi || hasCaiZhi)) {
    hits.push({
      rank: '凶神转用为福',
      verdict: `凶神转用为福——煞伤透干${hasShiZhi ? '得食伤制' : hasYinZhi ? '得印制' : '得财制'}（有制伏去留合化亦入格）`,
      quote: MT_Q3,
    });
  }

  if (hits.length === 0) return empty;
  const summary =
    '明通赋开篇（定性注记不评总分）：日干统三元/月支提纲/吉神平定遂良/凶神转用为福';
  return { hits, summary };
}
