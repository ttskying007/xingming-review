/**
 * B1005 永久测试：神数面板「事项域」归一 —— 修复**恒假比较**导致的功能完全失效
 *
 * 由来（显示缺口审计，B1003/B1004 同法扫描组件本地名单/查表）：
 * `NumerologyPanel` 的「三系统重要域」高亮与「事项域筛选 chips」原直接用**引擎原始 domain**
 * 与 `IMPORTANT_DOMAINS`（中文事项域：婚姻/事业/财运/健康/子女/官非/迁移/六亲）比较：
 *   · 铁板 domain 为**英文键**（father/mother/sibling/spouse/children/destiny/annual/special）
 *     ⇒ `IMPORTANT_DOMAINS.has(row.tieban.domain)` **恒为假**；
 *   · 筛选 `d === domainFilter` 同理 ⇒ **事项域筛选永远筛不出任何年份**，重要域高亮对铁板永不生效。
 *
 * 现口径：统一经 `tiebanGroupOf` / `shaoziGroupOf`（引擎侧既有归一表）映射为中文事项域再比较；
 * 邵子流年 domain 由 `mapShaoziDomain` 产出**已是中文** ⇒ 优先取原值（**回归锁**，防二次归一化）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { domainGroupsOf } from '../../src/components/panels/NumerologyPanel.tsx';
import { tiebanGroupOf } from '../../src/engine/numerology_domain_groups.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const IMPORTANT = ['婚姻', '事业', '财运', '健康', '子女', '官非', '迁移', '六亲'];

describe('B1005 神数面板事项域归一', () => {
  it('铁板英文域 → 中文事项域（原恒假比较的直接反例）', () => {
    const cases: Array<[string, string]> = [
      ['spouse', '婚姻'],
      ['children', '子女'],
      ['father', '六亲'],
      ['mother', '六亲'],
      ['sibling', '六亲'],
    ];
    for (const [raw, want] of cases) {
      expect(tiebanGroupOf({ id: 0, domain: raw }), raw).toBe(want);
      const groups = domainGroupsOf({ tieban: { domain: raw } });
      expect(groups, `${raw} 应归入 ${want}`).toContain(want);
      // 旧口径：中文集合直接 has 英文键 → false
      expect(IMPORTANT.includes(raw)).toBe(false);
      expect(IMPORTANT.includes(want)).toBe(true);
    }
  });

  it('原「筛选永远筛不出」反例：spouse 行现在能被「婚姻」筛出', () => {
    const rows = [
      { tieban: { domain: 'spouse' } },
      { tieban: { domain: 'children' } },
      { tieban: { domain: 'destiny' } },
    ];
    const hit = rows.filter((r) => domainGroupsOf(r).includes('婚姻'));
    expect(hit).toHaveLength(1);
    expect(domainGroupsOf(rows[1])).toContain('子女');
    // destiny（命途）不属「重要域」集合 —— 与原设计一致
    expect(domainGroupsOf(rows[2])).toEqual(['命途']);
    expect(IMPORTANT.includes('命途')).toBe(false);
  });

  it('邵子域**已是中文**：原值优先（防重复归一化回归）', () => {
    for (const d of ['婚姻', '官非', '迁移', '事业', '财运', '健康', '子女', '六亲']) {
      expect(domainGroupsOf({ shaozi: { domain: d } }), d).toEqual([d]);
    }
    // 缺 domain 时回退分组函数（subcategory 单字 → 中文组）
    expect(domainGroupsOf({ shaozi: { subcategory: '讼' } })).toEqual(['官非']);
    expect(domainGroupsOf({ shaozi: { subcategory: '财' } })).toEqual(['财运']);
    expect(domainGroupsOf({ shaozi: {} })).toEqual(['综合']); // 无域信息 → 归『综合』
  });

  it('皇极/无域行：不产生伪域', () => {
    expect(domainGroupsOf({})).toEqual([]);
    expect(domainGroupsOf({ huangji: {} })).toEqual([]);
    expect(domainGroupsOf({ huangji: { domain: '婚姻' } })).toEqual(['婚姻']);
  });

  it('源码锁：筛选与重要域均改用归一函数（旧恒假写法已移除）', () => {
    const s = read('src/components/panels/NumerologyPanel.tsx');
    expect(s).toContain('export function domainGroupsOf');
    expect(s).toContain('unifiedYearly.filter((row) => domainGroupsOf(row).includes(domainFilter))');
    expect(s).toContain('const tiebanGrp = row.tieban ? tiebanDomainOf(row.tieban) : null;');
    // 注意：源码注释中保留了旧写法作为「由来」说明，故以**代码形态**为准（row.shaozi / filter 皆已改写）
    expect(s).not.toContain('IMPORTANT_DOMAINS.has(row.shaozi.domain)');
    expect(s).not.toContain('IMPORTANT_DOMAINS.has(row.huangji.domain) ||');
    expect(s).not.toContain('[row.tieban?.domain, row.shaozi?.domain, row.huangji?.domain].some((d) => d === domainFilter)');
  });
});
