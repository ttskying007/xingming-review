/**
 * B1787 回头破碎 + 双辰煞——《三命通会》咸池专论段（L101800+，B1785 后续）：
 *
 * ① 回头破碎：「回头破碎煞非佳……酉命人见寅申己亥日时，
 *   丑命人见辰戌丑未日时谓之回头破碎，主狭猾命夭受尅者不满三十」。
 * 判据（B3029 勘误补巳）：年支酉→日/时支 ∈ {寅,申,巳,亥}；
 *   年支丑→日/时支 ∈ {辰,戌,丑,未}。断语「夭/不满三十」不展开，中性注记。
 *   勘误依据：原文「寅申己亥」之「己」系「巳」形讹——同书破碎朝元段
 *   「破碎朝元如酉人见寅申巳亥丑人见辰戌丑未之类亦谓面头破碎」四孟全，
 *   与四库全集对偶，同书互文双段实证。
 *   （B1787 原实装 {寅,申,亥} 漏巳——本轮修复。）
 *
 * ② 双辰煞：「双辰者干支两位是也，多主孤尅，如癸亥癸亥丙申丙申
 *   谓之亡刼双辰煞」。
 * 判据（保守）：四柱存在 ≥2 组「干同且支同」的柱对（如年=月且日=时）
 * 方为重犯双辰；单对重复不判（语料不足以定单对）。
 */
export interface HuitouPohsuiResult {
  hit: boolean;
  yearZhi: string;
  hitZhis: string[];
  detail: string;
}

const HT_MAP: Record<string, string[]> = {
  酉: ['寅', '申', '巳', '亥'],
  丑: ['辰', '戌', '丑', '未'],
};

export function assessHuitouPohsui(yearZhi: string, dayZhi: string, hourZhi: string): HuitouPohsuiResult {
  const empty: HuitouPohsuiResult = { hit: false, yearZhi, hitZhis: [], detail: '' };
  const set = HT_MAP[yearZhi];
  if (!set) return empty;
  const hitZhis = [dayZhi, hourZhi].filter((z) => set.includes(z));
  if (!hitZhis.length) return empty;
  const detail = `回头破碎（${yearZhi}命见${hitZhis.join('、')}于${hitZhis.length > 1 ? '日时' : hitZhis[0] === dayZhi ? '日' : '时'}柱）`;
  return { hit: true, yearZhi, hitZhis, detail };
}

export interface ShuangChenResult {
  hit: boolean;
  pairs: string[];
  detail: string;
}

export function assessShuangChenSha(
  pillars: Array<{ gan: string; zhi: string }>
): ShuangChenResult {
  const empty: ShuangChenResult = { hit: false, pairs: [], detail: '' };
  if (!Array.isArray(pillars) || pillars.length < 4) return empty;
  const counts = new Map<string, number>();
  for (const p of pillars) {
    const key = `${p.gan}${p.zhi}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const pairs = [...counts.entries()].filter(([, n]) => n >= 2).map(([k]) => k);
  if (pairs.length < 2) return empty; // ≥2 组重复方为重犯（如癸亥癸亥丙申丙申）
  const detail = `双辰煞（干支两位重犯：${pairs.join('、')}）`;
  return { hit: true, pairs, detail };
}
