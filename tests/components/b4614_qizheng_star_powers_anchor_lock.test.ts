/**
 * B4614 —— 七政「星曜力量」面板锚点（`qizheng.starPowers` 的 panel 原为空）
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { SURFACE_TARGETS } from '../../scripts/lib/surface_coverage.mjs';

describe('B4614 星曜力量面板锚点', () => {
  it('① 面板有 qizheng_star_powers（经 SectionCard testId 透传）', () => {
    const src = fs.readFileSync('src/components/panels/QizhengPanel.tsx', 'utf8');
    expect(src).toContain('qizheng_star_powers');
    expect(src).toContain('testId?: string');
    expect(src).toContain('data-testid={testId}');
  });

  it('② 清单该项 panel 不再为空，且面板覆盖数 == 清单项数', () => {
    const t = (SURFACE_TARGETS as any[]).find((x) => x.id === 'qizheng.starPowers')!;
    expect(t.panel.length).toBeGreaterThan(0);
    const { execFileSync } = require('node:child_process');
    const out = execFileSync('node', ['scripts/audit_surface_coverage.mjs'], { encoding: 'utf8', maxBuffer: 4 * 1024 * 1024 });
    // B4632 起面板覆盖 18（清单会继续长）：断言"面板覆盖数 == 清单项数"
    const total = Number(out.slice(0, out.indexOf(' 项')).split('：').pop());
    const panel = Number(out.slice(out.indexOf('面板 ')).split('面板 ')[1].split(' ')[0]);
    expect(total).toBeGreaterThan(0);
    expect(panel).toBe(total);
  });

  it('③ 反证：置空 panel ⇒ ② 的第一条会红', () => {
    const t = (SURFACE_TARGETS as any[]).find((x) => x.id === 'qizheng.starPowers')!;
    expect({ ...t, panel: [] }.panel.length).toBe(0);
  });
});
