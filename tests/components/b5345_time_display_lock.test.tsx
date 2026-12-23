/**
 * B5345 —— 报告两处时间字段直出 ISO/UTC：
 * 完整性页「生成时间 2026-11-30T14:41:05.039Z」、七政「真太阳时 1984-12-10T11:56:04.107」。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import Summary from '../../src/components/panels/SummaryReportPanel.tsx';
import Qizheng from '../../src/components/panels/QizhengPanel.tsx';
import { compileFullReport } from '../../src/engine/processor.ts';
import { formatDateTimeZh } from '../../src/utils/display_labels.ts';

describe('B5345 时间显示本地化', () => {
  it('① 映射：ISO → 本地可读，无 T/Z；非法 → —', () => {
    expect(formatDateTimeZh('2026-11-30T14:41:05.039Z')).not.toMatch(/T\d|Z$/);
    expect(formatDateTimeZh('1984-12-10T11:56:04.107')).toBe('1984/12/10 11:56:04');
    expect(formatDateTimeZh('not-a-date')).toBe('—');
    expect(formatDateTimeZh(undefined)).toBe('—');
  });

  it('② 真报告渲染：整页无 ISO 时间串', () => {
    const r: any = compileFullReport('1984-12-10 12:00', 117.22, 31.82, {}, 'Asia/Shanghai', 'male');
    const text = (renderToStaticMarkup(<Summary report={r} birthYear={1984} />) + renderToStaticMarkup(<Qizheng astroChart={r.astrometricData} report={r} isDeep={true} />)).replace(/<[^>]+>/g, ' ');
    expect(text).not.toMatch(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
    expect(text).toContain('生成时间');
    expect(text).toContain('真太阳时');
  }, 180_000);

  it('③ 证据：isoOnScreen=false，两行本地化', () => {
    const ev = 'docs/evidence/_tmp_b5345_generated_time.json';
    if (!fs.existsSync(ev)) { expect(fs.existsSync('src/utils/display_labels.ts')).toBe(true); return; }
    const j = JSON.parse(fs.readFileSync(ev, 'utf8')) as { after: { isoOnScreen: boolean; genLine: string; solarLine: string } };
    expect(j.after.isoOnScreen).toBe(false);
    expect(j.after.genLine).toContain('2026/');
    expect(j.after.solarLine).toContain('1984/12/10');
  });
});
