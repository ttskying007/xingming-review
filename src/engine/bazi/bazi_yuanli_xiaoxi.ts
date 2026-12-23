/**
 * B2307：渊海子平《五行元理消息赋》批一（体用格局/五行性情/刑破酒色域，docs/gj/txt/yuanhai_ziping.txt @37160-38210）
 * 频次口径：全盘干+支藏干按五行计数；透干口径：年月时三干（不含日主、不含藏干）。
 * 去重不重装：权刃双显（=B1851 阳刃喜偏官）、官多无官/杀多无杀（=B2291 官杀重≥5）、木逢类象（=B2289 类象支全寅卯辰）、
 * 男多阳刃必重婚（阳刃域 B2297/B2305 同域）、女犯伤官（性别依赖）、遇枭神丧子息（=B2301 枭印域）、
 * 日禄归时见财（=bazi_guilu_ge 归禄域）、财临杀地父死（=B2305 幽微赋偏财死绝同触发）、运依赖句（岁运併临/化杀生灾/行土运）。
 * 诚实不装：十干生死段（十二长生复合断，长生态单源已有承载）、酉破卯卯破午（六破域未核）、
 * 得局失垣/归垣得令（语义未核）、化格从格句、丙辛绝嗣、八专杀运、僧道宪台、生地相逢。
 */
import { ZHI_CANG_GAN, getTenGod, getTwelveChangsheng } from './bazi_engine.ts';

export interface YuanliNote { verse: string; verdict: string; quote: string; }
export interface YuanliInput { wsTotal: number; dayGan: string; pillars: Array<{ gan: string; zhi: string }>; }

const Q = {
  Y1: '平生为富为贵，身杀两停',
  Y2: '大贵者，用财而不用官',
  Y3: '当权者，用杀而不用印',
  Y4: '印赖杀生',
  Y5: '官因财旺',
  Y6: '食居先，杀居后，功名两全',
  Y7: '晦火无光于稼穡（戊己）',
  Y8: '水泛木浮者，活木',
  Y9: '土重金埋者，阳金（庚）',
  Y10: '土虚木盛，必伤残',
  Y11: '金水聪明而好色',
  Y12: '水土混杂必多愚',
  Y13: '辰戌剋制併冲，必犯刑名',
  Y14: '子卯相刑门户，全无礼德',
  Y15: '伤官无财可恃，虽巧必贫',
  Y16: '食神制杀逢梟，不贫则夭',
  Y17: '三戌冲辰祸不浅',
  Y18: '两干不杂利名齐',
  Y19: '子午卯酉全备，酒色昏迷',
  Y20: '天干杀显，无制者贱',
  // B2309 批二（五行性情/组合域）
  Y21: '木盛多仁',
  Y22: '土薄寡信',
  Y23: '水旺居垣须有智',
  Y24: '金坚主义却能为',
  Y25: '孤寡者，只为财神被劫',
  Y26: '丙子辛卯相逢，荒淫滚浪',
  Y27: '日时相逢卯酉，始生必主迂移',
  Y28: '平生敬信神祇，造化因逢戌亥',
  Y29: '龙藏亥卯，经商利络丝绵',
  Y30: '财印混杂，终为困穷',
  Y31: '偏正浊乱，必致伤残',
  Y32: '癸从戊合，少长无情，多有不仁',
  Y33: '庚逢丙扰，岂知遇正官，却无俸禄',
  Y34: '日犯裸形沐浴，浊滥淫娼',
  Y35: '地支财伏，暗生者奇',
};
const LU: Record<string, string> = { 甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳', 己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子' };
const WX_OF: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };

export function assessYuanliXiaoxi(inp: YuanliInput): YuanliNote[] {
  const out: YuanliNote[] = [];
  const { wsTotal, dayGan, pillars } = inp;
  if (!pillars || pillars.length < 4) return out;
  const stems = [pillars[0].gan, pillars[1].gan, pillars[3].gan];
  const hidden: string[] = [];
  for (const p of pillars) for (const cg of ZHI_CANG_GAN[p.zhi] ?? []) hidden.push(cg);
  const all = [...stems, ...hidden];
  const cnt = (names: string[]) => all.filter((g) => names.includes(getTenGod(dayGan, g))).length;
  const wxCnt = (wx: string) => all.filter((g) => WX_OF[g] === wx).length;
  const tou = (names: string[]) => stems.map((g) => getTenGod(dayGan, g)).filter((god) => names.includes(god));
  const cai = ['正财', '偏财'];
  const guanSha = ['正官', '七杀'];
  const yinXing = ['正印', '偏印'];
  const shiShang = ['食神', '伤官'];
  const caiTou = tou(cai);
  const guanShaTou = tou(guanSha);
  const yinTou = tou(yinXing);
  const shiTou = tou(shiShang);
  const FQ = '（频次口径）';
  const zhis = pillars.map((p) => p.zhi);
  const muCnt = wxCnt('木');
  const tuCnt = wxCnt('土');
  const shuiCnt = wxCnt('水');
  const jinCnt = wxCnt('金');
  const huoCnt = wxCnt('火');

  if (cnt(['七杀']) >= 2 && wsTotal >= 45 && wsTotal <= 55) out.push({ verse: '身杀两停', verdict: `七杀${cnt(['七杀'])}处而身主中和（${wsTotal}）——身杀两停，平生富贵${FQ}`, quote: Q.Y1 });
  if (caiTou.length >= 1 && guanShaTou.length === 0) out.push({ verse: '用财不用官', verdict: '财透而官杀不透（透干口径）——大贵之格，用财不用官', quote: Q.Y2 });
  if (guanShaTou.includes('七杀') && yinTou.length === 0) out.push({ verse: '用杀不用印', verdict: '七杀透而印不透——当权之格，用杀不用印', quote: Q.Y3 });
  if (yinTou.length >= 1 && guanShaTou.includes('七杀')) out.push({ verse: '印赖杀生', verdict: '印透而七杀透——印赖杀生', quote: Q.Y4 });
  if (guanShaTou.includes('正官') && caiTou.length >= 1) out.push({ verse: '官因财旺', verdict: '正官透而财透——官因财旺', quote: Q.Y5 });
  if (getTenGod(dayGan, pillars[0].gan) === '食神' || getTenGod(dayGan, pillars[1].gan) === '食神') {
    if (getTenGod(dayGan, pillars[3].gan) === '七杀') out.push({ verse: '食先杀后', verdict: '食神居年月、七杀居时——食居先杀居后，功名两全', quote: Q.Y6 });
  }
  if ((dayGan === '丙' || dayGan === '丁') && tuCnt >= 4) out.push({ verse: '晦火无光', verdict: `火日主而土${tuCnt}次重——晦火无光于稼穡${FQ}`, quote: Q.Y7 });
  if (dayGan === '甲' || dayGan === '乙') { if (shuiCnt >= 4) out.push({ verse: '水泛木浮', verdict: `木日主而水${shuiCnt}次泛——水泛木浮${FQ}`, quote: Q.Y8 }); }
  if (dayGan === '庚' && tuCnt >= 4) out.push({ verse: '土重金埋', verdict: `庚金而土${tuCnt}次重——土重金埋${FQ}`, quote: Q.Y9 });
  if (tuCnt <= 1 && muCnt >= 4) out.push({ verse: '土虚木盛', verdict: `土${tuCnt}次虚而木${muCnt}次盛——土虚木盛，必伤残（体伤事件语）${FQ}`, quote: Q.Y10 });
  if (jinCnt + shuiCnt >= 5 && jinCnt >= 2 && shuiCnt >= 2) out.push({ verse: '金水好色', verdict: `金${jinCnt}水${shuiCnt}相涵——金水聪明而好色${FQ}`, quote: Q.Y11 });
  if (shuiCnt >= 3 && tuCnt >= 3) out.push({ verse: '水土混杂', verdict: `水${shuiCnt}土${tuCnt}相混——水土混杂必多愚${FQ}`, quote: Q.Y12 });
  if (zhis.includes('辰') && zhis.includes('戌')) out.push({ verse: '辰戌併冲', verdict: '辰戌并见相冲——辰戌剋制併冲，必犯刑名（刑伤事件语）', quote: Q.Y13 });
  if (zhis.includes('子') && zhis.includes('卯')) out.push({ verse: '子卯刑', verdict: '子卯相刑——门户全无礼德', quote: Q.Y14 });
  if (shiTou.includes('伤官') && cnt(cai) === 0) out.push({ verse: '伤官无财', verdict: '伤官透而全盘无财（含藏干）——伤官无财可恃，虽巧必贫（透干+频次口径）', quote: Q.Y15 });
  if (shiTou.includes('食神') && guanShaTou.includes('七杀') && tou(['偏印']).length >= 1) out.push({ verse: '食制杀逢枭', verdict: '食神透制杀而偏印透——食神制杀逢枭，不贫则夭（六亲事件语）', quote: Q.Y16 });
  const xuCnt = zhis.filter((z) => z === '戌').length;
  if (xuCnt >= 3 && zhis.includes('辰')) out.push({ verse: '三戌冲辰', verdict: `三戌（${xuCnt}处）冲辰——三戌冲辰祸不浅（刑伤事件语）`, quote: Q.Y17 });
  const fourStems = pillars.map((p) => p.gan); // 两干不杂按四柱天干（含日干）
  const stemSet = Array.from(new Set(fourStems));
  if (stemSet.length === 2 && fourStems.filter((g) => g === stemSet[0]).length === 2 && fourStems.filter((g) => g === stemSet[1]).length === 2) out.push({ verse: '两干不杂', verdict: `天干${stemSet.join('')}两两种见——两干不杂，利名齐`, quote: Q.Y18 });
  if (['子', '午', '卯', '酉'].every((z) => zhis.includes(z))) out.push({ verse: '四正全备', verdict: '子午卯酉四正全备——酒色昏迷', quote: Q.Y19 });
  if (guanShaTou.includes('七杀') && shiTou.length === 0) out.push({ verse: '杀显无制', verdict: '七杀透干而食伤俱不透——天干杀显无制者贱（透干口径）', quote: Q.Y20 });
  // ===== B2309 批二（五行性情/组合/坐基域；去重：男多阳刃=B1851、遇枭神丧子息=B2301、日禄归时=归禄域 B2005/ge、建禄逢杀=B1865、阳刃刑冲/岁运併临=运依赖、弃印就财/去杀留官/从化格/食枭亡/孤鸾女命=诚实不装） =====
  const biJieTou = tou(['比肩', '劫财']);
  const zhengCaiTou = tou(['正财']);
  const pianYinTou = tou(['偏印']);
  const zhengYinTou = tou(['正印']);
  const hasWhole = (g: string, z: string) => pillars.some((p) => p.gan === g && p.zhi === z);
  if (muCnt >= 4) out.push({ verse: '木盛多仁', verdict: `木${muCnt}次盛——木盛多仁（五行性情域${FQ}）`, quote: Q.Y21 });
  if (tuCnt <= 1) out.push({ verse: '土薄寡信', verdict: `土${tuCnt}次薄——土薄寡信（五行性情域${FQ}）`, quote: Q.Y22 });
  if (shuiCnt >= 4) out.push({ verse: '水旺有智', verdict: `水${shuiCnt}次旺而居垣——水旺居垣须有智（五行性情域${FQ}）`, quote: Q.Y23 });
  if (jinCnt >= 4) out.push({ verse: '金坚主义', verdict: `金${jinCnt}次坚——金坚主义却能为（五行性情域${FQ}）`, quote: Q.Y24 });
  if (caiTou.length >= 1 && biJieTou.length >= 1) out.push({ verse: '财神被劫', verdict: '财透而比劫同透——孤寡者，只为财神被劫（六亲事件语）', quote: Q.Y25 });
  if (hasWhole('丙', '子') && hasWhole('辛', '卯')) out.push({ verse: '丙辛滚浪', verdict: '丙子与辛卯整柱相逢——荒淫滚浪（组合域）', quote: Q.Y26 });
  if ((pillars[2].zhi === '卯' && pillars[3].zhi === '酉') || (pillars[2].zhi === '酉' && pillars[3].zhi === '卯')) out.push({ verse: '日时卯酉', verdict: '日时支卯酉相对——始生必主迁移（迁移事件语）', quote: Q.Y27 });
  if (zhis.includes('戌') && zhis.includes('亥')) out.push({ verse: '戌亥敬神', verdict: '戌亥俱见——平生敬信神祇（组合域）', quote: Q.Y28 });
  if (zhis.includes('亥') && zhis.includes('卯')) out.push({ verse: '龙藏亥卯', verdict: '亥卯俱见——龙藏亥卯，经商利络丝绵（职业域）', quote: Q.Y29 });
  if (caiTou.length >= 1 && (zhengYinTou.length >= 1 || pianYinTou.length >= 1)) out.push({ verse: '财印混杂', verdict: '财印同透——财印混杂，终为困穷（透干口径）', quote: Q.Y30 });
  if ((zhengCaiTou.length >= 1 && tou(['偏财']).length >= 1) || (zhengYinTou.length >= 1 && pianYinTou.length >= 1)) out.push({ verse: '偏正浊乱', verdict: '正偏财同透或正偏印同透——偏正浊乱，必致伤残（体伤事件语）', quote: Q.Y31 });
  if (dayGan === '癸' && stems.includes('戊')) out.push({ verse: '癸戊合', verdict: '癸日戊透相合——少长无情，多有不仁（组合域）', quote: Q.Y32 });
  if (dayGan === '庚' && stems.includes('丙')) out.push({ verse: '庚逢丙扰', verdict: '庚日丙透——庚逢丙扰，遇正官却无俸禄（组合域）', quote: Q.Y33 });
  if (getTwelveChangsheng(dayGan, pillars[2].zhi) === '沐浴') out.push({ verse: '日坐沐浴', verdict: '日支为日干沐浴——日犯裸形沐浴（坐基域，单源 getTwelveChangsheng）', quote: Q.Y34 });
  if (caiTou.length === 0 && cnt(cai) >= 2) out.push({ verse: '地支财伏', verdict: `财不透而支藏财${cnt(cai)}次——地支财伏，暗生者奇（透干+频次口径）`, quote: Q.Y35 });
  return out;
}
