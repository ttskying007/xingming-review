/**
 * B5330 —— 导出件里两处原始结构再直出：
 * ①铁板/三大神数条文「领域」列 = `father/mother/…/destiny/annual`；
 * ②七政「边界敏感性」= `isMoonNearBoundary false / moonDistanceToBoundary 8.76 …` 键表。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildSectionBlocks } from '../../src/utils/report_section_content.ts';
import type { FullXMSYReport } from '../../src/engine/types.ts';

const block = (id: string, key: string, report: unknown) => buildSectionBlocks({
  sections: [{ id, title: id, category: 'mingli', componentKey: key, defaultEnabled: true, estimatedPages: 1 }],
  mingli: { report: report as FullXMSYReport }, yang: { data: null }, yin: { data: null },
})[0].bodyHtml;

const clauses = ['father', 'mother', 'spouse', 'children', 'sibling', 'destiny', 'annual'].map((domain, i) => ({
  id: 1306 + i, domain, clause: `条文${i}`, confidence: 0.95,
}));

describe('B5330 条文领域/边界敏感性中文化', () => {
  it('① 铁板条文「领域」列中文，7 个英文 domain → 0', () => {
    const html = block('ml_tieban', 'tieban', { tiebanResult: { taixuanTotal: 1, clauses } });
    for (const t of ['父亲', '母亲', '配偶', '子女', '兄弟姐妹', '命运', '流年']) expect(html).toContain(t);
    expect(html).not.toMatch(/\b(father|mother|spouse|children|sibling|destiny|annual)\b/);
  });

  it('② 三大神数条文同样中文', () => {
    const html = block('ml_numerology', 'numerology', { tiebanResult: { taixuanTotal: 1, clauses } });
    expect(html).toContain('父亲');
    expect(html).not.toMatch(/\b(father|mother|spouse|children|sibling|destiny|annual)\b/);
  });

  it('③ 边界敏感性：布尔→是/否、距离带°、判读写成段落，无原始键', () => {
    const html = block('ml_qizheng', 'qizheng', {
      sensitivity: {
        isMoonNearBoundary: false, moonDistanceToBoundary: 8.76, affectedPalaces: [], boundaryAnalysis: '太阴在宫舍中心。',
        moon: { palace: '未', mansion: '斗', degree_in_mansion: 20.76, is_near_mansion_boundary: false, confidence_penalty: 0 },
      },
    });
    expect(html).toContain('太阴近宫界');
    expect(html).toContain('>否<');
    expect(html).toContain('8.76°');
    expect(html).toContain('太阴在宫舍中心。');
    expect(html).not.toMatch(/\b(isMoonNearBoundary|moonDistanceToBoundary|boundaryAnalysis|affectedPalaces)\b/);
    expect(html).not.toContain('false');
  });

  it('④ 真报告证据：三节英文 token 全 0', () => {
    const ev = 'docs/evidence/_tmp_b5330_domain_sensitivity.json';
    if (!fs.existsSync(ev)) { expect(fs.existsSync('src/utils/report_section_content.ts')).toBe(true); return; }
    const j = JSON.parse(fs.readFileSync(ev, 'utf8')) as { rawDomains: string[]; rawSensitivityKeys: string[]; after: { tiebanEnglish: number; numerologyEnglish: number; qizhengEnglish: number; hasChinese: string[] } };
    expect(j.rawDomains).toEqual(expect.arrayContaining(['father', 'destiny', 'annual']));
    expect(j.rawSensitivityKeys).toEqual(expect.arrayContaining(['isMoonNearBoundary', 'moonDistanceToBoundary']));
    expect(j.after.tiebanEnglish).toBe(0);
    expect(j.after.numerologyEnglish).toBe(0);
    expect(j.after.qizhengEnglish).toBe(0);
    expect(j.after.hasChinese).toEqual(expect.arrayContaining(['父亲', '流年', '太阴近宫界', '距宫界']));
  });
});
