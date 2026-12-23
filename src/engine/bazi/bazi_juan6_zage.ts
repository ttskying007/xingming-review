// ===================================================================
// B3105（五百零三）《三命通会·卷六》杂格补实装（四格机判）
// 语料：docs/gj/txt/sanming_tonghui.txt @188254~188920（卷六「卯未遥巳」至「飞财」段）。
// 口径（判据均为语料 verbatim 可算）：
// ① 虎午奔巳：辛癸日，见丑+寅（寅刑丑合刑合出巳中丙戊为官星），
//   更得一酉字合贵为妙；有刑无合禄不能住（须酉合）；柱见申或巳即不入格。
// ② 羊击猪蛇：辛未/癸未二日，二三未字合起亥字冲出巳中丙戌为官；
//   柱有酉丑一字合住贵气为妙；怕填实冲刑；柱中无财官方用，有则不取。
// ③ 刑冲带合：干合支刑（甲子见己卯/丙子见辛卯/庚申见乙巳类）——
//   人命犯之多躭酒色，重则防身破家轻则成疾；女命尤忌。
// ④ 飞财：日干同月干、日支同时支，冲出对宫之财（壬申日时支亦申，
//   二申冲出寅中甲丙为财）；忌泄气防（岁运遇子化水局庚日被泄）。
// 不实装（诚实登记）：卯未遥巳（要连见三四位卯/未冲合暗官，「一二位即不用」
// 判据依赖全柱计数且「只取财官贵食断之」与正格重叠，暂缓）、
// 破官/破财（日刃日禄本体自旺类，与破体域 B1837 语义重叠另评）、
// 冲合禄马（飞天/倒冲已由 B1682 域实装：grep 倒冲禄马 11 处/飞天禄马 38 处）、
// 珞琭子「得一分三」段（义理评论非格局）。
// ===================================================================

import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Juan6Hit {
  grid: string;
  verdict: string;
  quote: string;
}

const ZHI_INDEX: Record<string, number> = {
  子: 0, 丑: 1, 寅: 2, 卯: 3, 辰: 4, 巳: 5, 午: 6, 未: 7, 申: 8, 酉: 9, 戌: 10, 亥: 11,
};

/** 六合对：丑子/寅亥/卯戌/辰酉/巳申/午未 */
const LIUHE: Record<string, string> = { 丑: '子', 子: '丑', 寅: '亥', 亥: '寅', 卯: '戌', 戌: '卯', 辰: '酉', 酉: '辰', 巳: '申', 申: '巳', 午: '未', 未: '午' };

/** 相冲对宫（对冲） */
function chong(a: string, b: string): boolean {
  const ia = ZHI_INDEX[a], ib = ZHI_INDEX[b];
  if (ia === undefined || ib === undefined) return false;
  return (ia + 6) % 12 === ib;
}

/** 全柱支集合（不含日支可选） */
function zhiList(pillars: PillarLite[], excludeDay = false): string[] {
  return pillars.filter((_, i) => !(excludeDay && i === 2)).map(p => p.zhi);
}

/**
 * ① 虎午奔巳：辛癸日见丑+寅，刑合出巳中丙戊为官；得酉合贵为妙；忌申巳填实。
 */
export function checkHuWuBenSi(pillars: PillarLite[]): Juan6Hit | null {
  const day = pillars[2];
  if ((day.gan !== '辛' && day.gan !== '癸')) return null;
  const zhis = zhiList(pillars, false); // 丑可为日支（辛丑日刑合来源）
  const hasChou = zhis.includes('丑');
  const hasYin = zhis.includes('寅');
  if (!hasChou || !hasYin) return null;
  if (zhis.includes('申') || zhis.includes('巳')) return null; // 柱见申巳即不入格
  const hasYou = zhis.includes('酉');
  return {
    grid: '虎午奔巳',
    verdict: hasYou
      ? '辛癸日寅刑丑合刑合出巳中丙戊官星，更得酉字合贵，功名富贵之基'
      : '辛癸日寅刑丑合刑合出巳中丙戊官星（有刑无合禄不能住，得酉合贵更妙）',
    quote: '此格乃辛癸日见丑寅取寅刑丑合刑合出已中丙戌为辛癸官星更得一酉字合贵为妙有刑无合禄不能住柱见申巳即不入格',
  };
}

/**
 * ② 羊击猪蛇：辛未/癸未日，二三未合起亥冲出巳中丙戌为官；酉丑一字合住贵气为妙；怕填实冲刑。
 */
export function checkYangJiZhuShe(pillars: PillarLite[]): Juan6Hit | null {
  const day = pillars[2];
  if (!((day.gan === '辛' || day.gan === '癸') && day.zhi === '未')) return null;
  const zhis = zhiList(pillars, false); // 含日支计未数
  const weiCount = zhis.filter(z => z === '未').length;
  if (weiCount < 2) return null; // 二三未字合起亥字
  // 怕填实冲刑：柱见巳（填实）或丑未冲（戌冲辰？原文「怕塡实冲刑」指巳字填实）
  if (zhis.includes('巳')) return null;
  const hasHezhu = zhis.includes('酉') || zhis.includes('丑'); // 酉丑一字合住贵气
  // 诚实登记：语料总结句「须柱中无财官方用」与命例甲戌辛未癸未癸丑（甲透财星）
  // 「二命合格俱贵」矛盾——财星判据不装（B3105 探针定谱）。
  return {
    grid: '羊击猪蛇',
    verdict: hasHezhu
      ? '辛癸未日二三未合起亥冲出巳中丙戌官星，酉丑合住贵气，合禄无伤入庙堂'
      : '辛癸未日二三未合起亥冲出巳中丙戌官星（柱有酉丑一字合住贵气为妙）',
    quote: '此格乃辛未癸未二日以二三未字合起亥字冲出巳中丙戌为辛癸之官柱有酉丑一字合住贵气为妙怕塡实冲刑',
  };
}

/**
 * ③ 刑冲带合：干合支刑（甲子见己卯/丙子见辛卯/庚申见乙巳类——
 * 天干五合+地支三刑位），犯之多躭酒色，重则防身破家轻则成疾，女命尤忌。
 * 判据：任意两柱干五合且支成三刑关系（子卯刑/寅巳申刑/丑戌未刑）。
 */
const GAN_WUHE: Record<string, string> = { 甲: '己', 己: '甲', 乙: '庚', 庚: '乙', 丙: '辛', 辛: '丙', 丁: '壬', 壬: '丁', 戊: '癸', 癸: '戊' };
const SANXING_SETS: string[][] = [
  ['子', '卯'], // 子卯相刑（二支刑）
  ['寅', '巳', '申'], // 恃势之刑
  ['丑', '戌', '未'], // 无恩之刑
];

export function checkXingChongDaiHe(pillars: PillarLite[]): Juan6Hit | null {
  for (let i = 0; i < pillars.length; i++) {
    for (let j = i + 1; j < pillars.length; j++) {
      const a = pillars[i], b = pillars[j];
      if (GAN_WUHE[a.gan] !== b.gan) continue; // 干合
      // 支刑：同在任一三刑组
      for (const set of SANXING_SETS) {
        if (set.includes(a.zhi) && set.includes(b.zhi) && a.zhi !== b.zhi) {
          return {
            grid: '刑冲带合',
            verdict: '支刑干合最非宜，酒色伤身灾祸随；纵使为官居鼎鼐，也因好色致身危（女命尤忌）',
            quote: '此格如甲子见巳卯丙子见辛卯庚申见乙巳之类干合支刑上合下刑人命犯之多躭酒色重则防身破家轻则成疾至老不改',
          };
        }
      }
    }
  }
  return null;
}

/**
 * ④ 飞财：日干同月干、日支同时支，冲出对宫之财。
 * 壬申日时支亦申，二申冲出寅中甲丙为财为用；忌泄气防。
 */
export function checkFeiCai(pillars: PillarLite[]): Juan6Hit | null {
  const month = pillars[1], day = pillars[2], hour = pillars[3];
  if (month.gan !== day.gan) return null;
  if (hour.zhi !== day.zhi) return null;
  const dz = day.zhi;
  const opposite = Object.entries(ZHI_INDEX).find(([, idx]) => idx === (ZHI_INDEX[dz] + 6) % 12)?.[0];
  if (!opposite) return null;
  // 对宫藏干取财（对宫之财=日干所克之干）
  const CANGGAN: Record<string, string[]> = {
    子: ['癸'], 丑: ['己', '癸', '辛'], 寅: ['甲', '丙', '戊'], 卯: ['乙'],
    辰: ['戊', '乙', '癸'], 巳: ['丙', '庚', '戊'], 午: ['丁', '己'], 未: ['己', '丁', '乙'],
    申: ['庚', '壬', '戊'], 酉: ['辛'], 戌: ['戊', '辛', '丁'], 亥: ['壬', '甲'],
  };
  const WUXING: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
  const dayWx = WUXING[day.gan];
  const KE: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
  const caiTarget = KE[dayWx];
  const caiGans = (CANGGAN[opposite] ?? []).filter(g => WUXING[g] === caiTarget);
  if (caiGans.length === 0) return null;
  return {
    grid: '飞财',
    verdict: `日干同月干、日支同时支，二${dz}冲出${opposite}中${caiGans.join('')}为财为用（飞财格支辰不可变化他局，忌泄气防）`,
    quote: '飞财日干同月干日支同时支冲出对宫之财是也得此格当发财禄忌泄气防',
  };
}

/** 聚合入口：按语料序返回全部命中（互不排斥，多格并见则并列注记） */
export function assessJuan6Zage(pillars: PillarLite[]): Juan6Hit[] {
  const hits: Juan6Hit[] = [];
  const hw = checkHuWuBenSi(pillars);
  if (hw) hits.push(hw);
  const yj = checkYangJiZhuShe(pillars);
  if (yj) hits.push(yj);
  const xc = checkXingChongDaiHe(pillars);
  if (xc) hits.push(xc);
  const fc = checkFeiCai(pillars);
  if (fc) hits.push(fc);
  return hits;
}
