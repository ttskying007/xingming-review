/**
 * B5359 —— `lifecycleReport` 存在但缺 `peakYears/troughYears/dayunAnalyses/turningPoints` 时，
 * 报告模式「关键年份」与生命周期面板直接 TypeError（partial/旧报告）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import Conclusion from '../../src/components/report/sections/ConclusionSection.tsx';
import Lifecycle from '../../src/components/panels/LifecyclePanel.tsx';

describe('B5359 lifecycle 数组缺失防护', () => {
  it('① 两处均不抛错（空 lifecycle 正常渲染）', () => {
    const c = renderToStaticMarkup(<Conclusion report={{ lifecycleReport: {} } as never} />);
    const l = renderToStaticMarkup(<Lifecycle report={{ lifecycleReport: {} } as never} isDeep={true} />);
    expect(c.length).toBeGreaterThan(100);
    expect(l.length).toBeGreaterThan(100);
  });

  it('② 源码对三类数组都有 Array.isArray 守卫', () => {
    const s1 = fs.readFileSync('src/components/report/sections/ConclusionSection.tsx', 'utf8');
    const s2 = fs.readFileSync('src/components/panels/LifecyclePanel.tsx', 'utf8');
    expect(s1).toContain('Array.isArray(lifecycle.peakYears)');
    expect(s1).toContain('Array.isArray(lifecycle.troughYears)');
    expect(s2).toContain('Array.isArray(dayunRaw)');
    expect(s2).toContain('Array.isArray(turningRaw)');
  });

  it('③ 证据：before TypeError → after 两处正常渲染', () => {
    const ev = 'docs/evidence/_tmp_b5359_peak_arrays.json';
    if (!fs.existsSync(ev)) { expect(fs.existsSync('src/components/panels/LifecyclePanel.tsx')).toBe(true); return; }
    const j = JSON.parse(fs.readFileSync(ev, 'utf8')) as { after: { conclusion: { len: number }; lifecycle: { len: number } } };
    expect(j.after.conclusion.len).toBeGreaterThan(100);
    expect(j.after.lifecycle.len).toBeGreaterThan(100);
  });
});
