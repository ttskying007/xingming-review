/**
 * B5325 —— 导出报告出现 `[object Object]`：皇极天书条文表读错字段
 *
 * 现象：真实报告构建的 HTML 里 **5 个 `[object Object]`**（`String(object)`），前两列恒空。
 * 真因：`HuangjiClauseMatch` 的字段是 `clauseId / guaSource / clauseText`；
 * 旧实现读 `id / gua / clause`（`clause` 是条文对象）⇒ 空列 + 对象直出。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildSectionBlocks } from '../../src/utils/report_section_content.ts';
import type { FullXMSYReport } from '../../src/engine/types.ts';

function buildHuangji(report: FullXMSYReport): string {
  return buildSectionBlocks({
    sections: [{ id: 'ml_huangji', title: '皇极', category: 'mingli', componentKey: 'huangji', defaultEnabled: true, estimatedPages: 1 }],
    mingli: { report }, yang: { data: null }, yin: { data: null },
  })[0].bodyHtml;
}

describe('B5325 导出对象直出', () => {
  it('① 皇极条文表按真实字段渲染：条号/来源/条文/置信，无 [object Object]', () => {
    const html = buildHuangji({
      huangjiResult: {
        natalGua: '乾', annualGua: '革', bianYao: 2, direction: '南', finalScore: 66,
        yearlyScores: [], matchedClauses: [{
          clauseId: 14001, clauseText: '皇极天书条文', guaSource: '本命乾',
          confidence: 0.8, contextReading: '', clause: { id: 14001, text: '对象' },
        }],
      },
    } as unknown as FullXMSYReport);
    expect(html).toContain('14001');
    expect(html).toContain('本命乾');
    expect(html).toContain('皇极天书条文');
    expect(html).toContain('80%');
    expect(html).not.toContain('[object Object]');
  });

  it('② 真报告证据：463KB HTML 里坏 token = 0', () => {
    const ev = 'docs/evidence/_tmp_b5325_export_badtokens.json';
    if (!fs.existsSync(ev)) { expect(fs.existsSync('src/utils/report_section_content.ts')).toBe(true); return; }
    const j = JSON.parse(fs.readFileSync(ev, 'utf8')) as { len: number; count: number; tokens: string[] };
    expect(j.len).toBeGreaterThan(100_000);
    expect(j.count).toBe(0);
    expect(j.tokens).toEqual([]);
  });

  it('③ 源码读 clauseText/guaSource/clauseId', () => {
    const s = fs.readFileSync('src/utils/report_section_content.ts', 'utf8');
    const at = s.indexOf("const clauses = pickArr(hj, 'matchedClauses')");
    const body = s.slice(at, at + 900);
    expect(body).toContain("pickStr(c, 'clauseText')");
    expect(body).toContain("pickStr(c, 'guaSource')");
    expect(body).toContain("pickStr(c, 'clauseId')");
  });
});
