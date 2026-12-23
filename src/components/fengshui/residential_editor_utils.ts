/**
 * 家具五行编辑页（ResidentialEditor）右侧摆件建议卡的布局工具。
 * 当前仅提供按目的分组，供"分组折叠 + 双列紧凑"卡列渲染使用。
 */

/** 按 purpose 分组（组序按出现顺序，组内保持原序） */
export function groupPlansByPurpose<T extends { id: string; purpose: string }>(
  plans: T[],
): Array<{ purpose: string; plans: T[] }> {
  const groups: Array<{ purpose: string; plans: T[] }> = [];
  for (const p of plans) {
    const g = groups.find(x => x.purpose === p.purpose);
    if (g) g.plans.push(p);
    else groups.push({ purpose: p.purpose, plans: [p] });
  }
  return groups;
}
