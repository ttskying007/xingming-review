/**
 * B2303：渊海子平《玄机赋》批一（结构/旺衰/五行清浊，docs/gj/txt/yuanhai_ziping.txt @35370-36250）
 * 去重不重装：阳刃格喜偏官（B1851/阳刃论）、金神宜制伏（B2053）、桃花带杀/华盖逢空（咸池华盖历批）、
 * 杂气财官刑冲则发（论杂气域历批）、合官非贵（合官域 B2005）。运依赖句（杀运/财乡/行财地/火乡发福/
 * 五行四季运段/印多行财发）诚实不装；女犯伤官偏印（性别依赖）不装。
 */
import { ZHI_CANG_GAN, getTenGod } from './bazi_engine.ts';

export interface XuanjiNote { verse: string; verdict: string; quote: string; }
export interface XuanjiInput { wsTotal: number; dayGan: string; pillars: Array<{ gan: string; zhi: string }>; }

const Q = {
  X1: '年冲月令离祖成家',
  X2: '日破提冲弦断再续',
  X3: '时日对冲伤妻剋子',
  X4: '日通月令得祖安身',
  X5: '为人孤剋身旺无依',
  X6: '男逢比劫伤官剋妻害子',
  X7: '木遇春长遇庚辛反假为权',
  X8: '火归夏生见壬癸能为福厚',
  X9: '土逢辰戌丑未木重成名',
  X10: '水居亥子戊己难侵',
  X11: '伤官用印宜去财',
  X12: '伤官用财宜去印',
  X13: '重犯官星只宜制伏',
  X14: '食神叠见须忌官乡',
  X15: '顽金无火大用不成',
  X16: '强木无金清名难著',
  X17: '水多得土财多蓄',
  X18: '火焰逢波禄位高',
};
const LIU_CHONG: Record<string, string> = { 子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅', 卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳' };
const WUHE: Array<[string, string]> = [['甲', '己'], ['乙', '庚'], ['丙', '辛'], ['丁', '壬'], ['戊', '癸']];
const GAN_WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };

export function assessXuanjiFu(inp: XuanjiInput): XuanjiNote[] {
  const out: XuanjiNote[] = [];
  const { wsTotal, dayGan, pillars } = inp;
  if (!pillars || pillars.length < 4) return out;
  const stems = [pillars[0].gan, pillars[1].gan, pillars[3].gan];
  const hidden: string[] = [];
  for (const p of pillars) for (const cg of ZHI_CANG_GAN[p.zhi] ?? []) hidden.push(cg);
  const cnt = (names: string[]) => [...stems, ...hidden].filter((g) => names.includes(getTenGod(dayGan, g))).length;
  const allStems = [pillars[0].gan, pillars[1].gan, pillars[2].gan, pillars[3].gan];
  const zhis = pillars.map((p) => p.zhi);
  const FQ = '（频次口径）';
  const biJie = cnt(['比肩', '劫财']);
  const shangGuan = cnt(['伤官']);
  const shiShen = cnt(['食神']);
  const guanCnt = cnt(['正官']);
  const yinCnt = cnt(['正印', '偏印']);
  const caiCnt = cnt(['正财', '偏财']);
  const wxCnt = (wx: string) => allStems.filter((g) => GAN_WX[g] === wx).length + hidden.filter((g) => GAN_WX[g] === wx).length;

  if (LIU_CHONG[pillars[0].zhi] === pillars[1].zhi) out.push({ verse: '年冲月令', verdict: `年支${pillars[0].zhi}冲月支${pillars[1].zhi}——年冲月令离祖成家`, quote: Q.X1 });
  if (LIU_CHONG[pillars[2].zhi] === pillars[1].zhi) out.push({ verse: '日破提冲', verdict: `日支${pillars[2].zhi}冲月提${pillars[1].zhi}——日破提冲弦断再续（婚变事件语）`, quote: Q.X2 });
  if (LIU_CHONG[pillars[3].zhi] === pillars[2].zhi) out.push({ verse: '时日对冲', verdict: `时支${pillars[3].zhi}冲日支${pillars[2].zhi}——时日对冲伤妻剋子（六亲事件语）`, quote: Q.X3 });
  if (pillars[2].zhi === pillars[1].zhi) out.push({ verse: '日通月令', verdict: `日支${pillars[2].zhi}与月支同——日通月令得祖安身`, quote: Q.X4 });
  if (wsTotal >= 60 && caiCnt === 0 && guanCnt === 0 && yinCnt === 0 && shiShen + shangGuan === 0) {
    out.push({ verse: '身旺无依', verdict: `身旺（${wsTotal}）而财官印食全无——为人孤剋身旺无依${FQ}`, quote: Q.X5 });
  }
  if (biJie >= 2 && shangGuan >= 1) {
    out.push({ verse: '比劫伤官', verdict: `比劫${biJie}次+伤官${shangGuan}次——男逢比劫伤官剋妻害子（六亲事件语）${FQ}`, quote: Q.X6 });
  }
  if (['甲', '乙'].includes(dayGan) && ['寅', '卯'].includes(pillars[1].zhi) && stems.some((g) => ['庚', '辛'].includes(g))) {
    out.push({ verse: '木遇春长', verdict: `甲乙日生于春月而庚辛透干——木遇春长遇庚辛反假为权`, quote: Q.X7 });
  }
  if (['丙', '丁'].includes(dayGan) && ['巳', '午'].includes(pillars[1].zhi) && stems.some((g) => ['壬', '癸'].includes(g))) {
    out.push({ verse: '火归夏生', verdict: `丙丁日生于夏月而壬癸透干——火归夏生见壬癸能为福厚`, quote: Q.X8 });
  }
  if (['戊', '己'].includes(dayGan) && ['辰', '戌', '丑', '未'].every((z) => zhis.includes(z))) {
    out.push({ verse: '土逢四库', verdict: `戊己日四支辰戌丑未全——土逢辰戌丑未木重成名`, quote: Q.X9 });
  }
  if (['壬', '癸'].includes(dayGan) && zhis.filter((z) => ['亥', '子'].includes(z)).length >= 2 && !stems.some((g) => ['戊', '己'].includes(g))) {
    out.push({ verse: '水居亥子', verdict: `壬癸日支见亥子≥2且戊己不透——水居亥子戊己难侵${FQ}`, quote: Q.X10 });
  }
  const sgTou = stems.some((g) => getTenGod(dayGan, g) === '伤官');
  const yinTou = stems.some((g) => ['正印', '偏印'].includes(getTenGod(dayGan, g)));
  const caiTou = stems.some((g) => ['正财', '偏财'].includes(getTenGod(dayGan, g)));
  if (sgTou && yinTou && !caiTou) out.push({ verse: '伤官用印', verdict: '伤官透而印透财不透——伤官用印宜去财', quote: Q.X11 });
  if (sgTou && caiTou && !yinTou) out.push({ verse: '伤官用财', verdict: '伤官透而财透印不透——伤官用财宜去印', quote: Q.X12 });
  if (guanCnt >= 4 && shiShen + shangGuan >= 1) out.push({ verse: '重犯官星', verdict: `正官${guanCnt}次而有食伤制伏——重犯官星只宜制伏${FQ}`, quote: Q.X13 });
  if (shiShen >= 3 && guanCnt >= 1) out.push({ verse: '食神叠见', verdict: `食神${shiShen}次叠见而正官现——食神叠见须忌官乡${FQ}`, quote: Q.X14 });
  if (['庚', '辛'].includes(dayGan) && wxCnt('火') === 0) out.push({ verse: '顽金无火', verdict: '金日主而全盘无火——顽金无火大用不成', quote: Q.X15 });
  if (['甲', '乙'].includes(dayGan) && wxCnt('金') === 0) out.push({ verse: '强木无金', verdict: '木日主而全盘无金——强木无金清名难著', quote: Q.X16 });
  if (wxCnt('水') >= 3 && wxCnt('土') >= 1) out.push({ verse: '水多得土', verdict: `水${wxCnt('水')}次多得土而蓄——水多得土财多蓄${FQ}`, quote: Q.X17 });
  if (wxCnt('火') >= 3 && wxCnt('水') >= 1) out.push({ verse: '火焰逢波', verdict: `火${wxCnt('火')}次旺而逢水（波）——火焰逢波禄位高${FQ}`, quote: Q.X18 });
  return out;
}
