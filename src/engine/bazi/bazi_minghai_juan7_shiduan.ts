/**
 * B2199：命海全编卷八（卷之七·子平诸格集解诗断）格诗采录（注记级不评分）。
 *
 * 语源：docs/gj/txt/minghai_quanbian_juan8.txt（B2199 采录）：
 * - 正官格诗：「正官須在月中求，無破無傷貴不休。玉勒金鞍真賦態，兩行旌節上皇州。」
 * - 杂气财官格诗：「雜氣財官在月宫，天元透露始爲豐。財多官旺宜衝破，却忌支千厭伏重。」
 * - 金神格诗：「甲干時上見金神，煞印相臨直貴人。火木運中財發福，如逢金術必傷身。」
 *   「癸酉巳巳并乙丑，時上逢之是福神。」（「癸酉巳巳并乙丑」＝癸酉、己巳、并乙丑三时）
 * - 魁罡格诗：「魁罡四曰最爲先，叠□相逢掌大權。庚戌庚𫝕怕官顯，壬𫝕壬戌忌財連。」
 *   （「四曰」＝四日，OCR「曰/日」讹；「𫝕」＝辰）
 *
 * 口径（判据级）：
 * - 正官格诗：月支本气藏干对日干为正官即触发；月支逢日/时支冲附加「無衝無破」警示句。
 * - 杂气财官：月支∈{辰戌丑未} 且透干（年月时干对日干为正/偏财或正官）触发。
 * - 金神：时柱干支∈{癸酉,己巳,乙丑} 触发。
 * - 魁罡：日柱∈{庚戌,庚辰,壬辰,壬戌} 触发。
 * - 伤官不忌比/羊刃诗判据复杂（格局判定链），诚实登记下批。
 * - 注记级不评分（B2181/B2185/B2189/B2191/B2193/B2195/B2197 体例）。
 */

export interface Juan7ShiduanNote {
  ge: '正官' | '杂气财官' | '金神' | '魁罡' | '伤官不忌比' | '羊刃';
  detail: string;
  quote: string;
}

const ZHENGUAN_QUOTE = '正官須在月中求，無破無傷貴不休';
const ZAQI_QUOTE = '雜氣財官在月宫，天元透露始爲豐';
const JINSHEN_QUOTE = '甲干時上見金神，煞印相臨直貴人';
const KUIGANG_QUOTE = '魁罡四曰最爲先，叠□相逢掌大權';
const JINSHEN_HOURS = ['癸酉', '己巳', '乙丑'];
const KUIGANG_DAYS = ['庚戌', '庚辰', '壬辰', '壬戌'];
const ZAQI_ZHI = ['辰', '戌', '丑', '未'];

// 与 bazi_engine 对齐的最小设施（避免引 report 内部依赖环）
const YANG: Record<string, boolean> = { 甲: true, 丙: true, 戊: true, 庚: true, 壬: true };
const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const GAN_ELE: Record<string, string> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土',
  庚: '金', 辛: '金', 壬: '水', 癸: '水',
};
const ZHI_ELE: Record<string, string> = {
  子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火',
  午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水',
};
const ZHI_CANG_QI: Record<string, string> = {
  子: '癸', 丑: '己', 寅: '甲', 卯: '乙', 辰: '戊', 巳: '丙',
  午: '丁', 未: '己', 申: '庚', 酉: '辛', 戌: '戊', 亥: '壬',
};
const ZHI_CHONG: Record<string, string> = {
  子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅',
  卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳',
};

function tenGod(dayGan: string, other: string): string | null {
  const de = GAN_ELE[dayGan];
  const oe = GAN_ELE[other];
  if (!de || !oe) return null;
  const same = YANG[dayGan] === YANG[other];
  if (oe === SHENG[de]) return same ? '食神' : '伤官';
  if (de === SHENG[oe]) return same ? '偏印' : '正印';
  if (oe === (de === '金' ? '木' : de === '木' ? '土' : de === '土' ? '水' : de === '水' ? '火' : '火'))
    return same ? '偏财' : '正财';
  if ((de === '木' && oe === '金') || (de === '金' && oe === '火') ||
      (de === '火' && oe === '水') || (de === '水' && oe === '土') ||
      (de === '土' && oe === '木'))
    return same ? '七煞' : '正官';
  return same ? '比肩' : '劫财';
}

const CAIGUAN = new Set(['正财', '偏财', '正官']);

// B2201 卷七伤官不忌比/羊刃诗设施
const SG_QUOTE = '傷官不忌比相逄，七煞無根理亦同';
const YR_QUOTE = '羊刃時逢莫漢惱，身強反助去爲中';
const YR_WARN = '詎媟歲月重相遇，休把生時作怒宮';
const YR_TOU_WARN = '不宜羊刃天干透，運至重逄又反凶';
const YANGREN_ZHI: Record<string, string> = { 甲: '卯', 丙: '午', 戊: '午', 庚: '酉', 壬: '子' };
const ZHI_CANG_ALL: Record<string, string[]> = {
  子: ['癸'], 丑: ['己', '癸', '辛'], 寅: ['甲', '丙', '戊'], 卯: ['乙'],
  辰: ['戊', '乙', '癸'], 巳: ['丙', '庚', '戊'], 午: ['丁', '己'],
  未: ['己', '丁', '乙'], 申: ['庚', '壬', '戊'], 酉: ['辛'],
  戌: ['戊', '辛', '丁'], 亥: ['壬', '甲'],
};

/** B2201 伤官不忌比：月令伤官即触发；透七煞而支无煞根附加「七煞無根」句 */
export function assessShangguanBibi(chart: {
  dayGan: string; monthZhi: string;
  yearGan: string; monthGan: string; hourGan: string;
  yearZhi: string; dayZhi: string; hourZhi: string;
}): Juan7ShiduanNote | null {
  const mq = ZHI_CANG_QI[chart.monthZhi];
  if (!mq || tenGod(chart.dayGan, mq) !== '伤官') return null;
  let detail = `月令${chart.monthZhi}本气${mq}为伤官`;
  const bistians = [chart.yearGan, chart.monthGan, chart.hourGan].filter((g) => tenGod(chart.dayGan, g) === '比肩');
  if (bistians.length > 0) detail += `，透比肩${bistians.join('/')}`;
  // 七煞无根：透七煞而地支藏干均不含七煞本干
  const shagans = [chart.yearGan, chart.monthGan, chart.hourGan].filter((g) => tenGod(chart.dayGan, g) === '七煞');
  if (shagans.length > 0) {
    const allCang = [chart.yearZhi, chart.monthZhi, chart.dayZhi, chart.hourZhi].flatMap((z) => ZHI_CANG_ALL[z] || []);
    if (!allCang.some((c) => shagans.includes(c))) detail += `，透七煞${shagans.join('/')}而支无煞根（無根理亦同）`;
  }
  return { ge: '伤官不忌比', detail, quote: SG_QUOTE };
}

/** B2201 羊刃诗：时支羊刃触发；岁月再逢刃/天干透同五行劫财附加警示 */
export function assessYangrenShi(chart: {
  dayGan: string;
  yearZhi: string; monthZhi: string; dayZhi: string; hourZhi: string;
  yearGan: string; monthGan: string; hourGan: string;
}): Juan7ShiduanNote | null {
  const ren = YANGREN_ZHI[chart.dayGan];
  if (!ren || chart.hourZhi !== ren) return null;
  let detail = `时支${ren}为${chart.dayGan}日羊刃`;
  if (chart.yearZhi === ren || chart.monthZhi === ren) detail += `，岁月重遇刃（${YR_WARN}）`;
  const jieGans = [chart.yearGan, chart.monthGan, chart.hourGan].filter((g) => tenGod(chart.dayGan, g) === '劫财');
  if (jieGans.length > 0) detail += `，天干透劫财${jieGans.join('/')}（${YR_TOU_WARN}）`;
  return { ge: '羊刃', detail, quote: YR_QUOTE };
}

/** 卷七集解诗断·格诗注记 */
export function assessJuan7Shiduan(chart: {
  dayGan: string; dayZhi: string;
  monthZhi: string; hourGZ: string;
  yearGan: string; monthGan: string; hourGan: string;
}): Juan7ShiduanNote[] {
  const notes: Juan7ShiduanNote[] = [];
  // 1. 正官格诗：月支本气藏干为正官
  const mq = ZHI_CANG_QI[chart.monthZhi];
  if (mq && tenGod(chart.dayGan, mq) === '正官') {
    const chong = chart.dayZhi === ZHI_CHONG[chart.monthZhi] || chart.hourGZ[1] === ZHI_CHONG[chart.monthZhi];
    notes.push({
      ge: '正官',
      detail: `月令${chart.monthZhi}本气${mq}为正官${chong ? '，但逢冲破' : '无冲无破'}`,
      quote: ZHENGUAN_QUOTE,
    });
  }
  // 2. 杂气财官：月支四库且透财官
  if (ZAQI_ZHI.includes(chart.monthZhi)) {
    const revealed = [chart.yearGan, chart.monthGan, chart.hourGan]
      .filter((g) => CAIGUAN.has(tenGod(chart.dayGan, g) || ''));
    if (revealed.length > 0) {
      notes.push({
        ge: '杂气财官',
        detail: `月支${chart.monthZhi}杂气，透${revealed.join('/')}（${revealed.map((g) => tenGod(chart.dayGan, g)).join('/')}）`,
        quote: ZAQI_QUOTE,
      });
    }
  }
  // 3. 金神：时柱三时
  if (JINSHEN_HOURS.includes(chart.hourGZ)) {
    notes.push({ ge: '金神', detail: `时柱${chart.hourGZ}为金神三时`, quote: JINSHEN_QUOTE });
  }
  // 4. 魁罡：日柱四日
  if (KUIGANG_DAYS.includes(chart.dayGan + chart.dayZhi)) {
    notes.push({ ge: '魁罡', detail: `日柱${chart.dayGan}${chart.dayZhi}为魁罡四日`, quote: KUIGANG_QUOTE });
  }
  return notes;
}
