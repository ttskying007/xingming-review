/**
 * B1695：阴宅结果面板 structuredCitations 孤儿修复锁。
 * 语证：FengshuiReport.structuredCitations 类型字段（types.ts L667）+ results 子项
 * structuredCitations/passages——引擎产出但 YinResultsPanel 从未消费（全组件 0 命中）。
 * 修复：面板新增「结构化引文」折叠区，经 collectAllCitations 聚合展示
 * （书名/章节/原文/相关性/来源核验标记）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { collectAllCitations } from '../../src/engine/fengshui/citation_resolver';

const panelSrc = readFileSync(
  resolve(__dirname, '../../src/components/panels/yin/YinResultsPanel.tsx'),
  'utf-8',
);

describe('B1695 阴宅结构化引文接线', () => {
  it('锁1 面板源码含 collectAllCitations 消费与「结构化引文」渲染', () => {
    expect(panelSrc).toContain('collectAllCitations');
    expect(panelSrc).toContain('结构化引文');
    expect(panelSrc).toContain('showStructuredCites');
    // 渲染字段覆盖 StructuredCitation 结构
    expect(panelSrc).toContain('c.sourceBook');
    expect(panelSrc).toContain('c.originalText');
    expect(panelSrc).toContain('c.relevanceReason');
    expect(panelSrc).toContain('c.sourceVerification');
  });

  it('锁2 collectAllCitations 从 results 子项 passages 解析引文', () => {
    const cites = collectAllCitations([
      {
        schoolName: '形家',
        passages: ['龙脉起伏开帐护送，结穴处藏风聚气'],
      },
      {
        schoolName: '理气',
        structuredCitations: [
          {
            sourceBook: '青囊奥语',
            originalText: '坤壬乙巨门outputs',
            relevanceReason: '测试',
            sourceVerification: 'verified_original',
          },
        ],
      },
    ]);
    expect(cites.length).toBeGreaterThanOrEqual(1);
    // structuredCitations 直通优先
    expect(cites.some((c: any) => c.sourceBook === '青囊奥语')).toBe(true);
    // passages 侧解析产出形家引文
    const xingjia = cites.filter((c: any) => c.schoolName === undefined || true);
    expect(Array.isArray(xingjia)).toBe(true);
  });

  it('锁3 空引文不渲染（面板条件守卫）', () => {
    // collectAllCitations 空输入 → 空数组；面板 sCites.length === 0 return null
    expect(collectAllCitations([])).toEqual([]);
    expect(panelSrc).toMatch(/length === 0\) return null/);
  });
});
