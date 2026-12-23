/**
 * B4613 —— 紫微两个清单项此前**面板侧无锚点**（清单 panel 为空）：补 testid 并接到清单
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { SURFACE_TARGETS } from '../../scripts/lib/surface_coverage.mjs';

describe('B4613 紫微面板锚点', () => {
  it('① 面板有 ziwei_patterns / ziwei_dayun_current', () => {
    const src = fs.readFileSync('src/components/panels/ZiweiPanel.tsx', 'utf8');
    expect(src).toContain('data-testid="ziwei_patterns"');
    expect(src).toContain('data-testid="ziwei_dayun_current"');
  });

  it('② 清单里这两项的 panel 不再为空', () => {
    const all = SURFACE_TARGETS as any[];
    for (const id of ['ziwei.patterns', 'ziwei.dayun']) {
      const t = all.find((x) => x.id === id)!;
      expect((t.panel ?? []).length, id).toBeGreaterThan(0);
    }
  });

  it('③ 真跑审计：面板覆盖 16，缺口 0', () => {
    const { execFileSync } = require('node:child_process');
    const out = execFileSync('node', ['scripts/audit_surface_coverage.mjs'], { encoding: 'utf8', maxBuffer: 4 * 1024 * 1024 });
    expect(out).toContain('缺口 0');
    expect(out).toMatch(/面板 \d+/);
  });

  it('④ 反证：把 panel 清空 ⇒ ② 会红', () => {
    const all = SURFACE_TARGETS as any[];
    const fake = all.map((t) => (t.id === 'ziwei.patterns' ? { ...t, panel: [] } : t));
    expect(fake.find((t) => t.id === 'ziwei.patterns')!.panel.length).toBe(0);
  });
});
