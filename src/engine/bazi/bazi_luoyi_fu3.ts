/**
 * B2301：渊海子平《络绎赋》批三（财杀刑冲余段，docs/gj/txt/yuanhai_ziping.txt @34260-35300）
 * 去重不重装：马入妻宫/禄入妻宫/印临子位/枭居祖位/后杀剋年（B2121 luoyi_1+B2299 yaoxiang）；
 * 财官印全链/财党杀杀攻身/杀官混杂/财禄坐马/马落空亡（B2123 luoyi_2）；咸池财露/桃花会禄/
 * 酉寅继伤婚/丑卯风雷（B1620 luoyi_liuqin）；土剋水腹脏/火锻金癆瘵（五行疾病域历批）。
 * 诚实不装（运/流年依赖）：天干多见干年夭折、地支多见支年凶灾；（性别依赖）阴多利女/阳盛宜男/阴盛阳女兴家/阳胜阴男建府。
 */
import { ZHI_CANG_GAN, getTenGod } from './bazi_engine.ts';
import { kongwangOfIdx60 } from './bazi_kongwang.ts';
import { JIAZI60_KW } from './bazi_kongwang.ts';

export interface LuoyiFu3Note { verse: string; verdict: string; quote: string; }
export interface LuoyiFu3Input { wsTotal: number; dayGan: string; pillars: Array<{ gan: string; zhi: string }>; }

const Q = {
  L1: '食神暗见人物丰肥',
  L2: '梟印重生祖财漂荡',
  L3: '财官月旺得父貲财',
  L4: '凶杀合年防自刃',
  L5: '独杀冲破废閒人',
  L6: '诸杀逢刑凶狠辈',
  L7: '财生杀党夭折童年',
  L8: '财旺身衰因财丧命',
  L9: '纯阳则男必孤寒',
  L10: '纯阴则女当寡困',
};
const LIU_CHONG: Record<string, string> = { 子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅', 卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳' };
const SAN_XING: string[][] = [['寅', '巳', '申'], ['丑', '戌', '未'], ['子', '卯']];
const WUHE: Array<[string, string]> = [['甲', '己'], ['乙', '庚'], ['丙', '辛'], ['丁', '壬'], ['戊', '癸']];
const YANG_GAN = ['甲', '丙', '戊', '庚', '壬'];
const YIN_GAN = ['乙', '丁', '己', '辛', '癸'];

export function assessLuoyiFu3(inp: LuoyiFu3Input): LuoyiFu3Note[] {
  const out: LuoyiFu3Note[] = [];
  const { wsTotal, dayGan, pillars } = inp;
  if (!pillars || pillars.length < 4) return out;
  const stems = [pillars[0].gan, pillars[1].gan, pillars[3].gan];
  const hidden: string[] = [];
  for (const p of pillars) for (const cg of ZHI_CANG_GAN[p.zhi] ?? []) hidden.push(cg);
  const cnt = (names: string[]) => [...stems, ...hidden].filter((g) => names.includes(getTenGod(dayGan, g))).length;
  const zhis = pillars.map((p) => p.zhi);
  const hasChong = zhis.some((z, i) => zhis.some((z2, j) => i < j && LIU_CHONG[z] === z2));
  const hasXing = zhis.some((z, i) => zhis.some((z2, j) => i < j && SAN_XING.some((t) => t.includes(z) && t.includes(z2))));
  const shiCnt = cnt(['食神']);
  const xiaoCnt = cnt(['偏印']);
  const caiCnt = cnt(['正财', '偏财']);
  const guanCnt = cnt(['正官']);
  const shaCnt = cnt(['七杀']);
  const shiShang = cnt(['食神', '伤官']);
  const FQ = '（频次口径）';
  const monthHidden = ZHI_CANG_GAN[pillars[1].zhi] ?? [];

  if (shiCnt >= 1 && !stems.some((g) => getTenGod(dayGan, g) === '食神')) {
    out.push({ verse: '食神暗见', verdict: `食神${shiCnt}次全藏支不透干——食神暗见人物丰肥${FQ}`, quote: Q.L1 });
  }
  if (xiaoCnt >= 3) {
    out.push({ verse: '梟印重生', verdict: `偏印${xiaoCnt}次（枭印重生）——梟印重生祖财漂荡${FQ}`, quote: Q.L2 });
  }
  if (monthHidden.some((g) => ['正财', '偏财'].includes(getTenGod(dayGan, g))) && monthHidden.some((g) => getTenGod(dayGan, g) === '正官') && wsTotal >= 45) {
    out.push({ verse: '财官月旺', verdict: `月支藏财官而身不弱（${wsTotal}）——财官月旺得父貲财`, quote: Q.L3 });
  }
  const yearGan = pillars[0].gan;
  const shaStem = stems.find((g) => WUHE.some(([a, b]) => (g === a && yearGan === b) || (g === b && yearGan === a)) && getTenGod(dayGan, g) === '七杀');
  if (shaStem) {
    out.push({ verse: '凶杀合年', verdict: `七杀（${shaStem}干）五合年干——凶杀合年防自刃`, quote: Q.L4 });
  }
  if (shaCnt === 1 && hasChong) {
    out.push({ verse: '独杀冲破', verdict: `七杀仅${shaCnt}次而四支见冲——独杀冲破废閒人${FQ}`, quote: Q.L5 });
  }
  if (shaCnt >= 2 && hasXing) {
    out.push({ verse: '诸杀逢刑', verdict: `七杀${shaCnt}次而四支见三刑——诸杀逢刑凶狠辈${FQ}`, quote: Q.L6 });
  }
  if (caiCnt >= 3 && shaCnt >= 2) {
    out.push({ verse: '财生杀党', verdict: `财${caiCnt}次生杀党（杀${shaCnt}次）——财生杀党夭折童年（六亲事件语，非命主寿元域）${FQ}`, quote: Q.L7 });
  }
  if (caiCnt >= 4 && wsTotal < 45) {
    out.push({ verse: '财旺身衰', verdict: `财${caiCnt}次而身衰（${wsTotal}）——财旺身衰因财丧命${FQ}`, quote: Q.L8 });
  }
  const allYang = pillars.every((p) => YANG_GAN.includes(p.gan));
  const allYin = pillars.every((p) => YIN_GAN.includes(p.gan));
  if (allYang) out.push({ verse: '纯阳', verdict: '四干全阳——纯阳则男必孤寒', quote: Q.L9 });
  if (allYin) out.push({ verse: '纯阴', verdict: '四干全阴——纯阴则女当寡困', quote: Q.L10 });
  void guanCnt; void shiShang;
  return out;
}
