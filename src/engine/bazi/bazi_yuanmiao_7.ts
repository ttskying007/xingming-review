/**
 * B3074 三命通会·元妙论批五（12 判据·季土/四正刑合/女命从星/专禄/羊刃官煞/四库大海/三奇天门/五行偏党/财破文书）
 * 语证：现行语料 @470560~@471850（元妙论全段；B2143/45/47/49 已装批一~四后真缺口）——
 * ①「木疎季土培成稼穑之禾」②「子午卯酉带刑合犯者多淫」③「秋木无根从妇福禄贵崇髙」④「夏金失地配夫荣功名显达」
 * ⑤「专禄带食伤权持外阃」⑥「羊刃入官煞威镇邉疆」（邉=边异体；@185126 论羊刃篇双源作「威镇边疆」）
 * ⑦「四库全备龙变化逢大海为九五之尊」（库全可机判；「逢大海(亥)」子句因四柱支位仅四不可与库全并存→登记简化实现）⑧「三竒局秀凤腾翔遇天门乃\uea43阁之贵」（PUA 短锚避，B3070 铁律）
 * ⑨「春金多火冬水盛金无制伏不天则贫」（冬水金盛半句=yuanmiao_6 ⑧同锚不重装，本判只装春金多火半句）
 * ⑩「夏金叠火秋水重金太偏党非贫即贱」（同句两支分两判）⑪同上 ⑫「数科不第只因财破文书」。
 * 判据（结构域，定性注记不评总分）：叠干=干计数（B2149 口径）；从星=月令五行+根支全无（B249 本地复表）；
 * 天门=戌亥（乾位）；三奇复用 assessSanqi（B3071 单源化同型）；财破文书=印财同透（文书=印，语证科甲句群上下文）。
 * 登记不装：曰化曰治曰和/生我扶我为忌（方法论）/合中逢战（评总域）/三合禄马之年（岁运域）/魁星带甲（义未核）/
 * 金坚火弱行商/土败水凝破祖（量化缺权威）/夏火太燥/冬水洋洋（B3032 偏枯句群同象）/刘蕡李广（命例句，李广=羊刃域 b2874 异锚）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';
import { YANGREN_LOCAL, LU_LOCAL, getTenGodLocal } from './bazi_xinjing_3.ts';
import { assessSanqi } from './bazi_sanqi_ren.ts';

export interface Yuanmiao5Hit { rank: string; verdict: string; quote: string; }
export interface Yuanmiao5Report { hits: Yuanmiao5Hit[]; summary: string | null; }

const GAN_WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const CHONG: Record<string, string> = { 子: '午', 午: '子', 卯: '酉', 酉: '卯', 寅: '申', 申: '寅', 巳: '亥', 亥: '巳', 辰: '戌', 戌: '辰', 丑: '未', 未: '丑' };
const HUXING_PAIRS: Array<[string, string]> = [['子', '卯'], ['寅', '巳'], ['寅', '申'], ['巳', '申'], ['丑', '戌'], ['丑', '未'], ['戌', '未']];
const JI_TU = ['辰', '戌', '丑', '未'];
const SI_ZHENG = ['子', '午', '卯', '酉'];
const KU_ALL = ['辰', '戌', '丑', '未'];

function countWxGan(gans: string[], wx: string): number {
  return gans.filter((g) => GAN_WX[g] === wx).length;
}

export function assessYuanmiao5(pillars: PillarLite[], dayGan: string): Yuanmiao5Report {
  const empty: Yuanmiao5Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const zhis = pillars.map((p) => p.zhi);
  const gans = pillars.map((p) => p.gan);
  const otherGans = gans.filter((g) => g !== dayGan);
  const monthZhi = pillars[1].zhi;
  const dayWx = GAN_WX[dayGan];
  const hits: Yuanmiao5Hit[] = [];
  const push = (rank: string, verdict: string, quote: string) => hits.push({ rank, verdict, quote });
  const shengMap: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
  const keMap: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
  // ① 木疏季土稼穑之禾（季月土叠+干木恰一=疏）
  if (JI_TU.includes(monthZhi) && countWxGan(otherGans, '土') >= 2 && countWxGan(otherGans, '木') === 1) {
    push('木疏季土', '木疏季土，培成稼穑之禾（季月土旺得疏木培之，稼穑成格之象）', '木疎季土培成稼穑之禾');
  }
  // ② 四正带刑合多淫（四正支≥2+刑对或冲对≥1）
  const szCount = SI_ZHENG.filter((z) => zhis.includes(z)).length;
  const hasXing = HUXING_PAIRS.some(([x, y]) => zhis.includes(x) && zhis.includes(y));
  const hasChong = zhis.some((z) => zhis.includes(CHONG[z]));
  if (szCount >= 2 && (hasXing || hasChong)) {
    push('四正刑合', '子午卯酉带刑合，犯者多淫（四正桃花之地带刑冲合，注记定性）', '子午卯酉带刑合犯者多淫');
  }
  // ③ 秋木无根从妇（甲乙日秋月+全无木根）
  const hasMuRoot = zhis.some((z) => ['寅', '卯', '亥', '未', '辰'].includes(z));
  if ((dayGan === '甲' || dayGan === '乙') && ['申', '酉', '戌'].includes(monthZhi) && !hasMuRoot) {
    push('秋木无根', '秋木无根从妇，福禄贵崇高（从杀格定性；女命从夫星=从官杀，男命作从杀论）', '秋木无根从妇福禄贵崇髙');
  }
  // ④ 夏金失地配夫荣（庚辛日夏月+全无金根）
  const hasJinRoot = zhis.some((z) => ['申', '酉', '戌', '丑'].includes(z));
  if ((dayGan === '庚' || dayGan === '辛') && ['巳', '午', '未'].includes(monthZhi) && !hasJinRoot) {
    push('夏金失地', '夏金失地配夫荣，功名显达（从杀/从夫域定性；巳为金长生不作根，宽口径取申酉戌丑）', '夏金失地配夫荣功名显达');
  }
  // ⑤ 专禄带食伤权持外阃（日坐专禄+食伤透干）
  const shiShang = otherGans.filter((g) => ['食神', '伤官'].includes(getTenGodLocal(dayGan, g)));
  if (pillars[2].zhi === LU_LOCAL[dayGan] && shiShang.length >= 1) {
    push('专禄带食伤', '专禄带食伤，权持外阃（女命日坐专禄+食伤透=当家掌权之象）', '专禄带食伤权持外阃');
  }
  // ⑥ 羊刃入官煞威镇边疆（刃支在柱+官杀透干）
  const yangren = YANGREN_LOCAL[dayGan];
  const guanSha = otherGans.filter((g) => ['七杀', '正官'].includes(getTenGodLocal(dayGan, g)));
  if (yangren && zhis.includes(yangren) && guanSha.length >= 1) {
    push('羊刃入官煞', '羊刃入官煞，威镇边疆（刃制官煞=武贵之象；语料「邉」=边异体，论羊刃篇双源 L185126 同句）', '羊刃入官煞威镇邉疆');
  }
  // ⑦ 四库全备（辰戌丑未四支全）——「逢大海(亥)」子句在四柱支位(仅4位)与库全不可并存，诚实登记简化实现
  if (KU_ALL.every((k) => zhis.includes(k))) {
    push('四库全备', '四库全备龙变化（「逢大海为九五之尊」子句因四柱支位仅四，库全与大洋不可并存，登记简化实现）', '四库全备龙变化逢大海为九五之尊');
  }
  // ⑧ 三奇局秀遇天门（三奇+戌亥=天门）
  const sq = assessSanqi(pillars);
  if (sq.hit && zhis.some((z) => z === '戌' || z === '亥')) {
    push('三奇遇天门', '三奇局秀凤腾翔，遇天门乃阁贵（三奇+天门戌亥；语料「乃」后有 PUA 字，短锚避）', '三竒局秀凤腾翔遇天门');
  }
  // ⑨ 春金多火（金日春月+火透≥2——不夭则贫定性）
  if ((dayGan === '庚' || dayGan === '辛') && ['寅', '卯', '辰'].includes(monthZhi) && countWxGan(otherGans, '火') >= 2) {
    push('春金多火', '春金多火，无制伏不夭则贫（春月金弱火炼太过；冬水金盛半句=yuanmiao_6 已装不重出）', '春金多火冬水盛金无制伏不天则贫');
  }
  // ⑩ 夏金叠火（金日夏月+火透≥2）
  if ((dayGan === '庚' || dayGan === '辛') && ['巳', '午', '未'].includes(monthZhi) && countWxGan(otherGans, '火') >= 2) {
    push('夏金叠火', '夏金叠火，太偏党非贫即贱（偏党定性；与④失地从星并见时两注并存）', '夏金叠火秋水重金太偏党非贫即贱');
  }
  // ⑪ 秋水重金（水日秋月+金透≥2）
  if ((dayGan === '壬' || dayGan === '癸') && ['申', '酉', '戌'].includes(monthZhi) && countWxGan(otherGans, '金') >= 2) {
    push('秋水重金', '秋水重金，太偏党非贫即贱（同句水支；偏党定性）', '夏金叠火秋水重金太偏党非贫即贱');
  }
  // ⑫ 财破文书（印财同透——科甲句群：数科不第只因财破文书；文书=印）
  const yinTou = otherGans.filter((g) => ['正印', '偏印'].includes(getTenGodLocal(dayGan, g)));
  const caiTou = otherGans.filter((g) => ['正财', '偏财'].includes(getTenGodLocal(dayGan, g)));
  if (yinTou.length >= 1 && caiTou.length >= 1) {
    push('财破文书', '数科不第只因财破文书（印=文书与财同透，科甲受阻定性注记；「魁星带甲」义未核另登记）', '数科不第只因财破文书');
  }
  const summary = hits.length ? `元妙论批五命中 ${hits.length} 条：${hits.map((h) => h.rank).join('、')}` : null;
  return { hits, summary };
}
