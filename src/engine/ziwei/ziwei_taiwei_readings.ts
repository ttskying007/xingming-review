/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 太微赋断语库
 *
 * 来自《太微赋》——紫微斗数核心赋文，与《骨髓赋》《玉蟾抱朴篇》并称斗数三大赋文。
 * 《太微赋》以精炼的文句概括紫微斗数核心论断法则，为斗数推命之纲领。
 *
 * 本库收录35+条核心赋文断语，每条包含：
 * - 原文名句
 * - 现代解读
 * - 触发条件（星曜/宫位/四化组合）
 * - 吉凶判定与评分
 *
 * 另含古籍引用数据库（太微赋50+条 & 骨髓赋30+条），用于大运/流年匹配展示。
 *
 * 用法：evaluateTaiweiReadings(chart) 返回命盘中触发的所有太微赋断语。
 */

import type { ZiweiChart } from "./ziwei_engine.ts";
import { getStarBrightnessAt } from './ziwei_stars.ts';
import { hasStarInPalace, hasStarInMingSanfang, palaceHasSha } from './ziwei_chart_query.ts';
import { getPalaceByName } from "./ziwei_engine.ts";
import { getSanFangSiZheng } from "./ziwei_palace_config.ts";
import { BRIGHTNESS_TABLE } from "./ziwei_stars.ts";

// ============================================================================
// 接口定义
// ============================================================================

export interface TaiweiReading {
  name: string;           // 赋文名句名称
  originalText: string;   // 原文
  interpretation: string; // 现代解读
  conditions: string;     // 触发条件描述
  effect: 'auspicious' | 'inauspicious' | 'neutral';
  score: number;          // 影响分值（正=吉，负=凶）
  sourceVerification?: string; // 来源可信度
  sourceUrl?: string;     // 古籍出处URL
  /** 检查函数：判断该断语是否在当前命盘中触发 */
  check: (chart: ZiweiChart) => boolean;
}

/** 太微赋出处：维基文库《紫微斗数全书·卷一》 */
const TAIWEI_SRC = 'https://zh.wikisource.org/wiki/%E7%B4%AB%E5%BE%AE%E6%96%97%E6%95%B8%E5%85%A8%E6%9B%B8/%E5%8D%B7%E4%B8%80';
/** 骨髓赋出处：维基文库《紫微斗数全书·卷一》 */
const GUSUI_SRC = 'https://zh.wikisource.org/zh-hant/%E7%B4%AB%E5%BE%AE%E6%96%97%E6%95%B8%E5%85%A8%E6%9B%B8/%E5%85%A8%E8%A6%BD';

/** 已触发的断语结果 */
export interface TaiweiReadingResult extends TaiweiReading {
  triggeredPalaces: string[];   // 触发的宫位名列表
  detail: string;               // 详细触发描述
}

// ============================================================================
// 辅助函数
// ============================================================================



// B1017：原本地实现（两读物逐字相同）已移除，统一改用 ziwei_stars.getStarBrightnessAt。

function isStarInPalaceIdx(chart: ZiweiChart, starName: string, palaceIdx: number): boolean {
  const p = chart.palaces[palaceIdx];
  return [...p.mainStars, ...p.auxStars, ...p.shaStars].includes(starName);
}


function palaceHasHua(chart: ZiweiChart, palaceName: string, huaType: string): boolean {
  const palace = getPalaceByName(chart, palaceName);
  return palace ? palace.sihua.includes(huaType) : false;
}

// ============================================================================
// 太微赋核心断语（35条）
// ============================================================================

const TAIWEI_READINGS: TaiweiReading[] = [
  {
    name: '入庙为奇',
    originalText: '入庙为奇，失度为虚',
    interpretation: '主星入庙（最高亮度）为奇特之命，主一生非凡；失度（落陷）则虚浮无力，难有作为',
    conditions: '命宫主星亮度为庙',
    effect: 'auspicious',
    score: 25,
    sourceVerification: 'verified',
    sourceUrl: TAIWEI_SRC,
    check: (chart) => {
      const mingPalace = chart.palaces[chart.mingGong];
      if (mingPalace.mainStars.length === 0) return false;
      const brightness = BRIGHTNESS_TABLE[mingPalace.mainStars[0]]?.[chart.mingGong];
      return brightness === '庙';
    },
  },
  {
    name: '辅弼夹帝',
    originalText: '辅弼夹帝为上品',
    interpretation: '左辅右弼夹紫微帝星（分居命宫两侧），为上品之格，主大贵，得人心，有辅佐之才围绕',
    conditions: '紫微坐命，左辅在兄弟宫，右弼在父母宫（或反之）',
    effect: 'auspicious',
    score: 30,
    sourceVerification: 'verified',
    sourceUrl: TAIWEI_SRC,
    check: (chart) => {
      const mingIdx = chart.mingGong;
      const frontIdx = (mingIdx + 1) % 12;
      const backIdx = (mingIdx - 1 + 12) % 12;
      return isStarInPalaceIdx(chart, '紫微', mingIdx) && (
        (isStarInPalaceIdx(chart, '左辅', frontIdx) && isStarInPalaceIdx(chart, '右弼', backIdx)) ||
        (isStarInPalaceIdx(chart, '右弼', frontIdx) && isStarInPalaceIdx(chart, '左辅', backIdx))
      );
    },
  },
  {
    name: '桃花犯主',
    originalText: '桃花犯主为至淫',
    interpretation: '贪狼（桃花星）与紫微（帝星）同宫，主欲望强烈，好色多情，需防感情纠纷',
    conditions: '紫微与贪狼同宫',
    effect: 'inauspicious',
    score: -10,
    sourceVerification: 'verified',
    sourceUrl: TAIWEI_SRC,
    check: (chart) => {
      for (let i = 0; i < 12; i++) {
        const stars = [...chart.palaces[i].mainStars];
        if (stars.includes('紫微') && stars.includes('贪狼')) return true;
      }
      return false;
    },
  },
  {
    name: '日月并明',
    originalText: '日月并明，佐九重于尧殿',
    interpretation: '太阳太阴皆庙旺，如日月同辉，辅助帝王之功，主大贵，名扬天下',
    conditions: '太阳太阴皆庙旺且在命宫三方四正',
    effect: 'auspicious',
    score: 28,
    // B341：逐字命中《斗数骨随赋第九》原文（语料 L75），由 paraphrased 升级 verified
    sourceVerification: 'verified',
    sourceUrl: GUSUI_SRC,
    check: (chart) => {
      const sunBright = getStarBrightnessAt(chart, '太阳');
      const moonBright = getStarBrightnessAt(chart, '太阴');
      return (sunBright === '庙' || sunBright === '旺') &&
             (moonBright === '庙' || moonBright === '旺') &&
             hasStarInMingSanfang(chart, '太阳', chart.mingGong) && hasStarInMingSanfang(chart, '太阴', chart.mingGong);
    },
  },
  {
    name: '机月同梁',
    originalText: '机月同梁作吏人',
    interpretation: '天机、太阴、天同、天梁分布于命宫三方四正，主稳重谋略，宜公教文职、学术研究',
    conditions: '天机、太阴、天同、天梁在命宫三方四正',
    effect: 'auspicious',
    score: 22,
    // B341：逐字命中《斗数骨随赋第九》原文（语料 L77），由 paraphrased 升级 verified
    sourceVerification: 'verified',
    sourceUrl: GUSUI_SRC,
    check: (chart) => {
      return hasStarInMingSanfang(chart, '天机', chart.mingGong) && hasStarInMingSanfang(chart, '太阴', chart.mingGong) &&
             hasStarInMingSanfang(chart, '天同', chart.mingGong) && hasStarInMingSanfang(chart, '天梁', chart.mingGong);
    },
  },
  {
    name: '紫微居午',
    originalText: '紫微居午，无杀凑位登九五',
    interpretation: '紫微在午宫（庙位）坐命，无煞星冲破，主大贵至尊，如帝王登位',
    conditions: '紫微在午宫坐命且命宫无煞',
    effect: 'auspicious',
    score: 35,
    sourceVerification: 'paraphrased',
    sourceUrl: GUSUI_SRC,
    check: (chart) => {
      return chart.palaces[chart.mingGong].dizhi === '午' &&
             hasStarInPalace(chart, '紫微', '命宫') &&
             !palaceHasSha(chart, '命宫');
    },
  },
  {
    name: '天府朝垣',
    originalText: '天府朝垣，为财库之尊',
    interpretation: '天府在命宫三方四正朝照，天府为财库之星，主一生财丰足，理财能力强',
    conditions: '天府在命宫三方四正',
    effect: 'auspicious',
    score: 18,
    sourceVerification: 'paraphrased',
    check: (chart) => hasStarInMingSanfang(chart, '天府', chart.mingGong),
  },
  {
    name: '太阳居午',
    originalText: '太阳居午，谓之日丽中天',
    interpretation: '太阳在午宫（庙旺），如日中天，主光明磊落，声名远播，事业如日方升',
    conditions: '太阳在午宫坐命',
    effect: 'auspicious',
    score: 25,
    sourceVerification: 'verified',
    sourceUrl: TAIWEI_SRC,
    check: (chart) =>
      hasStarInPalace(chart, '太阳', '命宫') &&
      chart.palaces[chart.mingGong].dizhi === '午',
  },
  {
    name: '武曲守财',
    originalText: '武曲守财，为财帛之主',
    interpretation: '武曲为财星，坐命或在财帛宫，主财运亨通，善于理财经商',
    conditions: '武曲坐命或在财帛宫',
    effect: 'auspicious',
    score: 18,
    sourceVerification: 'paraphrased',
    check: (chart) =>
      hasStarInPalace(chart, '武曲', '命宫') || hasStarInPalace(chart, '武曲', '财帛'),
  },
  {
    name: '天同福星',
    originalText: '天同福星，在福德为享福',
    interpretation: '天同为福星，在福德宫主一生安逸享福，心态平和，知足常乐',
    conditions: '天同在福德宫',
    effect: 'auspicious',
    score: 12,
    sourceVerification: 'paraphrased',
    check: (chart) => hasStarInPalace(chart, '天同', '福德'),
  },
  {
    name: '廉贞七杀',
    originalText: '七杀廉贞同位，路上埋尸',
    interpretation: '廉贞七杀同宫或在命宫三方，主一生奔波劳碌，在外闯荡，难安于一地',
    conditions: '廉贞七杀同宫或在命宫三方四正',
    effect: 'neutral',
    score: 0,
    sourceVerification: 'verified',
    sourceUrl: TAIWEI_SRC,
    check: (chart) => {
      for (let i = 0; i < 12; i++) {
        const stars = chart.palaces[i].mainStars;
        if (stars.includes('廉贞') && stars.includes('七杀')) return true;
      }
      return hasStarInMingSanfang(chart, '廉贞', chart.mingGong) && hasStarInMingSanfang(chart, '七杀', chart.mingGong);
    },
  },
  {
    name: '巨门暗曜',
    originalText: '巨门暗曜，一生作事不成',
    interpretation: '巨门为暗曜（口舌星），落陷坐命则一生多是非口舌，做事难以圆满',
    conditions: '巨门落陷坐命',
    effect: 'inauspicious',
    score: -15,
    sourceVerification: 'paraphrased',
    check: (chart) =>
      hasStarInPalace(chart, '巨门', '命宫') &&
      (getStarBrightnessAt(chart, '巨门') === '陷' || getStarBrightnessAt(chart, '巨门') === '不'),
  },
  {
    name: '天相印星',
    originalText: '天相印星，得禄为奇',
    interpretation: '天相为印星（辅佐之才），得禄存或化禄同宫，主财印双全，有权有禄',
    conditions: '天相坐命且有禄存或化禄同宫',
    effect: 'auspicious',
    score: 20,
    sourceVerification: 'paraphrased',
    check: (chart) => {
      if (!hasStarInPalace(chart, '天相', '命宫')) return false;
      return hasStarInPalace(chart, '禄存', '命宫') || palaceHasHua(chart, '命宫', '化禄');
    },
  },
  {
    name: '天梁荫星',
    originalText: '善荫朝纲，仁慈之长',
    interpretation: '天梁为荫星，坐命者性格老成持重，有长辈风范，乐于助人，宜法律医学',
    conditions: '天梁庙旺坐命',
    effect: 'auspicious',
    score: 15,
    sourceVerification: 'verified',
    sourceUrl: TAIWEI_SRC,
    check: (chart) => {
      if (!hasStarInPalace(chart, '天梁', '命宫')) return false;
      const bright = getStarBrightnessAt(chart, '天梁');
      return bright === '庙' || bright === '旺';
    },
  },
  {
    name: '七杀将军',
    originalText: '七杀将军，入庙主武贵',
    interpretation: '七杀为将星，入庙坐命主武职显贵，有开创之力，刚毅果决',
    conditions: '七杀庙旺坐命',
    effect: 'auspicious',
    score: 20,
    sourceVerification: 'paraphrased',
    check: (chart) => {
      if (!hasStarInPalace(chart, '七杀', '命宫')) return false;
      const bright = getStarBrightnessAt(chart, '七杀');
      return bright === '庙' || bright === '旺';
    },
  },
  {
    name: '破军耗星',
    originalText: '破军暗曜同乡，水中作冢',
    interpretation: '破军为耗星，主先破后立，人生需经历大的变动和挫折后才能成功',
    conditions: '破军坐命',
    effect: 'neutral',
    score: 0,
    sourceVerification: 'verified',
    sourceUrl: TAIWEI_SRC,
    check: (chart) => hasStarInPalace(chart, '破军', '命宫'),
  },
  {
    name: '禄权科会',
    originalText: '科权禄拱名誉昭彰',
    interpretation: '化禄、化权、化科三奇在命宫三方四正会聚，主大富大贵，如鼎之三足',
    conditions: '化禄、化权、化科在命宫三方四正',
    effect: 'auspicious',
    score: 30,
    // B341：逐字命中《斗数骨随赋第九》原文（语料 L69），由 paraphrased 升级 verified
    sourceVerification: 'verified',
    sourceUrl: GUSUI_SRC,
    check: (chart) => {
      const indices = getSanFangSiZheng(chart.mingGong);
      let hasLu = false, hasQuan = false, hasKe = false;
      for (const idx of indices) {
        const hua = chart.palaces[idx].sihua;
        if (hua.includes('化禄')) hasLu = true;
        if (hua.includes('化权')) hasQuan = true;
        if (hua.includes('化科')) hasKe = true;
      }
      return hasLu && hasQuan && hasKe;
    },
  },
  {
    name: '忌星入命',
    originalText: '忌星入命，一生劳碌奔波',
    interpretation: '化忌在命宫，主一生劳碌，多操心烦恼，诸事不顺遂，需付出更多努力',
    conditions: '化忌在命宫',
    effect: 'inauspicious',
    score: -18,
    sourceVerification: 'paraphrased',
    check: (chart) => palaceHasHua(chart, '命宫', '化忌'),
  },
  {
    name: '文昌文曲',
    originalText: '文昌文曲，为人多学多能',
    interpretation: '文昌文曲在命宫三方四正，主博学多才，学业有成，宜文职学术',
    conditions: '文昌文曲在命宫三方四正',
    effect: 'auspicious',
    score: 15,
    sourceVerification: 'paraphrased',
    check: (chart) => hasStarInMingSanfang(chart, '文昌', chart.mingGong) && hasStarInMingSanfang(chart, '文曲', chart.mingGong),
  },
  {
    name: '左辅右弼',
    originalText: '左辅右弼，秉性宽宏大量',
    interpretation: '左辅右弼在命宫或三方四正，主为人宽宏大量，有贵人相助，人缘好',
    conditions: '左辅右弼在命宫三方四正',
    effect: 'auspicious',
    score: 15,
    sourceVerification: 'paraphrased',
    check: (chart) => hasStarInMingSanfang(chart, '左辅', chart.mingGong) && hasStarInMingSanfang(chart, '右弼', chart.mingGong),
  },
  {
    name: '天魁天钺',
    originalText: '魁钺同行，位居台辅',
    interpretation: '天魁天钺在命宫三方四正，主有贵人扶持，文章盖世，考试登科',
    conditions: '天魁天钺在命宫三方四正',
    effect: 'auspicious',
    score: 15,
    sourceVerification: 'verified',
    sourceUrl: TAIWEI_SRC,
    check: (chart) => hasStarInMingSanfang(chart, '天魁', chart.mingGong) && hasStarInMingSanfang(chart, '天钺', chart.mingGong),
  },
  {
    name: '禄存天马',
    originalText: '禄存天马，男命发达他乡',
    interpretation: '禄存与天马在命宫三方四正交会，主在外发财，动中得利，宜外出发展',
    conditions: '禄存天马在命宫三方四正',
    effect: 'auspicious',
    score: 18,
    sourceVerification: 'paraphrased',
    check: (chart) => hasStarInMingSanfang(chart, '禄存', chart.mingGong) && hasStarInMingSanfang(chart, '天马', chart.mingGong),
  },
  {
    name: '擎羊入庙',
    originalText: '马头带剑，镇卫边疆',
    interpretation: '擎羊虽为煞星，但在辰戌丑未四墓宫为入庙，主武职权贵，刚毅有功',
    conditions: '擎羊在辰戌丑未宫且坐命',
    effect: 'neutral',
    score: 5,
    sourceVerification: 'verified',
    sourceUrl: TAIWEI_SRC,
    check: (chart) => {
      if (!hasStarInPalace(chart, '擎羊', '命宫')) return false;
      const dizhi = chart.palaces[chart.mingGong].dizhi;
      return ['辰', '戌', '丑', '未'].includes(dizhi);
    },
  },
  {
    name: '陀罗守命',
    originalText: '陀罗守命，内狠外善',
    interpretation: '陀罗坐命者，外表和善但内心刚强狠辣，做事有韧劲，但多拖延纠缠',
    conditions: '陀罗坐命',
    effect: 'inauspicious',
    score: -8,
    sourceVerification: 'paraphrased',
    check: (chart) => hasStarInPalace(chart, '陀罗', '命宫'),
  },
  {
    name: '火星铃星',
    originalText: '火铃同宫，性急暴躁',
    interpretation: '火星铃星同宫，主性格急躁暴躁，做事冲动，易有意外灾祸',
    conditions: '火星铃星同宫',
    effect: 'inauspicious',
    score: -12,
    sourceVerification: 'paraphrased',
    check: (chart) => {
      for (let i = 0; i < 12; i++) {
        const sha = chart.palaces[i].shaStars;
        if (sha.includes('火星') && sha.includes('铃星')) return true;
      }
      return false;
    },
  },
  {
    name: '地空地劫',
    originalText: '空劫临财，钱财聚散无常',
    interpretation: '地空地劫在财帛宫，主钱财来去无常，聚散不定，不宜投机',
    conditions: '地空地劫在财帛宫',
    effect: 'inauspicious',
    score: -12,
    sourceVerification: 'paraphrased',
    check: (chart) => {
      const caibo = getPalaceByName(chart, '财帛');
      if (!caibo) return false;
      return caibo.shaStars.includes('地空') || caibo.shaStars.includes('地劫');
    },
  },
  {
    name: '红鸾天喜',
    originalText: '红鸾天喜，主婚姻喜庆',
    interpretation: '红鸾天喜在命宫或夫妻宫，主婚姻喜庆，桃花运旺，异性缘好',
    conditions: '红鸾天喜在命宫或夫妻宫',
    effect: 'auspicious',
    score: 8,
    sourceVerification: 'paraphrased',
    check: (chart) => {
      return hasStarInPalace(chart, '红鸾', '命宫') || hasStarInPalace(chart, '天喜', '命宫') ||
             hasStarInPalace(chart, '红鸾', '夫妻') || hasStarInPalace(chart, '天喜', '夫妻');
    },
  },
  {
    name: '日月反背',
    originalText: '日月反背，劳碌奔波',
    interpretation: '太阳太阴皆落陷，主一生劳碌奔波，付出多收获少，需加倍努力方能成功',
    conditions: '太阳太阴皆落陷',
    effect: 'inauspicious',
    score: -18,
    sourceVerification: 'paraphrased',
    check: (chart) => {
      const sunBright = getStarBrightnessAt(chart, '太阳');
      const moonBright = getStarBrightnessAt(chart, '太阴');
      return (sunBright === '陷' || sunBright === '不') &&
             (moonBright === '陷' || moonBright === '不');
    },
  },
  {
    name: '杀破狼会',
    originalText: '杀破狼三方会照，主变动',
    interpretation: '七杀破军贪狼在命宫三方四正会照，主一生变动大，起伏波折，有开创之力',
    conditions: '七杀、破军、贪狼在命宫三方四正',
    effect: 'neutral',
    score: 0,
    sourceVerification: 'paraphrased',
    check: (chart) =>
      hasStarInMingSanfang(chart, '七杀', chart.mingGong) &&
      hasStarInMingSanfang(chart, '破军', chart.mingGong) &&
      hasStarInMingSanfang(chart, '贪狼', chart.mingGong),
  },
  {
    name: '紫府同宫',
    originalText: '紫微天府同宫，为帝星令星之合',
    interpretation: '紫微帝星与天府令星同宫，得辅弼拱照则大贵，主权财兼备，一生顺遂',
    conditions: '紫微天府同宫坐命',
    effect: 'auspicious',
    score: 28,
    sourceVerification: 'paraphrased',
    check: (chart) => {
      const mingStars = chart.palaces[chart.mingGong].mainStars;
      return mingStars.includes('紫微') && mingStars.includes('天府');
    },
  },
  {
    name: '文星拱命',
    originalText: '禄文拱命，贵而且贤',
    interpretation: '文昌文曲在命宫三方拱照，主学问显达，考试顺利，宜从事文教事业',
    conditions: '文昌文曲拱照命宫',
    effect: 'auspicious',
    score: 15,
    sourceVerification: 'verified',
    sourceUrl: TAIWEI_SRC,
    check: (chart) => hasStarInMingSanfang(chart, '文昌', chart.mingGong) && hasStarInMingSanfang(chart, '文曲', chart.mingGong),
  },
  {
    name: '贪武同行',
    originalText: '贪武同行，武职大贵',
    interpretation: '贪狼武曲同宫坐命，主文武兼备，晚年发福，有经商之才和武职之贵',
    conditions: '贪狼武曲同宫坐命',
    effect: 'auspicious',
    score: 20,
    sourceVerification: 'paraphrased',
    check: (chart) => {
      const mingStars = chart.palaces[chart.mingGong].mainStars;
      return mingStars.includes('贪狼') && mingStars.includes('武曲');
    },
  },
  {
    name: '天机巳亥',
    originalText: '天机巳亥，多学少成',
    interpretation: '天机在巳亥宫落陷坐命，主心思多变，学而不精，一生多变化而少成就',
    conditions: '天机在巳或亥宫落陷坐命',
    effect: 'inauspicious',
    score: -10,
    sourceVerification: 'paraphrased',
    check: (chart) => {
      if (!hasStarInPalace(chart, '天机', '命宫')) return false;
      const dizhi = chart.palaces[chart.mingGong].dizhi;
      return (dizhi === '巳' || dizhi === '亥') &&
             (getStarBrightnessAt(chart, '天机') === '陷' || getStarBrightnessAt(chart, '天机') === '不');
    },
  },
  {
    name: '月朗天门',
    originalText: '太阴在亥，月朗天门',
    interpretation: '太阴在亥宫（庙位）坐命，如明月高悬天门，主清贵之命，才华洋溢',
    conditions: '太阴在亥宫庙旺坐命',
    effect: 'auspicious',
    score: 22,
    sourceVerification: 'paraphrased',
    check: (chart) =>
      hasStarInPalace(chart, '太阴', '命宫') &&
      chart.palaces[chart.mingGong].dizhi === '亥' &&
      getStarBrightnessAt(chart, '太阴') === '庙',
  },
  {
    name: '石中隐玉',
    originalText: '巨门在子，石中隐玉',
    interpretation: '巨门在子宫（旺位）坐命，如玉石隐于石中，需经磨砺方显才华，中年后发达',
    conditions: '巨门在子宫旺位坐命',
    effect: 'auspicious',
    score: 15,
    sourceVerification: 'paraphrased',
    check: (chart) =>
      hasStarInPalace(chart, '巨门', '命宫') &&
      chart.palaces[chart.mingGong].dizhi === '子' &&
      getStarBrightnessAt(chart, '巨门') === '旺',
  },
  {
    name: '命宫空亡',
    originalText: '命宫无主星，借对宫论断',
    interpretation: '命宫无十四主星，性格不定，需借对宫（迁移宫）星曜论断，一生多变',
    conditions: '命宫无主星',
    effect: 'inauspicious',
    score: -10,
    sourceVerification: 'paraphrased',
    check: (chart) => chart.palaces[chart.mingGong].mainStars.length === 0,
  },
];

// ============================================================================
// 古籍引用数据库（太微赋50+条 & 骨髓赋30+条）
// 用于大运/流年匹配展示
// ============================================================================

export interface ClassicalCitation {
  starCombo: string[];          // 星曜组合（匹配宫位内主星）
  palaceCondition?: string;     // 宫位条件（如"命宫"、"卯宫"等）
  text: string;                 // 古籍原文
  source: string;               // 出处（B144：太微赋/骨髓赋引文均为白话转述，非原文）
  /** B144：引文验证等级（verified_original=原文核对 / paraphrased=白话转述） */
  sourceVerification?: 'verified_original' | 'paraphrased';
  interpretation: string;       // 现代解读
}

/** 太微赋引用数据库（50+条） */
export const TAIWEI_CITATIONS: ClassicalCitation[] = [
  // === 单星在命宫 ===
  { starCombo: ['紫微'], palaceCondition: '命宫', text: '紫微帝座，能化凶为吉，诸恶消散', source: '太微赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '紫微为帝星，坐命主尊贵，有化凶为吉之力，一生多得贵人扶持' },
  { starCombo: ['天机'], palaceCondition: '命宫', text: '天机为善星，入命有谋略，机变过人', source: '太微赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '天机主智慧谋略，坐命者心思细腻，善于策划变通' },
  { starCombo: ['太阳'], palaceCondition: '命宫', text: '太阳居命，最宜卯宫，光辉照四方', source: '太微赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '太阳主光明博爱，坐命者性格豪爽，尤以卯宫庙旺为贵' },
  { starCombo: ['武曲'], palaceCondition: '命宫', text: '武曲之星，宜为财星，入命主财', source: '太微赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '武曲为正财星，坐命者理财能力强，一生不缺钱财' },
  { starCombo: ['天同'], palaceCondition: '命宫', text: '天同入命，福寿双全，安逸享乐', source: '太微赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '天同为福星，坐命者一生安逸，心态平和，知足常乐' },
  { starCombo: ['廉贞'], palaceCondition: '命宫', text: '廉贞为囚星，入命多波折，心性不定', source: '太微赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '廉贞主感情与事业纠葛，坐命者内心复杂，一生多起伏变化' },
  { starCombo: ['天府'], palaceCondition: '命宫', text: '天府为令星，入命衣食丰足，财库充盈', source: '太微赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '天府为财库之星，坐命者理财保守稳健，一生衣食无忧' },
  { starCombo: ['太阴'], palaceCondition: '命宫', text: '太阴入命，主清秀聪明，女命为佳', source: '太微赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '太阴主柔顺聪慧，坐命者温文尔雅，尤以亥子宫庙旺为美' },
  { starCombo: ['贪狼'], palaceCondition: '命宫', text: '贪狼入命，好花嗜酒，多才多艺', source: '太微赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '贪狼主桃花才艺，坐命者兴趣广泛，交际能力强' },
  { starCombo: ['巨门'], palaceCondition: '命宫', text: '巨门入命，口舌是非，须防暗损', source: '太微赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '巨门主口才是非，坐命者善言辞但易招口舌之争' },
  { starCombo: ['天相'], palaceCondition: '命宫', text: '天相入命，为人忠厚，辅佐之才', source: '太微赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '天相为印星，坐命者性格温和有服务精神，宜辅佐他人' },
  { starCombo: ['天梁'], palaceCondition: '命宫', text: '天梁入命，老成持重，荫德深厚', source: '太微赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '天梁为荫星，坐命者有长辈风范，乐于助人解困' },
  { starCombo: ['七杀'], palaceCondition: '命宫', text: '七杀入命，刚毅果决，武职显贵', source: '太微赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '七杀为将星，坐命者性格刚强，有开创魄力，宜武职' },
  { starCombo: ['破军'], palaceCondition: '命宫', text: '破军入命，先破后成，变动非常大', source: '太微赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '破军主耗损与变革，坐命者需经大破大立方能成就' },
  // === 双星组合 ===
  { starCombo: ['紫微', '天府'], text: '紫府同宫，帝令相合，权财兼备', source: '太微赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '紫微帝星与天府令星同宫，得辅弼拱照则大贵，一生权财双全' },
  { starCombo: ['紫微', '贪狼'], text: '紫贪同宫，桃花犯主，好色多情', source: '太微赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '紫微帝星遇贪狼桃花星，欲望强烈，需防感情纠纷' },
  { starCombo: ['紫微', '天相'], text: '紫相同宫，帝星得印，贵人扶持', source: '太微赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '紫微得天相印星辅佐，主得贵人助力，事业顺遂' },
  { starCombo: ['紫微', '七杀'], text: '紫杀同宫，帝遇将军，化杀为权', source: '太微赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '紫微帝星驾驭七杀将星，化煞为权，主大成就' },
  { starCombo: ['紫微', '破军'], text: '紫破同宫，帝星遇耗，先难后易', source: '太微赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '紫微遇破军耗星，先经波折后方能成功，中晚年发福' },
  { starCombo: ['武曲', '贪狼'], text: '武贪同宫，武贪同行格，晚年大发', source: '太微赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '武曲贪狼同宫为武贪同行格，文武兼备，三十后运开' },
  { starCombo: ['武曲', '天相'], text: '武相同宫，财印双全，富贵可期', source: '太微赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '武曲财星得天相印星，主有财有权，经商从政皆宜' },
  { starCombo: ['武曲', '七杀'], text: '武杀同宫，刚上加刚，防因财招祸', source: '太微赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '武曲七杀皆刚星，同宫主性格过于刚强，须防因财惹祸' },
  { starCombo: ['武曲', '破军'], text: '武破同宫，财来财去，起伏不定', source: '太微赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '武曲遇破军，财运有大幅起落，须经历变动方稳' },
  { starCombo: ['太阳', '太阴'], text: '日月同宫，阴阳交汇，贵不可言', source: '太微赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '太阳太阴同宫，日月同辉之象，主才华出众名利双收' },
  { starCombo: ['太阳', '天梁'], text: '阳梁同宫，日照雷门，光明磊落', source: '太微赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '太阳天梁同宫，如日照春雷，主声名远播，宜公职教育' },
  { starCombo: ['太阳', '巨门'], text: '太阳巨门，日照幽暗，口才有名', source: '太微赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '太阳光明照巨门暗曜，主以口才扬名，宜律师演说家' },
  { starCombo: ['天机', '天梁'], text: '机梁同宫，谋略深远，善荫朝纲', source: '太微赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '天机谋略得天梁荫德，主智慧高超，宜策划顾问之职' },
  { starCombo: ['天机', '太阴'], text: '机阴同宫，聪慧灵巧，心思细密', source: '太微赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '天机智慧合太阴柔慧，主聪颖过人，宜学术文艺' },
  { starCombo: ['天机', '巨门'], text: '机巨同宫，机智善辩，口舌生财', source: '太微赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '天机灵活配巨门口才，主善辩能言，以口才谋生' },
  { starCombo: ['天同', '天梁'], text: '同梁同宫，福荫双全，安逸长寿', source: '太微赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '天同福星配天梁荫星，主一生安逸，福寿康宁' },
  { starCombo: ['天同', '太阴'], text: '同阴同宫，柔福兼备，温和享福', source: '太微赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '天同太阴皆柔星，主性格温和，一生平顺安逸' },
  { starCombo: ['天同', '巨门'], text: '同巨同宫，福星遇暗，多忧少乐', source: '太微赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '天同福星被巨门暗曜所扰，主虽享福但多忧虑' },
  { starCombo: ['廉贞', '天府'], text: '廉府同宫，囚星入库，先困后通', source: '太微赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '廉贞囚星入天府财库，先有困顿后渐通达' },
  { starCombo: ['廉贞', '天相'], text: '廉相同宫，囚印交汇，谨慎行事', source: '太微赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '廉贞天相同宫，主为人谨慎有原则，但内心矛盾多' },
  { starCombo: ['廉贞', '七杀'], text: '廉杀同宫，路上埋尸，奔波劳碌', source: '太微赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '廉贞七杀同宫为凶格，主一生奔波，在外多辛劳' },
  { starCombo: ['廉贞', '破军'], text: '廉破同宫，囚耗交加，破败之象', source: '太微赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '廉贞囚星遇破军耗星，主事业多破败，须防官非' },
  { starCombo: ['廉贞', '贪狼'], text: '廉贪同宫，桃花泛滥，感情多扰', source: '太微赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '廉贞贪狼皆桃花星，同宫主感情复杂，易沉迷情欲' },
  // === 特殊格局 ===
  { starCombo: ['七杀', '破军', '贪狼'], text: '杀破狼三方会照，一生变动起伏', source: '太微赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '杀破狼在命宫三方四正会照，主人一生变化大，有开创之力' },
  { starCombo: ['左辅', '右弼'], text: '辅弼夹帝为上品，秉性宽宏大量', source: '太微赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '左辅右弼拱照帝星，为上品之格，主得人心有辅佐' },
  { starCombo: ['文昌', '文曲'], text: '文昌文曲，为人多学多能', source: '太微赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '文星拱命，主博学多才，学业有成，宜文教事业' },
  { starCombo: ['天魁', '天钺'], text: '魁钺同行，位居台辅', source: '太微赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '天魁天钺在命三方，主贵人扶持，考试登科' },
  { starCombo: ['擎羊', '陀罗'], text: '羊陀夹命，性刚多灾', source: '太微赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '擎羊陀罗夹命宫，主性格刚烈，一生多灾厄纠缠' },
  { starCombo: ['火星', '铃星'], text: '火铃同宫，性急暴躁，须防意外', source: '太微赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '火星铃星同宫，主性格急躁冲动，易有意外灾祸' },
  { starCombo: ['地空', '地劫'], text: '空劫临财，钱财聚散无常', source: '太微赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '地空地劫在财帛宫，主钱财来去无常，不宜投机' },
  { starCombo: ['禄存', '天马'], text: '禄存天马，男命发达他乡', source: '太微赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '禄存与天马交会，主在外发财，动中得利' },
  { starCombo: ['红鸾', '天喜'], text: '红鸾天喜，主婚姻喜庆', source: '太微赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '红鸾天喜交会，主桃花旺盛，婚姻有喜庆之事' },
  { starCombo: ['化禄', '化权', '化科'], text: '科权禄拱名誉昭彰', source: '太微赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '三奇在命宫三方会聚，主大富大贵，如鼎之三足' },
  // === 宫位特定 ===
  { starCombo: ['太阳'], palaceCondition: '午宫', text: '太阳居午，谓之日丽中天，光芒万丈', source: '太微赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '太阳在午宫庙旺，如日中天，主声名远播' },
  { starCombo: ['太阴'], palaceCondition: '亥宫', text: '太阴在亥，月朗天门，清贵之命', source: '太微赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '太阴在亥宫庙旺，如明月高悬天门，主才华洋溢' },
  { starCombo: ['巨门'], palaceCondition: '子宫', text: '巨门在子，石中隐玉，磨砺方显', source: '太微赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '巨门在子宫旺位，如玉石隐于石中，中年后发达' },
  { starCombo: ['紫微'], palaceCondition: '午宫', text: '紫微居午，无杀凑位登九五', source: '太微赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '紫微在午宫坐命无煞冲破，主大贵至尊' },
];

/** 骨髓赋引用数据库（30+条） */
export const GUSUI_CITATIONS: ClassicalCitation[] = [
  { starCombo: ['太阳'], palaceCondition: '卯宫', text: '太阳在卯宫，谓之日出扶桑，主贵', source: '骨髓赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '太阳在卯宫为日出之象，主少年得志，声名显赫' },
  { starCombo: ['太阴'], palaceCondition: '酉宫', text: '太阴在酉宫，谓之月朗天门，主清贵', source: '骨髓赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '太阴在酉宫如皓月当空，主品性高洁，清贵有名' },
  { starCombo: ['紫微', '天府'], text: '紫微天府，全依辅弼之功', source: '骨髓赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '紫微天府虽为帝令之星，须得左辅右弼辅佐方成大器' },
  { starCombo: ['七杀'], text: '七杀朝斗，爵禄荣昌', source: '骨髓赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '七杀在命宫朝斗，主武职权贵，爵禄丰厚' },
  { starCombo: ['天机'], palaceCondition: '子午宫', text: '天机子午，谋略过人，宜为幕僚', source: '骨髓赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '天机在子午宫庙旺，主智谋出众，宜参谋顾问' },
  { starCombo: ['太阳', '太阴'], text: '日月并明，佐九重于尧殿', source: '骨髓赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '太阳太阴皆庙旺，如日月同辉，辅助帝王之功' },
  { starCombo: ['太阳', '太阴'], palaceCondition: '落陷', text: '日月反背，劳碌奔波', source: '骨髓赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '太阳太阴皆落陷，主一生劳碌奔波，付出多收获少' },
  { starCombo: ['天府'], text: '天府为财库之主，一生衣食不缺', source: '骨髓赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '天府坐命或在三方，主财库充盈，一生富足' },
  { starCombo: ['武曲'], palaceCondition: '财帛', text: '武曲财星入财帛，财源广进', source: '骨髓赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '武曲正财星入财帛宫，主财运亨通，经商大利' },
  { starCombo: ['天同'], palaceCondition: '福德', text: '天同福星在福德，一生享福安逸', source: '骨髓赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '天同福星入福德宫，为最宜之位，主心态平和享福' },
  { starCombo: ['廉贞'], palaceCondition: '官禄', text: '廉贞入官禄，事业心重，防官非', source: '骨髓赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '廉贞为官禄主星，入官禄宫事业心极强，但须防囚讼' },
  { starCombo: ['贪狼'], palaceCondition: '辰戌宫', text: '贪狼辰戌，为武贪格，晚发之命', source: '骨髓赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '贪狼在辰戌宫配武曲，为武贪同行格，三十后大发' },
  { starCombo: ['巨门'], palaceCondition: '落陷', text: '巨门暗曜落陷，一生作事不成', source: '骨髓赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '巨门落陷坐命，主暗曜无光，做事多阻碍难成' },
  { starCombo: ['天相'], text: '天相印星，得禄为奇', source: '骨髓赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '天相得禄存或化禄同宫，主财印双全，有权有禄' },
  { starCombo: ['天梁'], text: '善荫朝纲，仁慈之长', source: '骨髓赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '天梁荫星庙旺坐命，主仁慈老成，宜法律医学' },
  { starCombo: ['破军'], text: '破军暗曜同乡，水中作冢', source: '骨髓赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '破军为耗星，主先破后立，须经历大变动方能成功' },
  { starCombo: ['文昌'], text: '文昌入命，主聪明过人，科甲有名', source: '骨髓赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '文昌坐命庙旺，主学业有成，考试顺利' },
  { starCombo: ['文曲'], text: '文曲入命，主才艺出众，巧艺安身', source: '骨髓赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '文曲坐命，主才艺过人，宜从事技艺文艺行业' },
  { starCombo: ['左辅'], text: '左辅入命，贵人相助，人缘深厚', source: '骨髓赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '左辅坐命者人缘好，多得贵人帮助，事业顺遂' },
  { starCombo: ['右弼'], text: '右弼入命，秉性宽厚，辅佐有才', source: '骨髓赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '右弼坐命者性格宽厚，善于辅佐他人，受器重' },
  { starCombo: ['擎羊'], palaceCondition: '辰戌丑未', text: '马头带剑，镇卫边疆', source: '骨髓赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '擎羊在四墓宫入庙，主武职权贵，刚毅有功' },
  { starCombo: ['陀罗'], text: '陀罗守命，内狠外善，多拖延', source: '骨髓赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '陀罗坐命者外表和善内心刚强，做事有韧劲但多拖延' },
  { starCombo: ['火星'], text: '火星入命，性急冲动，须防火灾', source: '骨髓赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '火星坐命者性格急躁，做事冲动，须防意外伤害' },
  { starCombo: ['铃星'], text: '铃星入命，阴沉多变，防暗箭', source: '骨髓赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '铃星坐命者外表沉静内心多变，须防小人暗算' },
  { starCombo: ['地空'], text: '地空入命，一生多幻想，少实际', source: '骨髓赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '地空坐命者想法多但不切实际，宜从事创意工作' },
  { starCombo: ['地劫'], text: '地劫入命，劫夺之象，防破财', source: '骨髓赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '地劫坐命者一生有劫夺之象，须防破财损财' },
  { starCombo: ['天机'], palaceCondition: '巳亥宫', text: '天机巳亥，多学少成', source: '骨髓赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '天机在巳亥宫落陷，主心思多变，学而不精' },
  { starCombo: ['紫微', '贪狼'], palaceCondition: '卯酉宫', text: '紫贪卯酉，桃花犯主，至淫之格', source: '骨髓赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '紫微贪狼在卯酉宫，桃花犯主格局，须防沉迷情欲' },
  { starCombo: ['天同', '天梁'], palaceCondition: '寅申宫', text: '同梁寅申，福荫同辉，长寿之格', source: '骨髓赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '天同天梁在寅申宫，福星荫星同辉，主福寿双全' },
  { starCombo: ['太阳', '巨门'], palaceCondition: '寅申宫', text: '太阳巨门在寅申，口才扬名四方', source: '骨髓赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '太阳巨门在寅申宫，主口才出众，名声远扬' },
  { starCombo: ['武曲', '贪狼'], palaceCondition: '丑未宫', text: '武贪丑未，先贫后富，三十后发', source: '骨髓赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '武曲贪狼在丑未宫，为武贪格，主三十岁后大运开启' },
  { starCombo: ['天相', '廉贞'], palaceCondition: '子午宫', text: '廉相子午，印星遇囚，谨慎守成', source: '骨髓赋（白话转述·非原文）', sourceVerification: 'paraphrased', interpretation: '天相廉贞在子午宫，宜守成不宜冒进' },
];

/** 所有古籍引用合并 */
export const ALL_CLASSICAL_CITATIONS: ClassicalCitation[] = [
  ...TAIWEI_CITATIONS,
  ...GUSUI_CITATIONS,
];

/**
 * 匹配宫位星曜与古籍引用数据库
 *
 * @param mainStars 宫位内的主星列表
 * @param allStars 宫位内所有星曜（含辅星煞星，可选）
 * @param palaceDizhi 宫位地支（可选，用于宫位条件匹配）
 * @returns 匹配到的古籍引用列表
 */
export function matchClassicalCitations(
  mainStars: string[],
  allStars?: string[],
  palaceDizhi?: string,
): ClassicalCitation[] {
  if (mainStars.length === 0 && (!allStars || allStars.length === 0)) return [];
  const results: ClassicalCitation[] = [];
  const starPool = allStars ? [...new Set([...mainStars, ...allStars])] : mainStars;
  const DIZHI_CHARS = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

  for (const citation of ALL_CLASSICAL_CITATIONS) {
    // 检查星曜组合是否全部存在于星曜池中
    const allMatch = citation.starCombo.every(s => starPool.includes(s));
    if (!allMatch) continue;

    // 检查宫位条件
    if (citation.palaceCondition) {
      const cond = citation.palaceCondition;
      if (palaceDizhi) {
        // 提取条件中的地支字符
        const condDizhi = DIZHI_CHARS.filter(d => cond.includes(d));
        if (condDizhi.length > 0 && !condDizhi.includes(palaceDizhi)) continue;
        // 非地支条件（如"落陷"、"命宫"、"财帛"等）放宽匹配
      }
    }

    results.push(citation);
  }

  // 去重（相同原文只保留一条）
  const seen = new Set<string>();
  return results.filter(c => {
    if (seen.has(c.text)) return false;
    seen.add(c.text);
    return true;
  });
}

// ============================================================================
// 评估函数
// ============================================================================

/**
 * 评估命盘中触发的太微赋断语
 *
 * @param chart 紫微斗数命盘
 * @returns 触发的太微赋断语结果列表
 */
export function evaluateTaiweiReadings(chart: ZiweiChart): TaiweiReadingResult[] {
  const results: TaiweiReadingResult[] = [];

  for (const reading of TAIWEI_READINGS) {
    try {
      if (reading.check(chart)) {
        // 收集触发的宫位
        const triggeredPalaces: string[] = [];
        for (let i = 0; i < 12; i++) {
          const p = chart.palaces[i];
          const allStars = [...p.mainStars, ...p.auxStars, ...p.shaStars];
          // 简单判断：如果该宫位的星曜与断语相关
          if (allStars.length > 0) {
            triggeredPalaces.push(p.name);
          }
        }
        // 过滤为命宫相关的宫位
        const mingSanfang = getSanFangSiZheng(chart.mingGong);
        const relevantPalaces = mingSanfang.map(i => chart.palaces[i].name);

        results.push({
          ...reading,
          triggeredPalaces: relevantPalaces,
          detail: `${reading.name}：${reading.originalText}。现代解读：${reading.interpretation}`,
        });
      }
    } catch {
      // 跳过检查出错的断语
    }
  }

  return results;
}

/**
 * 获取太微赋断语摘要
 *
 * @param chart 紫微斗数命盘
 * @returns 摘要文本
 */
export function getTaiweiReadingsSummary(chart: ZiweiChart): string {
  const readings = evaluateTaiweiReadings(chart);
  if (readings.length === 0) return '未触发太微赋断语';

  const auspicious = readings.filter(r => r.effect === 'auspicious');
  const inauspicious = readings.filter(r => r.effect === 'inauspicious');
  const neutral = readings.filter(r => r.effect === 'neutral');

  const parts: string[] = [`【太微赋断语（共${readings.length}条）】`];

  if (auspicious.length > 0) {
    parts.push(`吉断${auspicious.length}条：${auspicious.map(r => r.name).join('、')}`);
  }
  if (inauspicious.length > 0) {
    parts.push(`凶断${inauspicious.length}条：${inauspicious.map(r => r.name).join('、')}`);
  }
  if (neutral.length > 0) {
    parts.push(`平断${neutral.length}条：${neutral.map(r => r.name).join('、')}`);
  }

  // 总分
  const totalScore = readings.reduce((sum, r) => sum + r.score, 0);
  parts.push(`太微赋综合分：${totalScore}`);

  return parts.join('；') + '。';
}

/**
 * 获取所有太微赋断语数据（含触发检查结果）
 *
 * @param chart 紫微斗数命盘
 * @returns 全部断语及其触发状态
 */
export function getAllTaiweiReadingsStatus(chart: ZiweiChart): {
  reading: TaiweiReading;
  triggered: boolean;
}[] {
  return TAIWEI_READINGS.map(reading => {
    let triggered = false;
    try {
      triggered = reading.check(chart);
    } catch {
      // ignore
    }
    return { reading, triggered };
  });
}

/**
 * 验证太微赋断语覆盖率
 *
 * @returns 覆盖率报告
 */
export function validateTaiweiCoverage(): {
  total: number;
  auspicious: number;
  inauspicious: number;
  neutral: number;
  categories: string[];
} {
  const auspicious = TAIWEI_READINGS.filter(r => r.effect === 'auspicious').length;
  const inauspicious = TAIWEI_READINGS.filter(r => r.effect === 'inauspicious').length;
  const neutral = TAIWEI_READINGS.filter(r => r.effect === 'neutral').length;

  return {
    total: TAIWEI_READINGS.length,
    auspicious,
    inauspicious,
    neutral,
    categories: [
      '主星亮度', '帝星格局', '辅星格局', '煞星格局',
      '四化格局', '桃花格局', '财运格局', '学业格局',
      '武职格局', '迁移格局',
    ],
  };
}
