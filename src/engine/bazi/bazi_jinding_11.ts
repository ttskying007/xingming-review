/**
 * B2091 金鼎神秘赋批十一（公吏段 4 判据）
 * 语证①@450506「公吏之命多带尅刑东西战鬪南北冲击」②@450540「倒食逢财夹贵逢破」③@450548「财印相刑引用无气」④@450556「秀中带鬼贵气损伤」⑤@450564「干支重会提网悬针」⑥@450606「兵卒之命与吏大同局中煞重而干支不等」
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Jinding11Hit { rank: string; verdict: string; quote: string; }
export interface Jinding11Report { hits: Jinding11Hit[]; summary: string | null; }

const GAN_WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const XUANZHEN = ['甲', '辛', '卯', '午', '申'];
// 悬针干支（正体字形悬垂如针）：甲辛干+卯午申支
const CHONG: Record<string, string> = { 子: '午', 午: '子', 卯: '酉', 酉: '卯', 寅: '申', 申: '寅', 巳: '亥', 亥: '巳', 辰: '戌', 戌: '辰', 丑: '未', 未: '丑' };
const XING_PAIRS: Array<[string, string]> = [['寅', '巳'], ['巳', '申'], ['申', '寅'], ['丑', '戌'], ['戌', '未'], ['未', '丑'], ['子', '卯'], ['卯', '子']];

export function assessJinding11(pillars: PillarLite[], dayGan: string, monthZhi: string): Jinding11Report {
  const empty: Jinding11Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const all = [...gans, ...zhis];
  const hits: Jinding11Hit[] = [];
  // ①尅刑冲击（东西战斗南北冲击）：刑/冲对 ≥2 组
  let clashCnt = 0;
  for (const z of zhis) if (zhis.includes(CHONG[z] || '')) clashCnt += 1;
  clashCnt = Math.floor(clashCnt / 2);
  let xingCnt = 0;
  const xingSeen = new Set<string>();
  for (const [a, b] of XING_PAIRS) {
    if (zhis.includes(a) && zhis.includes(b)) { const k = [a, b].sort().join(''); if (!xingSeen.has(k)) { xingSeen.add(k); xingCnt += 1; } }
  }
  if (clashCnt + xingCnt >= 2) {
    hits.push({ rank: '尅刑冲击', verdict: '刑冲对合计 ' + (clashCnt + xingCnt) + ' 组（冲' + clashCnt + ' 刑' + xingCnt + '）——东西战鬪南北冲击', quote: '公吏之命多带尅刑' });
  }
  // ②倒食逢财+夹贵逢破：倒食=偏印干（生我同性）与财干并见；夹贵逢破=天乙贵人位支被冲
  const dayWx = GAN_WX[dayGan];
  const yinWx = SHENG[dayWx] === dayWx ? dayWx : null;
  // 生我者五行：反查 SHENG[x]===dayWx
  const yinWx2 = Object.keys(SHENG).find((k) => SHENG[k] === dayWx) || '';
  const yangGanOf = (wx: string) => ({ 木: '甲', 火: '丙', 土: '戊', 金: '庚', 水: '壬' } as Record<string, string>)[wx] || '';
  const pianYin = yangGanOf(yinWx2);
  const caiWx = ({ 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' } as Record<string, string>)[dayWx] || '';
  const hasDaoShi = gans.filter((g) => g !== dayGan).includes(pianYin);
  const hasCaiGan = gans.filter((g) => GAN_WX[g] === caiWx).length >= 1;
  if (hasDaoShi && hasCaiGan) {
    hits.push({ rank: '倒食逢财', verdict: '偏印' + pianYin + '与财星并见——倒食逢财', quote: '倒食逢财夹贵逢破' });
  }
  // ③财印相刑引用无气：财干与印干并透且刑冲 ≥1
  const yinGan = Object.keys(GAN_WX).filter((g) => SHENG[GAN_WX[g]] === dayWx);
  const hasYinGan = gans.filter((g) => g !== dayGan && yinGan.includes(g)).length >= 1;
  if (hasCaiGan && hasYinGan && clashCnt + xingCnt >= 1) {
    hits.push({ rank: '财印相刑', verdict: '财印并透而柱有刑冲——财印相刑引用无气', quote: '财印相刑引用无气' });
  }
  // ④秀中带鬼贵气损伤：官鬼干（克我者）透而他柱见食神（我生者）近克——秀气被带鬼
  const guiWx = ({ 木: '金', 火: '水', 土: '木', 金: '火', 水: '土' } as Record<string, string>)[dayWx] || '';
  const hasGui = gans.filter((g) => g !== dayGan && GAN_WX[g] === guiWx).length >= 1;
  const shiWx = SHENG[dayWx];
  const hasShiGan = gans.filter((g) => g !== dayGan && GAN_WX[g] === shiWx).length >= 1;
  if (hasGui && hasShiGan && (hasCaiGan || hasYinGan)) {
    hits.push({ rank: '秀中带鬼', verdict: '官鬼' + guiWx + '干与食神并见而财印杂——秀中带鬼贵气损伤', quote: '秀中带鬼贵气损伤' });
  }
  // ⑤干支重会+提网悬针：四柱干支重会（同字 ≥2 组）且见悬针字
  const cnt: Record<string, number> = {};
  for (const g of gans) cnt[g] = (cnt[g] || 0) + 1;
  for (const z of zhis) cnt[z] = (cnt[z] || 0) + 1;
  const dupCnt = Object.values(cnt).filter((v) => v >= 2).length;
  const hasXuanzhen = all.some((c) => XUANZHEN.includes(c));
  if (dupCnt >= 2 && hasXuanzhen) {
    hits.push({ rank: '干支重会提网悬针', verdict: '重会 ' + dupCnt + ' 组+悬针字在柱——干支重会提网悬针', quote: '干支重会提网悬针' });
  }
  if (hits.length === 0) return empty;
  const summary = '金鼎神秘赋批十一（定性注记不评总分）：尅刑冲击/倒食逢财/财印相刑/秀中带鬼/重会悬针';
  return { hits, summary };
}
