/**
 * B2099 金鼎神秘赋批十五（僧道段 4 判据）
 * 语证①@451031「再防僧道又非艺术五行在无气之乡」②@451046「十干临死墓之地年月尽逢孤寡」③@451059「日时全见元辰累犯空亡重临华葢」④@451073「妻子衰絶身旺无依火盛而身心禅定」⑤@451088「水多而自在逍遥」⑥@451096「命合贵格而死絶心乐清虚」⑦@451107「命无贵气而生旺性好空门」
 * 复用：getTwelveChangsheng（bazi_engine.ts）/孤辰寡宿表（bazi_engine getGuchenGuasu 同口径）。
 */
import { getTwelveChangsheng } from './bazi_engine.ts';
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Jinding15Hit { rank: string; verdict: string; quote: string; }
export interface Jinding15Report { hits: Jinding15Hit[]; summary: string | null; }

const GAN_WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const ZHI_WX: Record<string, string> = { 寅: '木', 卯: '木', 巳: '火', 午: '火', 辰: '土', 戌: '土', 丑: '土', 未: '土', 申: '金', 酉: '金', 亥: '水', 子: '水' };
// 孤辰寡宿（年支三合局，与 bazi_engine getGuchenGuasu 同口径）
const GUGUA: Record<string, { gu: string; gua: string }> = {
  寅: { gu: '巳', gua: '丑' }, 卯: { gu: '巳', gua: '丑' }, 辰: { gu: '巳', gua: '丑' },
  巳: { gu: '申', gua: '辰' }, 午: { gu: '申', gua: '辰' }, 未: { gu: '申', gua: '辰' },
  申: { gu: '亥', gua: '未' }, 酉: { gu: '亥', gua: '未' }, 戌: { gu: '亥', gua: '未' },
  亥: { gu: '寅', gua: '戌' }, 子: { gu: '寅', gua: '戌' }, 丑: { gu: '寅', gua: '戌' },
};
const GAN_LIST = '甲乙丙丁戊己庚辛壬癸';
const ZHI_LIST = '子丑寅卯辰巳午未申酉戌亥';

function xunKong(dayGan: string, dayZhi: string): string[] {
  const gi = GAN_LIST.indexOf(dayGan);
  const zi = ZHI_LIST.indexOf(dayZhi);
  for (let m = 0; m < 6; m++) {
    const n = gi + 10 * m;
    if (n % 12 === zi) {
      const n0 = Math.floor(n / 10) * 10;
      return [ZHI_LIST[(n0 + 10) % 12], ZHI_LIST[(n0 + 11) % 12]];
    }
  }
  return [];
}

export function assessJinding15(pillars: PillarLite[], dayGan: string, gender?: string): Jinding15Report {
  const empty: Jinding15Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const dayZhi = pillars[2].zhi;
  const hourZhi = pillars[3].zhi;
  const hits: Jinding15Hit[] = [];
  const dayWx = GAN_WX[dayGan];
  // ①十干临死墓之地：日干在日支/时支十二宫处死或墓（女命无根之象——僧道非艺术）
  const deadZhi = [dayZhi, hourZhi].filter((z) => ['死', '墓'].includes(getTwelveChangsheng(dayGan, z)));
  if (deadZhi.length >= 1) {
    hits.push({ rank: '十干死墓', verdict: '日干' + dayGan + '临' + deadZhi.join('') + '死墓之地——五行无气', quote: '十干临死墓之地' });
  }
  // ②年月尽逢孤寡：孤寡以年起组（孤寡支是他支，年支自身永不中本组）——月支逢年组孤寡+时支逢日组孤寡（双表尽逢）
  const yg = GUGUA[pillars[0].zhi] || { gu: '', gua: '' };
  const mz = pillars[1].zhi;
  const dg = GUGUA[dayZhi] || { gu: '', gua: '' };
  const mHit = yg.gu && (mz === yg.gu || mz === yg.gua);
  const hHit = dg.gu && (hourZhi === dg.gu || hourZhi === dg.gua);
  if (mHit && hHit) {
    hits.push({ rank: '年月孤寡', verdict: '月支' + mz + '逢年组孤寡+时支' + hourZhi + '逢日组孤寡——年月尽逢孤寡妻子衰绝', quote: '年月尽逢孤寡' });
  }
  // ③日时元辰+空亡重临华盖：日旬空亡两支均在柱（重临）+华盖支在柱
  const kong = xunKong(dayGan, dayZhi);
  const kongCnt = kong.filter((z) => zhis.includes(z)).length;
  const HUAGAI: Record<string, string> = { 寅: '戌', 午: '戌', 戌: '戌', 申: '辰', 子: '辰', 辰: '辰', 巳: '丑', 酉: '丑', 丑: '丑', 亥: '未', 卯: '未', 未: '未' };
  const hgZhi = HUAGAI[dayZhi] || '';
  if (kongCnt >= 2 && hgZhi && zhis.includes(hgZhi)) {
    hits.push({ rank: '空亡华盖', verdict: '日旬空亡' + kong.join('') + '重临+华盖' + hgZhi + '在柱——累犯空亡重临华盖', quote: '累犯空亡重临华葢' });
  }
  // ④火盛水多（身心禅定/自在逍遥）：火支≥2 或火干≥2（盛）+ 水支≥2（多）
  const fireCnt = gans.filter((g) => GAN_WX[g] === '火').length + zhis.filter((z) => ZHI_WX[z] === '火').length;
  const waterCnt = zhis.filter((z) => ZHI_WX[z] === '水').length;
  if (fireCnt >= 3 && waterCnt >= 2) {
    hits.push({ rank: '火盛水多', verdict: '火盛（' + fireCnt + ' 位）而水多（' + waterCnt + ' 位）——身心禅定自在逍遥', quote: '火盛而身心禅定' });
  }
  if (hits.length === 0) return empty;
  const summary = '金鼎神秘赋批十五（定性注记不评总分）：十干死墓/年月孤寡/空亡华盖/火盛水多';
  return { hits, summary };
}
