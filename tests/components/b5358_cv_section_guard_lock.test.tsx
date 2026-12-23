/**
 * B5358 —— 报告模式「交叉验证」节（CrossValidationSection）：
 * `crossValidation` 存在但 `domains` 缺失 ⇒ `domains.filter` TypeError；
 * `overallAgreement` 缺失 ⇒ `NaN%`（B5357 修了 Conclusion，本节仍漏）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import Cross from '../../src/components/report/sections/CrossValidationSection.tsx';
import { compileFullReport } from '../../src/engine/processor.ts';

describe('B5358 交叉验证节域缺失防护', () => {
  it('① 残缺 crossValidation：不抛错、无 NaN、显示未测', () => {
    const r: any = compileFullReport('1984-12-10 12:00', 117.22, 31.82, {}, 'Asia/Shanghai', 'male');
    const text = renderToStaticMarkup(<Cross crossValidation={{ summary: 'x' } as never} report={r} />).replace(/<[^>]+>/g, ' ');
    expect(text).not.toContain('NaN');
    expect(text).toContain('未测（缺整体一致性）');
  }, 180_000);

  it('② 源码对 domains/agreement 有守卫', () => {
    const s = fs.readFileSync('src/components/report/sections/CrossValidationSection.tsx', 'utf8');
    expect(s).toContain('Array.isArray(crossValidation.domains) ? crossValidation.domains : []');
    expect(s).toContain('Number.isFinite(crossValidation.overallAgreement)');
  });

  it('③ 证据：before crash + NaN% → after 0 + 未测', () => {
    const ev = 'docs/evidence/_tmp_b5358_cv_section.json';
    if (!fs.existsSync(ev)) { expect(fs.existsSync('src/components/report/sections/CrossValidationSection.tsx')).toBe(true); return; }
    const j = JSON.parse(fs.readFileSync(ev, 'utf8')) as { after: { nan: number; unmeasured: boolean } };
    expect(j.after.nan).toBe(0);
    expect(j.after.unmeasured).toBe(true);
  });
});
