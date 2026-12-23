/**
 * B2149 三命通会·元妙论批四（13 判据·五行叠干/三合局/四库刑冲结构域）
 * 语证：@458420~@458900 段——①「庚逢水重水冷金寒最喜炎热」②「白虎备润下之水曰富曰荣」
 * ③「勾陈局全润下奔波之徒」④「朱雀三合元武困弱之軰」⑤「金生秋月土重重贫无寸鐡」
 * ⑥「火长夏天金叠叠富有千钟」⑦「春木专遇水多贫贱之流」⑧「冬水独逢金盛寒弱之軰」
 * ⑨「辰戌丑未遇刑冲无人不发」⑩「火向春林逢木旺好去求名」⑪「土临季地见金多堪来出仕」
 * ⑫「甲乙夏荣土星厚功名半喜足田庄」⑬「丙丁冬盛水源清爵禄全欣荣锦綉」。
 * 判据（结构域，定性注记不评总分）：叠干=非日柱干透计数≥2（登记简化）；三合局=三支全；
 * ⑨四库支参与刑/冲对≥1（复用元妙论批三刑冲口径）；青龙全从革/朱雀赋格名歧义不实装。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Yuanmiao4Hit { rank: string; verdict: string; quote: string; }
export interface Yuanmiao4Report { hits: Yuanmiao4Hit[]; summary: string | null; }

const GAN_WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const CHONG: Record<string, string> = { 子: '午', 午: '子', 卯: '酉', 酉: '卯', 寅: '申', 申: '寅', 巳: '亥', 亥: '巳', 辰: '戌', 戌: '辰', 丑: '未', 未: '丑' };
const HUXING_PAIRS: Array<[string, string]> = [['子', '卯'], ['寅', '巳'], ['寅', '申'], ['巳', '申'], ['丑', '戌'], ['丑', '未'], ['戌', '未']];
const SHENZICHEN = ['申', '子', '辰'];

function countWx(gans: string[], wx: string, excludeIdx: number): number {
  return gans.filter((g, i) => i !== excludeIdx && GAN_WX[g] === wx).length;
}

export function assessYuanmiao4(pillars: PillarLite[], dayGan: string): Yuanmiao4Report {
  const empty: Yuanmiao4Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const zhis = pillars.map((p) => p.zhi);
  const gans = pillars.map((p) => p.gan);
  const monthZhi = pillars[1].zhi;
  const dayWx = GAN_WX[dayGan];
  const hits: Yuanmiao4Hit[] = [];
  const push = (rank: string, verdict: string, quote: string) => hits.push({ rank, verdict, quote });
  // ① 庚逢水重（水透≥2）
  if (dayGan === '庚' && countWx(gans, '水', 2) >= 2) push('庚逢水重', '庚逢水重，水冷金寒最喜炎热（喜火，评分域不评）', '庚逢水重水冷金寒最喜炎热');
  // ②③④ 润下水局（申子辰三支全）× 金/土/火日
  const hasSZC = SHENZICHEN.every((z) => zhis.includes(z));
  if (hasSZC) {
    if (dayGan === '庚' || dayGan === '辛') push('白虎润下', '白虎（金）备润下之水，曰富曰荣', '白虎备润下之水曰富曰荣');
    if (dayGan === '戊' || dayGan === '己') push('勾陈润下', '勾陈（土）局全润下，奔波之徒', '勾陈局全润下奔波之徒');
    if (dayGan === '丙' || dayGan === '丁') push('朱雀元武', '朱雀（火）三合元武，困弱之軰', '朱雀三合元武困弱之軰');
  }
  // ⑤~⑧ 月令+叠干
  if ((dayGan === '庚' || dayGan === '辛') && ['申', '酉', '戌'].includes(monthZhi) && countWx(gans, '土', 2) >= 2) push('金秋土重', '金生秋月土重重，贫无寸铁（鐡=铁异体）', '金生秋月土重重贫无寸鐡');
  if ((dayGan === '丙' || dayGan === '丁') && ['巳', '午', '未'].includes(monthZhi) && countWx(gans, '金', 2) >= 2) push('火夏金叠', '火长夏天金叠叠，富有千钟', '火长夏天金叠叠富有千钟');
  if ((dayGan === '甲' || dayGan === '乙') && ['寅', '卯', '辰'].includes(monthZhi) && countWx(gans, '水', 2) >= 2) push('春木水多', '春木专遇水多，贫贱之流', '春木专遇水多贫贱之流');
  if ((dayGan === '壬' || dayGan === '癸') && ['亥', '子', '丑'].includes(monthZhi) && countWx(gans, '金', 2) >= 2) push('冬水金盛', '冬水独逢金盛，寒弱之軰', '冬水独逢金盛寒弱之軰');
  // ⑨ 四库逢刑冲（库支参与刑/冲对≥1）
  const KU = ['辰', '戌', '丑', '未'];
  const kuHit = KU.some((k) => {
    if (!zhis.includes(k)) return false;
    const chongTo = CHONG[k];
    if (zhis.includes(chongTo)) return true;
    return HUXING_PAIRS.some(([x, y]) => (x === k && zhis.includes(y)) || (y === k && zhis.includes(x)));
  });
  if (kuHit) push('四库逢刑冲', '辰戌丑未遇刑冲，无人不发', '辰戌丑未遇刑冲无人不发');
  // ⑩~⑬ 月令+透干
  if ((dayGan === '丙' || dayGan === '丁') && ['寅', '卯', '辰'].includes(monthZhi) && countWx(gans, '木', 2) >= 1) push('火春林木旺', '火向春林逢木旺，好去求名', '火向春林逢木旺好去求名');
  if ((dayGan === '戊' || dayGan === '己') && KU.includes(monthZhi) && countWx(gans, '金', 2) >= 2) push('土季金多', '土临季地见金多，堪来出仕', '土临季地见金多堪来出仕');
  if ((dayGan === '甲' || dayGan === '乙') && ['巳', '午', '未'].includes(monthZhi) && countWx(gans, '土', 2) >= 1) push('甲乙夏土厚', '甲乙夏荣土星厚，功名半喜足田庄', '甲乙夏荣土星厚功名半喜足田庄');
  if ((dayGan === '丙' || dayGan === '丁') && ['亥', '子', '丑'].includes(monthZhi) && countWx(gans, '水', 2) >= 1) push('丙丁冬水源清', '丙丁冬盛水源清，爵禄全欣荣锦绣（綉=绣异体）', '丙丁冬盛水源清爵禄全欣荣锦綉');
  if (hits.length === 0) return empty;
  const summary = '元妙论批四（叠干/三合局/四库刑冲结构域，定性注记不评总分）：庚逢水重/白虎润下/勾陈润下/朱雀元武/金秋土重/火夏金叠/春木水多/冬水金盛/四库逢刑冲/火春林/土季金多/甲乙夏土厚/丙丁冬水源清';
  return { hits, summary };
}
