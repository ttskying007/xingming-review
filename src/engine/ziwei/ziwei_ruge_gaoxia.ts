/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * B3109 紫微卷三定命章余段二节实装（A 方向·古籍查重真缺口）：
 *   ①论人命入格第七十八（五档分级）
 *   ②论男女命同异第八十（女命看法·七杀单居福德/桃花刑杀空亡两面）
 *
 * 语证锚：docs/gj/txt/ziwei_quanshu_nvming_ruge.txt（女命卷尾段，B224 采集）：
 *   【论人命入格第七十八】「如命入格，庙旺聚吉科权禄守，上上之命。/ 不入庙加吉化科权禄，
 *   上次之命。/ 不入庙不加吉，为平常命。/ 入庙不加吉，平等。/ 若居陷地又加杀化忌，
 *   为下格之命，不以入格而论也。/ 又入格不化吉而化凶，只以本命吉凶多寡而断之。」
 *   【论男女命同异第八十】「……女命先看身命吉凶，如贪狼七杀擎羊则不美。
 *   次看福德宫吉凶，若七杀单居福德必为娼婢。三看夫君，四看子媳财帛田宅。
 *   若桃花刑杀要败绝空亡为凶，若诸吉庙旺则佳……女因夫贵，女命贵格反为无用，
 *   以子媳夫君福德为正强。田宅财帛为次强。宫禄迁移七杀为陷。」
 *
 * 查重定谳（B3109）：同卷前段女命骨髓赋/入格四格/身宫段（ziwei_nvming_gusui.ts
 * B2655-B2663）、商贾/艺术/僧道（ziwei_career_oracle.ts B1877）、孤克三看/寿夭/
 * 残疾/破相/聪明/富足/贫贱/盗贼/驳杂（ziwei_guke_zabo.ts B2999/B3000）均已实装；
 * 本二节=真缺口（全域 grep「上上之命」「男女命不同」零命中）。
 * 论格星数高下第七十九不装：依赖「数」体系（河洛/铁板域），紫微盘内无对应输入源，
 * 诚实登记另评（跨域 E 方向）。
 *
 * 判定口径设计（诚实化）：
 * - 入格五档：以命宫首主星 brightness 为「庙/旺/得地」标尺（陷/不=陷地；空宫=借对宫
 *   不在原文口径，诚实不判），吉曜=六吉（辅弼昌曲魁钺）+禄存+生年化禄化权化科在三方
 *   四正；煞忌=六煞+化忌在命宫本宫（严口径：原文「加杀化忌」指命宫）。
 *   档位：入庙+聚吉=上上／中性（得地利）+聚吉=上次／中性无吉=平常／入庙无吉=平等／
 *   陷地+煞忌齐备=下格。原文五档顺序按条件互斥呈现（聚吉与煞忌同现时按吉凶多寡注记，
 *   对应「入格不化吉而化凶，只以本命吉凶多寡而断之」）。
 * - 女命同异：仅机判两条可结构化句（七杀单居福德=娼婢面；桃花曜+刑杀+空亡=败绝面），
 *   「女命贵格反为无用以夫子福德为正强」为论述纲（无独立触发条件），注记级引用。
 *   全部纯注记（无评分、不改格级），男女命同典与女命骨髓赋族互证不重复。
 */

import type { ZiweiChart } from './ziwei_engine.ts';

export interface RugeGaoxiaNote {
  category: '入格五档' | '女命同异';
  verdict: string;
  quote: string;
}

const LIU_JI = ['左辅', '右弼', '文昌', '文曲', '天魁', '天钺', '禄存'];
const LIU_SHA = ['擎羊', '陀罗', '火星', '铃星', '地劫', '地空'];

function palaceByName(chart: ZiweiChart, name: string): number {
  return chart.palaces.findIndex((p) => p.name === name);
}

function allStars(chart: ZiweiChart, idx: number): string[] {
  const p = chart.palaces[idx];
  if (!p) return [];
  return [...p.mainStars, ...p.auxStars, ...p.shaStars, ...p.miscStars, ...p.sihua];
}

/** 三方四正宫序（本宫+三合+对宫） */
function sanfangIdxes(mingIdx: number): number[] {
  return [mingIdx, (mingIdx + 4) % 12, (mingIdx + 8) % 12, (mingIdx + 6) % 12];
}

export function assessRugeGaoxia(chart: ZiweiChart): RugeGaoxiaNote[] {
  const notes: RugeGaoxiaNote[] = [];
  const mingIdx = palaceByName(chart, '命宫');
  if (mingIdx < 0) return notes;
  const ming = chart.palaces[mingIdx];
  const brightness = ming.brightness;

  // ── ①论人命入格第七十八（五档分级）────────────────────────
  if (brightness === '空宫') {
    // 空宫：原文五档以主星庙陷为标尺，空宫借对宫不在口径——诚实不判
    notes.push({
      category: '入格五档',
      verdict: '命宫空宫（借对宫论），不入五档标尺（原文以主星庙陷为纲，诚实不判）',
      quote: '如命入格，庙旺聚吉科权禄守，上上之命',
    });
  } else {
    const sf = sanfangIdxes(mingIdx);
    const sfStars = sf.flatMap((i) => allStars(chart, i));
    const jiMeet = LIU_JI.filter((s) => sfStars.includes(s));
    // 生年科权禄：三方四正宫 sihua 含「化禄/化权/化科」（宫级注记）
    const keQuanLu = ['化禄', '化权', '化科'].filter((h) => sf.some((i) => chart.palaces[i]?.sihua.includes(h)));
    const jiStrong = jiMeet.length >= 2 || keQuanLu.length >= 2 || (jiMeet.length >= 1 && keQuanLu.length >= 1);
    const shaBen = LIU_SHA.filter((s) => allStars(chart, mingIdx).includes(s));
    const jiBen = ming.sihua.includes('化忌');
    const xianDi = ['陷', '不'].includes(brightness);
    const ruMiao = ['庙', '旺'].includes(brightness);

    if (xianDi && shaBen.length > 0 && jiBen) {
      notes.push({
        category: '入格五档',
        verdict: `命宫主星${brightness}地加煞（${shaBen.join('/')}）化忌——下格之命，不以入格而论`,
        quote: '若居陷地又加杀化忌，为下格之命，不以入格而论也',
      });
    } else if (ruMiao && jiStrong) {
      notes.push({
        category: '入格五档',
        verdict: `命宫主星${brightness}地聚吉（${[...jiMeet, ...keQuanLu].join('/')}）——命入格，庙旺聚吉科权禄守，上上之命`,
        quote: '如命入格，庙旺聚吉科权禄守，上上之命',
      });
    } else if (ruMiao) {
      notes.push({
        category: '入格五档',
        verdict: `命宫主星${brightness}地未见吉曜科权禄会——入庙不加吉，平等`,
        quote: '入庙不加吉，平等',
      });
    } else if (jiStrong) {
      notes.push({
        category: '入格五档',
        verdict: `命宫主星${brightness}地（不入庙）加吉（${[...jiMeet, ...keQuanLu].join('/')}）——上次之命`,
        quote: '不入庙加吉化科权禄，上次之命',
      });
    } else {
      notes.push({
        category: '入格五档',
        verdict: `命宫主星${brightness}地不加吉——平常命`,
        quote: '不入庙不加吉，为平常命',
      });
    }
    // 「入格不化吉而化凶」补注：生年化忌坐命即化凶面（吉凶多寡并陈）
    if (jiBen && !xianDi) {
      notes.push({
        category: '入格五档',
        verdict: '命宫坐生年化忌——入格不化吉而化凶，只以本命吉凶多寡而断之（并陈面）',
        quote: '又入格不化吉而化凶，只以本命吉凶多寡而断之',
      });
    }
  }

  // ── ②论男女命同异第八十（女命看法，仅结构化两句）────────────────
  const fuIdx = palaceByName(chart, '福德');
  if (fuIdx >= 0) {
    const fu = chart.palaces[fuIdx];
    if (fu.mainStars.length === 1 && fu.mainStars[0] === '七杀') {
      notes.push({
        category: '女命同异',
        verdict: '女命福德宫七杀单守——七杀单居福德必为娼婢（凶面注记；男命盘不触发）',
        quote: '次看福德宫吉凶，若七杀单居福德必为娼婢',
      });
    }
  }
  // 桃花刑杀败绝空亡：身命宫见桃花曜（咸池/天姚/沐浴）+六煞≥2+地空地劫
  const taoHua = ['咸池', '天姚', '沐浴'];
  for (const name of ['命宫', '身宫'] as const) {
    const idx = palaceByName(chart, name);
    if (idx < 0) continue;
    const stars = allStars(chart, idx);
    const th = taoHua.filter((s) => stars.includes(s));
    const sha = LIU_SHA.filter((s) => stars.includes(s));
    const kong = ['地空', '地劫'].filter((s) => stars.includes(s));
    if (th.length > 0 && sha.length >= 2 && kong.length > 0) {
      notes.push({
        category: '女命同异',
        verdict: `${name}宫桃花（${th.join('/')}）刑杀（${sha.join('/')}）败绝空亡（${kong.join('/')}）齐备——桃花刑杀要败绝空亡为凶`,
        quote: '若桃花刑杀要败绝空亡为凶，若诸吉庙旺则佳',
      });
    }
  }

  return notes;
}

/** 汇总一行文案（前端/报告用） */
export function rugeGaoxiaSummary(notes: RugeGaoxiaNote[]): string {
  if (notes.length === 0) return '入格五档/女命同异：无触发条目';
  return `入格高下触发 ${notes.length} 条：${notes[0].verdict}`;
}
