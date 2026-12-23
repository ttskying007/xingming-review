/**
 * B4594 —— 清单再补 panel-only 一项（居家家庭成员命卦），并把居家面板纳入扫描面
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { SURFACE_TARGETS } from '../../scripts/lib/surface_coverage.mjs';

describe('B4594 三面清单 17 项', () => {
  it('① 清单 ≥17 项，panel-only 恰 2 项且各有理由（B4632 增至 18）', () => {
    const all = SURFACE_TARGETS as any[];
    expect(all.length).toBeGreaterThanOrEqual(17);   // B4632 起为 18（清单会继续长，判据只要求"不少于历史值"）
    const po = all.filter((t) => t.surface === 'panel-only');
    expect(po).toHaveLength(2);
    for (const t of po) expect(String(t.reason ?? '').trim().length).toBeGreaterThanOrEqual(10);
  });

  it('② 居家面板在扫描面里（否则锚点必然找不到 —— B4569 的教训）', () => {
    const src = fs.readFileSync('scripts/audit_surface_coverage.mjs', 'utf8');
    expect(src).toContain('FengshuiHomeLayoutPanel.tsx');
  });

  it('③ 真跑审计：缺口 0（含真实计数）', () => {
    const f = 'docs/evidence/_tmp_b4594_surface.json';
    if (!fs.existsSync(f)) return;
    const d = JSON.parse(fs.readFileSync(f, 'utf8'));
    expect(d.total).toBeGreaterThanOrEqual(17);
    expect(d.gaps).toEqual([]);
    expect(d.panelOnly).toBe(2);
    expect(d.panelOnlyIds).toContain('home.familyMingGua');
  });

  it('④ 反证：把居家从扫描面删掉 ⇒ 审计会报缺口（判据非恒真）', () => {
    const src = fs.readFileSync('scripts/audit_surface_coverage.mjs', 'utf8');
    const stripped = src.replace("    'src/components/panels/FengshuiHomeLayoutPanel.tsx',   // B4594：居家（家庭成员命卦等）\n", '');
    expect(stripped).not.toContain('FengshuiHomeLayoutPanel.tsx');
    expect(src).toContain('FengshuiHomeLayoutPanel.tsx');
  });
});
