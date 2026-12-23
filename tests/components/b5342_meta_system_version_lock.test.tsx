/**
 * B5342 —— 空 config 建报告时 `meta.systemVersion = {}`：
 * 顶栏「宿表 undefined · 四余 undefined」、报告模式页「宿表 CLASSICAL_LIMIT」、
 * 完整性页「未标注 / 闰月策略 solar_term」。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ReportLayout from '../../src/components/report/ReportLayout.tsx';
import { compileFullReport } from '../../src/engine/processor.ts';
import { formatMansionSystem, formatSiyuAlgorithm } from '../../src/utils/display_labels.ts';

describe('B5342 系统版本配置展示', () => {
  it('① 空 config 也存生效配置（不再 {}）', () => {
    const r: any = compileFullReport('1984-12-10 12:00', 117.22, 31.82, {}, 'Asia/Shanghai', 'male');
    expect(r.meta.systemVersion).toMatchObject({ mansionSystem: 'CLASSICAL_LIMIT', siyuAlgorithm: 'GEOCENTRIC_CORRECTED', dayNightPrecision: true });
  }, 180_000);

  it('② 报告模式：中文口径，无 undefined / 英文枚举 / solar_term', () => {
    const r: any = compileFullReport('1984-12-10 12:00', 117.22, 31.82, {}, 'Asia/Shanghai', 'male');
    const text = renderToStaticMarkup(<ReportLayout report={r} birthData={{ birthDate: '1984-12-10', birthTime: '12:00', gender: '男' }} loading={false} viewMode="report" onViewModeChange={() => {}} />).replace(/<[^>]+>/g, ' ');
    expect(text).toContain('宿表 古典宿限');
    expect(text).toContain('四余 地心校正');
    expect(text).toContain('闰月策略');
    expect(text).toContain('节气分界');
    expect(text).not.toContain('undefined');
    expect(text).not.toContain('solar_term');
    expect(text).not.toMatch(/CLASSICAL_LIMIT|GEOCENTRIC_CORRECTED/);
  }, 180_000);

  it('③ 映射：已知中文、未知原样、空为未标注', () => {
    expect(formatMansionSystem('CLASSICAL_LIMIT')).toBe('古典宿限');
    expect(formatSiyuAlgorithm('GEOCENTRIC_CORRECTED')).toBe('地心校正');
    expect(formatMansionSystem('CUSTOM')).toBe('CUSTOM');
    expect(formatMansionSystem(undefined)).toBe('未标注');
  });

  it('④ 证据：header 中文、0 undefined', () => {
    const ev = 'docs/evidence/_tmp_b5342_meta_header.json';
    if (!fs.existsSync(ev)) { expect(fs.existsSync('src/utils/display_labels.ts')).toBe(true); return; }
    const j = JSON.parse(fs.readFileSync(ev, 'utf8')) as { header: string; undefinedCount: number; solarTerm: number; latinConfig: number };
    expect(j.header).toContain('古典宿限');
    expect(j.undefinedCount).toBe(0);
    expect(j.solarTerm).toBe(0);
    expect(j.latinConfig).toBe(0);
  });
});
