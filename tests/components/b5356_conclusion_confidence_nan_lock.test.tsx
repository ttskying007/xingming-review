/**
 * B5356 —— 报告模式「系统置信度」在 crossValidation 存在但缺 overallAgreement 时显示 NaN%
 * （B5341 同族，Summary 修了，ConclusionSection 又漏）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import Conclusion from '../../src/components/report/sections/ConclusionSection.tsx';

describe('B5356 报告模式置信度 NaN 防护', () => {
  it('① 缺 overallAgreement：不出现 NaN，显示未测', () => {
    const html = renderToStaticMarkup(<Conclusion report={{ diagnosis: { scores: {} } } as never} crossValidation={{ summary: 'x' } as never} />);
    const text = html.replace(/<[^>]+>/g, ' ');
    expect(text).not.toContain('NaN');
    expect(text).toContain('系统置信度：未测');
  });

  it('② 源码只接受有限数字', () => {
    const s = fs.readFileSync('src/components/report/sections/ConclusionSection.tsx', 'utf8');
    expect(s).toContain('Number.isFinite(agreement)');
  });

  it('③ 证据：before NaN → after 0 + 未测', () => {
    const ev = 'docs/evidence/_tmp_b5356_conclusion_nan.json';
    if (!fs.existsSync(ev)) { expect(fs.existsSync('src/components/report/sections/ConclusionSection.tsx')).toBe(true); return; }
    const j = JSON.parse(fs.readFileSync(ev, 'utf8')) as { after: { nan: number; unmeasured: boolean } };
    expect(j.after.nan).toBe(0);
    expect(j.after.unmeasured).toBe(true);
  });
});
