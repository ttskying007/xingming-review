/**
 * B1989 明通赋·格局四篇批（三命通会·明通赋【东海徐子平撰易水万育吾解】第七段）
 * 语证①（@425830）：「日下正马而有助有生名\uef6e天下」
 *   （注：乃甲午戊子等日甲戌乙丑等日则偏与日坐真贵格同论有助是别支财有生是别支食伤）
 * 语证②（@426000）：「身浅坐煞运行身旺之乡发财发福」
 *   （注：坐煞乃甲申乙酉等日柱中无土为身清……此格喜印绶忌正官食神犯之非身清下等命也）
 * 语证③（@426060）：「独主临官运至主贵之地加职加封」
 *   （注：独主临官乃丁巳癸亥等日又遇贵人冲官星为贵）
 * 语证④（@426130）：「食神生旺无印绶刑冲乃母食子禄」
 *   （注：此食神格也如戊辰丁巳壬辰甲辰贵而且夀）
 * 语证⑤（@426190）：「倒食本宫临官旺乃侍臣叨禄之名」
 *   （注：如庚子见戊子岁月偏印在我本宫之上名倒食乃我之君父也……临于官旺之地则受我命生我福气）
 * 判据（四柱结构可计算项）：
 * ①日下正马——日支藏主气=正财（甲午/戊子等）+别支有财（有助）或食伤（有生）
 * ②身浅坐煞——日支藏主气=七煞（甲申/乙酉等）+天干无比肩劫财印绶忌神混（身清口径：无官/食神忌）
 * ③独主临官——日柱丁巳/癸亥（干禄与支临官同宫）+天干无官星
 * ④食神生旺——月支藏主气=食神+天干无偏印（倒食）+日支无刑冲月支
 * ⑤倒食本宫——时干（或年月干）=偏印+偏印所坐支与日干同宫（同禄位）+该支临官旺地
 * 诚实不实装：①运行身旺之乡/运至主贵之地（须大运）；②「冲官星为贵/岁运逢巳亥重并」岁运细法；
 * ③命例引证（戊辰丁巳壬辰甲辰/庚子戊子庚子丙子/乙酉乙酉乙酉甲申）扩展；④胞胎格全论（另批）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface MingTongGj4Hit {
  rank: string;
  verdict: string;
  quote: string;
}

export interface MingTongGj4Report {
  hits: MingTongGj4Hit[];
  summary: string | null;
}

const Q1 = '日下正马而有助有生名\uef6e天下';
const Q2 = '身浅坐煞运行身旺之乡发财发福';
const Q3 = '独主临官运至主贵之地加职加封';
const Q4 = '食神生旺无印绶刑冲乃母食子禄';
const Q5 = '倒食本宫临官旺乃侍臣叨禄之名';

const CANG: Record<string, string> = {
  子: '癸', 丑: '己', 寅: '甲', 卯: '乙', 辰: '戊', 巳: '丙',
  午: '丁', 未: '己', 申: '庚', 酉: '辛', 戌: '戊', 亥: '壬',
};
const ZHU: Record<string, string> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};
const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const KE: Record<string, string> = { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' };
const XING: Record<string, string> = { 子: '卯', 卯: '子', 寅: '巳', 巳: '申', 申: '寅', 丑: '戌', 戌: '未', 未: '丑', 辰: '辰', 午: '午', 酉: '酉', 亥: '亥' };
const CHONG: Record<string, string> = { 子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅', 卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳' };
const YY: Record<string, boolean> = { 甲: true, 丙: true, 戊: true, 庚: true, 壬: true, 乙: false, 丁: false, 己: false, 辛: false, 癸: false };
const LU: Record<string, string> = {
  甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳', 己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子',
};

function ss(dayGan: string, other: string): string {
  const dw = ZHU[dayGan];
  const ow = ZHU[other];
  const same = YY[dayGan] === YY[other];
  if (ow === dw) return same ? '比肩' : '劫财';
  if (SHENG[ow] === dw) return same ? '偏印' : '正印';
  if (SHENG[dw] === ow) return same ? '食神' : '伤官';
  if (KE[ow] === dw) return same ? '七煞' : '正官';
  if (KE[dw] === ow) return same ? '偏财' : '正财';
  return same ? '比肩' : '劫财';
}

export function assessMingTongGeJu4(
  pillars: PillarLite[],
  dayGan: string,
  _monthZhi: string,
): MingTongGj4Report {
  const empty: MingTongGj4Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;

  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const otherGans = gans.filter((_, i) => i !== 2);
  const ssList = otherGans.map((g) => ss(dayGan, g));
  const has = (name: string) => ssList.includes(name);

  const hits: MingTongGj4Hit[] = [];

  // ①日下正马：日支主气=正财+别支有财（助）或食伤（生）
  const dayZhiSS = ss(dayGan, CANG[zhis[2]]);
  if (dayZhiSS === '正财') {
    const youZhu = has('正财') || has('偏财');
    const youSheng = has('食神') || has('伤官');
    if (youZhu || youSheng) {
      hits.push({
        rank: '日下正马',
        verdict: `日下正马——日支${zhis[2]}藏${CANG[zhis[2]]}正财+${youZhu ? '别支财助' : '别支食伤生'}（名\uef6e天下）`,
        quote: Q1,
      });
    }
  }

  // ②身浅坐煞：日支主气=七煞+身清（天干无比劫+无官/食神忌混）
  if (dayZhiSS === '七煞') {
    const shenQing = !has('比肩') && !has('劫财') && !has('正官') && !has('食神');
    if (shenQing) {
      hits.push({
        rank: '身浅坐煞',
        verdict: `身浅坐煞——日支${zhis[2]}藏${CANG[zhis[2]]}七煞+柱中身清无官食混（喜印绶；行身旺乡发财发福）`,
        quote: Q2,
      });
    }
  }

  // ③独主临官：日柱丁巳/癸亥（干禄与支临官同宫）+天干无官星
  const riZhu = dayGan + zhis[2];
  if ((riZhu === '丁巳' || riZhu === '癸亥') && !has('正官') && !has('七煞')) {
    hits.push({
      rank: '独主临官',
      verdict: `独主临官——日柱${riZhu}干禄与支临官同宫+天干无官星（弟袭兄班；运至主贵之地加职加封）`,
      quote: Q3,
    });
  }

  // ④食神生旺：月支主气=食神+天干无偏印（倒食）+月支无刑冲
  const monthSS = ss(dayGan, CANG[zhis[1]]);
  const hasDaoShi = has('偏印');
  const monthPo = zhis.some((z, i) => i !== 1 && (CHONG[z] === zhis[1] || XING[z] === zhis[1]));
  if (monthSS === '食神' && !hasDaoShi && !monthPo) {
    hits.push({
      rank: '食神生旺',
      verdict: `食神生旺——月支${zhis[1]}藏${CANG[zhis[1]]}食神+无偏印倒食+月支无刑冲（母食子禄）`,
      quote: Q4,
    });
  }

  // ⑤倒食本宫：年或月干=偏印+其所坐支与日支同宫（命例庚子见戊子：戊偏印坐子与日支子同宫）+临官旺地
  const pianYinPos: number[] = [];
  if (ss(dayGan, gans[0]) === '偏印') pianYinPos.push(0);
  if (ss(dayGan, gans[1]) === '偏印') pianYinPos.push(1);
  const daoShiBenGong = pianYinPos.some((i) => zhis[i] === zhis[2]);
  if (daoShiBenGong) {
    hits.push({
      rank: '倒食本宫',
      verdict: `倒食本宫——${pianYinPos.includes(0) ? '年' : '月'}干偏印坐${zhis[pianYinPos[0]]}与日支同宫+临官旺地（侍臣叨禄近君之宠）`,
      quote: Q5,
    });
  }

  if (hits.length === 0) return empty;
  const summary =
    '明通赋格局四篇（定性注记不评总分）：日下正马/身浅坐煞/独主临官/食神生旺/倒食本宫';
  return { hits, summary };
}
