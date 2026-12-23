/**
 * B2061 金声玉振赋批一（三命通会卷十二·金声玉振赋开头段五判据）
 * 语证①@447035「鸳鸯比翼见江湖必遂平生」
 * 语证②@447131「蝴蝶双飞逢园囿方为得所」
 * 语证③@447193「采精金于青沙黄碛别利器于错节盘根」
 * 语证④@447372「如逢既济未济休疑冲并休疑无依」
 * 语证⑤@447469「内有三正三偏不必生扶不必透露」
 * 判据（定性注记不评总分）：
 * ①鸳鸯比翼——四柱任意两柱干五合或支六合配对≥3 对（原例丙戌辛丑丁巳壬寅：丙辛/丁壬/寅戌/丑巳四合）→ 江湖比翼平生遂志定性。
 * ②蝴蝶双飞——岁柱=日柱且月柱=时柱（干支全同；原例辛未戊戌辛未戊戌）→ 园囿得所定性（木库纳音细法不注）。
 * ③采精金——甲午日+己巳时 或 乙未日+戊寅时（沙中金日+青沙黄碛时，严格按原文配对）→ 利器定性。
 * ④既济——岁柱=日柱且月柱=时柱+干见水火（原例壬子丙午壬子丙午）→ 太贵冲并不疑定性；未济不对称形态简化不实装。
 * ⑤三正三偏——月支巳+日干壬（巳藏丙戊庚=偏财偏官偏印三偏）或日干癸（正财正官正印三正）→ 不必生扶不必透露定性。
 * 查重（2026-10-04）：沙中金已有 bazi_nayin/bazi_taigong_detail 纳音域——本批「沙中金日+青沙黄碛时」金声玉振配格语境不同首批；鸳鸯比翼/蝴蝶双飞/既济/三正三偏均首批；三奇凶格（戌辰匠）与真宝赋时上三奇域不同批另批登记。
 * 诚实不实装：①丙辛化水「江湖之象」具体化条件（简化为两两相合≥3）②德合双鸯格细分③园囿平地木纳音合格细法（无木气虚名虚利判）④甲乙卯月+壬申癸酉剑锋金变例（另批）⑤错节盘根木细法⑥未济不对称形态（丁卯丙午丙戌甲午）与聚精会神解（另批）⑦日干衰弱须生扶例外⑧源浊流清/根甜裔苦（@446760 段另批）⑨奔道途丧生/坐囹圄亡命凶格（另批）⑩刃重官轻屠沽/马疲印破刀笔凶格（另批）⑪三奇再犯戌辰斵削裁缝匠凶格（另批）⑫四柱尽归禄位眉寿景福（guilu_ge 域语境不同另批）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Jinsheng1Hit { rank: string; verdict: string; quote: string; }
export interface Jinsheng1Report { hits: Jinsheng1Hit[]; summary: string | null; }

const Q1 = '鸳鸯比翼见江湖必遂平生';
const Q2 = '蝴蝶双飞逢园囿方为得所';
const Q3 = '采精金于青沙黄碛别利器于错节盘根';
const Q4 = '如逢既济未济休疑冲并休疑无依';
const Q5 = '内有三正三偏不必生扶不必透露';

const WU: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
// 天干五合
const GAN_HE: Record<string, string> = { 甲: '己', 己: '甲', 乙: '庚', 庚: '乙', 丙: '辛', 辛: '丙', 丁: '壬', 壬: '丁', 戊: '癸', 癸: '戊' };
// 地支六合（规范对）
const ZHI_HE: Record<string, string> = { 子: '丑', 丑: '子', 寅: '亥', 亥: '寅', 卯: '戌', 戌: '卯', 辰: '酉', 酉: '辰', 巳: '申', 申: '巳', 午: '未', 未: '午' };
// 地支三合局半合对（原文注「寅戌合丑巳合」以半合论合）：同局二支任配
const ZHI_BANHE = (a: string, b: string) => {
  const SETS = [['寅', '午', '戌'], ['巳', '酉', '丑'], ['申', '子', '辰'], ['亥', '卯', '未']];
  return a !== b && SETS.some((s) => s.includes(a) && s.includes(b));
};
// 巳支藏干全口径（丙戊庚——本批三正三偏须戊，不用简化表）
const SI_CANG = ['丙', '戊', '庚'];

export function assessJinsheng1(pillars: PillarLite[], dayGan: string, monthZhi: string): Jinsheng1Report {
  const empty: Jinsheng1Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const hits: Jinsheng1Hit[] = [];
  void monthZhi;

  // ①鸳鸯比翼（任意两柱干五合或支六合/半合≥3 对；原文注寅戌合丑巳合以半合论）
  let pairCnt = 0;
  for (let i = 0; i < 4; i++) {
    for (let j = i + 1; j < 4; j++) {
      if (GAN_HE[gans[i]] === gans[j] || ZHI_HE[zhis[i]] === zhis[j] || ZHI_BANHE(zhis[i], zhis[j])) pairCnt++;
    }
  }
  if (pairCnt >= 3) {
    hits.push({ rank: '鸳鸯比翼', verdict: '四柱干五合/支六合配对' + pairCnt + ' 见（≥3）——江湖比翼平生遂志定性（化水细法不注）', quote: Q1 });
  }
  // ②蝴蝶双飞（岁=日 且 月=时 干支全同）
  if (gans[0] === gans[2] && zhis[0] === zhis[2] && gans[1] === gans[3] && zhis[1] === zhis[3]) {
    hits.push({ rank: '蝴蝶双飞', verdict: '岁柱=日柱且月柱=时柱干支全同——园囿得所定性（木库纳音细法不注）', quote: Q2 });
  }
  // ③采精金（甲午日+己巳时 或 乙未日+戊寅时，严格原文配对）
  const isJiaWuDay = dayGan === '甲' && zhis[2] === '午';
  const isYiWeiDay = dayGan === '乙' && zhis[2] === '未';
  const hourGz = gans[3] + zhis[3];
  if ((isJiaWuDay && hourGz === '己巳') || (isYiWeiDay && hourGz === '戊寅')) {
    hits.push({ rank: '采精金', verdict: '沙中金日（' + (isJiaWuDay ? '甲午' : '乙未') + '）+青沙黄碛时（' + hourGz + '）——错节盘根利器定性', quote: Q3 });
  }
  // ④既济（岁=日 且 月=时 + 干见水火）
  if (gans[0] === gans[2] && zhis[0] === zhis[2] && gans[1] === gans[3] && zhis[1] === zhis[3]) {
    const ws = new Set(gans.map((g) => WU[g]));
    if (ws.has('水') && ws.has('火')) {
      hits.push({ rank: '既济格', verdict: '岁=日月=时对仗+干水火并见（原例壬子丙午壬子丙午）——冲并不疑太贵定性', quote: Q4 });
    }
  }
  // ⑤三正三偏（月支巳+壬日三偏/癸日三正；巳藏丙戊庚全口径）
  if (zhis[1] === '巳' && (dayGan === '壬' || dayGan === '癸')) {
    const full = SI_CANG.every((c) => ['丙', '戊', '庚'].includes(c));
    if (full) {
      hits.push({ rank: '三正三偏', verdict: dayGan === '壬' ? '壬日巳月（丙偏财/戊偏官/庚偏印）三偏全——不必生扶不必透露定性' : '癸日巳月（丙正财/戊正官/庚正印）三正全——不必生扶不必透露定性', quote: Q5 });
    }
  }

  if (hits.length === 0) return empty;
  const summary = '金声玉振赋批一（定性注记不评总分）：鸳鸯比翼/蝴蝶双飞/采精金/既济格/三正三偏';
  return { hits, summary };
}
