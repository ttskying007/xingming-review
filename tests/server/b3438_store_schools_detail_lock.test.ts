/**
 * B3438：门店布局「流派详批（22 门派）」双层折叠同款核验锁
 *
 * B3437 在住宅侧坐实双层折叠（面板层 renderSection + 组件层 SchoolsDetailSection.expanded）；
 * 门店侧复用同一组件（FengshuiStoreLayoutPanel 的 renderSection('🎓 流派详批…','schools')），
 * 本锁确认门店侧同样「点两次 → 22 派全部出分 → 均分在位」，避免只验一半。
 */
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');
const j = JSON.parse(readFileSync(join(ROOT, 'docs/evidence/_tmp_b3438_store_schools_detail.json'), 'utf-8'));

describe('B3438 门店侧流派详批', () => {
  it('锁1：探针走门店真实入口（经纬度/朝向/生成布局）并点两次', () => {
    const s = readFileSync(join(ROOT, 'scripts/probe_b3438_store_schools_detail.mjs'), 'utf-8');
    expect(s).toContain('门店风水布局设计');
    expect(s).toContain('生成门店布局');
    expect(s).toContain('level2Buttons');
    expect(s).toContain('waitForTimeout(9000)');
  });

  it('锁2：门店侧双层展开后 22 派齐全 + 均分 + 0 pageerror', () => {
    expect(j.ok).toBe(true);
    expect(j.errors).toEqual([]);
    expect(j.steps.level2Buttons).toBe(2);
    expect(j.steps.hasAvg).toBe(true);
    expect(j.steps.schoolsCount).toBe(22);
    expect(existsSync(join(ROOT, j.screenshot))).toBe(true);
  });
});
