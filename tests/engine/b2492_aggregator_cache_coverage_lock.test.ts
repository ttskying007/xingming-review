/** B2492 锁：collectReportEventWindows 生产消费面缓存覆盖审计（B2491 方法推广，纯审计批）
 *
 * 生产路径 5 消费面逐一核实：
 *   ①OverviewPanel 4 调用+useMemo ✓
 *   ②QizhengPanel 1 调用+useMemo ✓
 *   ③ZiweiEventTab 1 调用+useMemo ✓
 *   ④useLifecycleEventWindows 3 调用=WeakMap 模块级缓存内部（同 report 只算一次）✓
 *   ⑤report_section_content 2 调用=导出报告 section 生成器（用户点导出才跑，低频豁免）✓
 * 结论：无运行时缺口。本锁固化 hook 缓存与 memo 模式在案（防回归）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('B2492 聚合器缓存覆盖锁', () => {
  it('锁1 共享 hook 模块级缓存（WeakMap 同 report 只算一次）在案', () => {
    const h = readFileSync('src/hooks/useLifecycleEventWindows.ts', 'utf-8');
    expect(h).toContain('WeakMap');
    expect(h).toContain('cache.get(report)');
    expect(h).toContain('cache.set(report');
  });

  it('锁2 面板消费面 memo 化（OverviewPanel 主轴同口径）', () => {
    const o = readFileSync('src/components/panels/OverviewPanel.tsx', 'utf-8');
    expect(o).toContain('useMemo');
    expect(o).toContain('collectReportEventWindows');
    const z = readFileSync('src/components/panels/ZiweiEventTab.tsx', 'utf-8');
    expect(z).toContain('useMemo');
  });
});
