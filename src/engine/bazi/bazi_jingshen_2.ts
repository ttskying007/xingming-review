/**
 * B2157 三命通会·惊神论批二（4 判据·神煞结构域简化）
 * 语证：@459689~@460438 段——①「孤辰值华葢道士僧尼」（葢=盖）②「天乙一字遇长生利名兼享」
 * ③「驿马临刑带禄为牙致富」（禄条件注记不评）④「日贵日徳逢冲战此命危亡可立防」（徳=德）。
 * 简化口径：孤辰/华盖/驿马以年支三合起（星支排除年支自身——B2099 教训）；
 * 天乙长生只评阳干日干（阴干长生歧义）；日贵=日柱四贵（丁酉丁亥癸卯癸巳）+对冲支现。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Jingshen2Hit { rank: string; verdict: string; quote: string; }
export interface Jingshen2Report { hits: Jingshen2Hit[]; summary: string | null; }

const ZHI: string[] = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const GUCHEN: Record<string, string> = { 亥: '寅', 子: '寅', 丑: '寅', 寅: '巳', 卯: '巳', 辰: '巳', 巳: '申', 午: '申', 未: '申', 申: '亥', 酉: '亥', 戌: '亥' };
const HUAGAI: Record<string, string> = { 寅: '戌', 午: '戌', 戌: '戌', 申: '辰', 子: '辰', 辰: '辰', 巳: '丑', 酉: '丑', 丑: '丑', 亥: '未', 卯: '未', 未: '未' };
const YIMA: Record<string, string> = { 寅: '申', 午: '申', 戌: '申', 申: '寅', 子: '寅', 辰: '寅', 巳: '亥', 酉: '亥', 丑: '亥', 亥: '巳', 卯: '巳', 未: '巳' };
const TIANYI: Record<string, string[]> = { 甲: ['丑', '未'], 戊: ['丑', '未'], 庚: ['丑', '未'], 乙: ['子', '申'], 己: ['子', '申'], 丙: ['亥', '酉'], 丁: ['亥', '酉'], 壬: ['巳', '卯'], 癸: ['巳', '卯'], 辛: ['寅', '午'] };
const CHANGSHENG: Record<string, string> = { 甲: '亥', 丙: '寅', 戊: '寅', 庚: '巳', 壬: '申' };
const HUXING: string[][] = [['子', '卯'], ['寅', '巳'], ['寅', '申'], ['巳', '申'], ['丑', '戌'], ['丑', '未'], ['戌', '未']];
const DUICHONG: Record<string, string> = { 子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅', 卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳' };
const RIGUI: string[][] = [['丁', '酉'], ['丁', '亥'], ['癸', '卯'], ['癸', '巳']];

export function assessJingshen2(pillars: PillarLite[], dayGan: string): Jingshen2Report {
  const empty: Jingshen2Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const yearZhi = zhis[0];
  const rest = zhis.filter((z, i) => i !== 0);
  const hits: Jingshen2Hit[] = [];
  const push = (rank: string, verdict: string, quote: string) => hits.push({ rank, verdict, quote });
  // ① 孤辰值华盖
  const gc = GUCHEN[yearZhi], hg = HUAGAI[yearZhi];
  const gcHit = gc && rest.includes(gc), hgHit = hg && rest.includes(hg);
  if (gcHit && hgHit) push('孤辰华盖', '孤辰值华葢，道士僧尼之命（年支' + yearZhi + '起孤辰' + gc + '华葢' + hg + '同现）', '孤辰值华葢道士僧尼');
  // ② 天乙遇长生（只评阳干日干）
  const ty = TIANYI[dayGan], cs = CHANGSHENG[dayGan];
  if (cs) {
    const tyHit = ty.some((z) => zhis.includes(z)), csHit = zhis.includes(cs);
    if (tyHit && csHit) push('天乙长生', '天乙一字遇长生，利名兼享（天乙' + ty.join('/') + '与长生' + cs + '同现）', '天乙一字遇长生利名兼享');
  }
  // ③ 驿马临刑（禄条件注记不评）
  const ym = YIMA[yearZhi];
  if (ym && rest.includes(ym)) {
    const xingAll = [...zhis];
    const hasXing = HUXING.some(([a, b]) => (a === ym && xingAll.includes(b)) || (b === ym && xingAll.includes(a)));
    if (hasXing) push('驿马临刑', '驿马临刑带禄，为牙致富（驿马' + ym + '逢互刑；带禄条件注记不评）', '驿马临刑带禄为牙致富');
  }
  // ④ 日贵逢冲
  const dayPillar = [gans[2], zhis[2]];
  const isRigui = RIGUI.some(([g, z]) => g === dayPillar[0] && z === dayPillar[1]);
  if (isRigui && zhis.includes(DUICHONG[dayPillar[1]])) push('日贵逢冲', '日贵日徳逢冲战，此命危亡可立防（日柱' + dayPillar.join('') + '逢对冲' + DUICHONG[dayPillar[1]] + '）', '日贵日徳逢冲战此命危亡可立防');
  const summary = hits.length > 0 ? '惊神论批二命中 ' + hits.length + ' 条（B2157 神煞简化口径）' : null;
  return { hits, summary };
}
