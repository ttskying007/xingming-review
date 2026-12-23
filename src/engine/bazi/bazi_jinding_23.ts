/**
 * B2115 金鼎神秘赋批二十三（入赘段 4 判据）
 * 语证：@452370「金居金位遇卯寅」@452377「木到木乡逢丑未」@452396「入墓魁罡临命见华葢」
 * @452405「一生就妻为活」@452411「丑未重犯遇寡宿」@452418「半世从妇入舍」。
 * 判据：①金日（庚辛）+寅卯支≥2 ②木日（甲乙）+丑未支≥2 ③魁罡日柱（庚辰庚戌壬辰戊戌）+年支三合华盖==日支
 * ④丑未支≥2+年支三合寡宿见日/时支。定性注记不评总分。
 * 诚实不实装：倒食无食/偏财遇比身旺（评分域）；四柱往来有情携手为婚（全局情合域）；
 * 三元重犯隂合/阳衰隂旺（阴阳计数+体用域）；休败尅滞多招外婿（全局克滞评分域）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Jinding23Hit { rank: string; verdict: string; quote: string; }
export interface Jinding23Report { hits: Jinding23Hit[]; summary: string | null; }

const GAN_WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const KUIGANG = ['庚辰', '庚戌', '壬辰', '戊戌'];
const HUAGAI: Record<string, string> = { 寅: '戌', 午: '戌', 戌: '戌', 申: '辰', 子: '辰', 辰: '辰', 亥: '未', 卯: '未', 未: '未', 巳: '丑', 酉: '丑', 丑: '丑' };
const GUASU: Record<string, string> = { 亥: '戌', 子: '戌', 丑: '戌', 寅: '丑', 卯: '丑', 辰: '丑', 巳: '辰', 午: '辰', 未: '辰', 申: '未', 酉: '未', 戌: '未' };

export function assessJinding23(pillars: PillarLite[], dayGan: string): Jinding23Report {
  const empty: Jinding23Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const zhis = pillars.map((p) => p.zhi);
  const yearZhi = pillars[0].zhi;
  const dayZhi = pillars[2].zhi;
  const hourZhi = pillars[3].zhi;
  const dayPillar = dayGan + dayZhi;
  const hits: Jinding23Hit[] = [];
  // ①金日+寅卯支≥2
  const yinMao = zhis.filter((z) => z === '寅' || z === '卯').length;
  if ((dayGan === '庚' || dayGan === '辛') && yinMao >= 2) {
    hits.push({ rank: '金居寅卯', verdict: '金日寅卯支' + yinMao + '处——男子舍居异姓入赘', quote: '金居金位遇卯寅' });
  }
  // ②木日+丑未支≥2
  const chouWei = zhis.filter((z) => z === '丑' || z === '未').length;
  if (GAN_WX[dayGan] === '木' && chouWei >= 2) {
    hits.push({ rank: '木乡丑未', verdict: '木日丑未支' + chouWei + '处——别祖宗入舍之门', quote: '木到木鄉逢丑未' });
  }
  // ③魁罡日+华盖（年支三合华盖==日支）
  if (KUIGANG.includes(dayPillar) && HUAGAI[yearZhi] === dayZhi) {
    hits.push({ rank: '魁罡华盖', verdict: dayPillar + '日魁罡临命、年支' + yearZhi + '华盖见' + dayZhi + '——一生就妻为活', quote: '入墓魁罡臨命見華葢' });
  }
  // ④丑未≥2+寡宿（年支三合寡宿见日/时支）
  const guasu = GUASU[yearZhi];
  if (chouWei >= 2 && (dayZhi === guasu || hourZhi === guasu)) {
    hits.push({ rank: '丑未寡宿', verdict: '丑未重犯' + chouWei + '处、年支' + yearZhi + '起寡宿' + guasu + '——半世从妇入舍', quote: '丑未重犯遇寡宿' });
  }
  if (hits.length === 0) return empty;
  const summary = '金鼎神秘赋批二十三（入赘段，定性注记不评总分）：金寅卯/木丑未/魁罡华盖/丑未寡宿';
  return { hits, summary };
}
