// @vitest-environment jsdom
/**
 * B5367 —— **显示层坏 token 总闸**（负结论批次补的缺口）：
 * B5343/B5360 的 `positive/JSON.stringify`、B5355 的 `bazi`、B5352 的 `CAREER_RISE`
 * 都是靠"某次探针碰巧看到"发现的；这里把「undefined / NaN / [object Object] / JSON / 常量码 / 英文领域」
 * 做成一次性扫描，覆盖综合报告、报告模式、八字/紫微面板、导出正文。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import Summary from '../../src/components/panels/SummaryReportPanel.tsx';
import ReportLayout from '../../src/components/report/ReportLayout.tsx';
import BaziPanel from '../../src/components/panels/BaziPanel.tsx';
import ZiweiPanel from '../../src/components/panels/ZiweiPanel.tsx';
import { buildSectionBlocks } from '../../src/utils/report_section_content.ts';
import { getSectionsByCategory } from '../../src/components/report/v2/section_registry.ts';
import { compileFullReport } from '../../src/engine/processor.ts';

const BAD = /undefined|NaN|\[object Object\]|\{"|\b[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+\b|【[a-z]+】/;

describe('B5367 显示层坏 token 总闸', () => {
  it('① 判据有鉴别力（坏样本必中）', () => {
    for (const s of ['undefined', 'NaN', '[object Object]', '{"palace"', 'CAREER_RISE', '【father】']) {
      expect(BAD.test(s), s).toBe(true);
    }
    expect(BAD.test('婚姻冲突（40%）')).toBe(false);
  });

  it('② 真报告五面：坏 token 0', () => {
    const r: any = compileFullReport('1984-12-10 12:00', 117.22, 31.82, {}, 'Asia/Shanghai', 'male');
    const html = [
      renderToStaticMarkup(<Summary report={r} birthYear={1984} />),
      renderToStaticMarkup(<ReportLayout report={r} birthData={{ birthDate: '1984-12-10', birthTime: '12:00', gender: '男' }} loading={false} viewMode="report" onViewModeChange={() => {}} />),
      renderToStaticMarkup(<BaziPanel report={r} baziScoring={r.baziScoring} isDeep={true} />),
      renderToStaticMarkup(<ZiweiPanel report={r} ziweiChart={r.ziweiChart} currentAge={42} isDeep={true} onJumpToVerification={() => {}} />),
      buildSectionBlocks({ sections: getSectionsByCategory('mingli').filter((s: any) => s.defaultEnabled), mingli: { report: r }, yang: { data: null }, yin: { data: null } }).map((b) => b.bodyHtml).join(''),
    ].join('\n');
    const text = html.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ');
    const hits = [...new Set(text.match(new RegExp(BAD.source, 'g')) ?? [])];
    expect(hits, `坏 token：${hits.join(', ')}`).toEqual([]);
  }, 300_000);
});
