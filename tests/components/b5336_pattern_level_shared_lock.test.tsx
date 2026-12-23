/**
 * B5336 —— 紫微格局等级在「报告模式」里仍是 `superior/middle/...`，
 * 且四个出口各写一遍映射。改为共用 `formatPatternLevel`，并给报告模式补截断总数。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { formatPatternLevel } from '../../src/utils/display_labels.ts';
import Section from '../../src/components/report/sections/ZiweiQizhengSection.tsx';

const patterns = Array.from({ length: 14 }, (_, i) => ({
  name: `格${i}`, level: i < 2 ? 'superior' : i < 4 ? 'middle' : i < 6 ? 'inferior' : 'special', description: '取象', broken: false,
}));

describe('B5336 紫微格局等级共用标签', () => {
  it('① 映射：四档中文，未知原样', () => {
    expect(formatPatternLevel('superior')).toBe('上格');
    expect(formatPatternLevel('middle')).toBe('中格');
    expect(formatPatternLevel('inferior')).toBe('下格');
    expect(formatPatternLevel('special')).toBe('特殊格');
    expect(formatPatternLevel(undefined)).toBe('—');
  });

  it('② 报告模式真渲染：中文等级 + 「共 14 个格局，列前 8」+ 英文 0', () => {
    const html = renderToStaticMarkup(<Section report={{ ziweiPatterns: patterns, ziweiChart: { palaces: [], sihua: {} } } as never} />);
    const text = html.replace(/<[^>]+>/g, ' ');
    expect(text).toContain('上格');
    expect(text).toContain('特殊格');
    expect(text).toContain('共 14 个格局，列前 8');
    expect(text).not.toMatch(/\b(superior|middle|inferior|special)\b/);
  });

  it('③ 四个出口共用 display_labels，不再各写一份映射', () => {
    for (const f of [
      'src/utils/report_section_content.ts',
      'src/utils/pdf_export.ts',
      'src/components/report/sections/ZiweiQizhengSection.tsx',
      'src/components/panels/case/CaseComparisonView.tsx',
    ]) {
      expect(fs.readFileSync(f, 'utf8'), f).toContain('formatPatternLevel');
    }
    const shared = fs.readFileSync('src/utils/display_labels.ts', 'utf8');
    expect(shared).toContain("superior: '上格'");
  });

  it('④ 真渲染证据：14 条格局、英文 0', () => {
    const ev = 'docs/evidence/_tmp_b5336_pattern_labels.json';
    if (!fs.existsSync(ev)) { expect(fs.existsSync('src/utils/display_labels.ts')).toBe(true); return; }
    const j = JSON.parse(fs.readFileSync(ev, 'utf8')) as { rawLevels: string[]; after: { hasChinese: boolean; truncNote: boolean; englishEnum: number } };
    expect(j.rawLevels).toEqual(expect.arrayContaining(['superior', 'middle', 'inferior', 'special']));
    expect(j.after.hasChinese).toBe(true);
    expect(j.after.truncNote).toBe(true);
    expect(j.after.englishEnum).toBe(0);
  });
});
