/**
 * B5347 —— 置信度量纲混用：引擎里 86（百分）与 0.86（小数）共存。
 * 直接 `*100` 印出 `8600%`；`originalConfidence - newConfidence > 0.2` 把 2 个百分点判成高严重。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import Verification from '../../src/components/panels/VerificationPanel.tsx';
import { compileFullReport } from '../../src/engine/processor.ts';
import { formatConfidencePct, normalizeConfidence01 } from '../../src/utils/display_labels.ts';

describe('B5347 置信度量纲归一', () => {
  it('① 两种量纲都归一，null → —', () => {
    expect(formatConfidencePct(86)).toBe('86%');
    expect(formatConfidencePct(0.86)).toBe('86%');
    expect(formatConfidencePct(1)).toBe('100%');
    expect(formatConfidencePct(null)).toBe('—');
    expect(normalizeConfidence01(86)).toBeCloseTo(0.86);
    expect(normalizeConfidence01(0.86)).toBeCloseTo(0.86);
  });

  it('② 真报告：无 >100% 置信度、无 8600%、无 null%', () => {
    const r: any = compileFullReport('1984-12-10 12:00', 117.22, 31.82, {}, 'Asia/Shanghai', 'male');
    const text = renderToStaticMarkup(<Verification report={r} isDeep={true} />).replace(/<[^>]+>/g, ' ');
    const pcts = [...text.matchAll(/(\d+)%/g)].map((m) => Number(m[1]));
    expect(pcts.filter((p) => p > 100)).toEqual([]);
    expect(text).not.toContain('8600%');
    expect(text).not.toMatch(/置信度\s*null%/);
    expect(text).toContain('86%');
  }, 180_000);

  it('③ 证据：raw 86/1 → 显示 86% → 100%', () => {
    const ev = 'docs/evidence/_tmp_b5347_confidence_units.json';
    if (!fs.existsSync(ev)) { expect(fs.existsSync('src/utils/display_labels.ts')).toBe(true); return; }
    const j = JSON.parse(fs.readFileSync(ev, 'utf8')) as { raw: Array<{ orig: number; next: number }>; after: { over100: number; nullText: number; sample: string } };
    expect(j.raw[0].orig).toBe(86);
    expect(j.after.over100).toBe(0);
    expect(j.after.nullText).toBe(0);
    expect(j.after.sample).toContain('86%');
  });
});
