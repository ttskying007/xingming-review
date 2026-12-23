/**
 * B2019 继善篇批三（三命通会卷十·继善篇干支病药段五判据）
 * 语证①（@435703）：「巳入亥宫见阴木终为损夀【时遇丙寅则冠带缨】」
 * 语证②（@435726）：「庚值寅而遇丙主旺无危」
 * 语证③（@435737）：「乙遇巳而见辛身衰有祸」
 * 语证④（@435783）：「独水三犯庚辛号曰体全之象」
 * 语证⑤（@435864）：「金逢艮而遇土号曰还魂」
 * 判据（四柱结构可计算项·定性注记不评总分）：
 * ①巳亥损夀——日支巳+柱见亥+乙透（阴木）→损夀警示；解救=时柱丙寅（冠带缨）
 * ②庚寅遇丙无危——庚日+寅支（财旺）+丙透（煞）→身旺无危（寅中甲丙同宫煞化财权）
 * ③乙巳见辛身衰有祸——乙日+巳支+辛透（七煞）+身衰（失令无印比）→有祸
 * ④独水体全——水≥3+庚辛齐透→体全之象（金白水清吉性）
 * ⑤金土还魂——金日+寅支（绝地）+土印透→还魂
 * 诚实不实装：①「丙临申位逢阳水」（shenruo_lun 已实装；「月逢印绶则安富尊荣」注解分支未并入）②健康五行病药定性（金弱火炎血疾/土虚木旺脾伤/筋疼骨痛/眼暗目昏——条文桶已收，评分映射不实装）③「水归冬旺乐自无忧」「木在春生处世安然」（吉庆定性平淡）④「土临卯位灰心」「金遇火乡挫志」（评分项）⑤「金木交争仁义俱无」「水火递互相伤是非日有」（性格定性泛化）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface JishanPian3Hit {
  rank: string;
  verdict: string;
  quote: string;
}

export interface JishanPian3Report {
  hits: JishanPian3Hit[];
  summary: string | null;
}

const Q1 = '巳入亥宫见阴木终为损夀';
const Q2 = '庚值寅而遇丙主旺无危';
const Q3 = '乙遇巳而见辛身衰有祸';
const Q4 = '独水三犯庚辛号曰体全之象';
const Q5 = '金逢艮而遇土号曰还魂';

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

export function assessJishanPian3(
  pillars: PillarLite[],
  dayGan: string,
  monthZhi: string,
): JishanPian3Report {
  const empty: JishanPian3Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;

  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const zhiSet = new Set(zhis);
  const ganSet = new Set(gans);
  const otherGans = gans.filter((_, i) => i !== 2);
  const shiShens = otherGans.map((g) => shiShen(dayGan, g));
  const hits: JishanPian3Hit[] = [];

  const dw = WU[dayGan];
  const seasonWang = (SEASON_WANG[dw] || []).includes(monthZhi) || (SEASON_WANG[SHENG[dw]] || []).includes(monthZhi);
  const yinBiCount = shiShens.filter((s) => s === '正印' || s === '偏印' || s === '比肩' || s === '劫财').length;
  const shenRuo = !seasonWang && yinBiCount === 0;

  const hasSha = shiShens.includes('七煞');
  const hasYin = shiShens.includes('正印') || shiShens.includes('偏印');

  // ①巳亥损夀：日支巳+柱见亥+乙透；解救=时柱丙寅
  if (zhis[2] === '巳' && zhiSet.has('亥') && ganSet.has('乙')) {
    const jieshu = gans[3] === '丙' && zhis[3] === '寅';
    hits.push({
      rank: '巳亥损夀',
      verdict: jieshu
        ? '巳入亥宫见阴木——然时遇丙寅（解救：冠带缨）'
        : '巳入亥宫见阴木（终为损夀警示）',
      quote: Q1,
    });
  }
  // ②庚寅遇丙无危
  if (dayGan === '庚' && zhiSet.has('寅') && ganSet.has('丙')) {
    hits.push({ rank: '庚寅遇丙无危', verdict: '庚值寅而遇丙——寅中甲丙同宫（财旺之地煞化财权）主旺无危', quote: Q2 });
  }
  // ③乙巳见辛身衰有祸
  if (dayGan === '乙' && zhiSet.has('巳') && ganSet.has('辛') && shenRuo) {
    hits.push({ rank: '乙巳见辛身衰', verdict: '乙遇巳而见辛——辛为七煞+身衰（失令无印比）身衰有祸', quote: Q3 });
  }
  // ④独水体全
  const shuiCount = zhis.filter((z) => ZHI_WU[z] === '水').length + gans.filter((g, gi) => WU[g] === '水' && gi !== 2).length;
  if (shuiCount >= 3 && ganSet.has('庚') && ganSet.has('辛')) {
    hits.push({ rank: '独水体全', verdict: `独水三犯庚辛（水${shuiCount}见+庚辛齐透）——号曰体全之象（金白水清）`, quote: Q4 });
  }
  // ⑤金土还魂
  if (dw === '金' && zhiSet.has('寅') && hasYin) {
    hits.push({ rank: '金土还魂', verdict: '金逢艮（寅绝地）而遇土（印透）——号曰还魂', quote: Q5 });
  }

  if (hits.length === 0) return empty;
  const summary = '继善篇批三（定性注记不评总分）：巳亥损夀/庚寅遇丙/乙巳身衰/独水体全/金土还魂';
  return { hits, summary };
}
