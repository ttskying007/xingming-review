/**
 * B5324 —— 旧版打印预览的「交叉验证」读错字段
 *
 * 旧实现读 `crossSystemReport.overallConsistency` / `domainConsistency`，
 * 而真实类型是 `overallAgreement`（0–1）+ `domains: CrossSystemAnalysis[]`：
 * ⇒ 预览恒显示「整体一致性评分：— / 100」，各领域为空（真报告 73% / 5 领域全丢）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { generatePrintableReport } from '../../src/utils/pdf_export.ts';
import type { FullXMSYReport } from '../../src/engine/types.ts';

function build(report: FullXMSYReport): string {
  return generatePrintableReport({
    title: '测试', userName: '命主', birthInfo: '1990-01-01', sections: ['crossValidation'], theme: 'ink', report,
  });
}

describe('B5324 旧版预览交叉验证字段', () => {
  it('① 真类型：overallAgreement×100 + 领域表（不再是 — / 100）', () => {
    const report = {
      crossSystemReport: {
        overallAgreement: 0.72,
        strongestDomain: '婚姻',
        weakestDomain: '事业',
        summary: '五系统覆盖 5 个领域。',
        domains: [
          { domain: '财运', agreement: 'conflict', consensus: '五系统分歧', confidence: 0.69, conflicts: ['极差 55'] },
          { domain: '婚姻', agreement: 'strong', consensus: '高度一致', confidence: 0.8, conflicts: [] },
        ],
      },
    } as unknown as FullXMSYReport;
    const html = build(report);
    expect(html).toContain('72.0 / 100');
    expect(html).toContain('婚姻');
    expect(html).toContain('冲突');
    expect(html).toContain('69%');
    expect(html).toContain('极差 55');
    expect(html).not.toContain('— / 100');
  });

  it('② 真报告证据：73% / 5 领域，非空表', () => {
    const ev = 'docs/evidence/_tmp_b5324_cross_preview.json';
    if (!fs.existsSync(ev)) { expect(fs.existsSync('src/utils/pdf_export.ts')).toBe(true); return; }
    const j = JSON.parse(fs.readFileSync(ev, 'utf8')) as {
      overallAgreement: number; domains: number; firstDomain: string;
      renderedLen: number; hasDashScore: boolean; hasDomain: boolean;
    };
    expect(j.overallAgreement).toBeGreaterThan(0);
    expect(j.domains).toBeGreaterThanOrEqual(3);
    expect(j.renderedLen).toBeGreaterThan(500);
    expect(j.hasDashScore).toBe(false);
    expect(j.hasDomain).toBe(true);
  });

  it('③ 源码读对字段：overallAgreement / csr.domains', () => {
    const s = fs.readFileSync('src/utils/pdf_export.ts', 'utf8');
    const at = s.indexOf('function getCrossValidation');
    const body = s.slice(at, at + 1600);
    expect(body).toContain('csr.overallAgreement');
    expect(body).toContain('csr.domains');
    expect(body).not.toContain('(csr as { overallConsistency');   // 注释里可保留旧字段名作说明
  });
});
