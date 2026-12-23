/**
 * 神数条文域分组聚合测试（步骤7：神数条文分类展示）
 *
 * 覆盖：
 * - 铁板 tiebanGroupOf：father/mother/sibling→六亲、spouse→婚姻、children→子女、
 *   destiny→命途、annual→流年、special→特殊；domain 缺失时 inferTiebanDomainFromId fallback
 * - 铁板 TIEBAN_SUB_LABEL 子标签：父母/兄弟姐妹/配偶/子女/命宫
 * - 邵子 shaoziGroupOf：官/财/婚/妻/病/行/讼/父/母/兄弟/朋友/子/流年/大运/流月 全量映射
 *   （与 shaozi_engine.ts mapShaoziDomain subMap 逐条对照）+ category fallback
 * - groupByDomain 通用性：分组顺序、组内相对顺序、条目零遗漏、order 外分组追加尾部
 * - 皇极天书条文 ID 区间（≥14000）经推断不落入用户分类组（避免误归类）
 */
import { describe, it, expect } from 'vitest';
import {
  tiebanGroupOf,
  shaoziGroupOf,
  groupByDomain,
  inferTiebanDomainFromId,
  TIEBAN_GROUP_ORDER,
  TIEBAN_SUB_LABEL,
  SHAOZI_GROUP_ORDER,
  SHAOZI_SUBCATEGORY_GROUP,
} from '../../src/engine/numerology_domain_groups.ts';
import type { TiebanClauseMatch } from '../../src/engine/tieban/tieban_engine.ts';
import type { ShaoziClauseMatch } from '../../src/engine/shaozi/shaozi_engine.ts';

/** 构造铁板条文样例 */
function tb(id: number, domain?: string): TiebanClauseMatch {
  return { id, domain: domain ?? '', clause: `条文${id}`, confidence: 0.8, keyNumber: id, source: '铁板' };
}

/** 构造邵子条文样例 */
function sz(id: number, category: string, subcategory?: string): ShaoziClauseMatch {
  return { id, category, subcategory, clause: `条文${id}`, source: '邵子' };
}

describe('铁板域分组（tiebanGroupOf）', () => {
  it('英文域 → 用户分类组映射', () => {
    expect(tiebanGroupOf({ id: 1001, domain: 'father' })).toBe('六亲');
    expect(tiebanGroupOf({ id: 1500, domain: 'mother' })).toBe('六亲');
    expect(tiebanGroupOf({ id: 2601, domain: 'sibling' })).toBe('六亲');
    expect(tiebanGroupOf({ id: 1801, domain: 'spouse' })).toBe('婚姻');
    expect(tiebanGroupOf({ id: 2201, domain: 'children' })).toBe('子女');
    expect(tiebanGroupOf({ id: 3001, domain: 'destiny' })).toBe('命途');
    expect(tiebanGroupOf({ id: 8001, domain: 'annual' })).toBe('流年');
    expect(tiebanGroupOf({ id: 14001, domain: 'special' })).toBe('特殊');
  });

  it('domain 缺失时按 ID 区间推断（inferTiebanDomainFromId fallback）', () => {
    expect(tiebanGroupOf({ id: 1200 })).toBe('六亲'); // 1000-1400 father
    expect(tiebanGroupOf({ id: 1500 })).toBe('六亲'); // 1400-1800 mother
    expect(tiebanGroupOf({ id: 2000 })).toBe('婚姻'); // 1800-2200 spouse
    expect(tiebanGroupOf({ id: 2500 })).toBe('子女'); // 2200-2600 children
    expect(tiebanGroupOf({ id: 2800 })).toBe('六亲'); // 2600-3000 sibling
    expect(tiebanGroupOf({ id: 5000 })).toBe('命途'); // 3000-8000 destiny
    expect(tiebanGroupOf({ id: 9000 })).toBe('流年'); // 8000-12000 annual
    expect(tiebanGroupOf({ id: 99999 })).toBe('特殊');
  });

  it('inferTiebanDomainFromId 边界区间正确', () => {
    expect(inferTiebanDomainFromId(1000)).toBe('father');
    expect(inferTiebanDomainFromId(1399)).toBe('father');
    expect(inferTiebanDomainFromId(1400)).toBe('mother');
    expect(inferTiebanDomainFromId(2200)).toBe('children');
    expect(inferTiebanDomainFromId(3000)).toBe('destiny');
    expect(inferTiebanDomainFromId(8000)).toBe('annual');
    expect(inferTiebanDomainFromId(12000)).toBe('special');
  });

  it('六亲组子标签：父母/兄弟姐妹细分', () => {
    expect(TIEBAN_SUB_LABEL['father']).toBe('父母');
    expect(TIEBAN_SUB_LABEL['mother']).toBe('父母');
    expect(TIEBAN_SUB_LABEL['sibling']).toBe('兄弟姐妹');
    expect(TIEBAN_SUB_LABEL['spouse']).toBe('配偶');
    expect(TIEBAN_SUB_LABEL['children']).toBe('子女');
    expect(TIEBAN_SUB_LABEL['destiny']).toBe('命宫');
  });
});

describe('邵子域分组（shaoziGroupOf）', () => {
  it('subcategory 全量映射与引擎 mapShaoziDomain subMap 对照一致', () => {
    // 与 shaozi_engine.ts mapShaoziDomain 的 subMap 逐条对照（需求7 R7 风险缓解）
    expect(shaoziGroupOf({ subcategory: '官' })).toBe('事业');
    expect(shaoziGroupOf({ subcategory: '财' })).toBe('财运');
    expect(shaoziGroupOf({ subcategory: '婚' })).toBe('婚姻');
    expect(shaoziGroupOf({ subcategory: '妻' })).toBe('婚姻');
    expect(shaoziGroupOf({ subcategory: '病' })).toBe('健康');
    expect(shaoziGroupOf({ subcategory: '行' })).toBe('迁移');
    expect(shaoziGroupOf({ subcategory: '讼' })).toBe('官非');
    expect(shaoziGroupOf({ subcategory: '父' })).toBe('六亲');
    expect(shaoziGroupOf({ subcategory: '母' })).toBe('六亲');
    expect(shaoziGroupOf({ subcategory: '兄弟' })).toBe('六亲');
    expect(shaoziGroupOf({ subcategory: '朋友' })).toBe('六亲');
    expect(shaoziGroupOf({ subcategory: '子' })).toBe('子女');
    expect(shaoziGroupOf({ subcategory: '流年' })).toBe('流年');
    expect(shaoziGroupOf({ subcategory: '大运' })).toBe('大运');
    expect(shaoziGroupOf({ subcategory: '流月' })).toBe('流月');
  });

  it('无 subcategory 时 category 兜底（六亲/事类/综合）', () => {
    expect(shaoziGroupOf({ category: '六亲' })).toBe('六亲');
    expect(shaoziGroupOf({ category: '事类' })).toBe('事类');
    expect(shaoziGroupOf({ category: '命理' })).toBe('综合');
    expect(shaoziGroupOf({ category: '六亲', subcategory: '未知' })).toBe('六亲');
  });

  it('SHAOZI_SUBCATEGORY_GROUP 覆盖全部计划分组', () => {
    for (const g of ['事业', '财运', '婚姻', '健康', '迁移', '官非', '六亲', '子女', '大运', '流月']) {
      expect(Object.values(SHAOZI_SUBCATEGORY_GROUP)).toContain(g);
    }
  });
});

describe('groupByDomain 通用聚合', () => {
  it('空数组返回空分组', () => {
    expect(groupByDomain([], tiebanGroupOf, TIEBAN_GROUP_ORDER)).toEqual([]);
  });

  it('按 order 排序且组内保持相对顺序，条目零遗漏', () => {
    const items = [
      tb(1001, 'father'),
      tb(3001, 'destiny'),
      tb(1801, 'spouse'),
      tb(2201, 'children'),
      tb(1500, 'mother'),
      tb(8001, 'annual'),
    ];
    const groups = groupByDomain(items, tiebanGroupOf, TIEBAN_GROUP_ORDER);
    expect(groups.map((g) => g.group)).toEqual(['六亲', '婚姻', '子女', '命途', '流年']);
    // 六亲组内保持原相对顺序：father 在 mother 前
    expect(groups[0].items.map((i) => i.id)).toEqual([1001, 1500]);
    // 零遗漏：总数守恒
    expect(groups.reduce((n, g) => n + g.items.length, 0)).toBe(items.length);
  });

  it('order 中未出现的分组追加至尾部', () => {
    const items = [tb(1001, 'father'), tb(2, 'unknown_domain')];
    const groups = groupByDomain(items, tiebanGroupOf, TIEBAN_GROUP_ORDER);
    const names = groups.map((g) => g.group);
    expect(names[0]).toBe('六亲');
    expect(names[names.length - 1]).toBe('特殊');
  });
});

describe('三系统样例集成分组（模拟 NumerologyPanel 数据流）', () => {
  it('铁板六亲/婚姻/子女/命途/流年各入其组且无遗漏', () => {
    const clauses: TiebanClauseMatch[] = [
      tb(1001, 'father'),
      tb(1500, 'mother'),
      tb(2601, 'sibling'),
      tb(1801, 'spouse'),
      tb(2201, 'children'),
      tb(3001, 'destiny'),
      tb(8001, 'annual'),
    ];
    const groups = groupByDomain(clauses, tiebanGroupOf, TIEBAN_GROUP_ORDER);
    const byGroup = new Map(groups.map((g) => [g.group, g.items]));
    expect(byGroup.get('六亲')?.map((i) => i.id)).toEqual([1001, 1500, 2601]);
    expect(byGroup.get('婚姻')?.map((i) => i.id)).toEqual([1801]);
    expect(byGroup.get('子女')?.map((i) => i.id)).toEqual([2201]);
    expect(byGroup.get('命途')?.map((i) => i.id)).toEqual([3001]);
    expect(byGroup.get('流年')?.map((i) => i.id)).toEqual([8001]);
    expect(groups.reduce((n, g) => n + g.items.length, 0)).toBe(7);
  });

  it('邵子事业/财运/婚姻/六亲/子女/大运各入其组且无遗漏', () => {
    const clauses: ShaoziClauseMatch[] = [
      sz(1, '事类', '官'),
      sz(2, '事类', '财'),
      sz(3, '事类', '妻'),
      sz(4, '六亲', '父'),
      sz(5, '六亲', '兄弟'),
      sz(6, '事类', '子'),
      sz(7, '事类', '大运'),
      sz(8, '命理', '未知'), // 未知 subcategory + 非六亲/事类 category → 综合
    ];
    const groups = groupByDomain(clauses, shaoziGroupOf, SHAOZI_GROUP_ORDER);
    const byGroup = new Map(groups.map((g) => [g.group, g.items]));
    expect(byGroup.get('事业')?.map((i) => i.id)).toEqual([1]);
    expect(byGroup.get('财运')?.map((i) => i.id)).toEqual([2]);
    expect(byGroup.get('婚姻')?.map((i) => i.id)).toEqual([3]);
    expect(byGroup.get('六亲')?.map((i) => i.id)).toEqual([4, 5]);
    expect(byGroup.get('子女')?.map((i) => i.id)).toEqual([6]);
    expect(byGroup.get('大运')?.map((i) => i.id)).toEqual([7]);
    expect(byGroup.get('综合')?.map((i) => i.id)).toEqual([8]);
    expect(groups.reduce((n, g) => n + g.items.length, 0)).toBe(8);
  });

  it('皇极天书条文 ID（≥14000）不误入用户分类组', () => {
    // 皇极天书条文 ID 14001-20143 域恒为 special，若误传铁板推断应归"特殊"而非六亲/婚姻等
    for (const id of [14001, 16000, 20143]) {
      expect(tiebanGroupOf({ id })).toBe('特殊');
    }
  });
});
