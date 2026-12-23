/**
 * B2075 金鼎神秘赋批三（三命通会卷十二·金鼎神秘赋第三批五判据）
 * 语证①@449897「孤寡卯酉生逢尅战败门户而多灾」②@449911「子午全居死墓走他乡而为客」
 * 语证③@449923「子午最嫌巳亥卯酉切忌寅申」④@450119「柱中子午双包尊居垣省/命内干支一气贵至王侯」
 * 语证⑤@450249「甲戊庚引至丑未贵神有气/乙丙丁出于酉亥/六辛喜乎寅午/壬癸宜于巳卯（暗中得贵）」
 * 判据（定性注记不评总分）：
 * ①孤寡卯酉——卯/酉支自见对冲组（卯+酉同柱群）→尅战败门户多灾定性（孤辰寡宿对照域另批，本批装对冲细法）。
 * ②子午死墓——子与午支同柱群互见（年月或日时同现子午）→走他乡为客定性（子午为败/墓地）。
 * ③巳亥嫌寅申——子午与巳亥同见（双冲）→嫌忌定性；卯酉与寅申同见→切忌定性（合并一 rank 双注记）。
 * ④子午双包+干支一气——子午支两两成对（双包）→尊居垣省；四柱天干全同或地支全同（一气）→贵至王侯（双 rank）。
 * ⑤贵人得地——天干贵人支配对（甲戊庚→丑未/乙丙丁→酉亥/辛→寅午/壬癸→巳卯）≥2 对→暗中得贵定性（jinding_1 满路异香用通行天乙表——本批金鼎赋专用表口径首批）。
 * 查重（2026-10-04）：卯酉冲——kongwang/xiaoxi 域有六冲总表——「孤寡卯酉尅战败门户」断语首批；子午互见——liushi_rishiduan 子午双包日时域细法——年月/日时同现口径首批；贵人——jinding_1 满路异香（通行表≥3 对）——金鼎赋专用表≥2 对语境首批；干支一气——首批。
 * 诚实不实装：①宅墓受煞门户多破（@449940 宅墓域另批）②时落天中子少/合逢干头妻多/年中无气散失元基/月内逢空门户/日临絶位多离/时在墓中后嗣（批四候选）③合地秀贵/得天时荣/五行无气贫/四柱有伤贱/阴阳纯一孤/支干刑害疾/用神休囚难/秀气浅薄艺术（批四候选）④刑尅军徒/辰戌狱吏/金水清贫/驿马红尘/魁罡屠宰/酉戌奴仆（批四候选）⑤纯阳独尅/满盘印绶（批四候选）⑥年月并伤/年时并伤/年冲日/时冲年/破命破月破日破时破胎（六亲冲域批四候选）⑦官印弱强/禄马朝元鼎鼐神仙（@450300 批四候选）⑧财命有气/禄马不贫/木临四季向禄/水到午上财旺（财富段@450430 批四候选）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Jinding3Hit { rank: string; verdict: string; quote: string; }
export interface Jinding3Report { hits: Jinding3Hit[]; summary: string | null; }

const Q1 = '孤寡卯酉生逢尅战';
const Q2 = '子午全居死墓走他乡';
const Q3 = '子午最嫌巳亥';
const Q4 = '命内干支一气贵至王侯';
const Q5 = '甲戊庚引至丑未';

const GUI: Record<string, string[]> = { 甲: ['丑', '未'], 戊: ['丑', '未'], 庚: ['丑', '未'], 乙: ['酉', '亥'], 丙: ['酉', '亥'], 丁: ['酉', '亥'], 辛: ['寅', '午'], 壬: ['巳', '卯'], 癸: ['巳', '卯'], 己: ['子', '申'] };

export function assessJinding3(pillars: PillarLite[], dayGan: string, monthZhi: string): Jinding3Report {
  const empty: Jinding3Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const hits: Jinding3Hit[] = [];
  void dayGan; void monthZhi;

  const has = (z: string) => zhis.includes(z);
  // ①孤寡卯酉（卯+酉对冲同柱群）
  if (has('卯') && has('酉')) {
    hits.push({ rank: '孤寡卯酉', verdict: '卯酉对冲同柱群——孤寡卯酉生逢尅战败门户多灾定性', quote: Q1 });
  }
  // ②子午死墓（子+午同柱群互见）
  if (has('子') && has('午')) {
    hits.push({ rank: '子午死墓', verdict: '子午互见（死墓败地）——走他乡而为客定性', quote: Q2 });
  }
  // ③巳亥嫌寅申（子午与巳亥同见/卯酉与寅申同见）
  if ((has('子') || has('午')) && (has('巳') || has('亥'))) {
    hits.push({ rank: '子午嫌巳亥', verdict: '子午与巳亥同见（双冲）——子午最嫌巳亥定性', quote: Q3 });
  } else if ((has('卯') || has('酉')) && (has('寅') || has('申'))) {
    hits.push({ rank: '卯酉忌寅申', verdict: '卯酉与寅申同见（双冲）——卯酉切忌寅申定性', quote: Q3 });
  }
  // ④子午双包（子午支两两成对）与干支一气（全同）
  if (zhis.filter((z) => z === '子').length >= 2 && zhis.filter((z) => z === '午').length >= 2) {
    hits.push({ rank: '子午双包', verdict: '子午支两两成对——柱中子午双包尊居垣省定性', quote: Q4 });
  }
  if (gans.every((g) => g === gans[0]) || zhis.every((z) => z === zhis[0])) {
    hits.push({ rank: '干支一气', verdict: '命内' + (gans.every((g) => g === gans[0]) ? '天干全同' : '地支全同') + '一气——贵至王侯定性', quote: Q4 });
  }
  // ⑤贵人得地（金鼎赋专用表≥2 对，j!==i 排本柱）
  let guiPairs = 0;
  for (let i = 0; i < 4; i++) {
    const gz = GUI[gans[i]];
    if (!gz) continue;
    if (zhis.some((z, j) => j !== i && gz.includes(z))) guiPairs++;
  }
  if (guiPairs >= 2) {
    hits.push({ rank: '贵人得地', verdict: '四干贵人支配对 ' + guiPairs + ' 组（甲戊庚→丑未/乙丙丁→酉亥/辛→寅午/壬癸→巳卯）——暗中得贵定性', quote: Q5 });
  }

  if (hits.length === 0) return empty;
  const summary = '金鼎神秘赋批三（定性注记不评总分）：孤寡卯酉/子午死墓/嫌忌双冲/子午双包/干支一气/贵人得地';
  return { hits, summary };
}
