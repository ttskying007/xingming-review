// ===================================================================
// B3106（五百零四）《三命通会·卷六》续片机判——闻喜不喜/当忧不忧
// 语料：docs/gj/txt/sanming_tonghui.txt @189190+（卷六「闻喜不喜」「当忧不忧」两节）。
// 口径（判据均为语料 verbatim 可算）：
// ① 闻喜不喜：日时见财官（闻喜）而年月损尅（不喜）——甲乙生人官星庚辛，
//   生寅卯午亥子月金絶败病死不能为官；土神春死冬囚不足为财；
//   语料例：甲戌 庚午 巳丑 丙寅——巳用甲为官时逢寅禄旺本好，
//   不合生午月甲死运行西方伤官之地柱中无财可倚无官可托（僧命）。
//   机判：日时干见正官/正财（闻喜）+月支使官星/财星五行处死绝败病（不喜）
//   且四柱其余干支无该五行强根（无财可倚/无官可托）→ 注记「闻喜不喜」。
// ② 当忧不忧：甲日生逢申庚七煞当忧——春月身旺金囚，岁月日时见丙丁
//   或寅午火制，或卯乙合去（乙庚合），是当忧不忧；化煞为权官贵显。
//   机判：日干甲乙，月/时干或支见七煞本气（庚/申金 for 甲、辛/酉 for 乙），
//   而四柱有火制（丙丁透干或寅午戌局）或合去（乙庚合/卯申暗合简化为透干合）
//   → 注记「当忧不忧·化煞为权」。
// 不实装（诚实登记）：源清流浊/源浊流清（「引至死绝/生旺」依赖大运+月令
//   用神权重，miaoxuan 已有「源清流浊」名目——语义重叠另评）；
//   建禄不富/背禄不贫/背禄逐马（B1851 建禄格+背禄域已装，检查建禄不富 11 处
//   在库）；四柱暗带（壶中子夹拱暗带需遁干全链另评）；五行拘聚（阴阳太旺
//   拘聚判据抽象无独立可算形式）；合化成局（化气格体系已在 patterns 域 17 处）。
// ===================================================================

import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Juan6bHit {
  grid: string;
  verdict: string;
  quote: string;
}

const GAN_WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };

// 五行十二宫（分支序 子丑寅卯辰巳午未申酉戌亥）——与 gufa_fuming WUXING_12GONG 同源口径
export const WX12: Record<string, string[]> = {
  '木': ['沐浴', '冠带', '临官', '帝旺', '衰', '病', '死', '墓', '长生', '绝', '胎', '养'],
  '火': ['胎', '养', '长生', '沐浴', '冠带', '临官', '帝旺', '衰', '病', '死', '墓', '绝'],
  '土': ['胎', '养', '长生', '沐浴', '冠带', '临官', '帝旺', '衰', '病', '死', '墓', '绝'],
  '金': ['死', '墓', '绝', '胎', '养', '长生', '沐浴', '冠带', '临官', '帝旺', '衰', '病'],
  '水': ['帝旺', '衰', '病', '死', '墓', '绝', '胎', '养', '长生', '沐浴', '冠带', '临官'],
};
const BRANCH_SEQ = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const WEAK_STAGES = new Set(['死', '绝', '病', '沐浴']); // 语料：絶败病死

function stageOf(wx: string, zhi: string): string {
  const idx = BRANCH_SEQ.indexOf(zhi);
  return idx >= 0 ? WX12[wx]?.[idx] ?? '' : '';
}

/** 月令支使五行是否处絶败病死 */
function isWeakAtMonth(wx: string, monthZhi: string): boolean {
  return WEAK_STAGES.has(stageOf(wx, monthZhi));
}

/**
 * ① 闻喜不喜：日时见正官/正财（闻喜），月令令官/财处死绝败病，
 *   且年月干再透伤官（食伤克官）或比劫（劫财）损尅（不喜）。
 *   语料例：甲戌庚午巳丑丙寅——巳用甲为官（乙巳日以甲木为伤官？
 *   严格按原文：巳=日干（纳音例），此处按通行干支重述：日干乙见甲?）——
 *   机判口径取通行解：日干所克之干=财、克日干之干=官，日时干支见之，
 *   月支令其死绝败病，年月干现伤官（克官）或比劫（夺财）→ 闻喜不喜。
 */
export function checkWenXiBuXi(pillars: PillarLite[]): Juan6bHit | null {
  const [year, month, day, hour] = pillars;
  const dayWx = GAN_WX[day.gan];
  const KE: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
  const guanWx = KE[dayWx]; // 克我者=官
  const caiWx = KE_OF(dayWx); // 我克者=财
  const GUAN_GANS = gansOfWx(guanWx);
  const CAI_GANS = gansOfWx(caiWx);

  // 闻喜：日/时柱见官星或财星（干透或支藏主气）
  const dayHour = [day, hour];
  const hasGuan = dayHour.some(p => GUAN_GANS.includes(p.gan) || stageOf(guanWx, p.zhi) === '临官');
  const hasCai = dayHour.some(p => CAI_GANS.includes(p.gan) || stageOf(caiWx, p.zhi) === '临官');
  if (!hasGuan && !hasCai) return null;

  // 不喜：月令使官/财五行处死绝败病
  const guanWeak = isWeakAtMonth(guanWx, month.zhi);
  const caiWeak = isWeakAtMonth(caiWx, month.zhi);
  if (!guanWeak && !caiWeak) return null;

  // 年月干损尅：透伤官（克官）或比劫（夺财）
  const shangGuanWx = KE_OF(dayWx) === '火' ? '火' : ({ 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' } as Record<string, string>)[dayWx]!;
  const SHANG_GANS = gansOfWx(shangGuanWx);
  const BIJIE_GANS = gansOfWx(dayWx);
  const yuanYueGans = [year.gan, month.gan];
  const sun = yuanYueGans.some(g => (hasGuan && SHANG_GANS.includes(g)) || (hasCai && BIJIE_GANS.includes(g)));
  if (!sun) return null;

  return {
    grid: '闻喜不喜',
    verdict: '夫日时见财官闻喜也，年月损尅不喜也；官禄乡生逄寅卯不荣昌，徒有官名不显彰',
    quote: '如六甲生人以庚辛为官生寅卯午亥子月金絶败病死不能为官纵遇八字元有财官福禄亦薄运行财官旺地转吉忽遇比肩有始无终',
  };
}

function KE_OF(wx: string): string {
  return { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' }[wx] ?? '';
}

function gansOfWx(wx: string): string[] {
  return ({ 木: ['甲', '乙'], 火: ['丙', '丁'], 土: ['戊', '己'], 金: ['庚', '辛'], 水: ['壬', '癸'] } as Record<string, string[]>)[wx] ?? [];
}

/**
 * ② 当忧不忧：甲乙日见七煞本气（甲见庚申/乙见辛酉申），春月身旺金囚
 *   得火制（丙丁透干或寅午戌局）或合去（乙庚干合）→ 化煞为权。
 */
export function checkDangYouBuYou(pillars: PillarLite[]): Juan6bHit | null {
  const [, month, day] = pillars;
  const dayGan = day.gan;
  if (dayGan !== '甲' && dayGan !== '乙') return null;
  const shaGan = dayGan === '甲' ? '庚' : '辛';
  const shaZhiWx = '金';
  // 七煞在场：任意柱干透煞干或支含申/酉（金本气——含日坐煞，语料「甲日生逢申庚」）
  const shaPresent = pillars.some(p => p.gan === shaGan || p.zhi === '申' || p.zhi === '酉');
  if (!shaPresent) return null;
  // 春月（寅卯辰）身旺金囚——语料口径「春月身旺金囚」；秋月金旺须身强另论不装
  const spring = ['寅', '卯', '辰'].includes(month.zhi);
  if (!spring) return null;
  // 救应：火制（丙丁透干或支寅午戌全三合简化为支见寅/午/戌二位+透丁）或合去（乙庚合）
  const zhis = pillars.map(p => p.zhi);
  const gans = pillars.map(p => p.gan);
  const fireStems = gans.filter(g => g === '丙' || g === '丁').length;
  const fireBranches = zhis.filter(z => z === '寅' || z === '午' || z === '戌').length;
  const fireControl = fireStems >= 1 || (fireBranches >= 2 && fireStems + fireBranches >= 3);
  // 合去：乙日庚透（乙庚合）；甲日辛透？甲己不合辛——乙庚合才是合去
  const heQu = dayGan === '乙' && gans.includes('庚');
  if (!fireControl && !heQu) return null;
  return {
    grid: '当忧不忧',
    verdict: '甲见庚申虽七煞，春生逄合或逄荧，化煞为权官贵显，英雄唾手占科名',
    quote: '如甲日生逄申庚本为七煞当忧若春月身旺金囚歳月日时见丙丁或寅午火制或有卯乙合去是当忧不忧也',
  };
}

/** 聚合入口（互不排斥） */
export function assessJuan6b(pillars: PillarLite[]): Juan6bHit[] {
  const hits: Juan6bHit[] = [];
  const w = checkWenXiBuXi(pillars);
  if (w) hits.push(w);
  const d = checkDangYouBuYou(pillars);
  if (d) hits.push(d);
  return hits;
}
