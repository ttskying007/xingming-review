/**
 * R7 报告章节注册表 + HTML 自包含性测试
 * 面向纯数据/纯函数（node 环境），不触碰 DOM 组件与 jspdf。
 */
import { describe, it, expect } from 'vitest';
import {
  REPORT_SECTION_REGISTRY,
  CATEGORY_PAGE_MINIMUMS,
  getSectionsByCategory,
  getEnabledSections,
  filterSections,
  estimateTotalPages,
  categoryDefaultPages,
  validateRegistry,
  type ReportCategory,
} from '../../src/components/report/v2/section_registry';
import {
  buildSelfContainedHtml,
  isSelfContained,
  type ReportSectionBlock,
} from '../../src/utils/report_html';

describe('R7 章节注册表完整性', () => {
  it('注册表整体校验通过', () => {
    const v = validateRegistry();
    expect(v.ok).toBe(true);
    expect(v.errors).toEqual([]);
  });

  it('三类章节均存在', () => {
    (Object.keys(CATEGORY_PAGE_MINIMUMS) as ReportCategory[]).forEach((cat) => {
      expect(getSectionsByCategory(cat).length).toBeGreaterThan(0);
    });
  });

  it('各类默认页数达标：命理≥100 / 阳宅≥50 / 阴宅≥50', () => {
    expect(categoryDefaultPages('mingli')).toBeGreaterThanOrEqual(CATEGORY_PAGE_MINIMUMS.mingli);
    expect(categoryDefaultPages('yang')).toBeGreaterThanOrEqual(CATEGORY_PAGE_MINIMUMS.yang);
    expect(categoryDefaultPages('yin')).toBeGreaterThanOrEqual(CATEGORY_PAGE_MINIMUMS.yin);
  });

  it('章节 id 全局唯一', () => {
    const ids = REPORT_SECTION_REGISTRY.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('每个章节字段完整', () => {
    for (const s of REPORT_SECTION_REGISTRY) {
      expect(s.id).toBeTruthy();
      expect(s.title.trim().length).toBeGreaterThan(0);
      expect(['mingli', 'yang', 'yin']).toContain(s.category);
      expect(s.componentKey).toBeTruthy();
      expect(s.estimatedPages).toBeGreaterThan(0);
      expect(typeof s.defaultEnabled).toBe('boolean');
    }
  });
});

describe('R7 勾选过滤逻辑', () => {
  it('filterSections 仅返回勾选 id 且保持原顺序', () => {
    const all = getSectionsByCategory('mingli');
    const picked = [all[2].id, all[0].id]; // 乱序传入
    const result = filterSections(picked);
    // 结果按注册表原顺序（all[0] 在 all[2] 前）
    expect(result.map((s) => s.id)).toEqual([all[0].id, all[2].id]);
  });

  it('filterSections 忽略未知 id', () => {
    const result = filterSections(['__not_exist__', REPORT_SECTION_REGISTRY[0].id]);
    expect(result.map((s) => s.id)).toEqual([REPORT_SECTION_REGISTRY[0].id]);
  });

  it('默认勾选是全部勾选的子集，且页数不超过全集', () => {
    (['mingli', 'yang', 'yin'] as ReportCategory[]).forEach((cat) => {
      const enabled = getEnabledSections(cat);
      const total = getSectionsByCategory(cat);
      expect(enabled.length).toBeLessThanOrEqual(total.length);
      expect(estimateTotalPages(enabled)).toBeLessThanOrEqual(estimateTotalPages(total));
    });
  });

  it('命理存在默认不勾选的可选章节（动态加减能力）', () => {
    const optional = getSectionsByCategory('mingli').filter((s) => !s.defaultEnabled);
    expect(optional.length).toBeGreaterThan(0);
  });
});

describe('R7 HTML 自包含性', () => {
  const sections: ReportSectionBlock[] = [
    {
      id: 'ml_cover',
      title: '八字命盘',
      bodyHtml: '<p>日主庚金生于午月，火旺克金。</p>',
      images: [
        { dataUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', caption: '八字关系图' },
      ],
    },
    { id: 'ml_conclusion', title: '综合结论', bodyHtml: '<p>综合评分 82 分。</p>' },
  ];

  it('构建的 HTML 无任何外链（自包含）', () => {
    const html = buildSelfContainedHtml({
      title: '测试命主 命理报告',
      category: 'mingli',
      meta: [{ label: '姓名', value: '测试命主' }],
      sections,
      generatedAt: '2026-07-25',
      disclaimer: '本报告仅供研究参考。',
    });
    expect(isSelfContained(html)).toBe(true);
    expect(html).toContain('<!DOCTYPE html>');
    expect(html).toContain('data:image/png;base64,');
    expect(html).toContain('八字命盘');
    expect(html).toContain('第 1 章');
  });

  it('外链 HTML 被 isSelfContained 判定为 false', () => {
    const bad = '<img src="https://cdn.example.com/a.png"/>';
    expect(isSelfContained(bad)).toBe(false);
    const badCss = '<style>@import "https://fonts.example.com/x.css";</style>';
    expect(isSelfContained(badCss)).toBe(false);
    const badProtocolRel = '<img src="//cdn.example.com/a.png"/>';
    expect(isSelfContained(badProtocolRel)).toBe(false);
  });

  it('非 data: URI 图片被剔除，不产生外链', () => {
    const html = buildSelfContainedHtml({
      title: 'X',
      category: 'yin',
      sections: [
        { id: 'yin_cover', title: '封面', images: [{ dataUrl: 'https://evil.example.com/x.png', caption: '恶意图' }] },
      ],
    });
    expect(isSelfContained(html)).toBe(true);
    expect(html).toContain('图像不可用');
  });

  it('章节顺序反映为章号递增', () => {
    const html = buildSelfContainedHtml({ title: 'X', category: 'mingli', sections });
    const idx1 = html.indexOf('第 1 章');
    const idx2 = html.indexOf('第 2 章');
    expect(idx1).toBeGreaterThan(-1);
    expect(idx2).toBeGreaterThan(idx1);
  });
});
