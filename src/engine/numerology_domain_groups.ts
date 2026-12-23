/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 神数条文域分组聚合（展示侧辅助，引擎只读不改）
 *
 * 三引擎条文均带 domain 语义但形态各异：
 * - 铁板 TiebanClauseMatch.domain 为英文域（father/mother/...），需映射为用户分类组；
 * - 邵子 ShaoziClauseMatch 仅有 subcategory/category 原始标签，展示侧复制引擎
 *   mapShaoziDomain（shaozi_engine.ts）的 subMap 映射并逐条对照；
 * - 皇极天书条文 ID 14001-20143 域恒为 special，整体归入"天书条文"组。
 *
 * 本模块为纯函数，供 NumerologyPanel 展示分组与 tests/engine/numerology_domain_groups.test.ts 复用。
 */

/** 铁板英文域 → 用户分类组（父/母/兄弟合并为六亲，计划需求7 分类映射） */
export const TIEBAN_DOMAIN_GROUP: Record<string, string> = {
  father: "六亲",
  mother: "六亲",
  sibling: "六亲",
  spouse: "婚姻",
  children: "子女",
  destiny: "命途",
  annual: "流年",
  special: "特殊",
};

/** 铁板域 → 组内子标签（六亲组细分父母/兄弟姐妹） */
export const TIEBAN_SUB_LABEL: Record<string, string> = {
  father: "父母",
  mother: "父母",
  sibling: "兄弟姐妹",
  spouse: "配偶",
  children: "子女",
  destiny: "命宫",
  annual: "流年",
  special: "特殊",
};

/** 铁板分组展示顺序（计划：六亲 / 婚姻 / 子女 / 命途 / 流年） */
export const TIEBAN_GROUP_ORDER = ["六亲", "婚姻", "子女", "命途", "流年", "特殊"];

/** 根据条文ID推断铁板域（基于 tieban_engine.ts DOMAIN_ID_RANGES，展示侧复制避免引引擎内部函数） */
export function inferTiebanDomainFromId(id: number): string {
  if (id >= 1000 && id < 1400) return "father";
  if (id >= 1400 && id < 1800) return "mother";
  if (id >= 1800 && id < 2200) return "spouse";
  if (id >= 2200 && id < 2600) return "children";
  if (id >= 2600 && id < 3000) return "sibling";
  if (id >= 3000 && id < 8000) return "destiny";
  if (id >= 8000 && id < 12000) return "annual";
  return "special";
}

/** 铁板条文 → 用户分类组（domain 缺失时按 ID 区间推断） */
export function tiebanGroupOf(item: { id: number; domain?: string | null }): string {
  const raw = item.domain ?? inferTiebanDomainFromId(item.id);
  return TIEBAN_DOMAIN_GROUP[raw] ?? "特殊";
}

/** 邵子子分类 → 用户分类组（与 shaozi_engine.ts mapShaoziDomain 的 subMap 逐条对照） */
export const SHAOZI_SUBCATEGORY_GROUP: Record<string, string> = {
  官: "事业", 财: "财运", 婚: "婚姻", 病: "健康", 行: "迁移", 讼: "官非",
  父: "六亲", 母: "六亲", 妻: "婚姻", 子: "子女", 兄弟: "六亲", 朋友: "六亲",
  流年: "流年", 大运: "大运", 流月: "流月",
};

/** 邵子分组展示顺序（计划：事业 / 财运 / 婚姻 / 健康 / 迁移 / 官非 / 六亲 / 子女 / 大运 / 流月） */
export const SHAOZI_GROUP_ORDER = ["事业", "财运", "婚姻", "健康", "迁移", "官非", "六亲", "子女", "大运", "流月", "事类", "综合"];

/** 邵子条文 → 用户分类组（subcategory 优先，category 兜底） */
export function shaoziGroupOf(item: { subcategory?: string | null; category?: string | null }): string {
  const sub = item.subcategory;
  if (sub && SHAOZI_SUBCATEGORY_GROUP[sub]) return SHAOZI_SUBCATEGORY_GROUP[sub];
  if (item.category === "六亲") return "六亲";
  if (item.category === "事类") return "事类";
  return "综合";
}

/**
 * 分组聚合：按 order 顺序排列分组，未出现在 order 的组追加至尾部；条目零遗漏。
 * 返回组内保持原数组相对顺序。
 */
export function groupByDomain<T>(
  items: T[],
  getGroup: (item: T) => string,
  order: string[],
): { group: string; items: T[] }[] {
  const bucket = new Map<string, T[]>();
  for (const item of items) {
    const g = getGroup(item);
    if (!bucket.has(g)) bucket.set(g, []);
    bucket.get(g)!.push(item);
  }
  const ordered = new Map<string, T[]>();
  for (const g of order) {
    if (!bucket.has(g)) continue;
    ordered.set(g, bucket.get(g)!);
    bucket.delete(g);
  }
  for (const [g, arr] of bucket) ordered.set(g, arr);
  return Array.from(ordered.entries()).map(([group, arr]) => ({ group, items: arr }));
}
