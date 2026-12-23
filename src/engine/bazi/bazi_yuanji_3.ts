/**
 * B3066 三命通会·元机赋批三（真缺口 2 判，B2117/B2119/B2303 后收官批）
 * 语证（现行坐标）：@465644「金生申酉巳丑火乡发福」@465822「木多得土财帛厚」。
 * 对拍定谳（2026-10-16）：通会《元机赋》全篇 84 句在 bazi_p0_passages.ts XUANJI_PASSAGES（BXJF_005-088）条文桶
 * 全量在库；机判层已有 yuanji_1（B2117 年冲月令/日时对冲/日通月气/金神制伏）+yuanji_2（B2119 逐干四时 5 判）
 * +xuanji_fu（B2303 渊海《玄机赋》同文互见 18 判——身旺无依/比劫伤官/木遇春长/火归夏生/土逢四库/水居亥子/
 * 伤官用印用财/重犯官星/食神叠见/顽金无火/强木无金/水多得土/火焰逢波等）。
 * 本批实装机判首批 2 判：
 * ①金生申酉（BXJF_28 渊海=「金坐申酉之中火乡发福」，通会=「金生申酉巳丑火乡发福」）——庚辛日+四支申/酉≥1
 *   且支申酉巳丑合计≥2 → 静态定性+火乡发福注记（运依赖半句明示不评分）。
 * ②木多得土（通会独有；渊海同位句=「水多得土财多蓄」X17 已装，判据五行不同属异文两判）——全盘频次口径
 *   木（干+藏）≥3 且土（干+藏）≥1 → 财帛厚定性。
 * 诚实不实装（登记维持）：
 * ①「有官莫寻格局有格不喜官星」（通会@465446）vs 渊海 BXJF_006「有格局喜官星」——**异文相反**（通会有格忌官/
 * 渊海有格喜官），机判须版本裁定维持登记不装。
 * ②「官贵太盛才临旺处必倾」——jishan_pian1 头注④旺度评分项维持。
 * ③「女犯伤官偏印丧子刑夫」——性别依赖维持（B2303 口径）。
 * ④运依赖句群（身旺印多喜行财地/财多身弱畏入财乡/身旺喜逢禄马/身弱忌见财官/印多行财发/财旺遇比无妨等）——维持 B2303。
 * ⑤羊刃不畏偏官=阳刃论域（B1851）；桃花带煞/华盖逢空=神煞复合域历批；杂气财官刑冲则发=格局评分域；
 *   合官非贵=合官域（B2005）；有官有杀宜身旺制杀为奇=官杀混杂域（B2375 yuanhai_hunza 2 判+readings 条文域）。
 * ⑥身坐休囚=与 B2111 日时双衰绝近域避双计（yuanji_1 头注口径维持）。
 */
import { ZHI_CANG_GAN } from './bazi_engine.ts';
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Yuanji3Hit { rank: string; verdict: string; quote: string; }
export interface Yuanji3Report { hits: Yuanji3Hit[]; summary: string | null; }

const GAN_WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const Q_YUANJI3_1 = '金生申酉巳丑火乡发福';
const Q_YUANJI3_2 = '木多得土财帛厚';

export function assessYuanji3(pillars: PillarLite[], dayGan: string): Yuanji3Report {
  const empty: Yuanji3Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const hidden: string[] = [];
  for (const p of pillars) for (const cg of ZHI_CANG_GAN[p.zhi] ?? []) hidden.push(cg);
  const wxCnt = (wx: string) => gans.filter((g) => GAN_WX[g] === wx).length + hidden.filter((g) => GAN_WX[g] === wx).length;
  const hits: Yuanji3Hit[] = [];

  // ①金生申酉巳丑火乡发福
  if (dayGan === '庚' || dayGan === '辛') {
    const shenYou = zhis.filter((z) => z === '申' || z === '酉').length;
    const allJinDi = zhis.filter((z) => ['申', '酉', '巳', '丑'].includes(z)).length;
    if (shenYou >= 1 && allJinDi >= 2) {
      hits.push({ rank: '金生申酉', verdict: '金日主坐申酉巳丑（' + allJinDi + ' 支，申酉 ' + shenYou + '）——金得生旺之地，行火乡运发福（运依赖注记不评分）', quote: Q_YUANJI3_1 });
    }
  }
  // ②木多得土财帛厚（通会异文：渊海同位=水多得土财多蓄，xuanji_fu X17 已装）
  if (wxCnt('木') >= 3 && wxCnt('土') >= 1) {
    hits.push({ rank: '木多得土', verdict: '盘木（含藏干）' + wxCnt('木') + ' 而得土（含藏干）' + wxCnt('土') + '——财帛厚定性（通会异文：渊海作水多得土财多蓄，两判并立）', quote: Q_YUANJI3_2 });
  }

  if (hits.length === 0) return empty;
  const summary = '元机赋批三（定性注记不评总分）：金生申酉/木多得土——通会元机赋收官（B2117/B2119/B2303 后真缺口清偿）';
  return { hits, summary };
}
