/**
 * B3076 三命通会·精防论批三 + 惊神论批三（15 判据·神煞结构域收口）
 * 语证：@471850~@472638 段（现行坐标；B2151/B2153/B2155/B2157 旧锚 @459560~@460438
 * 为语料重排前偏移，同 B3065 金声玉振赋段偏移同款）。
 *
 * 实装 15 判：
 * ①「财气逢长生田肥万顷」——财干所在柱（年/月/时）坐支为其十二长生位；
 * ②「日徳见魁罡纵吉遇贫寒之士/魁罡值财官任得地衣禄之人」——两态：日柱同属五日德∩四魁罣
 *   （交柱庚辰）→贫寒；日柱魁罣+官或财透→衣禄；
 * ③「金神遇水乃贫寒带疾之徒」——时柱∈金神三时{乙丑,己巳,癸酉}（渊海口径复用）+水五行计数≥2；
 * ④「亡神拱煞贼盗之徒」——亡神支在柱（年/日支组双基准）+七煞透；
 * ⑤「印旺身强多嗜酒」——印绶（正偏印合计）≥2；
 * ⑥「丁壬妬化犯淫讹」——丁壬天干合计≥2（争合妒化）；
 * ⑦「干支刑合带咸池娼门幇客」——三刑对≥1+六合对≥1+咸池支在柱；
 * ⑧「马多禄少奔驰诡诈之徒」——驿马支（年/日支组双基准并集）计数≥3+禄支=0；
 * ⑨「咸池带合遇鬼贼家败人离」——咸池支在柱+六合对≥1+官杀透（遇鬼）；
 * ⑩「刼煞遇魁罡巫医术士」——劫煞支在柱+日柱∈魁罣；
 * ⑪「刼亡煞刃会伤官顽招祸」——伤官透+劫煞支/亡神支/七煞透/羊刃支四类中≥2 类；
 * ⑫「知武能文天徳贵人生印」——二德在柱+印透；
 * ⑬「贵填财印遇二徳得作忠臣」——二德在柱+财透+印透（与⑫异 anchor：⑫德生印定性，
 *   ⑬财印双全+德=忠臣）；
 * ⑭「身弱食多则天（天=夭形讹照录）」——食伤合计≥3 且比印合计≤1；
 * ⑮「女命伤官归禄得之极吉」——时支=日主禄位（归禄）+伤官透（调用域无 gender，
 *   verdict 注明女命域，B2113 金鼎女命段先例）。
 *
 * 【登记不装（诚实化）】
 * ·「如火炎水少遇庚辛休作身旺官轻而取/或土重木绝逢壬癸难当官旺身轻而决」——p0_passages L514
 *   条文面已收（水少火炎遇庚辛）；机判需旺度表，维持登记；
 * ·「财轻莫逢刼地印多最妙财乡」——「财轻」量化无权威阈值；
 * ·「身旺偏财可取必得横财」——身旺量化+shentou_lu 横财域异 anchor；
 * ·「煞星制刃刼寳图名/羊刃偏官有制膺职掌于兵刑」——与 B3074 ⑥羊刃入官煞同象域（威镇边疆），
 *   语义重复不重装；
 * ·「主弱逢印见财星寻常之客」——与 B3074 ⑫财破文书（印财同透）同象反向，不重装；
 * ·「财旺稼穑给饷之官/飞禄朝阳侍从之职/乾坤本清气经国之荣/子午为尊极黄门之贵」——格域量化
 *   或 p0 条文面已收（子午为尊 L442）；
 * ·「财逢生官因贿取贵」——评总域语义（贿=机缘义核存疑）；
 * ·「金弱火强土木销镕之匠/土多水浅行闲针线之工/五湖云扰始荣终辱」——五行偏枯量化句群
 *   （B2297/B3032 同型登记：完足克泄条件需旺度表）；
 * ·「遍野桃花/桃花滚浪/亡神拱煞前段秀气失时清贫之士」——桃花系已布（shensha 域）；
 * ·「身印俱旺平生少病天月徳助处世无灾」——二德救神域 xinjing_3 ④已装（异 anchor 同义）；
 * ·「弃命就财就煞就官/身弱弃命要无根/干衰身化得其时」——从格/化气格域已装（geju）；
 * ·「女命纯和清贵浊滥娼淫」——p0 条文面已收+nvming 域已布；
 * ·「甲乙运入西方/壬癸路经南地/命重财运逢煞吉」——大运/岁运域（维持行运不装口径）；
 * ·「时值孤虚子当不肖」——时日俱空=B2153 ⑪已装（旬空域同 anchor 义理）；孤虚神煞 n025
 *   语义面已建；孤虚独立机判与空亡域重叠不重装；
 * ·「拱印拱贵三岛玉阶/拱禄拱财万顷桑田」——拱贵/拱禄已装（mingtong/liushi）；「拱印」
 *   结构义核存疑（拱何支无锚）；
 * ·「五行连茹财禄享千钟之富」——「连茹」义核存疑（支连/纳音连两说）；「四柱连珠」
 *   comprehensive 已有连珠判；
 * ·「支旺干衰家穏实支衰干旺外虚花」——需月令旺度表，量化域登记；
 * ·「日居专禄支神全合/时上偏官有制/子卯逢癸/六合会财/慷慨悭吝/官遇亡劫武将/孤辰华盖/
 *   咸池坐旺带刃/驿马临刑/日贵日德/衣食丰盈/戊午重犯/男少阴神/天乙长生/日逢刃煞/禄多」
 *   ——B2151/B2153/B2155/B2157/B2159 已装不重装；
 * ·「跛足驼腰只为煞神逢曲脚」——曲脚=B1769 zafan_xing 已装；
 * ·「孤寡二星临华葢满盘羊刃决定分尸」——分尸=miaoxuan_geju 已装（满盘羊刃域）；
 * ·「金神建禄栏义女命逢之最忌」——井栏义格 liushi_rishiduan 已装（「栏义」=欗义形讹）；
 * ·「魁罡煞刃役身军伍之流/逆克悬针雕靣打鐡之軰」——悬针=zafan_xing 已装；魁罣煞刃=⑩⑪
 *   同域叠加语义；
 * ·「贵填财印前段官遇亡刼」已装（B2155 ③）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';
import { shiShen } from './bazi_jingfang_1.ts';
import { LU_LOCAL, YANGREN_LOCAL } from './bazi_xinjing_3.ts';
import { SANHE_TABLE, MONTH_GAN_TABLE } from './shensha_calc.ts';

export interface Jingfang3Hit { rank: string; seg: '精防论' | '惊神论'; verdict: string; quote: string; }
export interface Jingfang3Report { hits: Jingfang3Hit[]; summary: string; }

const GAN_WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const ZHI_WX: Record<string, string> = { 寅: '木', 卯: '木', 巳: '火', 午: '火', 辰: '土', 戌: '土', 丑: '土', 未: '土', 申: '金', 酉: '金', 子: '水', 亥: '水' };
/** 十二长生（阳干顺阴干逆，通行口径；zhenbao_6 同表） */
const CHANG_SHENG: Record<string, string> = { 甲: '亥', 丙: '寅', 戊: '寅', 庚: '巳', 壬: '申', 乙: '午', 丁: '酉', 己: '酉', 辛: '子', 癸: '卯' };
const RIDE_PILLARS = ['甲寅', '丙辰', '戊辰', '庚辰', '壬戌'];
const KUIGANG_PILLARS = ['庚辰', '庚戌', '壬辰', '戊戌'];
const JINSHEN_SHI = ['乙丑', '己巳', '癸酉'];
const HUXING: string[][] = [['子', '卯'], ['寅', '巳'], ['寅', '申'], ['巳', '申'], ['丑', '戌'], ['丑', '未'], ['戌', '未']];
const LIUHE: string[][] = [['子', '丑'], ['寅', '亥'], ['卯', '戌'], ['辰', '酉'], ['巳', '申'], ['午', '未']];

const groupKey = (z: string): string | null => {
  if (['申', '子', '辰'].includes(z)) return '申';
  if (['寅', '午', '戌'].includes(z)) return '寅';
  if (['巳', '酉', '丑'].includes(z)) return '巳';
  if (['亥', '卯', '未'].includes(z)) return '亥';
  return null;
};

export function assessJingfang3(pillars: PillarLite[], dayGan: string): Jingfang3Report {
  const empty: Jingfang3Report = { hits: [], summary: '' };
  if (pillars.length < 4) return empty;
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const other = gans.filter((_g, i) => i !== 2);
  const ss = other.map((g) => shiShen(dayGan, g));
  const cnt = (name: string) => ss.filter((s) => s === name).length;
  const cntIn = (names: string[]) => ss.filter((s) => names.includes(s)).length;
  const hits: Jingfang3Hit[] = [];
  const push = (seg: '精防论' | '惊神论', rank: string, verdict: string, quote: string) => hits.push({ seg, rank, verdict, quote });
  const yZhi = zhis[0], dZhi = zhis[2], hZhi = zhis[3];

  // ── 精防论 ──
  // ①财气逢长生：年/月/时财干坐其长生支
  for (let i = 0; i < 4; i++) {
    if (i === 2) continue;
    const s = shiShen(dayGan, gans[i]);
    if ((s === '正财' || s === '偏财') && zhis[i] === CHANG_SHENG[gans[i]]) {
      push('精防论', '财气长生', `${gans[i]}（${s}）坐${zhis[i]}长生——田肥万顷`, '财气逢长生田肥万顷');
      break;
    }
  }
  // ②日德×魁罡两态
  const dp = gans[2] + zhis[2];
  const inRide = RIDE_PILLARS.includes(dp);
  const inKg = KUIGANG_PILLARS.includes(dp);
  if (inRide && inKg) {
    push('精防论', '日德魁罡两态', `日柱${dp}同属五日德与四魁罣（交柱）——纵吉遇贫寒之士`, '日徳见魁罡纵吉遇贫寒之士');
  } else if (inKg && (cnt('正官') + cnt('七煞') + cnt('正财') + cnt('偏财') >= 1)) {
    push('精防论', '日德魁罡两态', `日柱${dp}魁罣值财官（官杀/财透）——任得地衣禄之人`, '魁罡值财官任得地衣禄之人');
  }
  // ③金神遇水：时柱金神三时+水五行≥2
  if (JINSHEN_SHI.includes(gans[3] + zhis[3])) {
    const shuiCnt = gans.filter((g) => GAN_WX[g] === '水').length + zhis.filter((z) => ZHI_WX[z] === '水').length;
    if (shuiCnt >= 2) {
      push('精防论', '金神遇水', `时柱${gans[3]}${zhis[3]}金神遇水（水五行${shuiCnt}见）——贫寒带疾之徒`, '金神遇水乃贫寒带疾之徒');
    }
  }
  // ⑤印旺身强多嗜酒
  if (cnt('正印') + cnt('偏印') >= 2) {
    push('精防论', '印旺嗜酒', '印旺身强（正偏印合计≥2）——多嗜酒', '印旺身强多嗜酒');
  }
  // ⑥丁壬妒化
  const drCnt = gans.filter((g) => g === '丁' || g === '壬').length;
  if (drCnt >= 2) {
    push('精防论', '丁壬妒化', `丁壬天干${drCnt}见争合（妒化）——犯淫讹`, '丁壬妬化犯淫讹');
  }
  // ⑦干支刑合带咸池
  const pairHit = (pairs: string[][]) => pairs.some(([a, b]) => zhis.includes(a) && zhis.includes(b));
  const taohuaSet = new Set<string>();
  for (const g of [yZhi, dZhi]) {
    const k = groupKey(g);
    if (k) taohuaSet.add(SANHE_TABLE.taohua[k]);
  }
  if (pairHit(HUXING) && pairHit(LIUHE) && zhis.some((z) => taohuaSet.has(z))) {
    push('精防论', '刑合咸池', '干支刑合叠咸池支——娼门帮客', '干支刑合带咸池娼门幇客');
  }
  // ⑧马多禄少
  const maSet = new Set<string>();
  for (const g of [yZhi, dZhi]) {
    const k = groupKey(g);
    if (k) maSet.add(SANHE_TABLE.yima[k]);
  }
  const maCnt = zhis.filter((z) => maSet.has(z)).length;
  const luCnt = zhis.filter((z) => z === LU_LOCAL[dayGan]).length;
  if (maCnt >= 3 && luCnt === 0) {
    push('精防论', '马多禄少', `驿马支${maCnt}见（${[...maSet].join('/')}）而四支无禄——奔驰诡诈之徒`, '马多禄少奔驰诡诈之徒');
  }
  // ⑨咸池带合遇鬼
  if (zhis.some((z) => taohuaSet.has(z)) && pairHit(LIUHE) && cnt('正官') + cnt('七煞') >= 1) {
    push('精防论', '咸池带合遇鬼', '咸池支+六合+官杀透（遇鬼）——贼家败人离', '咸池带合遇鬼贼家败人离');
  }
  // ⑭身弱食多则天
  if (cntIn(['食神', '伤官']) >= 3 && cntIn(['比肩', '劫财', '正印', '偏印']) <= 1) {
    push('精防论', '身弱食多', '身弱食多（食伤≥3 而比印≤1）——则夭（天=夭形讹照录）', '身弱食多则天');
  }
  // ⑮女命伤官归禄（女命域注记，B2113 先例）
  if (zhis[3] === LU_LOCAL[dayGan] && cnt('伤官') >= 1) {
    push('精防论', '女命伤官归禄', `女命域：时支${zhis[3]}=日主禄位（归禄）+伤官透——得之极吉`, '女命伤官归禄得之极吉');
  }

  // ── 惊神论 ──
  // ④亡神拱煞
  const wangSet = new Set<string>();
  const jieSet = new Set<string>();
  for (const g of [yZhi, dZhi]) {
    const k = groupKey(g);
    if (k) { wangSet.add(SANHE_TABLE.wangshen[k]); jieSet.add(SANHE_TABLE.jiesha[k]); }
  }
  if (zhis.some((z) => wangSet.has(z)) && cnt('七煞') >= 1) {
    push('惊神论', '亡神拱煞', '亡神支在柱+七煞透——贼盗之徒', '亡神拱煞贼盗之徒');
  }
  // ⑩劫煞遇魁罡
  if (inKg && zhis.some((z) => jieSet.has(z))) {
    push('惊神论', '劫煞魁罡', `日柱${dp}魁罣+劫煞支在柱——巫医术士`, '刼煞遇魁罡巫医术士');
  }
  // ⑪劫亡煞刃会伤官
  const shangguan = cnt('伤官') >= 1;
  const youRen = zhis.includes(YANGREN_LOCAL[dayGan]);
  const shaTou = cnt('七煞') >= 1;
  const jieWangCnt = (zhis.some((z) => jieSet.has(z)) ? 1 : 0) + (zhis.some((z) => wangSet.has(z)) ? 1 : 0);
  if (shangguan && (jieWangCnt + (shaTou ? 1 : 0) + (youRen ? 1 : 0)) >= 2) {
    push('惊神论', '劫亡煞刃会伤官', '伤官透+劫煞/亡神/七煞/羊刃≥2 类——顽招祸', '刼亡煞刃会伤官\uea40顽招祸');
  }
  // ⑫⑬二德族
  const mZhi = zhis[1];
  const td = MONTH_GAN_TABLE.tiande[mZhi];
  const yd = MONTH_GAN_TABLE.yuede[mZhi];
  const deHit = (v: string | string[]): boolean => {
    const arr = Array.isArray(v) ? v : [v];
    return arr.some((x) => (GAN_WX[x] !== undefined && gans.includes(x)) || (!GAN_WX[x] && zhis.includes(x)));
  };
  const hasErde = (td !== undefined && deHit(td)) || (yd !== undefined && deHit(yd));
  const hasYin = cntIn(['正印', '偏印']) >= 1;
  if (hasErde && hasYin) {
    push('惊神论', '德生印', '二德在柱+印透——知武能文', '知武能文天徳贵人生印');
  }
  if (hasErde && hasYin && cntIn(['正财', '偏财']) >= 1) {
    push('惊神论', '二德财印', '二德在柱+财印双透（贵填财印）——得作忠臣', '贵填财印遇二徳得作忠臣');
  }

  const segSummary = (seg: string) => hits.filter((h) => h.seg === seg).length;
  const summary = hits.length === 0
    ? '精防论批三/惊神论批三：无触发'
    : `精防论批三 ${segSummary('精防论')} 判+惊神论批三 ${segSummary('惊神论')} 判触发——神煞结构域定性注记不评总分`;
  return { hits, summary };
}
