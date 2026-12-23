/**
 * B2195：命海全编卷六「论运行得数 / 论运行反背」大运行地吉凶注记（注记级不评分）。
 *
 * 语源：docs/gj/txt/minghai_quanbian_juan6.txt（B2195 采录）：
 * 「論運行得數：火行寅干共蛇鄉，金逢雙女酉申良，木到亥宫寅卯位，水土申亥子可万。
 *   論運行反背：火行戌亥便爲灾，水土龍蛇忌有衰。金遇丑寅須有否，木行申酉最爲乖。」
 *
 * 口径（以日主五行论大运地支行地）：
 * - 得数（生旺禄地）：火→寅（长生）巳（蛇乡=禄）；金→巳（双女=长生）申酉（禄旺）；
 *   木→亥（长生）寅卯（禄旺）；水土→申（长生）亥子（旺）。
 * - 反背（墓绝衰地）：火→戌（墓）亥（绝）；水土→辰（龙墓）巳（蛇绝）；
 *   金→丑（墓）寅（绝）；木→申（绝）酉（胎）。
 * - OCR 照录：「火行寅干共蛇鄉」之「干」疑为「宫」讹、「可万」疑为「可依」讹，均按原文照录不入判据。
 * - 注记级不评分（B2181/B2185/B2189/B2191/B2193 体例）。
 */

export interface DayunXingdiNote {
  /** 大运干支 */
  ganZhi: string;
  /** 「得数」|「反背」 */
  verdict: '得数' | '反背';
  /** 行地支 */
  zhi: string;
  quote: string;
}

const XINGDI_TABLE: Record<string, { hao: string[]; bei: string[] }> = {
  火: { hao: ['寅', '巳'], bei: ['戌', '亥'] },
  金: { hao: ['巳', '申', '酉'], bei: ['丑', '寅'] },
  木: { hao: ['亥', '寅', '卯'], bei: ['申', '酉'] },
  水: { hao: ['申', '亥', '子'], bei: ['辰', '巳'] },
  土: { hao: ['申', '亥', '子'], bei: ['辰', '巳'] },
};

// B3211：十二长生阶段单源（延迟 import 循环依赖规避——bazi_engine 与本文件无环但避免顶层加载序问题）
import { getTwelveChangsheng } from './bazi_engine.ts';

export const DAYUN_XINGDI_QUOTE_DESHU =
  '火行寅干共蛇鄉，金逢雙女酉申良，木到亥宫寅卯位，水土申亥子可万';
export const DAYUN_XINGDI_QUOTE_FANBEI =
  '火行戌亥便爲灾，水土龍蛇忌有衰。金遇丑寅須有否，木行申酉最爲乖';

/** 日干→五行（甲乙木/丙丁火/戊己土/庚辛金/壬癸水） */
export function dayGanElement(gan: string): string {
  if (['甲', '乙'].includes(gan)) return '木';
  if (['丙', '丁'].includes(gan)) return '火';
  if (['戊', '己'].includes(gan)) return '土';
  if (['庚', '辛'].includes(gan)) return '金';
  if (['壬', '癸'].includes(gan)) return '水';
  return '';
}

/** 逐大运行地判定：命中得数/反背即出注记（一运最多一条，反背优先警示） */
export function assessDayunXingdi(dayGan: string, dayunGZList: string[]): DayunXingdiNote[] {
  const el = dayGanElement(dayGan);
  const row = XINGDI_TABLE[el];
  if (!row) return [];
  const notes: DayunXingdiNote[] = [];
  for (const gz of dayunGZList) {
    if (!gz || gz.length < 2) continue;
    const zhi = gz[1];
    if (row.hao.includes(zhi)) {
      notes.push({ ganZhi: gz, verdict: '得数', zhi, quote: DAYUN_XINGDI_QUOTE_DESHU });
    } else if (row.bei.includes(zhi)) {
      notes.push({ ganZhi: gz, verdict: '反背', zhi, quote: DAYUN_XINGDI_QUOTE_FANBEI });
    }
  }
  return notes;
}

/* ── B3211：命海全编卷六「论运行吉凶」交伤生死诀（注记级不评分） ──
 * 语源：minghai_quanbian_juan6.txt @1030：「論運行吉凶：亨通顯逹逢生旺，遯遇迍危遇併衝。
 *   此是交傷生死訣，吉凶消息在其中。生旺発來墓絶死，墓絶癸來生旺終。」
 * OCR 照录：『発』=『發』变体、『墓絶癸來』『癸』疑『發』讹——均不入判据仅语证。
 * 机判口径：大运支以日干起十二长生阶段（getTwelveChangsheng 单源）：
 *  - 生旺（长生/临官/帝旺）→『亨通顯逹逢生旺』；
 *  - 墓绝死 →『生旺發來墓絕死，墓絕生旺終』（生死交注）；
 *  - 大运支冲原局四柱支（六冲）→『遯遇迍危遇併衝』。
 * 去重：B2195 得数（五行禄旺集）/反背（墓绝集）已注记的支不再重复出同类注记
 * （同语源同域，仅补『死』阶段、帝旺缺漏与并冲三维）。
 */

export interface JiaoshangShengsiNote {
  /** 注记类：生旺|生死|并冲 */
  kind: '生旺' | '生死' | '并冲';
  ganZhi: string;
  verdict: string;
  quote: string;
}

export const JIAOSHANG_QUOTE =
  '亨通顯逹逢生旺，遯遇迍危遇併衝。此是交傷生死訣，吉凶消息在其中。生旺発來墓絶死，墓絶癸來生旺終';

const LIUCHONG: ReadonlyArray<readonly [string, string]> = [
  ['子', '午'], ['丑', '未'], ['寅', '申'], ['卯', '酉'], ['辰', '戌'], ['巳', '亥'],
];

/** 交伤生死诀逐运判定（B2195 得数/反背覆盖域去重） */
export function assessJiaoshangShengsi(
  dayGan: string,
  dayunGZ: string,
  natalZhiList: string[],
): JiaoshangShengsiNote[] {
  if (!dayunGZ || dayunGZ.length < 2) return [];
  const zhi = dayunGZ[1];
  const el = dayGanElement(dayGan);
  const row = XINGDI_TABLE[el];
  const stage = getTwelveChangsheng(dayGan, zhi);
  const coveredHao = row ? row.hao : [];
  const coveredBei = row ? row.bei : [];
  const notes: JiaoshangShengsiNote[] = [];
  if (['长生', '临官', '帝旺'].includes(stage) && !coveredHao.includes(zhi)) {
    notes.push({ kind: '生旺', ganZhi: dayunGZ, verdict: '亨通顯逹逢生旺', quote: JIAOSHANG_QUOTE });
  } else if (['墓', '绝', '死'].includes(stage) && !coveredBei.includes(zhi)) {
    notes.push({ kind: '生死', ganZhi: dayunGZ, verdict: '生旺發來墓絕死，墓絕生旺終', quote: JIAOSHANG_QUOTE });
  }
  if (natalZhiList.some((nz) => LIUCHONG.some(([a, b]) => (nz === a && zhi === b) || (nz === b && zhi === a)))) {
    notes.push({ kind: '并冲', ganZhi: dayunGZ, verdict: '遯遇迍危遇併衝', quote: JIAOSHANG_QUOTE });
  }
  return notes;
}
