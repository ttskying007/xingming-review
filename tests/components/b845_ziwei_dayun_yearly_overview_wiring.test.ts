import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';

/** B845：紫微大限十年逐年概要（yearlyOverview）渲染守门（B805 范式） */

const tabPath = join(__dirname, '../../src/components/panels/ZiweiDayunTab.tsx');

describe('B845 紫微大限 yearlyOverview 渲染守门', () => {
  const src = readFileSync(tabPath, 'utf-8');

  it('Tab 渲染 report.yearlyOverview（此前零消费）', () => {
    expect(src).toMatch(/report\.yearlyOverview\?\.length/);
    expect(src).toContain('十年逐年概要');
  });

  it('条目渲染年份/虚岁/评分/概要四要素', () => {
    // B3961：年份可能未知（出生年缺失）⇒ 加 year>0 守卫，不再直接渲染「0年」
    expect(src).toContain('yr.year > 0 ? `${yr.year}年` : \'年份未知\'');
    expect(src).toContain('/{yr.age}岁');
    expect(src).toContain('{yr.liunianScore}分');
    expect(src).toContain('{yr.summary}');
  });

  it('引擎侧 yearlyOverview 键仍为 YearlyOverviewEntry[]（防契约漂移）', () => {
    const eng = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_report.ts'), 'utf-8');
    expect(eng).toMatch(/yearlyOverview: YearlyOverviewEntry\[\]/);
  });
});
