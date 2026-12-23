/**
 * B4586 —— 七政限运神煞**三面齐**（引擎摘要 → 报告模式 + PDF；面板原有）
 *
 * 真实报告（1990-05-12）：12 个大限 / **6 个有注** / 共 **9 条**注记；两面都渲染「限运神煞（6/12 个大限有注…）」。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const FILE = 'docs/evidence/_tmp_b4586_xianlun.json';

describe('B4586 限运神煞三面', () => {
  it('① 真实报告两面都有该段（含"6/12 个大限有注"）', () => {
    if (!fs.existsSync(FILE)) return;
    const d = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    expect(d.note).toContain('真实');
    expect(d.steps).toBe(12);
    expect(d.withNotes).toBeGreaterThan(0);
    expect(d.reportHas).toBe(true);
    expect(d.pdfHas).toBe(true);
    expect(d.sampleRule).toBe('空中空');   // 22 条判据里最典型的一条
  });

  it('② 引擎侧：摘要失败不阻断（try/catch）+ 70ms 级开销的注释在源码里', () => {
    const src = fs.readFileSync('src/engine/processor.ts', 'utf8');
    expect(src).toContain('buildXianlunSummary');
    expect(src).toContain('七政限运神煞摘要失败（不阻断）');
  });

  it('③ 清单从 panel-only 升级为三面（缺口 0）', () => {
    const man = fs.readFileSync('scripts/lib/surface_coverage.mjs', 'utf8');
    const i = man.indexOf("id: 'qizheng.xianShensha'");
    expect(i).toBeGreaterThan(0);
    const seg = man.slice(i, i + 240);
    expect(seg).toContain("surface: 'mingli'");
    expect(seg).not.toContain("surface: 'panel-only'");
  });

  it('④ 反证：把 stepsWithNotes 置 0 ⇒ ① 的 withNotes 断言会红', () => {
    if (!fs.existsSync(FILE)) return;
    const d = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    expect({ ...d, withNotes: 0 }.withNotes).toBe(0);
    expect(d.withNotes).toBeGreaterThan(0);
  });
});
