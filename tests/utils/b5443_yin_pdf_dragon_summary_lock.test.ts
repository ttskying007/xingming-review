/**
 * B5443 —— 开帐/过峡/剥换/缠护仍嵌在 terrainSkeleton if 内（B5442 只移了龙真伪）
 *
 * 这些摘要来自 dragonClassification，与 terrainSkeleton 无关；
 * sk 缺失时快速打印整段消失。
 */
import { describe, it, expect } from 'vitest';
import { buildFengshuiPrintHTML } from '../../src/utils/fengshui_pdf_export.ts';

const html = buildFengshuiPrintHTML({
  results: [{ details: {
    dragonClassification: {
      kaizhangSummary: { note: '开帐 2 重' },
      gorgeSummary: { note: '蜂腰束气' },
      bohuanSummary: { note: '剥换 3 节' },
      chanhuSummary: { note: '缠护 0 重' },
    },
  } }],
} as never, 'yin', {});

describe('B5443 PDF 龙法摘要脱 terrainSkeleton', () => {
  it('① 无 terrainSkeleton 时四段摘要仍输出', () => {
    expect(html).toContain('开帐 2 重');
    expect(html).toContain('蜂腰束气');
    expect(html).toContain('剥换 3 节');
    expect(html).toContain('缠护 0 重');
  });
});
