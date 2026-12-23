/**
 * B3129 三命通会·搜髓歌（通会版@461241）对拍批一 4 判
 * 语证（简体混排照录）：
 *  ①「煞官拱印贵不小烜赫威名定振扬」——透官/煞+透印（杀印相生面）
 *  ②「生居九夏火土多利逢水济贵中和」——月支巳午未+火土多+透水（调候）
 *  ③「身旺比肩坐驿马兄弟飘蓬好潇洒」——比肩透≥2+驿马现
 *  ④「日主七煞带枭食妻主虚胎小产多」——七煞透+枭食透
 * 查重：寸金搜髓论（B2291/B2339/B2353）已装朝求暮讨/紫袍金带/月令相逢/一逢制伏/
 *   既济/提纲刑冲/妻贤悠悠/财星入库/子息聪明/枭食痨病等——本批只装上述 4 处未覆盖面。
 * 简化口径：五行计数=天干透+支本气（B3128 同款）；驿马=年支/日支双起位（B3128 表）；
 *   拱印判不验拱字本义（隔支夹印歧义不评，取杀印相生义注记）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';
import { shiShen } from './bazi_jingfang_1.ts';

export interface SousuiTgHit { rank: string; verdict: string; quote: string; }
export interface SousuiTgReport { hits: SousuiTgHit[]; summary: string | null; }

const GAN_WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const ZHI_WX: Record<string, string> = { 寅: '木', 卯: '木', 辰: '土', 巳: '火', 午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水', 子: '水', 丑: '土' };
const YIMA: Record<string, string> = { 申: '寅', 寅: '申', 巳: '亥', 亥: '巳' };
const GROUP_OF: Record<string, string> = { 子: '申', 午: '寅', 酉: '巳', 卯: '亥', 辰: '申', 戌: '寅', 丑: '巳', 未: '亥' };

export function assessSousuiTonghui(pillars: PillarLite[], dayGan: string): SousuiTgReport {
  const empty: SousuiTgReport = { hits: [], summary: null };
  if (pillars.length < 4 || !dayGan) return empty;
  const hits: SousuiTgHit[] = [];
  const push = (rank: string, verdict: string, quote: string) => hits.push({ rank, verdict, quote });
  const tuGans = [pillars[0].gan, pillars[1].gan, pillars[3].gan]; // 非日干三柱
  const god = (g: string) => shiShen(dayGan, g);
  const godsTu = tuGans.map(god);
  const zhis = pillars.map((p) => p.zhi);

  // ① 煞官拱印：官/煞透≥1 + 印透≥1（杀印相生义注记）
  const guanSha = godsTu.filter((s) => s === '正官' || s === '七煞').length;
  const yinTu = godsTu.filter((s) => s === '正印' || s === '偏印').length;
  if (guanSha >= 1 && yinTu >= 1) {
    push('煞官拱印', `官煞透${guanSha}印透${yinTu}——煞官拱印贵不小，烜赫威名定振扬（杀印相生义；隔支夹拱本义歧义不评）`, '煞官拱印贵不小烜赫威名定振扬');
  }
  // ② 九夏火土利水济：月支巳午未 + 火土计≥4 + 透水≥1（非日干亦可作调候透）
  const SUMMER = new Set(['巳', '午', '未']);
  if (SUMMER.has(pillars[1].zhi)) {
    const fireEarth = pillars.filter((p) => GAN_WX[p.gan] === '火' || GAN_WX[p.gan] === '土' || ZHI_WX[p.zhi] === '火' || ZHI_WX[p.zhi] === '土').length;
    const waterTu = pillars.some((p, i) => i !== 2 && GAN_WX[p.gan] === '水');
    if (fireEarth >= 4 && waterTu) {
      push('九夏火土水济', `月支${pillars[1].zhi}夏令火土计${fireEarth}且透水——生居九夏火土多，利逢水济贵中和（调候面）`, '生居九夏火土多利逢水济贵中和');
    }
  }
  // ③ 兄弟飘蓬：比肩透≥2（非日干三柱）+ 驿马现≥1（年/日双起位）
  const biJian = godsTu.filter((s) => s === '比肩').length;
  const yimaSet = new Set<string>();
  for (const q of new Set([pillars[0].zhi, pillars[2].zhi])) {
    const g0 = GROUP_OF[q] || q;
    if (g0 && YIMA[g0]) yimaSet.add(YIMA[g0]);
  }
  const maCnt = zhis.filter((z) => yimaSet.has(z)).length;
  if (biJian >= 2 && maCnt >= 1) {
    push('兄弟飘蓬', `比肩透${biJian}驿马现${maCnt}位——身旺比肩坐驿马，兄弟飘蓬好潇洒`, '身旺比肩坐驿马兄弟飘蓬好潇洒');
  }
  // ④ 七煞带枭食：七煞透 + 枭食透（偏印/食神）
  const sha = godsTu.includes('七煞');
  const xiaoShi = godsTu.filter((s) => s === '偏印' || s === '食神').length;
  if (sha && xiaoShi >= 1) {
    push('七煞带枭食', `七煞与枭食并透——日主七煞带枭食，妻主虚胎小产多（妻妾/产育凶面）`, '日主七煞带枭食妻主虚胎小产多');
  }

  const summary = hits.length > 0 ? '搜髓歌对拍批一命中 ' + hits.length + ' 条（B3129 简化口径）' : null;
  return { hits, summary };
}
