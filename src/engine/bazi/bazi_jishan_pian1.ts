/**
 * B2015 继善篇批一（三命通会卷十·继善篇开头段五判据）
 * 语证①（@435384）：「衰则变官为鬼」（注：身衰官旺官即变鬼克身）
 * 语证②（@435393）：「旺则化鬼为官」（注：身旺煞旺煞即化官为用）
 * 语证③（@435420）：「时归日禄生平不喜官星」（注：日禄归时忌官星显露羁绊禄神）
 * 语证④（@435235）：「有官有印无破作廊庙之材」（注：官印相生无伤官破格无财坏印为贵）
 * 语证⑤（@435281）：「非格非局见之焉得为竒」（注：不成格不成局则平常命论）
 * 判据（四柱结构可计算项·定性注记不评总分）：
 * ①衰则变官为鬼——正官透+身弱（日主失令于月+柱无印无比劫）
 * ②旺则化鬼为官——七煞透+身旺（日主得令于月或印比≥3）
 * ③时归日禄忌官——时支=日干禄位+天干透正官/七煞（警示注记；归禄格 B1673 只判正例干无官杀，本条补反例）
 * ④官印廊庙——正官透+印透（正/偏印）+柱无伤官+无财星坏印（官印双全吉格）
 * ⑤非格非局——四柱无官无煞无印无财无食伤专位（十神格局要素贫乏）→ 平常命注记
 * 诚实不实装：①身衰/身旺评分制（用要素计近似，与喜用神评分体系解耦）②「名题金榜身旺逢官」「得佐圣君冲官逢合」（岁运冲合细法）③「财官印绶全备藏蓄四季」（四孟格局 B1671 已实装口径不同）④「官贵太盛才临旺处必倾」（旺度评分项）⑤「阴若朝阳切忌丙丁」（六阴朝阳 B2005 已实装）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface JishanPian1Hit {
  rank: string;
  verdict: string;
  quote: string;
}

export interface JishanPian1Report {
  hits: JishanPian1Hit[];
  summary: string | null;
}

const Q1 = '衰则变官为鬼';
const Q2 = '旺则化鬼为官';
const Q3 = '时归日禄生平不喜官星';
const Q4 = '有官有印无破作廊庙之材';
const Q5 = '非格非局见之焉得为竒';

const WU: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const KE: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
const YIN_YANG: Record<string, number> = { 甲: 1, 丙: 1, 戊: 1, 庚: 1, 壬: 1, 乙: 0, 丁: 0, 己: 0, 辛: 0, 癸: 0 };
const ZHI_ZHU: Record<string, string> = {
  子: '癸', 丑: '己', 寅: '甲', 卯: '乙', 辰: '戊', 巳: '丙', 午: '丁', 未: '己', 申: '庚', 酉: '辛', 戌: '戊', 亥: '壬',
};
// 十干禄位
const LU: Record<string, string> = { 甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳', 己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子' };
// 月令五行旺（日干同类/生我季节→得令近似）
const SEASON_WANG: Record<string, string[]> = {
  木: ['寅', '卯', '辰'], 火: ['巳', '午', '未'], 金: ['申', '酉', '戌'], 水: ['亥', '子', '丑'], 土: ['辰', '戌', '丑', '未'],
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

export function assessJishanPian1(
  pillars: PillarLite[],
  dayGan: string,
  monthZhi: string,
): JishanPian1Report {
  const empty: JishanPian1Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;

  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const otherGans = gans.filter((_, i) => i !== 2);
  const shiShens = otherGans.map((g) => shiShen(dayGan, g));
  const hits: JishanPian1Hit[] = [];

  // 身强弱要素：月令（日干同类或生我→得令）+印比计数
  const dw = WU[dayGan];
  const seasonWang = (SEASON_WANG[dw] || []).includes(monthZhi) || (SEASON_WANG[SHENG[dw]] || []).includes(monthZhi);
  const yinBiCount = shiShens.filter((s) => s === '正印' || s === '偏印' || s === '比肩' || s === '劫财').length;
  const shenRuo = !seasonWang && yinBiCount === 0;
  const shenWang = seasonWang || yinBiCount >= 3;

  const hasGuan = shiShens.includes('正官');
  const hasSha = shiShens.includes('七煞');
  const hasYin = shiShens.includes('正印') || shiShens.includes('偏印');
  const hasCai = shiShens.includes('正财') || shiShens.includes('偏财');
  const hasShang = shiShens.includes('伤官');
  const hasShi = shiShens.includes('食神');

  // ①衰则变官为鬼
  if (hasGuan && shenRuo) {
    hits.push({ rank: '衰则变官为鬼', verdict: '衰则变官为鬼——正官透而身弱（失令无印比帮扶）官旺克身化为鬼', quote: Q1 });
  }
  // ②旺则化鬼为官
  if (hasSha && shenWang) {
    hits.push({ rank: '旺则化鬼为官', verdict: '旺则化鬼为官——七煞透而身旺（得令或印比众）煞即化官为权', quote: Q2 });
  }
  // ③时归日禄忌官星
  if (LU[dayGan] && zhis[3] === LU[dayGan] && (hasGuan || hasSha)) {
    hits.push({ rank: '时归日禄忌官', verdict: `时归日禄——${dayGan}禄在${LU[dayGan]}归时+天干透${hasGuan ? '正官' : '七煞'}（生平不喜官星，官星羁绊禄神）`, quote: Q3 });
  }
  // ④官印廊庙
  if (hasGuan && hasYin && !hasShang && !hasCai) {
    hits.push({ rank: '官印廊庙', verdict: '有官有印——官印双全无伤官破格无财星坏印（作廊庙之材）', quote: Q4 });
  }
  // ⑤非格非局
  if (!hasGuan && !hasSha && !hasYin && !hasCai && !hasShi && !hasShang) {
    hits.push({ rank: '非格非局', verdict: '非格非局——四柱无官煞印财食伤专位格局要素（见之焉得为奇，平常命论）', quote: Q5 });
  }

  if (hits.length === 0) return empty;
  const summary = '继善篇批一（定性注记不评总分）：衰旺鬼官/时禄忌官/官印廊庙/非格非局';
  return { hits, summary };
}
