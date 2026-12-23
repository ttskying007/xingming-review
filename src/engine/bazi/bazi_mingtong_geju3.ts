/**
 * B1987 明通赋·格局三篇批（三命通会·明通赋【东海徐子平撰易水万育吾解】第六段）
 * 语证①（@425340）：「日刃月刃及时刃逢官煞荣神功名葢世」
 *   （注：此三刃格要官煞印绶相制化……有印化煞尤佳只怕覊绊如有官不可见伤有印不可见财有煞不可见食伤压之）
 * 语证②（@425500）：「月令专制七煞身健鹰\uef6e」（注：时逢七煞见之未必为凶月制干强其煞反为权印）
 * 语证③（@425560）：「运元生发三财命强豹变」（注：运元月令也三财禄命身也此是日干背禄即伤食格也喜逢财星）
 * 语证④（@425660）：「年见正禄正印正财无破必承祖荫传芳」（注：重在无破……年为祖宗）
 * 语证⑤（@425720）：「日坐真宫真贵真印有成号曰福神治世」（注：丙子丁亥辛巳庚午等日为真官丁酉癸巳癸卯丁亥等日为真贵甲子乙亥等日为真印柱中无破有助为福）
 * 语证⑥（@425900）：「月内偏财而无败无煞富出人间」（注：月令偏财格怕比刼相尅七煞泄气）
 * 判据（四柱结构可计算项）：
 * ①三刃格——日/月/时支=羊刃（阳干帝旺支）+官或煞透干+无覊绊（有官不见伤/有印不见财/有煞不见食伤）
 * ②月令专制七煞——月支藏主气=七煞+身强（通根或得令）+制化在位（印透或食伤透制）
 * ③运元生发三财——月支藏主气=食神或伤官（背禄）+财星透干+身强
 * ④年见正禄正印正财——年干=正禄（比肩）/正印/正财之一+四柱无冲刑年支（无破）
 * ⑤日坐真贵——日柱干支为注列真贵组合（丁酉/癸巳/癸卯/丁亥）+柱中无破（无冲日支）
 * ⑥月内偏财——月支藏主气=偏财+无比劫透干+无七煞透干（无败无煞）
 * 诚实不实装：①日坐真官/真印全表细辨（丙子丁亥辛巳庚午/甲子乙亥仅按注列出未全量枚举）；②命例引证
 * （壬申壬子戊午乙卯等）；③「或制去合去」合去细法；④独主临官/身浅坐煞/日下正马（另段待批）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface MingTongGj3Hit {
  rank: string;
  verdict: string;
  quote: string;
}

export interface MingTongGj3Report {
  hits: MingTongGj3Hit[];
  summary: string | null;
}

const Q1 = '日刃月刃及时刃逢官煞荣神功名葢世';
const Q2 = '月令专制七煞身健鹰\uef6e';
const Q3 = '运元生发三财命强豹变';
const Q4 = '年见正禄正印正财无破必承祖荫传芳';
const Q5 = '日坐真宫真贵真印有成号曰福神治世';
const Q6 = '月内偏财而无败无煞富出人间';

const CANG: Record<string, string> = {
  子: '癸', 丑: '己', 寅: '甲', 卯: '乙', 辰: '戊', 巳: '丙',
  午: '丁', 未: '己', 申: '庚', 酉: '辛', 戌: '戊', 亥: '壬',
};
const ZHU: Record<string, string> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};
const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const KE: Record<string, string> = { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' };
const CHONG: Record<string, string> = { 子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅', 卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳' };
const XING: Record<string, string> = { 子: '卯', 卯: '子', 寅: '巳', 巳: '申', 申: '寅', 丑: '戌', 戌: '未', 未: '丑', 辰: '辰', 午: '午', 酉: '酉', 亥: '亥' };
const YY: Record<string, boolean> = { 甲: true, 丙: true, 戊: true, 庚: true, 壬: true, 乙: false, 丁: false, 己: false, 辛: false, 癸: false };
// 羊刃：阳干帝旺支（阴干不取刃，沿经典口径）
const YANGREN: Record<string, string> = { 甲: '卯', 丙: '午', 戊: '午', 庚: '酉', 壬: '子' };

// 注列真贵日柱（丁酉/癸巳/癸卯/丁亥）
const ZHEN_GUI_RIZHU = new Set(['丁酉', '癸巳', '癸卯', '丁亥']);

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

export function assessMingTongGeJu3(
  pillars: PillarLite[],
  dayGan: string,
  _monthZhi: string,
): MingTongGj3Report {
  const empty: MingTongGj3Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;

  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const otherGans = gans.filter((_, i) => i !== 2);
  const ssList = otherGans.map((g) => ss(dayGan, g));
  const has = (name: string) => ssList.includes(name);

  const hits: MingTongGj3Hit[] = [];

  // ①三刃格：日/月/时支=羊刃+官或煞透+无覊绊
  const renZhi = YANGREN[dayGan];
  const renPos: string[] = [];
  if (zhis[1] === renZhi) renPos.push('月刃');
  if (zhis[2] === renZhi) renPos.push('日刃');
  if (zhis[3] === renZhi) renPos.push('时刃');
  const hasGuanSha = has('正官') || has('七煞');
  if (renPos.length > 0 && hasGuanSha) {
    // 覊绊核验：有官不见伤/有煞不见食伤（食伤压之）；有印不见财
    const hasYin = has('正印') || has('偏印');
    const jiBan =
      (has('正官') && has('伤官')) ||
      (has('七煞') && (has('食神') || has('伤官'))) ||
      (hasYin && (has('正财') || has('偏财')));
    if (!jiBan) {
      const yinZai = hasYin ? '（有印化煞尤佳）' : '';
      hits.push({
        rank: '三刃格',
        verdict: `三刃格——${renPos.join('')}${renZhi}羊刃+官煞透干荣神+无覊绊${yinZai}（功名葢世）`,
        quote: Q1,
      });
    }
  }

  // ②月令专制七煞：月支主气=七煞+身强+制化在位（印透或食伤透）
  const monthSS = ss(dayGan, CANG[zhis[1]]);
  if (monthSS === '七煞') {
    const hasTongGen = zhis.some((z) => CANG[z] && ZHU[CANG[z]] === ZHU[dayGan]);
    const monthShengWo = SHENG[ZHU[CANG[zhis[1]]]] === ZHU[dayGan];
    const qiang = hasTongGen || monthShengWo;
    const zhiHua = has('正印') || has('偏印') || has('食神') || has('伤官');
    if (qiang && zhiHua) {
      hits.push({
        rank: '月令专制七煞',
        verdict: `月令专制七煞——月支${zhis[1]}藏${CANG[zhis[1]]}七煞+身健+制化在位（月制干强其煞反为权印）`,
        quote: Q2,
      });
    }
  }

  // ③运元生发三财：月支主气=食神/伤官（背禄）+财星透干+身强
  if (monthSS === '食神' || monthSS === '伤官') {
    const hasTongGen = zhis.some((z) => CANG[z] && ZHU[CANG[z]] === ZHU[dayGan]);
    const monthShengWo = SHENG[ZHU[CANG[zhis[1]]]] === ZHU[dayGan];
    const qiang = hasTongGen || monthShengWo;
    const hasCai = has('正财') || has('偏财');
    if (qiang && hasCai) {
      hits.push({
        rank: '运元生发三财',
        verdict: `运元生发三财——月令${zhis[1]}背禄（${monthSS}）+财星透干+身强（豹变，白手成家）`,
        quote: Q3,
      });
    }
  }

  // ④年见正禄正印正财：年干=比肩（正禄）/正印/正财+年支无冲刑（无破）
  const yearSS = ss(dayGan, gans[0]);
  if (yearSS === '比肩' || yearSS === '正印' || yearSS === '正财') {
    const yearPo = zhis.some((z, i) => i !== 0 && (CHONG[z] === zhis[0] || XING[z] === zhis[0]));
    if (!yearPo) {
      const nameMap: Record<string, string> = { 比肩: '正禄', 正印: '正印', 正财: '正财' };
      hits.push({
        rank: '年见正禄印财',
        verdict: `年见${nameMap[yearSS]}——年干${gans[0]}${nameMap[yearSS]}+年支无冲刑无破（承祖荫传芳）`,
        quote: Q4,
      });
    }
  }

  // ⑤日坐真贵：日柱=注列真贵组合+日支无冲
  const riZhu = dayGan + zhis[2];
  if (ZHEN_GUI_RIZHU.has(riZhu)) {
    const riPo = zhis.some((z, i) => i !== 2 && CHONG[z] === zhis[2]);
    if (!riPo) {
      hits.push({
        rank: '日坐真贵',
        verdict: `日坐真贵——日柱${riZhu}在注列真贵（丁酉/癸巳/癸卯/丁亥）+柱中无破（福神治世）`,
        quote: Q5,
      });
    }
  }

  // ⑥月内偏财：月支主气=偏财+无比劫透+无七煞透（无败无煞）
  if (monthSS === '偏财') {
    const bai = has('比肩') || has('劫财') || has('七煞');
    if (!bai) {
      hits.push({
        rank: '月内偏财',
        verdict: `月内偏财——月支${zhis[1]}藏${CANG[zhis[1]]}偏财+无比劫败+无七煞泄（富出人间）`,
        quote: Q6,
      });
    }
  }

  if (hits.length === 0) return empty;
  const summary =
    '明通赋格局三篇（定性注记不评总分）：三刃格/月令专制七煞/运元生发三财/年见正禄印财/日坐真贵/月内偏财';
  return { hits, summary };
}
