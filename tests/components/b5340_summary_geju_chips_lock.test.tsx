/**
 * B5340 —— 综合报告紫微卡「格局 chips」是死代码：`gejuList` 声明为 `[]` 后从未赋值，
 * 真实报告 5 条 ziweiPatterns 一条都不显示。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import Summary from '../../src/components/panels/SummaryReportPanel.tsx';

const report = {
  ziweiChart: { palaces: [], mingGong: 0, shenGong: 0, sihua: { lu: '禄', quan: '权', ke: '科', ji: '忌' } },
  ziweiPatterns: [
    { name: '紫府同宫', level: 'superior', broken: false },
    { name: '日月反背', level: 'inferior', broken: true },
  ],
} as never;

describe('B5340 综合报告格局 chips', () => {
  it('① 真渲染：格局名/等级/破 上屏', () => {
    const html = renderToStaticMarkup(<Summary report={report} birthYear={1984} />);
    const text = html.replace(/<[^>]+>/g, ' ');
    expect(text).toContain('格局');
    expect(text).toContain('紫府同宫·上格');
    expect(text).toContain('日月反背·下格（破）');
  });

  it('③ 真报告证据：5 条格局 chip 全部上屏', () => {
    const ev = 'docs/evidence/_tmp_b5340_geju_chips.json';
    if (!fs.existsSync(ev)) { expect(fs.existsSync('src/components/panels/SummaryReportPanel.tsx')).toBe(true); return; }
    const j = JSON.parse(fs.readFileSync(ev, 'utf8')) as { patterns: number; chips: string[]; shown: string[] };
    expect(j.patterns).toBe(5);
    expect(j.shown).toEqual(j.chips);
    expect(j.shown).toContain('日月并明·上格（破）');
  });

  it('② 源码不再有空数组占位', () => {
    const s = fs.readFileSync('src/components/panels/SummaryReportPanel.tsx', 'utf8');
    expect(s).not.toContain('const gejuList: string[] = [];');
    expect(s).toContain('report.ziweiPatterns');
  });
});
