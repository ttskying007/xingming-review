/**
 * B2037 元理赋批七（三命通会卷十二·元理赋丝緍/孤鸾/饕食嗜杯/归禄财/财印混杂段五判据）
 * 语证①（@439190）：「龙藏亥卯经商利赂丝緍」+「财官俱败者死食神逢枭者防」
 * 语证②（@439386）：「丁巳孤鸾命遇聪眀诗女裸形沐浴日犯浊滥荒淫」
 * 语证③（@439489）：「丁逢卯日遇巳土饕食之人亥乃浆神逢酉金嗜杯之客」
 * 语证④（@439565）：「归禄得财而获福无财归禄必须贫」
 * 语证⑤（@439616）：「财印混杂终为受困偏正错乱必致伤身」
 * 判据（四柱结构可计算项·定性注记不评总分）：
 * ①龙藏亥卯——木局（亥卯未齐）+财透（用神藏亥卯未为用者用财）→ 丝緍之利经商定性；
 *   对照财官俱败——财官皆透但日干于其宫支处败/绝（简化：财官干禄在四支全无且日支为其败地略过，取财官俱透+四支无财官干之禄）→ 用神损气警示。
 * ②孤鸾聪明——日柱∈{甲寅,丁巳,戊申,辛亥}（坐四生）→ 聪明定性（女命语境通用注记）；
 *   裸形沐浴——日柱∈{甲子,庚午,丁卯,癸酉}（身坐桃花）→ 浊滥荒淫警示（月时犯无伤只怕日干自坐口径）。
 * ③丁逢卯日饕食——丁日+日支卯（卯木为丁枭）+支有巳（丁之食神禄）→ 饕食定性；
 *   嗜杯——酉/亥齐现于支（酉加水为酒）→ 贪杯定性（更带刑冲口径不展开）。
 * ④归禄得财——禄支现（日干禄在四支）+财透身旺（简化：禄支在+财透）→ 获福定性；无财归禄（禄支在+干无财）→ 必须贫定性。
 * ⑤财印混杂——财+印齐透（贪财坏印）→ 受困警示（先财后印反成福口径：财在前印在后不论，简化按年月序）。
 * 与既有实现差异（查重 2026-10-03）：
 * - 孤鸾日已有 `shensha_calc.ts` GULUAN_DAYS 神煞域（乙巳/丁巳/辛亥/戊申/甲寅/丙午等），本批为元理赋「坐四生聪明」定性语境（丁巳/甲寅/戊申/辛亥四日）不同；
 * - 财印混杂/嗜杯仅 p0 条文桶存储（本批首批实装判据）；饕食/归禄得财无任何实装（本批首批）；
 * - 沐浴已有长生十二宫域（annual_reading 等），本批为裸形沐浴日柱特指语境不同。
 * 诚实不实装：①「诗女」性别字段不可得②「再遇带合」浊滥加强细法③「或因食生灾/落魄酒死」岁运引申④「六壬日岁君战鬪」岁运篇（后段另批）⑤「先财后印成福」年月序简化为干序（诚实注明简化）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface YuanliFu7Hit {
  rank: string;
  verdict: string;
  quote: string;
}

export interface YuanliFu7Report {
  hits: YuanliFu7Hit[];
  summary: string | null;
}

const Q1 = '龙藏亥卯经商利赂丝緍财官俱败者死食神逢枭者防';
const Q2 = '丁巳孤鸾命遇聪眀诗女裸形沐浴日犯浊滥荒淫';
const Q3 = '丁逢卯日遇巳土饕食之人亥乃浆神逢酉金嗜杯之客';
const Q4 = '归禄得财而获福无财归禄必须贫';
const Q5 = '财印混杂终为受困偏正错乱必致伤身';

const WU: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const KE: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const YIN_YANG: Record<string, number> = { 甲: 1, 丙: 1, 戊: 1, 庚: 1, 壬: 1, 乙: 0, 丁: 0, 己: 0, 辛: 0, 癸: 0 };
const LU: Record<string, string> = { 甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳', 己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子' };

function shiShen(dayGan: string, other: string): string {
  const dw = WU[dayGan], ow = WU[other];
  const same = YIN_YANG[dayGan] === YIN_YANG[other];
  if (ow === dw) return same ? '比肩' : '劫财';
  if (SHENG[dw] === ow) return same ? '食神' : '伤官';
  if (KE[dw] === ow) return same ? '偏财' : '正财';
  if (KE[ow] === dw) return same ? '七煞' : '正官';
  return same ? '偏印' : '正印';
}

export function assessYuanliFu7(
  pillars: PillarLite[],
  dayGan: string,
  monthZhi: string,
): YuanliFu7Report {
  const empty: YuanliFu7Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  void monthZhi;

  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const otherGans = gans.filter((_, i) => i !== 2);
  const shiShens = otherGans.map((g) => shiShen(dayGan, g));
  const hits: YuanliFu7Hit[] = [];

  const has = (s: string) => shiShens.includes(s);
  const dayPillar = pillars[2].gan + pillars[2].zhi;
  const hasCai = has('正财') || has('偏财');
  const zhiSet = new Set(zhis);

  // ①龙藏亥卯（木局+财透→丝緍之利）
  if (['亥', '卯', '未'].every((z) => zhis.includes(z)) && hasCai) {
    hits.push({ rank: '龙藏亥卯', verdict: '龙藏亥卯——木局成而用财（丝緍之利经商定性）', quote: Q1 });
  }
  // ①b 财官俱败（财官齐透+四支无财官干之禄→用神损气警示）
  const guanGans = otherGans.filter((g) => shiShen(dayGan, g) === '正官');
  if (hasCai && guanGans.length > 0) {
    const luZhis = [...otherGans, dayGan].filter((g) => shiShen(dayGan, g) === '正官' || WU[g] === KE[WU[dayGan]]).map((g) => LU[g]);
    const luIn = luZhis.some((z) => zhiSet.has(z));
    if (!luIn) {
      hits.push({ rank: '财官俱败', verdict: '财官俱败——财官齐透而禄支不见（用神损气防死警示）', quote: Q1 });
    }
  }
  // ②孤鸾聪明（坐四生日柱）
  const GULUAN_SI = new Set(['甲寅', '丁巳', '戊申', '辛亥']);
  if (GULUAN_SI.has(dayPillar)) {
    hits.push({ rank: '孤鸾聪明', verdict: `孤鸾日（${dayPillar}坐四生）——命遇聪明定性（女命语境通用注记）`, quote: Q2 });
  }
  // ②b 裸形沐浴（身坐桃花日柱）
  const MUYU_DAYS = new Set(['甲子', '庚午', '丁卯', '癸酉']);
  if (MUYU_DAYS.has(dayPillar)) {
    hits.push({ rank: '裸形沐浴', verdict: `裸形沐浴（${dayPillar}身坐桃花）——浊滥荒淫警示（月时犯无伤只怕日干自坐）`, quote: Q2 });
  }
  // ③a 丁逢卯日饕食（丁日+卯支+巳支）
  if (dayGan === '丁' && pillars[2].zhi === '卯' && zhis.includes('巳')) {
    hits.push({ rank: '丁卯饕食', verdict: '丁逢卯日遇巳土——卯木为丁枭巳为食（饕食之人定性）', quote: Q3 });
  }
  // ③b 嗜杯（酉亥齐现）
  if (zhis.includes('酉') && zhis.includes('亥')) {
    hits.push({ rank: '逢酉嗜杯', verdict: '亥乃浆神逢酉金——酉加水为酒（嗜杯之客定性）', quote: Q3 });
  }
  // ④归禄得财/无财归禄
  const luZhi = LU[dayGan];
  const luIn = zhiSet.has(luZhi);
  if (luIn && hasCai) {
    hits.push({ rank: '归禄得财', verdict: `归禄得财（禄支${luZhi}在+财透）——获福定性`, quote: Q4 });
  } else if (luIn && !hasCai) {
    hits.push({ rank: '无财归禄', verdict: `无财归禄（禄支${luZhi}在而干无财）——必须贫定性`, quote: Q4 });
  }
  // ⑤财印混杂（财+印齐透；先财后印不论简化按年月干序）
  const hasYin = has('正印') || has('偏印');
  if (hasCai && hasYin) {
    const firstCaiIdx = gans.findIndex((g, i) => i !== 2 && (shiShen(dayGan, g) === '正财' || shiShen(dayGan, g) === '偏财'));
    const firstYinIdx = gans.findIndex((g, i) => i !== 2 && (shiShen(dayGan, g) === '正印' || shiShen(dayGan, g) === '偏印'));
    if (!(firstCaiIdx >= 0 && firstYinIdx > firstCaiIdx)) {
      hits.push({ rank: '财印混杂', verdict: '财印混杂——贪财坏印（受困警示；先财后印反成福不论口径）', quote: Q5 });
    }
  }

  if (hits.length === 0) return empty;
  const summary = '元理赋批七（定性注记不评总分）：龙藏亥卯财官俱败/孤鸾聪明裸形沐浴/饕食嗜杯/归禄财/财印混杂';
  return { hits, summary };
}
