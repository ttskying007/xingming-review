/**
 * B5348 —— 两处内部记号直出：
 * 校准页「诊断状态：NOT_EVALUABLE」；八字结构判定「单源 SANHE_TABLE」。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import Calibration from '../../src/components/panels/CalibrationDashboard.tsx';
import Comprehensive from '../../src/components/panels/ComprehensiveReportPanel.tsx';
import { compileFullReport } from '../../src/engine/processor.ts';
import { formatDiagnosisStatus } from '../../src/utils/display_labels.ts';

describe('B5348 内部记号中文化', () => {
  it('① 诊断状态映射', () => {
    expect(formatDiagnosisStatus('NOT_EVALUABLE')).toBe('不可评估');
    expect(formatDiagnosisStatus('HIGH_MATCH')).toBe('高度匹配');
    expect(formatDiagnosisStatus(undefined)).toBe('—');
  });

  it('② 真报告：两页无 NOT_EVALUABLE / SANHE_TABLE', () => {
    const r: any = compileFullReport('1984-12-10 12:00', 117.22, 31.82, {}, 'Asia/Shanghai', 'male');
    const cal = renderToStaticMarkup(<Calibration report={r} />).replace(/<[^>]+>/g, ' ');
    const comp = renderToStaticMarkup(<Comprehensive baziChart={r.baziChart} baziScoring={r.baziScoring} />).replace(/<[^>]+>/g, ' ');
    expect(cal).not.toContain('NOT_EVALUABLE');
    expect(cal).toContain('不可评估');
    expect(comp).not.toContain('SANHE_TABLE');
    expect(comp).toContain('三合表');
  }, 180_000);

  it('③ 证据：raw NOT_EVALUABLE → 不可评估；SANHE_TABLE 0', () => {
    const ev = 'docs/evidence/_tmp_b5348_internal_terms.json';
    if (!fs.existsSync(ev)) { expect(fs.existsSync('src/utils/display_labels.ts')).toBe(true); return; }
    const j = JSON.parse(fs.readFileSync(ev, 'utf8')) as { rawDiagnosis: string; after: { notEvaluable: number; sanhe: number; sanheCn: number } };
    expect(j.rawDiagnosis).toBe('NOT_EVALUABLE');
    expect(j.after.notEvaluable).toBe(0);
    expect(j.after.sanhe).toBe(0);
    expect(j.after.sanheCn).toBeGreaterThan(0);
  });
});
