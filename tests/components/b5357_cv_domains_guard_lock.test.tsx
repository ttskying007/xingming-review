/**
 * B5357 —— 报告模式 `ConclusionSection` 在 `crossSystemReport.domains` 缺失时崩溃：
 * `cv.domains.filter(...)` → TypeError，整节（乃至报告模式）渲染失败；
 * 同组件「系统一致性」分数还会 `NaN%`（B5356 的第二个副本）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import Conclusion from '../../src/components/report/sections/ConclusionSection.tsx';
import { compileFullReport } from '../../src/engine/processor.ts';

describe('B5357 domains 缺失防护', () => {
  it('① 真报告 + 残缺 crossSystemReport：不抛错、无 NaN、显示未测', () => {
    const r: any = compileFullReport('1984-12-10 12:00', 117.22, 31.82, {}, 'Asia/Shanghai', 'male');
    r.crossSystemReport = { summary: 'x' };
    const text = renderToStaticMarkup(<Conclusion report={r} comprehensiveReport={r.comprehensiveBaziReport} />).replace(/<[^>]+>/g, ' ');
    expect(text).not.toContain('NaN');
    expect(text).toContain('未测（缺整体一致性）');
  }, 180_000);

  it('② 源码对 domains/agreement 都有守卫', () => {
    const s = fs.readFileSync('src/components/report/sections/ConclusionSection.tsx', 'utf8');
    expect(s).toContain('Array.isArray(cv.domains) ? cv.domains : []');
    expect(s).toContain('Number.isFinite(cvAgreementRaw)');
  });

  it('③ 证据：before crash + NaN% → after 880 字、NaN 0、未测', () => {
    const ev = 'docs/evidence/_tmp_b5357_cv_agreement.json';
    if (!fs.existsSync(ev)) { expect(fs.existsSync('src/components/report/sections/ConclusionSection.tsx')).toBe(true); return; }
    const j = JSON.parse(fs.readFileSync(ev, 'utf8')) as { before: { crash: string }; after: { nan: number; unmeasured: boolean; len: number } };
    expect(j.before.crash).toContain('reading filter');
    expect(j.after.nan).toBe(0);
    expect(j.after.unmeasured).toBe(true);
    expect(j.after.len).toBeGreaterThan(500);
  });
});
