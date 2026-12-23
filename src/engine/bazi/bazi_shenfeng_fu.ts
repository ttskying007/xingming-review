/**
 * B2357：神峰通考·通明赋/天玄赋/幽玄赋/命例批注 4 判实装
 *  语源：shenfeng_tongkao.txt（通明赋 @10713、天玄赋 @15922 起）。
 *  查重不装（grep 证实）：去留舒配（bazi_mingtong_geju8 ⑤ 去食存杀同域）；
 *  女命夫星受制/金轻火重等性别类历批不装；楠曰命例批注为运依赖+引证类不装。
 *  本批实装（简化口径诚实注记）：
 *  ①禄得天时（通明赋）：正官透时干，且官星自身禄位见于四支 → 奇花金带之荣贵。
 *  ②杀重无制（天玄赋）：官杀（干+支藏）≥3 且帮身≤2 且食伤印皆不透 → 早赴幽冥之客
 *   （运域部分「行杀旺运」不判，注记）。
 *  ③身柔杀重印透（幽玄赋）：官杀≥2 且帮身≤2 且印透干 → 声名遍野（杀印相生简化盘内判）。
 *  ④土厚埋金（朱逢升尚书例批注）：庚辛日干且戊己透干≥2 且地支藏土≥2 → 埋金塞滞之断。
 */
import { ZHI_CANG_GAN, getTenGod } from './bazi_engine.ts';

export interface ShenfengFuNote { verse: string; verdict: string; quote: string }

const LU: Record<string, string> = { 甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳', 己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子' };
const TU_ZHI = ['辰', '戌', '丑', '未', '午'];

export function assessShenfengFu(pillars: Array<{ gan: string; zhi: string }>, dayGan: string): ShenfengFuNote[] {
  const out: ShenfengFuNote[] = [];
  if (!dayGan || !pillars || pillars.length < 4) return out;
  const god = (g: string) => getTenGod(dayGan, g);
  const tuGans = [pillars[0].gan, pillars[1].gan, pillars[3].gan];
  const allZhi = pillars.map((p) => p.zhi);

  // ① 禄得天时：正官透时干 + 官星禄位见四支
  const shiGuan = god(pillars[3].gan) === '正官';
  if (shiGuan && allZhi.includes(LU[pillars[3].gan])) {
    out.push({ verse: '禄得天时', verdict: `时干${pillars[3].gan}为正官而建禄于${LU[pillars[3].gan]}——奇花金带之荣贵（简化：官禄位见四支任一）`, quote: '通明赋》云：禄得天时，奇花生于金带。' });
  }
  // 帮身口径（历批固化）：比肩+劫财+正印+偏印（干+支藏，日干跳过日支仍计）
  let bang = 0, guisha = 0, yinTou = false, shishangTou = false;
  for (let i = 0; i < 4; i++) {
    const gans = i === 2 ? [...(ZHI_CANG_GAN[pillars[i].zhi] || [])] : [pillars[i].gan, ...(ZHI_CANG_GAN[pillars[i].zhi] || [])]; // 日干跳过、日支藏干仍计（B2323 口径）
    for (const g of gans) {
      const t = god(g);
      if (['比肩', '劫财', '正印', '偏印'].includes(t)) bang++;
      if (['正官', '七杀'].includes(t)) guisha++;
    }
  }
  for (const g of tuGans) {
    const t = god(g);
    if (['正印', '偏印'].includes(t)) yinTou = true;
    if (['食神', '伤官'].includes(t)) shishangTou = true;
  }
  // ② 杀重无制（天玄赋）
  if (guisha >= 3 && bang <= 2 && !yinTou && !shishangTou) {
    out.push({ verse: '杀重无制', verdict: `官杀重（${guisha}处）而身弱（帮身${bang}）、印食皆不透——杀星重而早赴幽冥之客（运域「行杀旺运」不判，简化盘内判）`, quote: '天玄赋》云：杀星重而行杀旺运，早赴幽冥之客。' });
  }
  // ③ 身柔杀重印透（幽玄赋）——简化：帮身≤3（印透即弱势表征，诚实注记）
  if (guisha >= 2 && bang <= 3 && yinTou) {
    out.push({ verse: '身柔杀重印透', verdict: `身弱（帮身${bang}，简化≤3）而杀重（${guisha}处）、印星透干杀印相生——声名遍野`, quote: '《幽玄赋》云：身太柔杀太重，声名遍野。' });
  }
  // ④ 土厚埋金
  if (['庚', '辛'].includes(dayGan)) {
    const tuGanCnt = tuGans.filter((g) => ['戊', '己'].includes(g)).length;
    const tuZhiCnt = allZhi.filter((z) => (ZHI_CANG_GAN[z] || []).some((g) => ['戊', '己'].includes(g))).length;
    if (tuGanCnt >= 2 && tuZhiCnt >= 2) {
      out.push({ verse: '土厚埋金', verdict: `${dayGan}日而戊己透干${tuGanCnt}次、支藏土${tuZhiCnt}位——土厚埋金塞滞之断（简化：不含命例运断）`, quote: '重重土厚去埋金，官杀那堪泄气深。' });
    }
  }
  return out;
}
