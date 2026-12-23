/**
 * B2305：渊海子平《幽微赋》批一（六亲宫位/坐基长生域，docs/gj/txt/yuanhai_ziping.txt @36310-37100）
 * 坐基判定单源：getTwelveChangsheng(干, 其坐下支)（bazi_engine）；空亡 getGanzhiEmpty(日干,日支)。
 * 去重不重装：枭神兴早年折夭（=偏印≥3，B2301 络绎赋枭印重生同阈）、桃花带杀（咸池域）、天月二德（B2297）、
 * 年月冲/日时冲（B2303 玄机赋 X1/X3 同触发）、女命全段（性别依赖）、借宫/失令/天元刑战（语义未核）。
 */
import { ZHI_CANG_GAN, getTenGod, getTwelveChangsheng, getGanzhiEmpty } from './bazi_engine.ts';

export interface YouweiNote { verse: string; verdict: string; quote: string; }
export interface YouweiInput { wsTotal: number; dayGan: string; pillars: Array<{ gan: string; zhi: string }>; }

const Q = {
  W1: '随母从夫，偏财空而印旺',
  W2: '早岁父亡，偏财临死绝杀宫',
  W3: '幼岁母离，只为财多印死',
  W4: '比肩多，而兄弟无情',
  W5: '阳刃多，而妻宫有损',
  W6: '官逢死气之方，子招难得',
  W7: '若见伤官太盛，子亦难留',
  W8: '印綬逢生，母当贤贵',
  W9: '偏官归禄，父必崢嶸',
  W10: '官星临禄旺之乡，子当荣显',
  W11: '印綬旺，而子少息稀',
  W12: '正官旺，而女多男少',
  W13: '食神旺，老寿而高',
  W14: '偏财逢败，父主风流',
  W15: '妻入墓，不得妻财',
  W16: '父临库，父当先死',
  W17: '比肩逢禄，兄弟名高',
  W18: '日主弱，水火相战，而招是非',
  W19: '甲木衰，逢金旺，而无仁无义',
};
const LU: Record<string, string> = { 甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳', 己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子' };
const YANGREN: Record<string, string> = { 甲: '卯', 乙: '辰', 丙: '午', 丁: '未', 戊: '午', 己: '未', 庚: '酉', 辛: '戌', 壬: '子', 癸: '丑' };
const LIU_CHONG: Record<string, string> = { 子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅', 卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳' };
const MU = ['辰', '戌', '丑', '未'];

export function assessYouweiFu(inp: YouweiInput): YouweiNote[] {
  const out: YouweiNote[] = [];
  const { wsTotal, dayGan, pillars } = inp;
  if (!pillars || pillars.length < 4) return out;
  const hidden: string[] = [];
  for (const p of pillars) for (const cg of ZHI_CANG_GAN[p.zhi] ?? []) hidden.push(cg);
  const cnt = (names: string[]) => [pillars[0].gan, pillars[1].gan, pillars[3].gan, ...hidden].filter((g) => names.includes(getTenGod(dayGan, g))).length;
  const FQ = '（频次口径）';
  const kw = new Set(getGanzhiEmpty(dayGan, pillars[2].zhi));
  // 某十神「透干」列表：[干, 所在柱支]
  const touOf = (god: string): Array<[string, string]> =>
    [0, 1, 3].map((i) => pillars[i]).filter((p) => getTenGod(dayGan, p.gan) === god).map((p) => [p.gan, p.zhi] as [string, string]);
  const anyStage = (gans: Array<[string, string]>, stages: string[]) =>
    gans.some(([g, z]) => stages.includes(getTwelveChangsheng(g, z)));
  const cai = ['正财', '偏财'];
  const yin = ['正印', '偏印'];
  const pianCai = touOf('偏财');
  const yinGan = [pillars[0].gan, pillars[1].gan, pillars[3].gan, ...hidden].filter((g) => yin.includes(getTenGod(dayGan, g)));
  const yinTou = [...touOf('正印'), ...touOf('偏印')];
  const zhengCaiTou = touOf('正财');
  const zhengGuanTou = touOf('正官');
  const qiShaTou = touOf('七杀');
  const biJianTou = touOf('比肩');
  const caiCnt = cnt(cai);
  const yinCnt = cnt(yin);
  const shangGuanCnt = cnt(['伤官']);
  const shiShenCnt = cnt(['食神']);
  const zhengGuanCnt = cnt(['正官']);
  const jinCnt = [pillars[0].gan, pillars[1].gan, pillars[3].gan, ...hidden].filter((g) => ['庚', '辛'].includes(g)).length;
  const wxOfGan: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
  const shuiTou = [pillars[0].gan, pillars[1].gan, pillars[3].gan].some((g) => wxOfGan[g] === '水');
  const huoTou = [pillars[0].gan, pillars[1].gan, pillars[3].gan].some((g) => wxOfGan[g] === '火');

  if (pianCai.some(([, z]) => kw.has(z)) && yinCnt >= 3) out.push({ verse: '偏财空印旺', verdict: `偏财坐空亡（${[...kw].join('/')}）而印${yinCnt}次旺——随母从夫${FQ}`, quote: Q.W1 });
  if (anyStage(pianCai, ['死', '绝'])) out.push({ verse: '偏财死绝', verdict: '偏财坐死绝之宫——早岁父亡（六亲事件语）', quote: Q.W2 });
  if (caiCnt >= 3 && anyStage(yinTou, ['死', '绝'])) out.push({ verse: '财多印死', verdict: `财${caiCnt}次多而印坐死绝——幼岁母离（六亲事件语）${FQ}`, quote: Q.W3 });
  const biJianCnt = cnt(['比肩']);
  if (biJianCnt >= 3) out.push({ verse: '比肩多', verdict: `比肩${biJianCnt}次多——兄弟无情${FQ}`, quote: Q.W4 });
  const renCnt = pillars.filter((p) => p.zhi === YANGREN[dayGan]).length;
  if (renCnt >= 2 && LIU_CHONG[pillars[2].zhi]) out.push({ verse: '阳刃损妻宫', verdict: `阳刃${renCnt}处而日支${pillars[2].zhi}被冲——妻宫有损（婚变事件语）`, quote: Q.W5 });
  if (anyStage(zhengGuanTou, ['死', '绝'])) out.push({ verse: '官逢死气', verdict: '正官坐死绝之方——子招难得（六亲事件语）', quote: Q.W6 });
  if (shangGuanCnt >= 4) out.push({ verse: '伤官太盛', verdict: `伤官${shangGuanCnt}次太盛——子亦难留（六亲事件语）${FQ}`, quote: Q.W7 });
  if (anyStage(yinTou, ['长生'])) out.push({ verse: '印綬逢生', verdict: '印坐长生——母当贤贵', quote: Q.W8 });
  if (qiShaTou.some(([g, z]) => z === LU[g])) out.push({ verse: '偏官归禄', verdict: '七杀坐本身禄支——父必崢嶸', quote: Q.W9 });
  if (zhengGuanTou.some(([g, z]) => z === LU[g])) out.push({ verse: '官临禄旺', verdict: '正官坐本身禄支——子当荣显', quote: Q.W10 });
  if (yinCnt >= 3) out.push({ verse: '印旺子稀', verdict: `印綬${yinCnt}次旺——子少息稀${FQ}`, quote: Q.W11 });
  if (zhengGuanCnt >= 3) out.push({ verse: '官旺女多', verdict: `正官${zhengGuanCnt}次旺——女多男少${FQ}`, quote: Q.W12 });
  if (shiShenCnt >= 3) out.push({ verse: '食神旺', verdict: `食神${shiShenCnt}次旺——老寿而高${FQ}`, quote: Q.W13 });
  if (anyStage(pianCai, ['沐浴'])) out.push({ verse: '偏财逢败', verdict: '偏财坐沐浴（败地）——父主风流', quote: Q.W14 });
  if (zhengCaiTou.some(([, z]) => MU.includes(z))) out.push({ verse: '妻入墓', verdict: '正财坐墓库——不得妻财', quote: Q.W15 });
  if (pianCai.some(([, z]) => MU.includes(z))) out.push({ verse: '父临库', verdict: '偏财坐墓库——父当先死（六亲事件语）', quote: Q.W16 });
  if (biJianTou.some(([g, z]) => z === LU[g])) out.push({ verse: '比肩逢禄', verdict: '比肩坐本身禄支——兄弟名高', quote: Q.W17 });
  if (wsTotal < 45 && shuiTou && huoTou) out.push({ verse: '水火相战', verdict: `身弱（${wsTotal}）而水火干齐透——招是非`, quote: Q.W18 });
  if (dayGan === '甲' && wsTotal < 45 && jinCnt >= 3) out.push({ verse: '甲衰金旺', verdict: `甲木衰（${wsTotal}）而金${jinCnt}次旺——无仁无义${FQ}`, quote: Q.W19 });
  return out;
}
