/**
 * B2133 三命通会·金玉赋批五·收官（5 判据）
 * 语证：@454966 段——①「有夀壬临午位」②「癸坐巳宫」③「丙临申位」④「庚坐燕寅」（③④及巳入巽干
 * 等续句「名曰休囚最嫌尅制」）⑤「男婚媾自刑必娶无夀之妻」。
 * 判据（结构域，定性注记不评总分）：①壬日+日支午 ②癸日+日支巳 ③丙日+日支申
 * ④庚日+日支寅 ⑤日支∈{辰午酉亥}（自刑四支）且他支有同支。
 * 金玉赋至此收官（「莫非命也要当顺之而已」@455090 附近），下一段古籍：心镜五七赋。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Jinyu5Hit { rank: string; verdict: string; quote: string; }
export interface Jinyu5Report { hits: Jinyu5Hit[]; summary: string | null; }

const ZIXING = ['辰', '午', '酉', '亥'];
const SEAT: Array<{ rank: string; dg: string; zhi: string; verdict: string; quote: string }> = [
  { rank: '壬临午位', dg: '壬', zhi: '午', verdict: '壬日坐午——禀中和禄马同乡，有寿之象', quote: '有夀壬臨午位' },
  { rank: '癸坐巳宫', dg: '癸', zhi: '巳', verdict: '癸日坐巳——禄马同乡，有寿之象', quote: '癸坐巳宮' },
  { rank: '丙临申位', dg: '丙', zhi: '申', verdict: '丙日坐申——休囚之象，最嫌克制', quote: '丙臨申位' },
  { rank: '庚坐燕寅', dg: '庚', zhi: '寅', verdict: '庚日坐寅——休囚之象，最嫌克制', quote: '庚坐燕寅' },
];

export function assessJinyu5(pillars: PillarLite[], dayGan: string): Jinyu5Report {
  const empty: Jinyu5Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const zhis = pillars.map((p) => p.zhi);
  const hits: Jinyu5Hit[] = [];
  for (const s of SEAT) {
    if (dayGan === s.dg && zhis[2] === s.zhi) {
      hits.push({ rank: s.rank, verdict: s.verdict, quote: s.quote });
    }
  }
  // ⑤婚媾自刑（日支自刑支+他支同支）
  const dayZhi = zhis[2];
  if (ZIXING.includes(dayZhi) && zhis.some((z, i) => i !== 2 && z === dayZhi)) {
    hits.push({ rank: '婚媾自刑', verdict: '日支' + dayZhi + '自刑——必娶无寿之妻之象', quote: '男婚媾自刑必娶無夀之妻' });
  }
  if (hits.length === 0) return empty;
  const summary = '金玉赋批五·收官（结构域，定性注记不评总分）：壬临午位/癸坐巳宫/丙临申位/庚坐燕寅/婚媾自刑';
  return { hits, summary };
}
