/**
 * B1769 论干支诸字杂犯神煞（字形煞）——《三命通会》论干支诸字杂犯神煞段：
 * 平头（甲丙丁壬辰）、悬针（甲辛卯午申）、阙字曲脚（乙己丑巳）、杖刑锋刃（庚戌）、破字（甲癸未申酉）。
 * 判据：四柱八字（干+支）中同组字形字出现 ≥3 次（原文「三四」「多者」）为犯。
 * 诚实登记：断语句域敏感——僧道/尅妻/眼疾/阙唇穿耳/徒配刺面/体相不全等一律不输出，
 * 仅中性注记「字形杂犯·某煞 N 重（古籍字形取义）」；带空亡细化（僧道定判）不实装。
 */
export interface ZafanResult {
  hit: boolean;
  /** 煞名 → 重数 */
  counts: Record<string, number>;
  detail: string;
}

/** 字形杂犯归类表（通会原文取字；甲辛同属平头/悬针两表按原文各计） */
export const ZAFAN_GROUPS: Readonly<Record<string, readonly string[]>> = {
  平头: ['甲', '丙', '丁', '壬', '辰'],
  悬针: ['甲', '辛', '卯', '午', '申'],
  阙字曲脚: ['乙', '己', '丑', '巳'],
  杖刑锋刃: ['庚', '戌'],
  破字: ['甲', '癸', '未', '申', '酉'],
};

const HIT_THRESHOLD = 3;

export function assessZafanXing(pillars: { gan: string; zhi: string }[]): ZafanResult {
  const chars = pillars.flatMap((p) => [p.gan, p.zhi]);
  const counts: Record<string, number> = {};
  for (const [name, group] of Object.entries(ZAFAN_GROUPS)) {
    const n = chars.filter((c) => group.includes(c)).length;
    if (n >= HIT_THRESHOLD) counts[name] = n;
  }
  const names = Object.keys(counts);
  if (!names.length) return { hit: false, counts: {}, detail: '' };
  const detail = `字形杂犯：${names.map((n) => `${n}煞${counts[n]}重`).join('、')}（古籍字形取义注记，《三命通会》论干支诸字杂犯神煞段；断语句域敏感不展开，≥3 重为犯）`;
  return { hit: true, counts, detail };
}
