/**
 * B5442 —— 风水快速打印的置信 null 仍 0%/NaN%（B5441 只修了报告/面板）
 *
 * `buildFengshuiPrintHTML`:
 *  - 龙真伪 `Math.round(da.confidence*100)` → NaN%
 *  - 两水夹一脊 `confidence ?? 0` → 0%
 *  - 条文 `confidence ?? 0` → 0%
 */
import { describe, it, expect } from 'vitest';
import { buildFengshuiPrintHTML } from '../../src/utils/fengshui_pdf_export.ts';

const html = buildFengshuiPrintHTML({
  results: [{ details: {
    dragonAuthenticity: { verdict: '真', confidence: null, evidence: 'x' },
    twoWatersEmbrace: { count: 1, items: [{ confidence: null }] },
    passageEvidence: [{ passageId: 'P1', passageText: 'x', source: 's', confidence: null }],
  } }],
} as never, 'yin', {});

describe('B5442 PDF 置信 null', () => {
  it('① 龙真伪 null → 置信未定，不出 NaN%', () => {
    expect(html).toContain('置信未定');
    expect(html).not.toContain('NaN%');
  });

  it('② 两水夹脊/条文 null → —，不出 0%', () => {
    expect(html).toContain('两水夹一脊');
    expect(html).not.toContain('置信 0%');
    expect(html).not.toContain('置信度 0%');
  });
});
