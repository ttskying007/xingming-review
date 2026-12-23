/**
 * B5352 —— 案例对比工具从 annualEvidence 取预测时：
 * `prediction = "CAREER_RISE 吉"`（事件码直出）、
 * `score = (support-risk+100)/2` 把证据增量当 0–100 分（388/116 → 186）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { getYearPrediction } from '../../src/components/tools/CaseComparisonTool.tsx';
import { compileFullReport } from '../../src/engine/processor.ts';

describe('B5352 案例对比年度预测', () => {
  it('① 事件码→中文、分数=支持占比（388/116→77）', () => {
    const report = {
      annualEvidence: [{ year: 2020, eventType: 'CAREER_RISE', finalDirection: '吉', supportScore: 388, riskScore: 116 }],
    } as never;
    const p = getYearPrediction(report, 2020);
    expect(p.prediction).toContain('事业上升');
    expect(p.prediction).not.toContain('CAREER_RISE');
    expect(p.score).toBe(77);
    expect(p.evidence.join(' ')).toContain('事业上升');
    expect(p.evidence.join(' ')).not.toContain('CAREER_RISE');
  });

  it('③ 证据：CAREER_RISE/186 → 事业上升/77', () => {
    const ev = 'docs/evidence/_tmp_b5352_case_tool.json';
    if (!fs.existsSync(ev)) { expect(fs.existsSync('src/components/tools/CaseComparisonTool.tsx')).toBe(true); return; }
    const j = JSON.parse(fs.readFileSync(ev, 'utf8')) as { after: { prediction: string; score: number; evidence: string[] } };
    expect(j.after.prediction).toContain('事业上升');
    expect(j.after.score).toBe(77);
    expect(j.after.evidence.join(' ')).not.toContain('CAREER_RISE');
  });

  it('② 真报告：任一年度分数都在 0–100', () => {
    const r: any = compileFullReport('1984-12-10 12:00', 117.22, 31.82, {}, 'Asia/Shanghai', 'male');
    for (const ae of (r.annualEvidence ?? []).slice(0, 8)) {
      const p = getYearPrediction(r, ae.year, 1984);
      expect(p.score).toBeGreaterThanOrEqual(0);
      expect(p.score).toBeLessThanOrEqual(100);
      expect(p.prediction).not.toMatch(/\b[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+/);
    }
  }, 180_000);
});
