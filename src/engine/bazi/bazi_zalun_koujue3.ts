/**
 * B2361：渊海子平·杂论口诀余段 2 判实装（yuanhai_ziping.txt @26174 段尾）
 * 查重不装：排比四句（B2333 zakou_jue）、明杀合去/暗杀合来/杂官/劫刃/杀枭（B2347 koujue）、
 * 驿马/受气/丙寅/化气日（B2349 koujue2）、伤官见官四句（B1847 域）、
 * 二德无破（性别分叉类不装+天月二德仅运类文件载）、财命有气背禄不贫（有气判据简化失真）、
 * 先贫后富/先富后贫（B2103 域）、入格清奇（格局域 B2343 覆盖）。
 * 本批实装：
 * ①时杀喜冲：时支藏干含七杀且时支与日支或年支六冲（性别域不装，刃判 B1851 已覆盖）。
 * ②重犯财官：官杀透干≥1 且财星总数（年月时干+四支藏干）≥2 → 贵。
 */
import { ZHI_CANG_GAN, getTenGod } from './bazi_engine.ts';
import { JieCaiPillar } from './bazi_lun_jiecai.ts';

export interface ZaKou3Note { verse: string; quote: string; verdict: string }

const CHONG: Record<string, string> = { 子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅', 卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳' };

export function assessZaKouJue3(pillars: JieCaiPillar[], dayGan: string): ZaKou3Note[] {
  const out: ZaKou3Note[] = [];
  if (!dayGan || !pillars || pillars.length < 4) return out;
  const hourZhi = pillars[3]?.zhi;
  const canggan = (hourZhi && ZHI_CANG_GAN[hourZhi]) || [];
  const hourSha = canggan.some((g) => g !== dayGan && getTenGod(dayGan, g) === '七杀');
  const chongHit = hourZhi ? [pillars[0]?.zhi, pillars[2]?.zhi].some((z) => z && CHONG[z] === hourZhi) : false;
  if (hourSha && chongHit) {
    out.push({ verse: '时杀喜冲', quote: '时杀喜冲，喜刃无制', verdict: '时支七杀逢冲，制化有情，主自立成器（简化口径：性别域「女多产厄男犯刑名」与刃判不装）' });
  }
  const touGans = [pillars[0]?.gan, pillars[1]?.gan, pillars[3]?.gan].filter(Boolean) as string[];
  const shaTou = touGans.filter((g) => getTenGod(dayGan, g) === '七杀' || getTenGod(dayGan, g) === '正官');
  let caiCnt = touGans.filter((g) => { const t = getTenGod(dayGan, g); return t === '正财' || t === '偏财'; }).length;
  for (const p of pillars) {
    for (const g of (ZHI_CANG_GAN[p?.zhi] || [])) {
      if (g === dayGan && p === pillars[2]) continue;
      const t = getTenGod(dayGan, g);
      if (t === '正财' || t === '偏财') caiCnt++;
    }
  }
  if (shaTou.length >= 1 && caiCnt >= 2) {
    out.push({ verse: '重犯财官', quote: '重犯财官者，贵', verdict: `官杀透干而财星多见（财${caiCnt}处），财滋官贵，主贵显（简化口径：官杀透干按正官七杀计）` });
  }
  return out;
}
