/**
 * B1765 龙蛇混杂/猪犬侵凌—— 《三命通会》论天罗地网段：
 * 「辰人得巳巳人得辰皆曰龙蛇混杂男命则不妨惟女命破婚害子薄命抱疾，辰人得巳重巳人得辰轻；
 *  戌人得亥亥人得戌皆曰猪犬侵凌女命则不妨惟男命则迍滞龃龉妨祖尅妻，戌人得亥轻亥人得戌重」。
 * 判据：年支定主（辰/巳/戌/亥）→ 他柱见配支（巳/辰/亥/戌）。
 * 与主干天罗地网（tianluo/diwang 柱支戌亥/辰巳）不同层：本模块为年支定向交互细化（重/轻分级）。
 * 诚实登记：女命「破婚害子薄命抱疾」女命敏感句不输出；男命「妨祖尅妻」简化中性防象注记；
 * 「虽犯孤寡不以孤寡论」贵格包襄豁免域不实装。
 */
export interface LongsheZhuquanResult {
  hit: boolean;
  /** 龙蛇混杂 / 猪犬侵凌 */
  name: string;
  /** 重 / 轻（原文分级：辰得巳重巳得辰轻；戌得亥轻亥得戌重） */
  weight: string;
  detail: string;
}

const PAIRS: Readonly<Record<string, { other: string; name: string; weight: string }>> = {
  辰: { other: '巳', name: '龙蛇混杂', weight: '重' },
  巳: { other: '辰', name: '龙蛇混杂', weight: '轻' },
  戌: { other: '亥', name: '猪犬侵凌', weight: '轻' },
  亥: { other: '戌', name: '猪犬侵凌', weight: '重' },
};

export function assessLongsheZhuquan(yearZhi: string, pillars: { gan: string; zhi: string }[]): LongsheZhuquanResult {
  const p = PAIRS[yearZhi];
  if (!p) return { hit: false, name: '', weight: '', detail: '' };
  const hit = pillars.some((c) => c.zhi === p.other);
  if (!hit) return { hit: false, name: '', weight: '', detail: '' };
  const detail = `${p.name}（年支${yearZhi}得${p.other}，${p.weight}；防象注记，《三命通会》论天罗地网段；女命破婚害子/薄命抱疾句依女命红线不输出）`;
  return { hit: true, name: p.name, weight: p.weight, detail };
}
