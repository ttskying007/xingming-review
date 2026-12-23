/**
 * B2119 三命通会·元机赋批二（逐干四时 5 判据）
 * 语证：@452905「甲乙秋生金透露水木火运荣昌」@452918「丙丁冬降水汪洋火土木方贵显」
 * @452931「戊巳春生西南方有救」@452940「庚辛夏长水土运无妨」@452949「壬癸逢于土旺金木宜荣」。
 * 判据（结构域：月令+日干+透干；岁运吉凶为定性注记不评总分）：
 * ①甲乙日+月支申酉（秋）+透庚辛 ②丙丁日+月支亥子（冬）+透壬癸 ③戊己日+月支寅卯辰（春）
 * ④庚辛日+月支巳午未（夏）⑤壬癸日+月支辰戌丑未（土旺）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Yuanji2Hit { rank: string; verdict: string; quote: string; }
export interface Yuanji2Report { hits: Yuanji2Hit[]; summary: string | null; }

const QIU = ['申', '酉'];
const DONG = ['亥', '子'];
const CHUN = ['寅', '卯', '辰'];
const XIA = ['巳', '午', '未'];
const TUWANG = ['辰', '戌', '丑', '未'];

export function assessYuanji2(pillars: PillarLite[], dayGan: string): Yuanji2Report {
  const empty: Yuanji2Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const mZ = pillars[1].zhi;
  const gans = pillars.map((p) => p.gan);
  const hits: Yuanji2Hit[] = [];
  if ((dayGan === '甲' || dayGan === '乙') && QIU.includes(mZ) && (gans.includes('庚') || gans.includes('辛'))) {
    hits.push({ rank: '甲乙秋生金透', verdict: dayGan + '日秋生（月' + mZ + '）金透——水木火运荣昌（岁运注记）', quote: '甲乙秋生金透露水木火運榮昌' });
  }
  if ((dayGan === '丙' || dayGan === '丁') && DONG.includes(mZ) && (gans.includes('壬') || gans.includes('癸'))) {
    hits.push({ rank: '丙丁冬降水汪', verdict: dayGan + '日冬生（月' + mZ + '）水汪洋——火土木方贵显（岁运注记）', quote: '丙丁冬降水汪洋火土木方貴顯' });
  }
  if ((dayGan === '戊' || dayGan === '己') && CHUN.includes(mZ)) {
    hits.push({ rank: '戊己春生', verdict: dayGan + '日春生（月' + mZ + '）——西南方有救（岁运注记）', quote: '戊巳春生西南方有救' });
  }
  if ((dayGan === '庚' || dayGan === '辛') && XIA.includes(mZ)) {
    hits.push({ rank: '庚辛夏长', verdict: dayGan + '日夏生（月' + mZ + '）——水土运无妨（岁运注记）', quote: '庚辛夏長水土運無妨' });
  }
  if ((dayGan === '壬' || dayGan === '癸') && TUWANG.includes(mZ)) {
    hits.push({ rank: '壬癸逢土旺', verdict: dayGan + '日逢土旺（月' + mZ + '）——金木宜荣（岁运注记）', quote: '壬癸逢于土旺金木宜榮' });
  }
  if (hits.length === 0) return empty;
  const summary = '元机赋批二（逐干四时，定性注记不评总分）：甲乙秋/丙丁冬/戊己春/庚辛夏/壬癸土旺';
  return { hits, summary };
}
