/**
 * B2055 真宝赋批七（三命通会卷十二·真宝赋时三奇/坤坎卦/时离岁巽/食神带刃二式段五判据）
 * 语证①@444580「时辛亥而日逢丁乃时三竒而科名早中」
 * 语证②@444650「月建申而歳时遇子为坤坎顺而将相可期」
 * 语证③@444726「时离歳巽日隂金透甲乙为三台之贵」
 * 语证④@444844「食神带刃结局而位至三公」
 * 语证⑤@444884「食神带刃坐官而勲髙一品」
 * 判据（定性注记不评总分）：
 * ①时三奇——六丁日（丁日）+时柱辛亥（辛偏财+亥藏甲正印壬正官=时上三奇）→ 少年科名富贵长久定性。
 * ②坤坎卦——月支申（坤地）+年支与时支均子（坎水）+日支非子 → 水地师卦大贵将相可期定性（日支子则非）。
 * ③时离岁巽——时支午（离）+年支巳（巽）+日干辛金+甲乙透（巽木为财离火为官）→ 三台之贵定性；巽居月令则非（月支巳不命中）。
 * ④食神带刃结局——食神透干+地支三合局全（食神五行之局：甲人食丙要火局寅午戌/乙人食丁?原文巳人食辛要金局）+刃支（阳刃）→ 位至三公定性。
 * ⑤食神带刃坐官——日支藏正官+岁月时食神与刃支现 → 勲高一品定性（嫌偏印冲刑不注）。
 * 查重（2026-10-03）：时上三奇仅 bazi_zhenbao_6.ts（B2053 诚实不实装「另批」预告——本批即实装）；水地师卦无实现首批；食神带刃/三公在 ganshen_bianti/jingyue_sha 等域——本批「食神+三合局+刃」「坐下官+刃食」真宝赋语境不同首批；时离岁巽无实现首批。
 * 诚实不实装：①「李邦珍都宪癸酉巳未壬子庚子」命例逐柱推演②「行财官二运勃然骤发」岁运③「偏印冲刑」完整判定④「周勃特然入相/班超万里封侯」官星带刃句（与④⑤同域但官星带刃天干两现细法另批）⑤「财官双美癸巳/壬午日+忌北方运」（岁运）⑥「财官生旺/财旺生官印刃相扶」（与 B2045 财德秀/印刃域近另批）⑦「干食神时骑禄马」（庚壬午/辛癸巳）⑧「透印绶格得财官」⑨「日干健旺印刃相扶龚胜死节」。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Zhenbao7Hit { rank: string; verdict: string; quote: string; }
export interface Zhenbao7Report { hits: Zhenbao7Hit[]; summary: string | null; }

const Q1 = '时辛亥而日逢丁乃时三竒而科名早中';
const Q2 = '月建申而歳时遇子为坤坎顺而将相可期';
const Q3 = '时离歳巽日隂金透甲乙为三台之贵';
const Q4 = '食神带刃结局而位至三公';
const Q5 = '食神带刃坐官而勲髙一品';

const WU: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const KE: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const YIN_YANG: Record<string, number> = { 甲: 1, 丙: 1, 戊: 1, 庚: 1, 壬: 1, 乙: 0, 丁: 0, 己: 0, 辛: 0, 癸: 0 };
// 食神三合局：甲人食丙要火局（寅午戌），乙人食丁要火局，丙人食戊要土局（辰戌丑未按原文金局例——简化用三合局），
// 原文明示两例：甲人食丙要火局、巳人食辛要金局（巳=丙? 原文「巳人」疑为「己人」——诚实按三合局通例：食神五行三合局全）
const SANHE: Record<string, string[]> = { 火: ['寅', '午', '戌'], 金: ['巳', '酉', '丑'], 水: ['申', '子', '辰'], 木: ['亥', '卯', '未'], 土: ['寅', '午', '戌'] };
const YANGREN: Record<string, string> = { 甲: '卯', 丙: '午', 戊: '午', 庚: '酉', 壬: '子' };
// 地支藏干表（简化）
const ZHI_CANG: Record<string, string[]> = {
  子: ['癸'], 丑: ['己', '癸'], 寅: ['甲', '丙'], 卯: ['乙'], 辰: ['戊', '乙'],
  巳: ['丙', '庚'], 午: ['丁', '己'], 未: ['己', '丁'], 申: ['庚', '壬'], 酉: ['辛'],
  戌: ['戊', '辛'], 亥: ['壬', '甲'],
};

function shiShen(dayGan: string, other: string): string {
  const dw = WU[dayGan], ow = WU[other];
  const same = YIN_YANG[dayGan] === YIN_YANG[other];
  if (ow === dw) return same ? '比肩' : '劫财';
  if (SHENG[dw] === ow) return same ? '食神' : '伤官';
  if (KE[dw] === ow) return same ? '偏财' : '正财';
  if (KE[ow] === dw) return same ? '七煞' : '正官';
  return same ? '偏印' : '正印';
}

export function assessZhenbao7(pillars: PillarLite[], dayGan: string, monthZhi: string): Zhenbao7Report {
  const empty: Zhenbao7Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const otherGans = gans.filter((_, i) => i !== 2);
  const hits: Zhenbao7Hit[] = [];

  // ①时三奇（丁日+时柱辛亥）
  if (dayGan === '丁' && gans[3] === '辛' && zhis[3] === '亥') {
    hits.push({ rank: '时上三奇', verdict: '六丁日辛亥时（辛偏财+亥藏甲印壬官=时上三奇）——科名早中富贵长久定性', quote: Q1 });
  }
  // ②坤坎卦（月支申+年支与时支子+日支非子）
  if (zhis[1] === '申' && zhis[0] === '子' && zhis[3] === '子' && zhis[2] !== '子') {
    hits.push({ rank: '坤坎卦', verdict: '月建申（坤地）+岁时遇子（坎水）+日支非子——水地师卦将相可期大贵定性', quote: Q2 });
  }
  // ③时离岁巽（时支午+年支巳+日干辛+甲乙透；月支巳不命中）
  if (zhis[3] === '午' && zhis[0] === '巳' && dayGan === '辛' && otherGans.some((g) => g === '甲' || g === '乙') && monthZhi !== '巳') {
    hits.push({ rank: '时离岁巽', verdict: '午时+年支巳+辛日主+甲乙透（巽木为财离火为官）——内巽顺外离明三台之贵定性（巽居月令则非已排除）', quote: Q3 });
  }
  // ④食神带刃结局（食神透+食神五行三合局全+刃支）
  const shiShens = otherGans.map((g) => shiShen(dayGan, g));
  const shiTou = shiShens.includes('食神');
  if (shiTou) {
    const shiGan = otherGans[shiShens.indexOf('食神')];
    const juWu = WU[shiGan];
    const juZhi = SANHE[juWu] || [];
    const juFull = juZhi.length > 0 && juZhi.every((z) => zhis.includes(z));
    const renZhi = zhis.includes(YANGREN[dayGan]);
    if (juFull && renZhi) {
      hits.push({ rank: '食神带刃结局', verdict: '食神透（' + shiGan + '）+' + juWu + '局全（' + juZhi.join('') + '）+刃支——位至三公定性', quote: Q4 });
    }
    // ⑤食神带刃坐官（日支藏正官+岁月时食神与刃支现）
    const zuoGuan = (ZHI_CANG[zhis[2]] || []).some((c) => shiShen(dayGan, c) === '正官');
    if (zuoGuan && renZhi) {
      hits.push({ rank: '食神带刃坐官', verdict: '日坐下官星+岁月时食神刃支现——勲高一品定性（嫌偏印冲刑不注）', quote: Q5 });
    }
  }

  if (hits.length === 0) return empty;
  const summary = '真宝赋批七（定性注记不评总分）：时上三奇/坤坎卦/时离岁巽/食神带刃结局/食神带刃坐官';
  return { hits, summary };
}
