/**
 * ziwei_geju_dingwei.ts — 卷二诸星分论「格局定位段」机判（B3157 首批）
 *
 * 语证：《紫微斗数全书》卷二诸星分论每星篇末「X宫Y地，……A生人财官格」定式矩阵
 * （wikisource 版）。判据全静态：主星居宫 + 同度星 + 命主年干 → 注记照录原文。
 * 亮度语义已含于宫位描述（如「子宫陷午宫旺」），注记照录不另硬判（诚实原则：
 * 原文旺衰口径按宫位对，与引擎 brightness 表存在版本差，逐字照录为权威）。
 * 纯注记不改评分（B2626 同政策）。
 *
 * 本批（B3157）：天机 5 支 + 武曲 6 支 = 11 支（矩阵总量约 68 句，后续批补）。
 * 本批（B3158）：太阳 20 行 + 天同 14 行（含陷面警示行，纯数据表扩容，函数零改）。
 * 本批（B3159）：廉贞 12 行 + 天府 12 行 + 太阴 6 行（含安命判据 needMingGong，矩阵此三星收尾）。
 * 本批（B3160）：巨门 18 行 + 天相 14 行 + 天梁 12 行 + 七杀 12 行 + 破军 16 行（卷二定位段矩阵全 12 主星收口）。
 * 本批（B3161）：文昌 12 行 + 文曲 10 行（三合局句式按支拆行；昌曲属 auxStars，判据扩 needAux）。
 * 本批（B3163）：紫微 14 行 + 贪狼 14 行（补装紫微篇 @340-500 / 贪狼篇 @5065-5205 定位段，判据扩 needSha；
 *   贪狼丑未「与武曲同度见火星」2 行实装——武贪同宫丑未为安星律真实结构（武贪不发少年人格），
 *   companion 武曲 + needSha 火星同宫判据可达）；
 *        ②贪狼卯酉不见火星面无独立断语，不臆造，只装见火星面；③贪狼「丙戊庚生寅申人下局」原文插串讹字，
 *        语义勘正为「丙戊庚生人下局」，quote 照录原文并登记。
 */
import type { ZiweiChart } from './ziwei_engine';

export interface GeweiDingweiNote {
  star: string;
  dizhi: string;
  ganGroup: string[];
  quote: string;
  note: string;
}

const DIZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'] as const;

interface GeweiRow {
  star: string;
  dizhi: string;
  companion?: string; // 同度主星（须同宫）
  gans: string[];
  quote: string; // 忠实原文（去句号存录）
  verdict?: string; // 断语定制（悔吝/困/利达/福不耐久/陷面警示）；缺省=财官格
  needJi?: boolean; // 须同宫或三方见吉星（太阳太阴丑未「加吉星」条件）
  needMingGong?: boolean; // 须安命此宫（「X宫安命者」句式）
  needAux?: boolean; // 星属 auxStars（文昌/文曲）而非 mainStars
  needSha?: string; // 须此煞星同宫（如火星——煞星在 shaStars）
}

/** 吉星集（needJi 判据：同宫或三方会） */
const JI_STARS = ['左辅', '右弼', '文昌', '文曲', '天魁', '天钺', '禄存'];

function hasJi(chart: ZiweiChart, palIdx: number): boolean {
  const pal = chart.palaces[palIdx] as any;
  const mine = [...(pal.mainStars ?? []), ...(pal.auxStars ?? []), ...(pal.shaStars ?? []), ...(pal.miscStars ?? [])];
  if (JI_STARS.some((s) => mine.includes(s))) return true;
  // 三方四正（本宫+对宫+三合）
  const tri = [palIdx, (palIdx + 4) % 12, (palIdx + 8) % 12, (palIdx + 6) % 12];
  for (const i of tri.slice(1)) {
    const p = chart.palaces[i] as any;
    if (!p) continue;
    const all = [...(p.mainStars ?? []), ...(p.auxStars ?? []), ...(p.shaStars ?? []), ...(p.miscStars ?? [])];
    if (JI_STARS.some((s) => all.includes(s))) return true;
  }
  return false;
}

const GEWEI_TABLE: GeweiRow[] = [
  // ── 天机（卷二天机篇篇末定位段）──
  { star: '天机', dizhi: '子', gans: ['丁', '己', '癸', '甲', '庚', '壬'], quote: '子午宫入庙，丁己癸甲庚壬生人财官格' },
  { star: '天机', dizhi: '午', gans: ['丁', '己', '癸', '甲', '庚', '壬'], quote: '子午宫入庙，丁己癸甲庚壬生人财官格' },
  { star: '天机', dizhi: '巳', gans: ['丙', '壬', '戊'], quote: '巳亥宫和平，丙壬戊生人合局不耐久' },
  { star: '天机', dizhi: '亥', gans: ['丙', '壬', '戊'], quote: '巳亥宫和平，丙壬戊生人合局不耐久' },
  { star: '天机', dizhi: '丑', gans: ['丙', '戊', '丁', '壬'], quote: '丑未宫陷地，丙戊丁壬生人财官格，乙壬生人禄合格' },
  { star: '天机', dizhi: '未', gans: ['丙', '戊', '丁', '壬'], quote: '丑未宫陷地，丙戊丁壬生人财官格，乙壬生人禄合格' },
  // ── 武曲（卷二武曲篇篇末定位段）──
  { star: '武曲', dizhi: '子', companion: '天府', gans: ['丁', '己', '庚'], quote: '子午宫旺地，与天府同度，丁己庚生人财官格' },
  { star: '武曲', dizhi: '午', companion: '天府', gans: ['丁', '己', '庚'], quote: '子午宫旺地，与天府同度，丁己庚生人财官格' },
  { star: '武曲', dizhi: '卯', companion: '七杀', gans: ['乙', '辛'], quote: '卯酉宫利益，与七杀同度，乙辛生人财官格' },
  { star: '武曲', dizhi: '酉', companion: '七杀', gans: ['乙', '辛'], quote: '卯酉宫利益，与七杀同度，乙辛生人财官格' },
  { star: '武曲', dizhi: '寅', companion: '天相', gans: ['丁', '己', '甲', '庚'], quote: '寅申宫得地，与天相同度，丁己甲庚生人财官格' },
  { star: '武曲', dizhi: '申', companion: '天相', gans: ['丁', '己', '甲', '庚'], quote: '寅申宫得地，与天相同度，丁己甲庚生人财官格' },
  { star: '武曲', dizhi: '辰', gans: ['甲', '乙'], quote: '辰戌宫入庙，甲乙生人财官格' },
  { star: '武曲', dizhi: '戌', gans: ['甲', '乙'], quote: '辰戌宫入庙，甲乙生人财官格' },
  { star: '武曲', dizhi: '丑', companion: '贪狼', gans: ['戊', '辛'], quote: '丑未宫入庙，与贪狼同度，戊辛生人大贵财官格' },
  { star: '武曲', dizhi: '未', companion: '贪狼', gans: ['戊', '辛'], quote: '丑未宫入庙，与贪狼同度，戊辛生人大贵财官格' },
  // ── 太阳（卷二太阳篇篇末定位段，B3158）──
  { star: '太阳', dizhi: '子', gans: ['丁', '己'], quote: '子宫陷午宫旺，丁己生人财官格，壬丙戊生人悔吝' },
  { star: '太阳', dizhi: '子', gans: ['壬', '丙', '戊'], quote: '子宫陷午宫旺，丁己生人财官格，壬丙戊生人悔吝', verdict: '悔吝' },
  { star: '太阳', dizhi: '午', gans: ['丁', '己'], quote: '子宫陷午宫旺，丁己生人财官格，壬丙戊生人悔吝' },
  { star: '太阳', dizhi: '午', gans: ['壬', '丙', '戊'], quote: '子宫陷午宫旺，丁己生人财官格，壬丙戊生人悔吝', verdict: '悔吝' },
  { star: '太阳', dizhi: '卯', gans: ['乙', '辛'], quote: '卯宫庙酉宫和平，乙辛生人财官格，甲庚生人困' },
  { star: '太阳', dizhi: '卯', gans: ['甲', '庚'], quote: '卯宫庙酉宫和平，乙辛生人财官格，甲庚生人困', verdict: '困' },
  { star: '太阳', dizhi: '酉', gans: ['乙', '辛'], quote: '卯宫庙酉宫和平，乙辛生人财官格，甲庚生人困' },
  { star: '太阳', dizhi: '酉', gans: ['甲', '庚'], quote: '卯宫庙酉宫和平，乙辛生人财官格，甲庚生人困', verdict: '困' },
  { star: '太阳', dizhi: '寅', companion: '巨门', gans: ['丁', '己', '甲', '庚'], quote: '寅宫旺申宫得地与巨门同度，丁己甲庚生人财官格' },
  { star: '太阳', dizhi: '申', companion: '巨门', gans: ['丁', '己', '甲', '庚'], quote: '寅宫旺申宫得地与巨门同度，丁己甲庚生人财官格' },
  { star: '太阳', dizhi: '巳', gans: ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'], quote: '巳宫旺财官格' },
  { star: '太阳', dizhi: '亥', gans: ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'], quote: '亥宫陷逢杀孤寡贫穷', verdict: '陷面警示' },
  { star: '太阳', dizhi: '辰', gans: ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'], quote: '辰宫旺财官格' },
  { star: '太阳', dizhi: '戌', gans: ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'], quote: '戌宫陷反背孤寡', verdict: '陷面警示' },
  { star: '太阳', dizhi: '丑', companion: '太阴', gans: ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'], quote: '丑宫陷未宫得地与太阴同度，加吉星财官格', needJi: true },
  { star: '太阳', dizhi: '未', companion: '太阴', gans: ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'], quote: '丑宫陷未宫得地与太阴同度，加吉星财官格', needJi: true },
  // ── 天同（卷二天同篇篇末定位段，B3158）──
  { star: '天同', dizhi: '子', gans: ['丁', '己', '癸', '辛'], quote: '子宫旺地午宫陷，丁己癸辛生人财官格' },
  { star: '天同', dizhi: '午', gans: ['丁', '己', '癸', '辛'], quote: '子宫旺地午宫陷，丁己癸辛生人财官格' },
  { star: '天同', dizhi: '卯', gans: ['乙', '丙', '辛'], quote: '卯酉宫和平，乙丙辛生人财官格' },
  { star: '天同', dizhi: '酉', gans: ['乙', '丙', '辛'], quote: '卯酉宫和平，乙丙辛生人财官格' },
  { star: '天同', dizhi: '寅', companion: '天梁', gans: ['乙', '甲', '丁'], quote: '寅宫利申宫旺，与天梁同度，乙甲丁生人福厚' },
  { star: '天同', dizhi: '申', companion: '天梁', gans: ['乙', '甲', '丁'], quote: '寅宫利申宫旺，与天梁同度，乙甲丁生人福厚' },
  { star: '天同', dizhi: '巳', gans: ['壬', '丙', '戊'], quote: '巳亥宫入庙，壬丙戊生人财官格' },
  { star: '天同', dizhi: '亥', gans: ['壬', '丙', '戊'], quote: '巳亥宫入庙，壬丙戊生人财官格' },
  { star: '天同', dizhi: '辰', gans: ['丙', '丁'], quote: '辰戌宫和平，丙丁生人利达，庚癸生人福不耐久', verdict: '利达' },
  { star: '天同', dizhi: '戌', gans: ['丙', '丁'], quote: '辰戌宫和平，丙丁生人利达，庚癸生人福不耐久', verdict: '利达' },
  { star: '天同', dizhi: '辰', gans: ['庚', '癸'], quote: '辰戌宫和平，丙丁生人利达，庚癸生人福不耐久', verdict: '福不耐久' },
  { star: '天同', dizhi: '戌', gans: ['庚', '癸'], quote: '辰戌宫和平，丙丁生人利达，庚癸生人福不耐久', verdict: '福不耐久' },
  { star: '天同', dizhi: '丑', companion: '巨门', gans: ['乙', '壬', '甲', '辛', '庚'], quote: '丑未宫不得地，与巨门同度，乙壬甲辛庚生人财官格' },
  { star: '天同', dizhi: '未', companion: '巨门', gans: ['乙', '壬', '甲', '辛', '庚'], quote: '丑未宫不得地，与巨门同度，乙壬甲辛庚生人财官格' },
  // ── 廉贞（卷二廉贞篇篇末定位段，B3159）──
  { star: '廉贞', dizhi: '卯', companion: '破军', gans: ['乙', '辛', '癸'], quote: '卯酉宫和平，与破军同度，乙辛癸生人吉', verdict: '吉' },
  { star: '廉贞', dizhi: '酉', companion: '破军', gans: ['乙', '辛', '癸'], quote: '卯酉宫和平，与破军同度，乙辛癸生人吉', verdict: '吉' },
  { star: '廉贞', dizhi: '寅', gans: ['甲', '庚', '己'], quote: '寅宫和平，甲庚己生人贵格', verdict: '贵格' },
  { star: '廉贞', dizhi: '申', gans: ['甲', '庚', '戊'], quote: '申宫入庙甲庚戊生人贵格，丙生人次之', verdict: '贵格' },
  { star: '廉贞', dizhi: '申', gans: ['丙'], quote: '申宫入庙甲庚戊生人贵格，丙生人次之', verdict: '次之' },
  { star: '廉贞', dizhi: '巳', companion: '贪狼', gans: ['丙'], quote: '巳亥宫，六丙生人有祸，六甲生人亦不宜也', verdict: '有祸' },
  { star: '廉贞', dizhi: '亥', companion: '贪狼', gans: ['丙'], quote: '巳亥宫，六丙生人有祸，六甲生人亦不宜也', verdict: '有祸' },
  { star: '廉贞', dizhi: '巳', companion: '贪狼', gans: ['甲'], quote: '巳亥宫，六丙生人有祸，六甲生人亦不宜也', verdict: '不宜' },
  { star: '廉贞', dizhi: '亥', companion: '贪狼', gans: ['甲'], quote: '巳亥宫，六丙生人有祸，六甲生人亦不宜也', verdict: '不宜' },
  { star: '廉贞', dizhi: '巳', companion: '贪狼', gans: ['己', '戊'], quote: '巳亥宫陷地，甲己丙戊生人福不耐久', verdict: '福不耐久' },
  { star: '廉贞', dizhi: '亥', companion: '贪狼', gans: ['己', '戊'], quote: '巳亥宫陷地，甲己丙戊生人福不耐久', verdict: '福不耐久' },
  { star: '廉贞', dizhi: '辰', companion: '天府', gans: ['甲', '庚'], quote: '辰戌宫利益，与天府同度，甲庚生人财官格' },
  { star: '廉贞', dizhi: '戌', companion: '天府', gans: ['甲', '庚'], quote: '辰戌宫利益，与天府同度，甲庚生人财官格' },
  { star: '廉贞', dizhi: '丑', companion: '七杀', gans: ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'], quote: '丑未宫利益，与七杀同度，加吉星财官格', needJi: true },
  { star: '廉贞', dizhi: '未', companion: '七杀', gans: ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'], quote: '丑未宫利益，与七杀同度，加吉星财官格', needJi: true },
  // ── 天府（卷二天府篇篇末定位段，B3159）──
  { star: '天府', dizhi: '辰', gans: ['甲', '庚'], quote: '辰酉宫安命者，甲庚生人不贵，先大后小，有始无终', verdict: '不贵', needMingGong: true },
  { star: '天府', dizhi: '酉', gans: ['甲', '庚'], quote: '辰酉宫安命者，甲庚生人不贵，先大后小，有始无终', verdict: '不贵', needMingGong: true },
  { star: '天府', dizhi: '子', companion: '武曲', gans: ['丁', '己', '癸'], quote: '子午宫与武曲同度，丁己癸生人为福，财官格' },
  { star: '天府', dizhi: '午', companion: '武曲', gans: ['丁', '己', '癸'], quote: '子午宫与武曲同度，丁己癸生人为福，财官格' },
  { star: '天府', dizhi: '卯', gans: ['乙', '丙', '辛'], quote: '卯宫入庙，酉宫旺地，乙丙辛生人财官格' },
  { star: '天府', dizhi: '酉', gans: ['乙', '丙', '辛'], quote: '卯宫入庙，酉宫旺地，乙丙辛生人财官格' },
  { star: '天府', dizhi: '寅', companion: '紫微', gans: ['丁', '己'], quote: '寅宫入庙，申宫得地，与紫微同度，丁己生人财官格' },
  { star: '天府', dizhi: '申', companion: '紫微', gans: ['丁', '己'], quote: '寅宫入庙，申宫得地，与紫微同度，丁己生人财官格' },
  { star: '天府', dizhi: '巳', gans: ['乙', '丙', '戊', '辛'], quote: '巳亥宫得地，乙丙戊辛生人财官格' },
  { star: '天府', dizhi: '亥', gans: ['乙', '丙', '戊', '辛'], quote: '巳亥宫得地，乙丙戊辛生人财官格' },
  { star: '天府', dizhi: '辰', companion: '廉贞', gans: ['甲', '庚', '壬'], quote: '辰戌宫入庙，与廉贞同度，甲庚壬生人财官格' },
  { star: '天府', dizhi: '戌', companion: '廉贞', gans: ['甲', '庚', '壬'], quote: '辰戌宫入庙，与廉贞同度，甲庚壬生人财官格' },
  // ── 太阴（卷二太阴篇篇末定位段，B3159）──
  { star: '太阴', dizhi: '丑', gans: ['丁', '戊'], quote: '丑寅宫入庙，丁戊生人财官格' },
  { star: '太阴', dizhi: '寅', gans: ['丁', '戊'], quote: '丑寅宫入庙，丁戊生人财官格' },
  { star: '太阴', dizhi: '辰', gans: ['乙', '壬', '戊'], quote: '辰巳宫陷地，乙壬戊生人孤寡不耐久', verdict: '孤寡不耐久' },
  // ── 巨门（卷二巨门篇篇末定位段，B3160）──
  { star: '巨门', dizhi: '子', gans: ['丁', '己', '癸', '辛'], quote: '子午宫旺地，丁己癸辛生人福厚，丙戊生人主困', verdict: '福厚' },
  { star: '巨门', dizhi: '午', gans: ['丁', '己', '癸', '辛'], quote: '子午宫旺地，丁己癸辛生人福厚，丙戊生人主困', verdict: '福厚' },
  { star: '巨门', dizhi: '子', gans: ['丙', '戊'], quote: '子午宫旺地，丁己癸辛生人福厚，丙戊生人主困', verdict: '主困' },
  { star: '巨门', dizhi: '午', gans: ['丙', '戊'], quote: '子午宫旺地，丁己癸辛生人福厚，丙戊生人主困', verdict: '主困' },
  { star: '巨门', dizhi: '卯', companion: '天机', gans: ['乙', '辛', '己', '丙'], quote: '卯酉宫入庙，与天机同度，乙辛己丙生人财官格，丁戊生人有成败' },
  { star: '巨门', dizhi: '酉', companion: '天机', gans: ['乙', '辛', '己', '丙'], quote: '卯酉宫入庙，与天机同度，乙辛己丙生人财官格，丁戊生人有成败' },
  { star: '巨门', dizhi: '卯', companion: '天机', gans: ['丁', '戊'], quote: '卯酉宫入庙，与天机同度，乙辛己丙生人财官格，丁戊生人有成败', verdict: '有成败' },
  { star: '巨门', dizhi: '酉', companion: '天机', gans: ['丁', '戊'], quote: '卯酉宫入庙，与天机同度，乙辛己丙生人财官格，丁戊生人有成败', verdict: '有成败' },
  { star: '巨门', dizhi: '寅', companion: '太阳', gans: ['庚', '癸', '辛'], quote: '寅申宫入庙，与太阳同度，庚癸辛生人财官格' },
  { star: '巨门', dizhi: '申', companion: '太阳', gans: ['庚', '癸', '辛'], quote: '寅申宫入庙，与太阳同度，庚癸辛生人财官格' },
  { star: '巨门', dizhi: '巳', gans: ['癸', '辛', '丙'], quote: '巳亥旺宫单守，癸辛丙生人财官格' },
  { star: '巨门', dizhi: '亥', gans: ['癸', '辛', '丙'], quote: '巳亥旺宫单守，癸辛丙生人财官格' },
  { star: '巨门', dizhi: '辰', gans: ['癸', '辛'], quote: '辰戌宫和平，癸辛生人主贵，丁生人困', verdict: '主贵' },
  { star: '巨门', dizhi: '戌', gans: ['癸', '辛'], quote: '辰戌宫和平，癸辛生人主贵，丁生人困', verdict: '主贵' },
  { star: '巨门', dizhi: '辰', gans: ['丁'], quote: '辰戌宫和平，癸辛生人主贵，丁生人困', verdict: '困' },
  { star: '巨门', dizhi: '戌', gans: ['丁'], quote: '辰戌宫和平，癸辛生人主贵，丁生人困', verdict: '困' },
  { star: '巨门', dizhi: '丑', gans: ['癸', '辛', '丙'], quote: '丑未宫不得地，癸辛丙生人财官格' },
  { star: '巨门', dizhi: '未', gans: ['癸', '辛', '丙'], quote: '丑未宫不得地，癸辛丙生人财官格' },
  // ── 天相（卷二天相篇篇末定位段，B3160）──
  { star: '天相', dizhi: '子', companion: '廉贞', gans: ['丁', '己', '癸', '甲'], quote: '子午宫入庙，与廉贞同度，丁己癸甲生人财官格' },
  { star: '天相', dizhi: '午', companion: '廉贞', gans: ['丁', '己', '癸', '甲'], quote: '子午宫入庙，与廉贞同度，丁己癸甲生人财官格' },
  { star: '天相', dizhi: '卯', gans: ['乙', '辛'], quote: '卯酉宫陷地，乙辛生人吉。甲庚生人主困', verdict: '吉' },
  { star: '天相', dizhi: '酉', gans: ['乙', '辛'], quote: '卯酉宫陷地，乙辛生人吉。甲庚生人主困', verdict: '吉' },
  { star: '天相', dizhi: '卯', gans: ['甲', '庚'], quote: '卯酉宫陷地，乙辛生人吉。甲庚生人主困', verdict: '主困' },
  { star: '天相', dizhi: '酉', gans: ['甲', '庚'], quote: '卯酉宫陷地，乙辛生人吉。甲庚生人主困', verdict: '主困' },
  { star: '天相', dizhi: '辰', companion: '紫微', gans: ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'], quote: '辰戌宫得地，与紫微同度，财官格' },
  { star: '天相', dizhi: '戌', companion: '紫微', gans: ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'], quote: '辰戌宫得地，与紫微同度，财官格' },
  { star: '天相', dizhi: '丑', gans: ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'], quote: '丑宫入庙未宫得地，加吉星财官格', needJi: true },
  { star: '天相', dizhi: '未', gans: ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'], quote: '丑宫入庙未宫得地，加吉星财官格', needJi: true },
  { star: '天相', dizhi: '寅', companion: '武曲', gans: ['丁', '甲', '庚'], quote: '寅申宫入庙，与武曲同度，丁甲庚生人财官格' },
  { star: '天相', dizhi: '申', companion: '武曲', gans: ['丁', '甲', '庚'], quote: '寅申宫入庙，与武曲同度，丁甲庚生人财官格' },
  { star: '天相', dizhi: '巳', gans: ['丙', '戊', '壬'], quote: '巳亥宫得地，丙戊壬生人为福', verdict: '为福' },
  { star: '天相', dizhi: '亥', gans: ['丙', '戊', '壬'], quote: '巳亥宫得地，丙戊壬生人为福', verdict: '为福' },
  // ── 天梁（卷二天梁篇篇末定位段，B3160）──
  { star: '天梁', dizhi: '子', gans: ['丁', '己', '癸'], quote: '子午宫入庙，丁己癸生人福厚财格', verdict: '福厚财格' },
  { star: '天梁', dizhi: '午', gans: ['丁', '己', '癸'], quote: '子午宫入庙，丁己癸生人福厚财格', verdict: '福厚财格' },
  { star: '天梁', dizhi: '卯', companion: '太阳', gans: ['乙', '壬', '辛'], quote: '卯宫入庙酉宫得地，与太阳同度，乙壬辛生人财官格' },
  { star: '天梁', dizhi: '酉', companion: '太阳', gans: ['乙', '壬', '辛'], quote: '卯宫入庙酉宫得地，与太阳同度，乙壬辛生人财官格' },
  { star: '天梁', dizhi: '辰', companion: '天机', gans: ['丁', '己', '壬', '庚'], quote: '辰戌宫入庙，与天机同度，丁己壬庚生人财官格' },
  { star: '天梁', dizhi: '戌', companion: '天机', gans: ['丁', '己', '壬', '庚'], quote: '辰戌宫入庙，与天机同度，丁己壬庚生人财官格' },
  { star: '天梁', dizhi: '丑', gans: ['壬', '乙'], quote: '丑未宫入庙，壬乙生人财官格，六戊生人大贵' },
  { star: '天梁', dizhi: '未', gans: ['壬', '乙'], quote: '丑未宫入庙，壬乙生人财官格，六戊生人大贵' },
  { star: '天梁', dizhi: '丑', gans: ['戊'], quote: '丑未宫入庙，壬乙生人财官格，六戊生人大贵', verdict: '大贵' },
  { star: '天梁', dizhi: '未', gans: ['戊'], quote: '丑未宫入庙，壬乙生人财官格，六戊生人大贵', verdict: '大贵' },
  { star: '天梁', dizhi: '寅', companion: '天同', gans: ['丁', '己', '甲', '庚'], quote: '寅宫入庙申宫陷地，与天同同度，丁己甲庚生人财官格' },
  { star: '天梁', dizhi: '申', companion: '天同', gans: ['丁', '己', '甲', '庚'], quote: '寅宫入庙申宫陷地，与天同同度，丁己甲庚生人财官格' },
  // ── 七杀（卷二七杀篇篇末定位段，B3160）──
  { star: '七杀', dizhi: '子', gans: ['丁', '己', '甲'], quote: '子午宫旺地，丁己甲生人财官格' },
  { star: '七杀', dizhi: '午', gans: ['丁', '己', '甲'], quote: '子午宫旺地，丁己甲生人财官格' },
  { star: '七杀', dizhi: '卯', companion: '武曲', gans: ['乙', '辛'], quote: '卯酉宫旺地，与武曲同度，乙辛生人福厚财官格', verdict: '福厚财官格' },
  { star: '七杀', dizhi: '酉', companion: '武曲', gans: ['乙', '辛'], quote: '卯酉宫旺地，与武曲同度，乙辛生人福厚财官格', verdict: '福厚财官格' },
  { star: '七杀', dizhi: '辰', gans: ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'], quote: '辰戌宫入庙，加吉星财官格', needJi: true },
  { star: '七杀', dizhi: '戌', gans: ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'], quote: '辰戌宫入庙，加吉星财官格', needJi: true },
  { star: '七杀', dizhi: '丑', companion: '廉贞', gans: ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'], quote: '丑未宫入庙，与廉贞同度，加吉星财官格', needJi: true },
  { star: '七杀', dizhi: '未', companion: '廉贞', gans: ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'], quote: '丑未宫入庙，与廉贞同度，加吉星财官格', needJi: true },
  { star: '七杀', dizhi: '寅', gans: ['甲', '庚', '丁', '己'], quote: '寅申宫入庙，甲庚丁己生人财官格' },
  { star: '七杀', dizhi: '申', gans: ['甲', '庚', '丁', '己'], quote: '寅申宫入庙，甲庚丁己生人财官格' },
  { star: '七杀', dizhi: '巳', companion: '紫微', gans: ['丙', '戊', '壬'], quote: '巳亥宫和平，与紫微同度，丙戊壬生人财官格' },
  { star: '七杀', dizhi: '亥', companion: '紫微', gans: ['丙', '戊', '壬'], quote: '巳亥宫和平，与紫微同度，丙戊壬生人财官格' },
  // ── 破军（卷二破军篇篇末定位段，B3160）──
  { star: '破军', dizhi: '子', gans: ['丁', '己', '癸'], quote: '子午宫入庙，丁己癸生人福厚，丙戊生人主困', verdict: '福厚' },
  { star: '破军', dizhi: '午', gans: ['丁', '己', '癸'], quote: '子午宫入庙，丁己癸生人福厚，丙戊生人主困', verdict: '福厚' },
  { star: '破军', dizhi: '子', gans: ['丙', '戊'], quote: '子午宫入庙，丁己癸生人福厚，丙戊生人主困', verdict: '主困' },
  { star: '破军', dizhi: '午', gans: ['丙', '戊'], quote: '子午宫入庙，丁己癸生人福厚，丙戊生人主困', verdict: '主困' },
  { star: '破军', dizhi: '卯', companion: '廉贞', gans: ['乙', '辛', '癸'], quote: '卯酉宫陷地与廉贞同度，乙辛癸生人利，甲庚丙生人不耐久', verdict: '利' },
  { star: '破军', dizhi: '酉', companion: '廉贞', gans: ['乙', '辛', '癸'], quote: '卯酉宫陷地与廉贞同度，乙辛癸生人利，甲庚丙生人不耐久', verdict: '利' },
  { star: '破军', dizhi: '卯', companion: '廉贞', gans: ['甲', '庚', '丙'], quote: '卯酉宫陷地与廉贞同度，乙辛癸生人利，甲庚丙生人不耐久', verdict: '不耐久' },
  { star: '破军', dizhi: '酉', companion: '廉贞', gans: ['甲', '庚', '丙'], quote: '卯酉宫陷地与廉贞同度，乙辛癸生人利，甲庚丙生人不耐久', verdict: '不耐久' },
  { star: '破军', dizhi: '辰', gans: ['甲', '癸'], quote: '辰戌宫旺地，甲癸生人为福', verdict: '为福' },
  { star: '破军', dizhi: '戌', gans: ['甲', '癸'], quote: '辰戌宫旺地，甲癸生人为福', verdict: '为福' },
  { star: '破军', dizhi: '丑', companion: '紫微', gans: ['丙', '戊', '乙'], quote: '丑未宫旺地与紫微同度，丙戊乙生人财官格' },
  { star: '破军', dizhi: '未', companion: '紫微', gans: ['丙', '戊', '乙'], quote: '丑未宫旺地与紫微同度，丙戊乙生人财官格' },
  { star: '破军', dizhi: '寅', gans: ['甲', '庚', '丁', '己'], quote: '寅申宫得地，甲庚丁己生人财官格' },
  { star: '破军', dizhi: '申', gans: ['甲', '庚', '丁', '己'], quote: '寅申宫得地，甲庚丁己生人财官格' },
  { star: '破军', dizhi: '巳', companion: '武曲', gans: ['戊'], quote: '巳亥宫与武曲同度，戊生人福厚', verdict: '福厚' },
  { star: '破军', dizhi: '亥', companion: '武曲', gans: ['戊'], quote: '巳亥宫与武曲同度，戊生人福厚', verdict: '福厚' },
  // ── 文昌（卷二文昌篇篇末定位段，三合局句式按支拆行，B3161；文昌属 auxStars）──
  // ── 紫微（卷二紫微篇篇中定位段 @340-500，B3163 补装；子午拆宫拆面、同度组合 companion）──
  { star: '紫微', dizhi: '子', gans: ['丁', '己', '庚'], quote: '子宫喜丁己庚生人贵格', verdict: '贵格' },
  { star: '紫微', dizhi: '子', gans: ['壬', '癸'], quote: '子宫喜丁己庚生人贵格，壬癸生人不耐久', verdict: '不耐久' },
  { star: '紫微', dizhi: '午', gans: ['甲', '丁', '己'], quote: '午宫入庙喜甲丁己生人财官格' },
  { star: '紫微', dizhi: '午', gans: ['丙', '戊'], quote: '午宫入庙喜甲丁己生人财官格，丙戊生人成败带疾', verdict: '成败带疾' },
  { star: '紫微', dizhi: '卯', companion: '贪狼', gans: ['乙', '辛', '甲', '庚'], quote: '卯酉宫贪狼同度，乙辛甲庚生人贵不耐久' },
  { star: '紫微', dizhi: '酉', companion: '贪狼', gans: ['乙', '辛', '甲', '庚'], quote: '卯酉宫贪狼同度，乙辛甲庚生人贵不耐久' },
  { star: '紫微', dizhi: '寅', companion: '天府', gans: ['甲', '庚', '丁', '己'], quote: '寅申宫旺地与天府同度，甲庚丁己生人财官格' },
  { star: '紫微', dizhi: '申', companion: '天府', gans: ['甲', '庚', '丁', '己'], quote: '寅申宫旺地与天府同度，甲庚丁己生人财官格' },
  { star: '紫微', dizhi: '巳', companion: '七杀', gans: ['乙', '戊'], quote: '巳亥宫旺地与七杀同度，乙戊生人财官格' },
  { star: '紫微', dizhi: '亥', companion: '七杀', gans: ['乙', '戊'], quote: '巳亥宫旺地与七杀同度，乙戊生人财官格' },
  { star: '紫微', dizhi: '辰', companion: '天相', gans: ['乙', '己', '甲', '庚', '癸'], quote: '辰戌宫得地与天相同度，乙己甲庚癸生人财官格' },
  { star: '紫微', dizhi: '戌', companion: '天相', gans: ['乙', '己', '甲', '庚', '癸'], quote: '辰戌宫得地与天相同度，乙己甲庚癸生人财官格' },
  { star: '紫微', dizhi: '丑', companion: '破军', gans: ['乙', '己', '甲', '庚', '丁', '壬'], quote: '丑未宫入庙与破军同度，乙己甲庚丁壬生人财官格' },
  { star: '紫微', dizhi: '未', companion: '破军', gans: ['乙', '己', '甲', '庚', '丁', '壬'], quote: '丑未宫入庙与破军同度，乙己甲庚丁壬生人财官格' },
  // ── 贪狼（卷二贪狼篇篇中定位段 @5065-5205，B3163 补装；丑未武曲同度句三方义不装）──
  { star: '贪狼', dizhi: '子', gans: ['丁', '己'], quote: '子午宫旺地，丁己生人福厚', verdict: '福厚' },
  { star: '贪狼', dizhi: '子', gans: ['丙', '戊', '庚'], quote: '子午宫旺地，丁己生人福厚，丙戊庚生寅申人下局', verdict: '下局' },
  { star: '贪狼', dizhi: '午', gans: ['丁', '己'], quote: '子午宫旺地，丁己生人福厚', verdict: '福厚' },
  { star: '贪狼', dizhi: '午', gans: ['丙', '戊', '庚'], quote: '子午宫旺地，丁己生人福厚，丙戊庚生寅申人下局', verdict: '下局' },
  { star: '贪狼', dizhi: '卯', companion: '紫微', gans: ['乙', '辛', '己'], quote: '卯酉宫利益，与紫微同度，见火星贵，乙辛己生人宜之，财官格', needSha: '火星' },
  { star: '贪狼', dizhi: '酉', companion: '紫微', gans: ['乙', '辛', '己'], quote: '卯酉宫利益，与紫微同度，见火星贵，乙辛己生人宜之，财官格', needSha: '火星' },
  { star: '贪狼', dizhi: '寅', gans: ['庚'], quote: '寅申宫和平，庚生人财官格', needMingGong: true },
  { star: '贪狼', dizhi: '申', gans: ['庚'], quote: '寅申宫和平，庚生人财官格', needMingGong: true },
  { star: '贪狼', dizhi: '巳', companion: '廉贞', gans: ['丙', '戊', '壬'], quote: '巳亥宫陷地，与廉贞同度，丙戊壬生人为福不耐久', verdict: '不耐久' },
  { star: '贪狼', dizhi: '亥', companion: '廉贞', gans: ['丙', '戊', '壬'], quote: '巳亥宫陷地，与廉贞同度，丙戊壬生人为福不耐久', verdict: '不耐久' },
  { star: '贪狼', dizhi: '辰', gans: ['戊', '己'], quote: '辰戌宫入庙，戊己生人财官格' },
  { star: '贪狼', dizhi: '戌', gans: ['戊', '己'], quote: '辰戌宫入庙，戊己生人财官格' },
  { star: '贪狼', dizhi: '丑', companion: '武曲', gans: ['戊', '己', '庚'], quote: '丑未宫入庙，与武曲同度，见火星，戊己庚生人贵格', verdict: '贵格', needSha: '火星' },
  { star: '贪狼', dizhi: '未', companion: '武曲', gans: ['戊', '己', '庚'], quote: '丑未宫入庙，与武曲同度，见火星，戊己庚生人贵格', verdict: '贵格', needSha: '火星' },
  { star: '文昌', dizhi: '寅', gans: ['丁', '己', '甲', '庚'], quote: '寅午戌宫得地，丁己甲庚生人财官格', needAux: true },
  { star: '文昌', dizhi: '午', gans: ['丁', '己', '甲', '庚'], quote: '寅午戌宫得地，丁己甲庚生人财官格', needAux: true },
  { star: '文昌', dizhi: '戌', gans: ['丁', '己', '甲', '庚'], quote: '寅午戌宫得地，丁己甲庚生人财官格', needAux: true },
  { star: '文昌', dizhi: '申', gans: ['癸', '甲', '庚'], quote: '申子辰宫得地，癸甲庚生人贵格', verdict: '贵格', needAux: true },
  { star: '文昌', dizhi: '子', gans: ['癸', '甲', '庚'], quote: '申子辰宫得地，癸甲庚生人贵格', verdict: '贵格', needAux: true },
  { star: '文昌', dizhi: '辰', gans: ['癸', '甲', '庚'], quote: '申子辰宫得地，癸甲庚生人贵格', verdict: '贵格', needAux: true },
  { star: '文昌', dizhi: '巳', gans: ['乙', '戊', '辛'], quote: '巳酉丑宫入庙，乙戊辛生人大贵', verdict: '大贵', needAux: true },
  { star: '文昌', dizhi: '酉', gans: ['乙', '戊', '辛'], quote: '巳酉丑宫入庙，乙戊辛生人大贵', verdict: '大贵', needAux: true },
  { star: '文昌', dizhi: '丑', gans: ['乙', '戊', '辛'], quote: '巳酉丑宫入庙，乙戊辛生人大贵', verdict: '大贵', needAux: true },
  { star: '文昌', dizhi: '亥', gans: ['乙', '戊'], quote: '亥卯未宫利益，乙戊生人财官格', needAux: true },
  { star: '文昌', dizhi: '卯', gans: ['乙', '戊'], quote: '亥卯未宫利益，乙戊生人财官格', needAux: true },
  { star: '文昌', dizhi: '未', gans: ['乙', '戊'], quote: '亥卯未宫利益，乙戊生人财官格', needAux: true },
  // ── 文曲（卷二文曲篇篇末定位段，B3161；文曲属 auxStars；巳酉丑须紫微同宫）──
  { star: '文曲', dizhi: '寅', gans: ['甲', '庚'], quote: '寅宫和平，午戌陷地，甲庚生人财官格', verdict: '和平财官格', needAux: true },
  { star: '文曲', dizhi: '申', gans: ['丁', '癸', '辛'], quote: '申子辰宫得地，丁癸辛生人福厚', verdict: '福厚', needAux: true },
  { star: '文曲', dizhi: '子', gans: ['丁', '癸', '辛'], quote: '申子辰宫得地，丁癸辛生人福厚', verdict: '福厚', needAux: true },
  { star: '文曲', dizhi: '辰', gans: ['丁', '癸', '辛'], quote: '申子辰宫得地，丁癸辛生人福厚', verdict: '福厚', needAux: true },
  { star: '文曲', dizhi: '巳', companion: '紫微', gans: ['辛'], quote: '巳酉丑宫入庙，辛生人遇紫微同宫大富贵格', verdict: '大富贵格', needAux: true },
  { star: '文曲', dizhi: '酉', companion: '紫微', gans: ['辛'], quote: '巳酉丑宫入庙，辛生人遇紫微同宫大富贵格', verdict: '大富贵格', needAux: true },
  { star: '文曲', dizhi: '丑', companion: '紫微', gans: ['辛'], quote: '巳酉丑宫入庙，辛生人遇紫微同宫大富贵格', verdict: '大富贵格', needAux: true },
  { star: '文曲', dizhi: '亥', gans: ['丙', '壬', '戊'], quote: '亥卯未宫旺地，丙壬戊生人财官格', needAux: true },
  { star: '文曲', dizhi: '卯', gans: ['丙', '壬', '戊'], quote: '亥卯未宫旺地，丙壬戊生人财官格', needAux: true },
  { star: '文曲', dizhi: '未', gans: ['丙', '壬', '戊'], quote: '亥卯未宫旺地，丙壬戊生人财官格', needAux: true },
  { star: '太阴', dizhi: '巳', gans: ['乙', '壬', '戊'], quote: '辰巳宫陷地，乙壬戊生人孤寡不耐久', verdict: '孤寡不耐久' },
  { star: '太阴', dizhi: '戌', gans: ['丙', '丁'], quote: '戌亥宫入庙，丙丁生人财官格，吉星众大贵' },
  { star: '太阴', dizhi: '亥', gans: ['丙', '丁'], quote: '戌亥宫入庙，丙丁生人财官格，吉星众大贵' },
];

export function assessGeweiDingwei(chart: ZiweiChart): GeweiDingweiNote[] {
  const notes: GeweiDingweiNote[] = [];
  const yearGan = (chart.yearGanzhi ?? '')[0] ?? '';
  if (!yearGan) return notes;
  for (const row of GEWEI_TABLE) {
    if (!row.gans.includes(yearGan)) continue;
    const pi = chart.palaces.findIndex((p) => p.dizhi === row.dizhi);
    if (pi < 0) continue;
    const pal = chart.palaces[pi] as any;
    if (row.needMingGong && pal.name !== '命宫') continue;
    if (row.needAux ? !pal.auxStars?.includes(row.star) : !pal.mainStars?.includes(row.star)) continue;
    if (row.needSha && !pal.shaStars?.includes(row.needSha)) continue;
    if (row.companion && !pal.mainStars.includes(row.companion)) continue;
    if (row.needJi && !hasJi(chart, pi)) continue;
    const brightness = pal.brightness ?? '';
    const verdict = row.verdict ?? '财官格';
    notes.push({
      star: row.star,
      dizhi: row.dizhi,
      ganGroup: row.gans,
      quote: row.quote,
      note: `${row.star}居${row.dizhi}宫${brightness ? `（${brightness}）` : ''}${row.companion ? `与${row.companion}同度` : ''}${row.needJi ? '（加吉星）' : ''}，${row.gans.join('、')}年生人${verdict}（《全书》${row.star}篇：${row.quote}）`,
    });
  }
  return notes;
}

export const GEWEI_DINGWEI_TABLE_SIZE = GEWEI_TABLE.length;
export { DIZHI };
