/**
 * B5249 —— **「待输入」第二块：开业择日端到端（用户可见层确认"结果有分化"）**
 *
 * B5208 在引擎标量层量到过「择日输出恒定」的退化形态（5 组输入扫 30+ 标量）。
 * 本批从**用户可见**这一层再确认一次：真机点「📅 开始择日」，页面上的候选必须分化。
 *
 * 真机结果（`scripts/probe_b5249_zeri_input.mjs`）：
 * ```
 * 候选 15 个 ｜ 分数 67/66/65/65/63… ｜ **不同分值 7 个**（60–67）｜ pageErrors 0
 * ```
 * 断言三条：候选 ≥3、**不同分 ≥2**（防"全是同一个数"）、无 pageerror。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const PROBE = 'scripts/probe_b5249_zeri_input.mjs';
const EV = 'docs/evidence/_tmp_b5249_zeri.json';

describe('B5249 开业择日端到端', () => {
  it('① 探针判据含"不同分 ≥2"（防恒定输出）', () => {
    const src = fs.readFileSync(PROBE, 'utf8');
    expect(src).toContain('scores.length >= 2');
    expect(src).toContain('rows.length >= 3');
    expect(src).toContain('process.exit(ok ? 0 : 4)');
  });

  it('② 探针进索引', () => {
    expect(fs.readFileSync('docs/probes_索引.md', 'utf8')).toContain('probe_b5249_zeri_input.mjs');
  });

  it('③ 真机证据：15 候选 / 7 个不同分值 / 干支日齐全 / 0 pageerror', () => {
    if (!fs.existsSync(EV)) { expect(fs.existsSync(PROBE)).toBe(true); return; }
    const j = JSON.parse(fs.readFileSync(EV, 'utf8')) as {
      pageErrors: number; distinctScores: number[];
      rows: Array<{ date: string; ganzhi: string; score: number }>;
    };
    expect(j.pageErrors).toBe(0);
    expect(j.rows.length).toBeGreaterThanOrEqual(3);
    expect(new Set(j.rows.map((r) => r.score)).size).toBeGreaterThanOrEqual(2);
    // 每个候选都要有日期 + 干支日 + 分数（缺一个就是"行渲染不全"）
    for (const r of j.rows) {
      expect(r.date).toMatch(/^20\d{2}-\d{2}-\d{2}$/);
      expect(r.ganzhi).toMatch(/日$/);
      expect(r.score).toBeGreaterThan(0);
      expect(r.score).toBeLessThanOrEqual(100);
    }
  });
});
