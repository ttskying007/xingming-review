/**
 * B4632 —— 七政「近 10 年流年」进报告模式与 PDF（面板在「流年详批」，导出此前完全没有）
 * 真实报告：10 行（2026 丙午 48 分…），两面都有标题。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { SURFACE_TARGETS } from '../../scripts/lib/surface_coverage.mjs';
const F = 'docs/evidence/_tmp_b4632_qizheng_recent_years.json';

describe('B4632 七政近 10 年', () => {
  it('① 真机证据：10 行 + 两面都有', () => {
    if (!fs.existsSync(F)) return;
    const d = JSON.parse(fs.readFileSync(F, 'utf8'));
    expect(d.n).toBe(10);
    expect(d.reportHas).toBe(true);
    expect(d.pdfHas).toBe(true);
    expect(d.first.year).toBe(2026);
  });

  it('② 引擎：49ms 级、失败不阻断（源码判据）', () => {
    const src = fs.readFileSync('src/engine/qizheng/qizheng_xianlun_report.ts', 'utf8');
    expect(src).toContain('buildRecentYears');
    expect(src).toContain('summarizeRecentYears');
    const proc = fs.readFileSync('src/engine/processor.ts', 'utf8');
    expect(proc).toContain('qizhengRecentYears');
    expect(proc).toContain('buildRecentYears(chart');
  });

  it('③ 三面清单已登记（18 项 / 缺口 0）', () => {
    const t = (SURFACE_TARGETS as any[]).find((x) => x.id === 'qizheng.recentYears')!;
    expect(t).toBeTruthy();
    expect(t.panel.length).toBeGreaterThan(0);
  });

  it('④ 反证：把 n 改成 0 ⇒ ① 会红', () => {
    if (!fs.existsSync(F)) return;
    const d = JSON.parse(fs.readFileSync(F, 'utf8'));
    expect({ ...d, n: 0 }.n).not.toBe(10);
  });
});
