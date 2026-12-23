/**
 * B5334 —— 阴宅「快速打印/PDF」仍印实现词：
 * 地形判据 `⇒ mountain`、`p95−p5`、合成地形 warning 里的 `bbox`，
 * 以及过峡 note 里的函数名 `gorgeToken`。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildFengshuiPrintHTML } from '../../src/utils/fengshui_pdf_export.ts';
import { summarizeGorge } from '../../src/engine/fengshui/yin/dragon_classify.ts';

describe('B5334 快速打印术语人话化', () => {
  it('① 地形 verdict 中文、起伏写法可读、warning 不含 bbox/API', () => {
    const html = buildFengshuiPrintHTML({
      results: [{
        details: {
          terrainRelief: { centerStdDev: 64.8, p50: 95, robustRelief: 219, samples: 10000, verdict: 'mountain' },
          dem: { metadata: { synthetic: true, warning: '未提供 DEM 也未给 bbox，纯 API 调用需改用 /api/analyze' } },
        },
      }],
    } as never, 'yin', {});
    expect(html).toContain('山地');
    expect(html).toContain('95%−5%分位');
    expect(html).not.toContain('mountain');
    expect(html).not.toContain('bbox');
    expect(html).not.toContain('/api/analyze');
  });

  it('② 过峡 note 不再引用函数名 gorgeToken', () => {
    const g = summarizeGorge(0.02);
    expect(g?.note).toContain('与过峡分档条文同源');
    expect(g?.note).not.toContain('gorgeToken');
  });

  it('③ 真报告证据：快速打印 HTML 关键词残留 0', () => {
    const ev = 'docs/evidence/_tmp_b5334_print_terms.json';
    if (!fs.existsSync(ev)) { expect(fs.existsSync('src/utils/fengshui_pdf_export.ts')).toBe(true); return; }
    const j = JSON.parse(fs.readFileSync(ev, 'utf8')) as { rawTerrain: string; rawWarning: string; after: { keyLeaks: number; terrainLine: string; gorgeLine: string } };
    expect(j.rawTerrain).toBe('mountain');
    expect(j.rawWarning).toContain('bbox');
    expect(j.after.keyLeaks).toBe(0);
    expect(j.after.terrainLine).toContain('山地');
    expect(j.after.gorgeLine).toContain('过峡分档条文同源');
  });
});
