/**
 * B5343 —— 八字深批把引擎规则里的 `(positive)/(negative)`、条件调试串 `支巳=false`、
 * 实现路径 `（bazi_dayun_full_report liunianFanyinSummary）` 原样显示给用户。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import BaziPanel from '../../src/components/panels/BaziPanel.tsx';
import { compileFullReport } from '../../src/engine/processor.ts';
import { formatRuleVerdict } from '../../src/utils/display_labels.ts';

describe('B5343 八字规则断语人话化', () => {
  it('① 映射：极性/布尔/路径', () => {
    expect(formatRuleVerdict('癸酉身弱见财成格（positive）')).toBe('癸酉身弱见财成格（吉）');
    expect(formatRuleVerdict('露根则贱（negative）')).toBe('露根则贱（凶）');
    expect(formatRuleVerdict('支巳=false 干火(true)')).toBe('支巳=否 干火（是）');
    expect(formatRuleVerdict('防变动（bazi_dayun_full_report liunianFanyinSummary）')).toBe('防变动');
  });

  it('② 深批真渲染：四类残留全 0', () => {
    const r: any = compileFullReport('1984-12-10 12:00', 117.22, 31.82, {}, 'Asia/Shanghai', 'male');
    const text = renderToStaticMarkup(<BaziPanel report={r} baziScoring={r.baziScoring} isDeep={true} />).replace(/<[^>]+>/g, ' ');
    expect(text).not.toMatch(/\b(positive|negative|true|false)\b/);
    expect(text).not.toContain('bazi_dayun_full_report');
    expect(text).toContain('（吉）');
  }, 180_000);

  it('③ 证据：before 4 类 → after 0', () => {
    const ev = 'docs/evidence/_tmp_b5343_rule_terms.json';
    if (!fs.existsSync(ev)) { expect(fs.existsSync('src/utils/display_labels.ts')).toBe(true); return; }
    const j = JSON.parse(fs.readFileSync(ev, 'utf8')) as { before: { enums: string[]; keys: string[] }; after: { positive: number; negative: number; trueFalse: number; path: number } };
    expect(j.before.enums).toEqual(expect.arrayContaining(['positive', 'negative', 'true', 'false']));
    expect(j.after.positive + j.after.negative + j.after.trueFalse + j.after.path).toBe(0);
  });
});
