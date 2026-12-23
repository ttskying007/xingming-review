/**
 * B4532 —— 「三面覆盖」清单**单一真源**：`scripts/lib/surface_coverage.mjs`
 *
 * 由来：B4502→B4531 七批各自补一个面，靠人记；`b4521` 把断言固化了，但清单仍散在测试里。
 * 本批把清单抽成模块，并由 `npm run audit:surface-coverage` 打印覆盖率（报告型），
 * 闸门仍由 `b4521` 执行（两者读同一份清单）。
 *
 * 判据：①清单每项字段完整（id/label/surface/panel）；②`audit` 脚本输出"缺口 0"；
 * ③至少覆盖"紫微/八字/七政/阴宅/风水多成员"五类（防清单退化成只剩一项）；④反证：清单里塞假标题 ⇒ 审计必报缺口。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { SURFACE_TARGETS } from '../../scripts/lib/surface_coverage.mjs';

describe('B4532 三面覆盖清单', () => {
  it('① 清单字段完整', () => {
    expect(SURFACE_TARGETS.length).toBeGreaterThanOrEqual(8);
    for (const t of SURFACE_TARGETS) {
      expect(t.id, 'id').toBeTruthy();
      expect(t.label, `label@${t.id}`).toBeTruthy();
      expect(['mingli', 'fengshui', 'panel-only']).toContain(t.surface);
      if (t.surface === 'panel-only') {
        // B4565：只在一面出现的内容必须写清理由（≥10 字）
        expect(String((t as any).reason ?? '').trim().length).toBeGreaterThanOrEqual(10);
      }
      expect(Array.isArray(t.panel)).toBe(true);
    }
    // id 唯一
    expect(new Set(SURFACE_TARGETS.map((t: any) => t.id)).size).toBe(SURFACE_TARGETS.length);
  });

  it('② 审计输出缺口 0（真跑脚本）', () => {
    const out = execFileSync(process.execPath, ['scripts/audit_surface_coverage.mjs'], { encoding: 'utf8' });
    expect(out).toContain('缺口 0');
  });

  it('③ 覆盖五类（紫微/八字/七政/阴宅/多成员）不许退化', () => {
    const ids = SURFACE_TARGETS.map((t: any) => t.id).join(',');
    expect(ids).toContain('ziwei.');
    expect(ids).toContain('bazi.');
    expect(ids).toContain('qizheng.');
    expect(ids).toContain('yin.');
    expect(ids).toContain('fengshui.familyFit');
  });

  it('③b panel-only 项必须有理由（B4565）', () => {
    const po = (SURFACE_TARGETS as any[]).filter((t) => t.surface === 'panel-only');
    expect(po.length).toBeGreaterThanOrEqual(1);
    for (const t of po) expect(String(t.reason ?? '').trim().length).toBeGreaterThanOrEqual(10);
  });

  it('④ 反证：假标题必须被审计认成缺口（判据不是恒真）', () => {
    const tmp = 'scripts/lib/_tmp_surface_fake.mjs';
    fs.writeFileSync(tmp, `export const SURFACE_TARGETS = [{ id: 'fake.x', label: '绝不存在的标题-三面', surface: 'mingli', panel: [] }];\n`);
    try {
      const out = execFileSync(process.execPath, ['scripts/audit_surface_coverage.mjs', '--manifest', tmp], { encoding: 'utf8' });
      expect(out).toMatch(/缺口\s*1/);
    } finally {
      fs.rmSync(tmp, { force: true });
    }
  });
});
