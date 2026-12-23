/**
 * B2029 元理赋批三（三命通会卷十二·元理赋中和/冲刑段五判据）
 * 语证①（@437447）：「土止水流全福夀水无土止必伤残」——失中和有救亦吉/无救助方凶
 * 语证②（@437501）：「木盛多仁土薄寡信水旺居垣须有智金坚主义却能为金水聪眀而好色水土混杂必多愚」
 * 语证③（@437601）：「遐龄得于中和夭夀丧于偏枯」
 * 语证④（@437653）：「辰戌尅制并冲必犯刑名」——魁罡并冲冲刑最重
 * 语证⑤（@437663）：「子卯相刑门户全无礼徳」——母子相刑必乱
 * 判据（四柱结构可计算项·定性注记不评总分）：
 * ①土止水流——水日+水≥3+土≥1→有救禄夀两全（吉）；水≥3 无土→必伤残（警示）
 * ②五行性气——木盛（木≥4）→多仁；土薄（土=0）→寡信；水旺（水≥4）→有智；金坚（金≥4）→主义；金水并盛（各≥2）→聪明好色；水土并多（各≥2）→混杂多愚
 * ③遐龄/偏枯——五行齐备（干支五行并集≥5）且无一行≥5→遐龄吉；一五行≥5 或（日主失令+无印比）→偏枯警示
 * ④辰戌并冲——辰戌并现（相冲对存在，四柱任意两支辰戌）→刑名警示
 * ⑤子卯相刑——子卯并现→无礼德警示
 * 诚实不实装：①「余可例见」（例推细则）②「五行分四时五常配五行」（义理注）③「寅申巳亥四生之局纵犯刑冲亦无大害」（宽宥分支未拆分，与④合并口径）④「弃印就财明偏正/弃干从煞论刚柔」（偏正/刚柔细分，涉前文互训）⑤「门户」宫位映射。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface YuanliFu3Hit {
  rank: string;
  verdict: string;
  quote: string;
}

export interface YuanliFu3Report {
  hits: YuanliFu3Hit[];
  summary: string | null;
}

const Q1 = '土止水流全福夀水无土止必伤残';
const Q2 = '木盛多仁土薄寡信水旺居垣须有智金坚主义却能为金水聪眀而好色水土混杂必多愚';
const Q3 = '遐龄得于中和夭夀丧于偏枯';
const Q4 = '辰戌尅制并冲必犯刑名';
const Q5 = '子卯相刑门户全无礼徳';

const WU: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const KE: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
const YIN_YANG: Record<string, number> = { 甲: 1, 丙: 1, 戊: 1, 庚: 1, 壬: 1, 乙: 0, 丁: 0, 己: 0, 辛: 0, 癸: 0 };
const ZHI_WU: Record<string, string> = {
  子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火', 午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水',
};
const SEASON_WANG: Record<string, string[]> = {
  木: ['寅', '卯', '辰', '亥'], 火: ['巳', '午', '未', '寅'], 金: ['申', '酉', '戌', '巳'], 水: ['亥', '子', '丑', '申'], 土: ['辰', '戌', '丑', '未', '寅', '巳', '申', '亥'],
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

export function assessYuanliFu3(
  pillars: PillarLite[],
  dayGan: string,
  monthZhi: string,
): YuanliFu3Report {
  const empty: YuanliFu3Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;

  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const zhiSet = new Set(zhis);
  const otherGans = gans.filter((_, i) => i !== 2);
  const shiShens = otherGans.map((g) => shiShen(dayGan, g));
  const dw = WU[dayGan];
  const hits: YuanliFu3Hit[] = [];

  const countAll = (w: string) => gans.filter((g, i) => i !== 2 && WU[g] === w).length + zhis.filter((z) => ZHI_WU[z] === w).length;
  const cShui = countAll('水'), cTu = countAll('土'), cMu = countAll('木'), cJin = countAll('金');

  const seasonWang = (SEASON_WANG[dw] || []).includes(monthZhi) || (SEASON_WANG[SHENG[dw]] || []).includes(monthZhi);
  const yinBiCount = shiShens.filter((s) => s === '正印' || s === '偏印' || s === '比肩' || s === '劫财').length;

  // ①土止水流
  if (dw === '水') {
    if (cShui >= 3 && cTu >= 1) {
      hits.push({ rank: '土止水流', verdict: `土止水流（水${cShui}见+土${cTu}止）——有救禄夀两全（吉）`, quote: Q1 });
    } else if (cShui >= 3 && cTu === 0) {
      hits.push({ rank: '水泛伤残', verdict: `水无土止（水${cShui}见无土）——必伤残警示`, quote: Q1 });
    }
  }
  // ②五行性气
  if (cMu >= 4) hits.push({ rank: '木盛多仁', verdict: `木盛（${cMu}见）——多仁之性`, quote: Q2 });
  if (cTu === 0) hits.push({ rank: '土薄寡信', verdict: '土薄（全无土）——寡信之性', quote: Q2 });
  if (cShui >= 4) hits.push({ rank: '水旺有智', verdict: `水旺（${cShui}见）居垣——须有智`, quote: Q2 });
  if (cJin >= 4) hits.push({ rank: '金坚主义', verdict: `金坚（${cJin}见）——主义却能为`, quote: Q2 });
  if (cJin >= 2 && cShui >= 2) hits.push({ rank: '金水聪明', verdict: `金水并盛（金${cJin}水${cShui}）——聪明而好色定性`, quote: Q2 });
  if (cShui >= 2 && cTu >= 2) hits.push({ rank: '水土混杂', verdict: `水土混杂（水${cShui}土${cTu}）——必多愚定性`, quote: Q2 });
  // ③遐龄/偏枯
  const allWu = new Set<string>([...gans.map((g) => WU[g]), ...zhis.map((z) => ZHI_WU[z])]);
  const counts = ['木', '火', '土', '金', '水'].map(countAll);
  const maxCount = Math.max(...counts);
  if (allWu.size >= 5 && maxCount <= 3) {
    hits.push({ rank: '遐龄中和', verdict: '遐龄得于中和（五行齐备无过偏）——遐龄定性（吉）', quote: Q3 });
  } else if (maxCount >= 5 || (!seasonWang && yinBiCount === 0)) {
    hits.push({ rank: '偏枯警示', verdict: `夭夀丧于偏枯（${maxCount >= 5 ? `一五行过盛${maxCount}见` : '日主失令无印比'}）`, quote: Q3 });
  }
  // ④辰戌并冲
  if (zhiSet.has('辰') && zhiSet.has('戌')) {
    hits.push({ rank: '辰戌并冲', verdict: '辰戌魁罡并冲——必犯刑名警示（冲刑最重）', quote: Q4 });
  }
  // ⑤子卯相刑
  if (zhiSet.has('子') && zhiSet.has('卯')) {
    hits.push({ rank: '子卯相刑', verdict: '子卯相刑（母子相刑）——门户全无礼德警示', quote: Q5 });
  }

  if (hits.length === 0) return empty;
  const summary = '元理赋批三（定性注记不评总分）：土止水流/五行性气/遐龄偏枯/辰戌并冲/子卯相刑';
  return { hits, summary };
}
