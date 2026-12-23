/**
 * B1983 明通赋·格局篇批（三命通会·明通赋【东海徐子平撰易水万育吾解】第四段）
 * 语证①（@424252）：「内有杂气财官相兼偏正两印同宫禄马号为内外三竒」
 *   （注：此正指神煞相绊乃八字中有财有官有偏正二印或同宫或异位或包藏或透出相绊难论吉凶要轻重较量用之）
 * 语证②（@424330）：「真官时遇命强早受金紫之封」（注：此月令正官格也）
 * 语证③（@424354）：「良马月乘时健末迁银青之职」（注：此月令正财格也……其福与正官同）
 * 语证④（@424420）：「月印附日无财气为黄榜招贤」（注：此月令正印格也……印绶畏财须天干岁时无财方取）
 * 判据（月令格局四判，主气定格+透干纯杂+忌神核验）：
 * ①神煞相绊——财官印三者透干≥2 类并存（或同宫）相绊难论
 * ②真官时遇——月令主气=正官（官透干或月支主气即官）+日主坐强（通根或得令）+时干不见伤官七煞混杂
 * ③良马月乘——月令主气=正财+无冲尅（月支不被四柱支冲）+身强能任
 * ④月印附日——月令主气=正印+四柱天干无财星（印绶畏财）
 * 诚实不实装：①内外三竒歌诀（寅午戌酉是三竒……细法须飞马表）；②诗诀金玉家藏细解；③命例引证
 * （翁仲益进士/己丑丁卯壬午癸卯）；④偏印十全/先耻辱后贵细辨；⑤运入财乡退身避职（须大运）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface MingTongGjHit {
  rank: string;
  verdict: string;
  quote: string;
}

export interface MingTongGjReport {
  hits: MingTongGjHit[];
  summary: string | null;
}

const GJ_Q1 = '内有杂气财官相兼偏正两印同宫禄马号为内外三竒';
const GJ_Q2 = '真官时遇命强早受金紫之封';
const GJ_Q3 = '良马月乘时健末迁银青之职';
const GJ_Q4 = '月印附日无财气为黄榜招贤';

const GJ_CANG: Record<string, string> = {
  子: '癸', 丑: '己', 寅: '甲', 卯: '乙', 辰: '戊', 巳: '丙',
  午: '丁', 未: '己', 申: '庚', 酉: '辛', 戌: '戊', 亥: '壬',
};
const GJ_ZHU: Record<string, string> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};
const GJ_SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const GJ_KE: Record<string, string> = { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' };
const CHONG: Record<string, string> = { 子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅', 卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳' };
const YIN_YANG: Record<string, boolean> = { 甲: true, 丙: true, 戊: true, 庚: true, 壬: true, 乙: false, 丁: false, 己: false, 辛: false, 癸: false };

// 十神：日主 → 各天干十神（仅取 正官/七煞/正财/偏财/正印/偏印/食神/伤官）
function shiShen(dayGan: string, other: string): string {
  const dw = GJ_ZHU[dayGan];
  const ow = GJ_ZHU[other];
  const sameYY = YIN_YANG[dayGan] === YIN_YANG[other];
  if (ow === dw) return sameYY ? '比肩' : '劫财';
  if (GJ_SHENG[ow] === dw) return sameYY ? '偏印' : '正印'; // 生我：土生金→土为金之印
  if (GJ_SHENG[dw] === ow) return sameYY ? '食神' : '伤官';
  if (GJ_KE[ow] === dw) return sameYY ? '七煞' : '正官'; // 克我
  return sameYY ? '偏财' : '正财'; // 我克
}

export function assessMingTongGeJu(
  pillars: PillarLite[],
  dayGan: string,
  _monthZhi: string,
): MingTongGjReport {
  const empty: MingTongGjReport = { hits: [], summary: null };
  if (pillars.length < 4) return empty;

  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const monthZhi = zhis[1];
  const monthZhu = GJ_CANG[monthZhi];
  const monthSS = shiShen(dayGan, monthZhu);

  const hits: MingTongGjHit[] = [];

  // ①神煞相绊：财官印三类透干≥2（年月时干，非日干）
  const otherGans = gans.filter((_, i) => i !== 2);
  const cls = new Set<string>();
  for (const g of otherGans) {
    const ss = shiShen(dayGan, g);
    if (ss === '正官' || ss === '七煞') cls.add('官');
    if (ss === '正财' || ss === '偏财') cls.add('财');
    if (ss === '正印' || ss === '偏印') cls.add('印');
  }
  if (cls.size >= 2) {
    hits.push({
      rank: '神煞相绊',
      verdict: `神煞相绊——财官印透干${[...cls].join('')}类并存（相绊难论吉凶，须轻重较量用之）`,
      quote: GJ_Q1,
    });
  }

  // 身强：日主通根（四柱支藏主气=日主）或得令（月支主气生我或同我）
  const hasTongGen = zhis.some((z) => GJ_CANG[z] && GJ_ZHU[GJ_CANG[z]] === GJ_ZHU[dayGan]);
  const monthShengWo = GJ_SHENG[GJ_ZHU[monthZhu]] === GJ_ZHU[dayGan];
  const monthTongWo = GJ_ZHU[monthZhu] === GJ_ZHU[dayGan];
  const qiang = hasTongGen || monthShengWo || monthTongWo;

  // ②真官时遇：月令主气=正官+身强+时干非伤官七煞
  if (monthSS === '正官') {
    const hourSS = shiShen(dayGan, gans[3]);
    if (qiang && hourSS !== '伤官' && hourSS !== '七煞') {
      hits.push({
        rank: '真官时遇',
        verdict: `真官时遇——月令${monthZhi}藏${monthZhu}正官+身强+时干无伤煞混杂（早受金紫之封）`,
        quote: GJ_Q2,
      });
    }
  }

  // ③良马月乘：月令主气=正财+月支无冲+身强
  if (monthSS === '正财') {
    const monthChong = zhis.some((z, i) => i !== 1 && CHONG[z] === monthZhi);
    if (!monthChong && qiang) {
      hits.push({
        rank: '良马月乘',
        verdict: `良马月乘——月令${monthZhi}藏${monthZhu}正财+月支无冲+身健（末迁银青之职，福与正官同）`,
        quote: GJ_Q3,
      });
    }
  }

  // ④月印附日：月令主气=正印+四柱天干无财星（年月时干，印绶畏财）
  if (monthSS === '正印') {
    const hasCai = otherGans.some((g) => {
      const ss = shiShen(dayGan, g);
      return ss === '正财' || ss === '偏财';
    });
    if (!hasCai) {
      hits.push({
        rank: '月印附日',
        verdict: `月印附日——月令${monthZhi}藏${monthZhu}正印+天干无财气（黄榜招贤）`,
        quote: GJ_Q4,
      });
    }
  }

  if (hits.length === 0) return empty;
  const summary =
    '明通赋格局篇（定性注记不评总分）：神煞相绊/真官时遇/良马月乘/月印附日';
  return { hits, summary };
}
