/**
 * 七政四余（果老星宗）↔ 古籍条文接线（W5.2）
 *
 * 从本命 AstroChart 提取特征标签，交由通用 classic_rule_engine 匹配
 * 《果老星宗》《星学大成》条文，产出"古籍依据"证据链。
 */

import type { AstroChart } from '../types.ts';
import { STAR_ELEMENTS_MAP, ELEMENT_GENERATES_MAP } from './wuxing_constants.ts'; // B3004：纯表拆出，断 processor_natal→bazi_engine 重链
import { getGuanLuKuiJue } from './qizheng_guanyao.ts';
import { mingduXingge } from './qizheng_xingge.ts';
import { SHI_MASTER_STAR } from './qizheng_shi_master.ts';
import { guolaoPassages } from '../classics/guolao_passages';
import { evaluateClassicRules, sumClassicAdjustment, type ClassicEvidence } from '../common/classic_rule_engine';

/** 从本命盘提取条文触发特征标签 */
export function extractQizhengFeatures(chart: AstroChart): string[] {
  const features: string[] = [];
  const stars = chart.stars ?? {};
  const mingGong = chart.mingGongName;

  // ── 命主强弱（星曜力量 0-100） ──
  const mingPower = chart.starPowers?.[chart.mingDuRuler]?.totalPower;
  if (mingPower !== undefined) {
    if (mingPower >= 70) features.push('命主得地');
    else if (mingPower <= 35) features.push('命主陷弱');
  }
  if (stars[chart.mingDuRuler]?.isRetrograde) features.push('命主逆行');

  // ── 恩用仇难星临命宫 ──
  const eycn = chart.ennYongChouNan;
  // B319 修复：空盘守卫——旧实现 stars[name]?.branchPalace === mingGong 在
  // 两者均 undefined 时恒真（罗计/紫气/分事主星凭空「守命」误触发）
  const inMing = (name: string) => {
    if (!name || !mingGong) return false;
    const st = stars[name];
    if (!st) return false;
    return st.branchPalace === mingGong || st.palaceName === mingGong;
  };
  if (eycn) {
    if (eycn.enStars.some(inMing)) features.push('恩星守命');
    if (eycn.nanStars.some(inMing)) features.push('难星守命');
    if (eycn.chouStars.some(inMing)) features.push('仇星守命');
    if (eycn.yongStars.some(s => stars[s]?.isRetrograde)) features.push('用星逆行');
  }

  // ── 四余 ──
  if (inMing('罗睺') || inMing('计都')) features.push('罗计守命');
  if (inMing('紫气')) features.push('紫气守命');
  const bo = stars['月孛'];
  const moon = stars['太阴'];
  if (bo && moon && bo.palaceName === moon.palaceName) features.push('月孛会月');

  // ── 日月 ──
  const sun = stars['太阳'];
  if (sun?.brightness === '明' && moon?.brightness === '明') features.push('日月并明');
  if (chart.isDaytime && sun?.brightness === '明') features.push('昼生日明');
  if (!chart.isDaytime && moon?.brightness === '明') features.push('夜生月明');
  // 日月逢食：日/月与罗计同宫且黄经相近
  for (const lum of [sun, moon]) {
    if (!lum) continue;
    for (const node of [stars['罗睺'], stars['计都']]) {
      if (!node) continue;
      const diff = Math.abs(lum.longitude - node.longitude);
      const sep = Math.min(diff, 360 - diff);
      if (lum.palaceName === node.palaceName && sep <= 3) features.push('日月逢食');
    }
  }

  // ── 命身互参 ──
  const mingEl = STAR_ELEMENTS_MAP[chart.mingDuRuler];
  const shenEl = STAR_ELEMENTS_MAP[chart.shenDuRuler];
  if (mingEl && shenEl && (ELEMENT_GENERATES_MAP[mingEl] === shenEl || ELEMENT_GENERATES_MAP[shenEl] === mingEl)) {
    features.push('命身相生');
  }
  if (chart.mingGongName && chart.shenGongName && chart.mingGongName === chart.shenGongName) features.push('身命同宫');

  // ── 七强宫有曜/无曜（B107 补全；B331 出处勘误） ──
  // 《张果星宗》「强宫者，谓命宫、官禄、田宅、妻妾、男女、福德、财帛」；
  // ★B331：旧署《壁奥经》「七强无曜富难言 [主贫]」系 d5168 转录伪署＋讹
  //  字，换锚语料实文《星学大成》收录《玉衢真经》篇「七强无防贱堪言」
  //  （「防」系转录替换字，语义：七强无吉曜则贱，与富难言[主贫]同向）；
  //  张果星宗「禄主宜在七强宫…主大富贵，如在五弱宫…主淹滞不遂」。
  const QI_QIANG = ["命宫", "官禄", "田宅", "夫妻", "男女", "福德", "财帛"];
  const GOOD7 = ["太阳", "太阴", "木星", "金星", "水星", "紫气"];
  let qiangYouYao = 0;
  let qiangNoYao = 0;
  for (const starObj of Object.values(stars)) {
    const house = starObj?.derivedHouse ?? starObj?.palaceName ?? "";
    if (!QI_QIANG.includes(house)) continue;
    if (GOOD7.includes(starObj?.name ?? "")) qiangYouYao++;
    else qiangNoYao++;
  }
  if (qiangYouYao >= 3) {
    features.push(`七强宫吉曜照临（${qiangYouYao}曜）：主富贵（《张果星宗》强宫论）`);
  } else if (qiangYouYao === 0 && qiangNoYao > 0) {
    features.push("七强无曜：强宫无吉曜照临，主贫贱（《星学大成·玉衢真经》七强无防贱堪言）");
  }

  // ── 官星/禄星/魁星照命（B108 补全；B325 出处换锚＋取法勘误见 qizheng_guanyao.ts）──
  // 《星学大成》论官星/论禄勲/论魁星诗（官星定贵、禄元定富、魁星文昌取贵）
  const yearGan = chart.bazi?.year?.gan ?? "";
  if (yearGan) {
    const glkj = getGuanLuKuiJue(yearGan, chart.bazi?.year?.zhi);
    const inMingStar = (name: string) => {
      if (name === "未知" || name === "孤辰") return false;
      const st = stars[name];
      return st ? (st.derivedHouse === mingGong || st.palaceName === mingGong) : false;
    };
    if (inMingStar(glkj.guan)) features.push(`官星（${glkj.guan}）守命：官彰禄隐主贵（《星学大成》论官星）`);
    if (inMingStar(glkj.lu)) features.push(`禄星（${glkj.lu}）守命：禄元定富（《星学大成》论禄勲）`);
    if (inMingStar(glkj.kui)) features.push(`魁星（${glkj.kui}）守命：文昌取贵（《星学大成》论魁星诗）`);
  }

  // ── 命度主性格气质（B112 补全：《明译天文书》说七曜性格，B328 定性外部转录口径非语料锚） ──
  // 太阳热燥/太阴湿润/土寒燥/木温润/火极燥热/金温润/水不定生风
  const mingXg = mingduXingge(chart.mingDuRuler ?? "");
  if (!mingXg.includes("未载")) {
    features.push(mingXg);
  }

  // ── 以事取主星（B119 补全：《明译天文书》分事用神，B328 定性 developer_note 通行口径非语料锚） ──
  // 「如求官则以太阳为主」——分事主星守命/得地，该事类有望（西域星命学外部转录口径）
  const shiStars = Object.entries(SHI_MASTER_STAR);
  for (const [shi, star] of shiStars) {
    const st = stars[star];
    if (st && (st.derivedHouse === mingGong || st.palaceName === mingGong)) {
      // B319 修复：旧代码 features.push() 空推入 undefined，下游
      // evaluateClassicRules 对 undefined 调 .includes 即 TypeError，
      // 整条证据链被 try/catch 吞掉（凡分事主星守命之盘必触发）
      features.push(`分事主星守命（${shi}以${star}为主）`);
      break; // 只取首个命中事类
    }
  }

  // ── 已检出格局（纯引文通道） ──
  for (const p of chart.guolaoPatterns ?? []) {
    if (p.matched) features.push(p.pattern.name);
  }

  return [...new Set(features)];
}

/** 果老古籍依据评估结果 */
export interface QizhengClassicResult {
  evidences: ClassicEvidence[];
  netAdjustment: number;
  features: string[];
}

/** 一步式：本命盘 → 古籍证据链 */
export function evaluateQizhengClassics(chart: AstroChart): QizhengClassicResult {
  const features = extractQizhengFeatures(chart);
  const evidences = evaluateClassicRules(guolaoPassages, features);
  return { evidences, netAdjustment: sumClassicAdjustment(evidences), features };
}
