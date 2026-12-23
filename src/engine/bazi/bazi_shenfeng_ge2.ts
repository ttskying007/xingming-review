/**
 * B2173 神峰通考·格局段批二（5 判据·结构域）：总论子平谬说类辟谬注记 + 拱禄拱贵二格
 * 语证：docs/gj/txt/shenfeng_tongkao.txt @4380~@5350（谬说类）、@66100~@67400（拱禄拱贵二格段）。
 * ①辟谬·日贵格：日柱∈{丁酉,丁亥,癸巳,癸卯}（日坐天乙贵人四日；「甲戊庚牛羊乙巳鼠猴乡」组合不合六十甲子，
 *   依天乙贵人口诀折算合法日柱）→神峰批「焉有斯理……甚为虚诞」注记。
 * ②辟谬·日德格：日柱∈{甲寅,戊辰,庚辰,壬戌}（原文「日德格有五」仅列四柱，OCR 照录诚实注记）。
 * ③辟谬·魁罡格：日柱∈{壬辰,庚戌,庚辰,戊戌}（庚辰与日德跨判据共振=独立语证并存）。
 * ④拱禄格：日时五配对{癸亥/癸丑拱子,癸丑/癸亥拱子,丁巳/丁未拱午,己未/己巳拱午,戊辰/戊午拱巳}
 *   +年月支不见拱位支（「填实则凶」忌讳实装；空亡/刑冲/七杀透干等其余忌讳诚实不装）。
 * ⑤拱贵格：日时五配对{甲申/甲戌拱酉,甲寅/甲子拱丑,戊申/戊午拱未,乙未/乙酉拱申,辛丑/辛卯拱寅}+同④填实忌讳。
 * 排重：六壬趋艮/六甲趋乾（B1265 bazi_patterns）、归禄（bazi_guilu_ge）、六十日时断逐条断语（bazi_liushi_rishiduan 单组分支，
 * 本批为格级十组系统汇总，跨批共振并存）、勾陈得位/玄武当权（身强弱域不装）。
 * 从革/润下批语（神峰斥「未曾有富贵者」）与已装从革格判据重叠→不重复触发。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface ShenfengGe2Hit { rank: string; verdict: string; quote: string; }
export interface ShenfengGe2Report { hits: ShenfengGe2Hit[]; summary: string | null; }

const RI_GUI = ['丁酉', '丁亥', '癸巳', '癸卯'];
const RI_DE = ['甲寅', '戊辰', '庚辰', '壬戌'];
const KUI_GANG = ['壬辰', '庚戌', '庚辰', '戊戌'];
// [日支, 时柱, 拱位支]
const GONG_LU: Array<[string, string, string]> = [
  ['亥', '癸丑', '子'], ['丑', '癸亥', '子'], ['巳', '丁未', '午'], ['未', '己巳', '午'], ['辰', '戊午', '巳'],
];
const GONG_GUI: Array<[string, string, string]> = [
  ['申', '甲戌', '酉'], ['寅', '甲子', '丑'], ['申', '戊午', '未'], ['未', '乙酉', '申'], ['丑', '辛卯', '寅'],
];

export function assessShenfengGe2(pillars: PillarLite[], dayGan: string): ShenfengGe2Report {
  void dayGan;
  const empty: ShenfengGe2Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const hits: ShenfengGe2Hit[] = [];
  const push = (rank: string, verdict: string, quote: string) => hits.push({ rank, verdict, quote });
  const dayPillar = pillars[2].gan + pillars[2].zhi;
  const hourPillar = pillars[3].gan + pillars[3].zhi;
  const ymZhis = [pillars[0].zhi, pillars[1].zhi];
  // ① 辟谬·日贵
  if (RI_GUI.includes(dayPillar)) {
    push('辟谬·日贵格', '日主临天乙贵人之上作日贵论，神峰斥其虚诞不根理出', '日贵格，如甲戊庚牛羊，乙巳鼠猴乡之类也。焉有斯理');
  }
  // ② 辟谬·日德
  if (RI_DE.includes(dayPillar)) {
    push('辟谬·日德格', '不考原委误以日德名之（原文有五仅列四柱）', '日德格有五：甲寅、戊辰、庚辰、壬戌曰也');
  }
  // ③ 辟谬·魁罡
  if (KUI_GANG.includes(dayPillar)) {
    push('辟谬·魁罡格', '临四墓之上即掌威权，并不以理论', '魁罡格，取壬辰，庚戌、庚辰、戊戌，临四墓之上');
  }
  // ④ 拱禄格（日时配对+年月不填拱位）
  for (const [dayZhi, hour, gong] of GONG_LU) {
    if (pillars[2].zhi === dayZhi && hourPillar === hour && !ymZhis.includes(gong)) {
      push('拱禄格', `拱${gong}中比肩为禄，年月无${gong}字不犯填实`, '拱禄有五日……如癸亥日与癸丑时，皆拱子中癸水为禄');
      break;
    }
  }
  // ⑤ 拱贵格
  for (const [dayZhi, hour, gong] of GONG_GUI) {
    if (pillars[2].zhi === dayZhi && hourPillar === hour && !ymZhis.includes(gong)) {
      push('拱贵格', `拱${gong}中官星为贵，年月无${gong}字不犯填实`, '拱贵有五日……如甲申日与甲戌时，则拱酉中辛金为官贵');
      break;
    }
  }
  const summary = hits.length > 0 ? '神峰通考格局段批二命中 ' + hits.length + ' 条（B2173 简化口径）' : null;
  return { hits, summary };
}
