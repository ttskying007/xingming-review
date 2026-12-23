// B1875 《紫微斗数全书》三奇（禄权科）诸诀细目引擎
// 语料：docs/gj/txt/ziwei_doushu_quanshu.txt（第 256 篇·禄权科，
// 锚点「科权禄合富贵双全」段）——语料原文：
//  ①「科权禄合富贵双全…在命宫极佳，三方次，吉聚亦佳；凶多
//    则不美，谓之美玉瑕玷」
//  ②「权禄重逢财官双美，三方吉多方吉，凶聚也不美」
//  ③「科命权朝登庸甲第，或权或禄全更佳，为权禄逢迎格」
//  ④「科权禄夹为贵格，如命安在子宫，禄在亥宫，权在丑宫，
//    为夹贵，余做此论」
//  ⑤「权禄重逢殺凑，虚誉之隆」/「科名陷于凶神，苗而不秀」/
//    「禄主缠于弱地，命不主财」（三降级线）
//  ⑥「权禄守财福之位，处世荣华」/「权禄吉星奴仆位，纵然官
//    贵也奔波」（宫位线）
// 与 ziwei_patterns.ts「科权禄拱/三奇嘉会」格级判定互不重复：
// 本引擎输出**注记级**细目（降级/宫位/夹贵），不重复报格。

import type { ZiweiChart } from './ziwei_engine';
import { getPalaceByName } from './ziwei_chart_query';
import { getSanFangSiZheng } from './ziwei_palace_config';

export interface SanqiNote {
  rule: string;
  verdict: string;
  quote: string;
}

const HUA_SET = new Set(['化禄', '化权', '化科']);

/** 宫内三奇化星集合（含本宫三方的化星计邻会） */
function huaInPalace(palaceIdx: number, chart: ZiweiChart): string[] {
  const p = chart.palaces[palaceIdx];
  if (!p) return [];
  return p.sihua.filter((h) => HUA_SET.has(h));
}

function starCount(palaceIdx: number, chart: ZiweiChart): number {
  const p = chart.palaces[palaceIdx];
  if (!p) return 0;
  return p.mainStars.length + p.auxStars.length + p.shaStars.length;
}

/** 宫内是否带煞（六煞；凶多阈值=煞≥2，developer 判例） */
function shaCount(palaceIdx: number, chart: ZiweiChart): number {
  const p = chart.palaces[palaceIdx];
  if (!p) return 0;
  const shaNames = ['擎羊', '陀罗', '火星', '铃星', '地劫', '地空'];
  return (
    p.shaStars.filter((s) => shaNames.includes(s)).length +
    p.miscStars.filter((s) => shaNames.includes(s)).length
  );
}

export function assessSanqiLuquanke(chart: ZiweiChart): SanqiNote[] {
  const notes: SanqiNote[] = [];
  const ming = chart.mingGong;
  const mingHua = huaInPalace(ming, chart);
  const sanfang = getSanFangSiZheng(ming);
  const sanfangHua: string[] = [];
  for (const idx of sanfang) {
    for (const h of huaInPalace(idx, chart)) {
      if (!sanfangHua.includes(h)) sanfangHua.push(h);
    }
  }
  const totalHua = new Set([...mingHua, ...sanfangHua]);
  const shaTotal =
    shaCount(ming, chart) +
    sanfang.reduce((acc, i) => acc + shaCount(i, chart), 0);
  const xiongDuo = shaTotal >= 2; // 凶多判例：三方四正煞≥2

  // ①三奇在命宫（佳）/三方（次）——凶多则美玉瑕玷
  if (mingHua.length >= 3) {
    notes.push({
      rule: '三奇在命',
      verdict: xiongDuo
        ? '科权禄合于命宫而凶多——谓之美玉瑕玷'
        : '科权禄合在命宫极佳——富贵双全',
      quote: '科权禄合富贵双全…在命宫极佳，三方次，吉聚亦佳；凶多则不美，谓之美玉瑕玷',
    });
  } else if (totalHua.size >= 3) {
    notes.push({
      rule: '三奇三方',
      verdict: xiongDuo
        ? '科权禄三方会照而凶聚——也不美'
        : '科权禄三方会照——次佳，吉聚亦佳',
      quote: '科权禄合…三方次，吉聚亦佳；凶多则不美',
    });
  }

  // ②权禄重逢（命宫禄+权双化）——財官双美线在财福宫判（⑥）
  if (mingHua.includes('化禄') && mingHua.includes('化权')) {
    notes.push({
      rule: '权禄重逢（命）',
      verdict: xiongDuo ? '权禄重逢而殺凑——虚誉之隆' : '权禄重逢——威权压众相王朝',
      quote: '权禄重逢财官双美，三方吉多方吉，凶聚也不美；权禄重逢殺凑，虚誉之隆',
    });
  }

  // ③科命权朝（命宫化科+三方权禄会）——登庸甲第
  if (mingHua.includes('化科') && (mingHua.includes('化权') || mingHua.includes('化禄') || sanfangHua.includes('化权') || sanfangHua.includes('化禄'))) {
    notes.push({
      rule: '科命权朝',
      verdict: '科命权朝——登庸甲第，或权或禄全更佳（权禄逢迎格）',
      quote: '科命权朝登庸甲第，或权或禄全更佳，为权禄逢迎格',
    });
  }

  // ④科权禄夹命（语料例：命子宫禄亥权丑——前后夹命宫）
  const prev = (ming + 11) % 12;
  const next = (ming + 1) % 12;
  const prevHua = huaInPalace(prev, chart);
  const nextHua = huaInPalace(next, chart);
  const pairHua = new Set([...prevHua, ...nextHua]);
  if (pairHua.size >= 2) {
    notes.push({
      rule: '科权禄夹命',
      verdict: '科权禄夹命为贵格（夹贵）',
      quote: '科权禄夹为贵格，如命安在子宫，禄在亥宫，权在丑宫，为夹贵，余做此论',
    });
  }

  // ⑤降级线：科名陷于凶神/禄主缠于弱地
  const kePalace = chart.palaces.findIndex((p) => p.sihua.includes('化科'));
  if (kePalace >= 0) {
    const p = chart.palaces[kePalace];
    const bright = p.brightness;
    if ((bright === '陷' || bright === '不') && shaCount(kePalace, chart) > 0) {
      notes.push({
        rule: '科名陷于凶神',
        verdict: '化科陷地加凶神——苗而不秀',
        quote: '科名陷于凶神，苗而不秀…化科陷地，或又加羊陀劫空',
      });
    }
  }
  const luPalace = chart.palaces.findIndex((p) => p.sihua.includes('化禄'));
  if (luPalace >= 0) {
    const bright = chart.palaces[luPalace].brightness;
    if (bright === '陷' || bright === '不') {
      notes.push({
        rule: '禄主缠于弱地',
        verdict: '化禄主星缠于弱地——命不主财',
        quote: '禄主缠于弱地，命不主财',
      });
    }
  }

  // ⑥宫位线：权禄守财福（荣华）/禄在奴仆（奔波）
  const caiPalace = getPalaceByName(chart, '财帛');
  const fuPalace = getPalaceByName(chart, '福德');
  const caiIdx = caiPalace ? caiPalace.index : -1;
  const fuIdx = fuPalace ? fuPalace.index : -1;
  for (const [label, idx] of [['财帛', caiIdx], ['福德', fuIdx]] as Array<[string, number]>) {
    if (idx < 0) continue;
    const hs = huaInPalace(idx, chart);
    if (hs.includes('化禄') && hs.includes('化权') && shaCount(idx, chart) === 0) {
      notes.push({
        rule: `权禄守${label}`,
        verdict: `权禄守${label}之位——处世荣华`,
        quote: '权禄守财福之位，处世荣华',
      });
      break;
    }
  }
  const nuPalace = getPalaceByName(chart, '交友');
  if (nuPalace) {
    const hs = huaInPalace(nuPalace.index, chart);
    if (hs.includes('化禄')) {
      notes.push({
        rule: '禄在奴仆',
        verdict: '权禄吉星奴仆位——纵然官贵也奔波',
        quote: '权禄吉星奴仆位，纵然官贵也奔波',
      });
    }
  }

  return notes;
}
