/**
 * B2017 继善篇批二（三命通会卷十·继善篇中段五判据·君子小人吉凶互见+干合性情）
 * 语证①（@435303）：「小人命内亦有正印官星」
 * 语证②（@435314）：「君子格中也犯七煞羊刃」
 * 语证③（@435654）：「甲逢巳而生旺定怀中正之心」（甲己中正之合生旺）
 * 语证④（@435667）：「丁遇壬而太过必犯淫讹之乱」（丁壬淫匿之合太过）
 * 语证⑤（@435759）：「丙合辛生镇掌威权之职」（丙辛威制之合生旺）
 * 判据（四柱结构可计算项·定性注记不评总分）：
 * ①小人亦有印官——正印与正官并透+柱见七煞或羊刃（劫财帝旺支）→ 吉星虽在但犯煞刃（小人命定性）
 * ②君子亦犯煞刃——七煞或羊刃现+格成（官印双全或食神制煞）→ 凶星不破贵格（君子命定性）
 * ③甲巳中正——甲日+干透己（甲己合）+甲生旺（月令得令或印比≥2）→ 中正之心定性
 * ④丁壬淫讹——丁日+壬≥3（太过）→ 淫讹之乱警示（丁壬合=淫匿之合）
 * ⑤丙辛威权——丙日+辛透（丙辛合）+丙生旺→ 镇掌威权定性
 * 诚实不实装：①「生平少病日主高强」「一世安然财命有气」（健康评分项）②「官刑不犯印绶与天德同宫」（B1671 印绶逢天德已实装同源）③「少乐多忧葢缘日主自弱」（评分项）④「月生日干运行不喜财乡」「日主无依却喜运行财地」（运级细法）⑤「阴若朝阳切忌丙丁离位」（B2005 六阴朝阳已实装）⑥「丙临申位逢阳水」「巳入亥宫见阴木」「庚值寅遇丙」「乙遇巳见辛」（干支病药细法待后续批）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface JishanPian2Hit {
  rank: string;
  verdict: string;
  quote: string;
}

export interface JishanPian2Report {
  hits: JishanPian2Hit[];
  summary: string | null;
}

const Q1 = '小人命内亦有正印官星';
const Q2 = '君子格中也犯七煞羊刃';
const Q3 = '甲逢巳而生旺定怀中正之心';
const Q4 = '丁遇壬而太过必犯淫讹之乱';
const Q5 = '丙合辛生镇掌威权之职';

const WU: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const KE: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
const YIN_YANG: Record<string, number> = { 甲: 1, 丙: 1, 戊: 1, 庚: 1, 壬: 1, 乙: 0, 丁: 0, 己: 0, 辛: 0, 癸: 0 };
const ZHI_ZHU: Record<string, string> = {
  子: '癸', 丑: '己', 寅: '甲', 卯: '乙', 辰: '戊', 巳: '丙', 午: '丁', 未: '己', 申: '庚', 酉: '辛', 戌: '戊', 亥: '壬',
};
// 阳干羊刃（帝旺支）
const REN: Record<string, string> = { 甲: '卯', 丙: '午', 戊: '午', 庚: '酉', 壬: '子' };
// 含长生月（火长生于寅/金长生于巳/水长生于申/木长生于亥）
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

export function assessJishanPian2(
  pillars: PillarLite[],
  dayGan: string,
  monthZhi: string,
): JishanPian2Report {
  const empty: JishanPian2Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;

  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const zhiSet = new Set(zhis);
  const ganSet = new Set(gans);
  const otherGans = gans.filter((_, i) => i !== 2);
  const shiShens = otherGans.map((g) => shiShen(dayGan, g));
  const hits: JishanPian2Hit[] = [];

  const dw = WU[dayGan];
  const seasonWang = (SEASON_WANG[dw] || []).includes(monthZhi) || (SEASON_WANG[SHENG[dw]] || []).includes(monthZhi);
  const yinBiCount = shiShens.filter((s) => s === '正印' || s === '偏印' || s === '比肩' || s === '劫财').length;
  const shengWang = seasonWang || yinBiCount >= 2;

  const hasGuan = shiShens.includes('正官');
  const hasSha = shiShens.includes('七煞');
  const hasZhengYin = shiShens.includes('正印');
  const hasShi = shiShens.includes('食神');
  // 羊刃=阳干刃支现于柱
  const hasRen = dayGan in REN && zhiSet.has(REN[dayGan]);

  // ①小人亦有印官：印官并透+犯煞/刃
  if (hasZhengYin && hasGuan && (hasSha || hasRen)) {
    hits.push({ rank: '小人亦有印官', verdict: '小人命内亦有正印官星——印官并透而柱犯' + (hasSha && hasRen ? '七煞羊刃' : hasSha ? '七煞' : '羊刃') + '（吉星不泯）', quote: Q1 });
  }
  // ②君子亦犯煞刃：煞/刃现+格成（官印双全或食神制煞）
  const geCheng = (hasGuan && hasZhengYin) || (hasSha && hasShi);
  if ((hasSha || hasRen) && geCheng) {
    hits.push({ rank: '君子亦犯煞刃', verdict: '君子格中也犯七煞羊刃——' + (hasSha && hasShi ? '食神制煞成格' : '官印相生成格') + '，凶星不破贵格', quote: Q2 });
  }
  // ③甲巳中正
  if (dayGan === '甲' && ganSet.has('己') && shengWang) {
    hits.push({ rank: '甲巳中正', verdict: '甲逢巳（己）而生旺——甲己中正之合+身生旺（定怀中正之心）', quote: Q3 });
  }
  // ④丁壬淫讹
  if (dayGan === '丁') {
    const renCount = gans.filter((g, gi) => g === '壬' && gi !== 2).length;
    if (renCount >= 3) {
      hits.push({ rank: '丁壬淫讹', verdict: `丁遇壬而太过（壬透${renCount}位）——丁壬淫匿之合太过（必犯淫讹之乱警示）`, quote: Q4 });
    }
  }
  // ⑤丙辛威权
  if (dayGan === '丙' && ganSet.has('辛') && shengWang) {
    hits.push({ rank: '丙辛威权', verdict: '丙合辛生——丙辛威制之合+丙生旺（镇掌威权之职）', quote: Q5 });
  }

  if (hits.length === 0) return empty;
  const summary = '继善篇批二（定性注记不评总分）：小人君子吉凶互见/甲巳中正/丁壬淫讹/丙辛威权';
  return { hits, summary };
}
