import { describe, expect, it } from 'vitest';
import { buildFengshuiPrintHTML } from '../../src/utils/fengshui_pdf_export';

/**
 * B5032 —— **PDF 里必须出现"降级原因/建议"的原文**（不是只有标题）
 *
 * 由来（B5031 的邻居）：`_tmp_b4564_fengshui_pdf_all.json` 只记录"label 命中"（如「数据可信度」），
 * 而 B5005/B5017/B5030 改的是 **causes / actions 的具体文字**（砂法、两段式、共 N 条）。
 * ⇒ 那几批在 PDF 侧**没有任何断言**（只有源码级）。
 *
 * 本锁直接调 `buildFengshuiPrintHTML()`（纯函数），用一份**最小合成报告**验证文字真的进了交付物。
 */

const REPORT = {
  results: [{
    details: {
      bestPoints: [],
      veinDegradation: {
        level: 'degraded',
        realVeinCount: 9,
        syntheticOnly: false,
        causes: [
          'DEM 有效分辨率 101m（精细档为 30m）：小尺度山脊/窄谷不可分辨',
          '**穴场、朝向、砂法**三类判据都依赖网格密度，这是尺度问题，不是"此处无穴"或"此地无砂"',
        ],
        actions: [
          '缩小寻龙范围后重跑：小尺度点穴建议**跨度 ≤7km（即半径 ≤3km）**',
          '大范围用于定龙脉大局；若要据此定穴，请把**半径缩到 ≤3km（跨度 ≤7km）**再算一次穴场（两段式）',
          '结合实地勘察/历史名墓对照',
        ],
      },
    },
  }],
} as never;

describe('B5032 风水 PDF 的降级文字', () => {
  const html = buildFengshuiPrintHTML(REPORT, 'yin');

  it('① 标题与等级在（等级是中文，不是英文码）', () => {
    expect(html).toContain('数据可信度');
    expect(html).toContain('降级（数据精度不足）');
  });

  it('② causes 的**具体文字**进了 PDF（含"砂法"与"此处无穴/此地无砂"）', () => {
    expect(html).toContain('砂法');
    expect(html).toContain('此地无砂');
  });

  it('③ actions 的**具体文字**进了 PDF（含"两段式"与"半径/跨度"双数表述）', () => {
    expect(html).toContain('两段式');
    expect(html).toContain('跨度 ≤7km（即半径 ≤3km）');
  });

  it('④ markdown 粗体被去掉（`**` 不许漏进 PDF）', () => {
    expect(html).not.toContain('**穴场');
    expect(html).not.toContain('**半径缩到');
  });

  it('④b B5030 行为：**4 条建议时第 4 条也必须在 PDF 里**（旧上限 3 会静默丢）', () => {
    const four = {
      results: [{
        details: {
          bestPoints: [],
          veinDegradation: {
            level: 'fallback', realVeinCount: 0, syntheticOnly: true,
            causes: ['当前为合成地形（非真实测绘数据）'],
            actions: [
              '切换 DEM 至 30 米（精细）档',
              '重试或更换 DEM 源（GLO-30 优先）',
              '两段式：半径缩到 ≤3km（跨度 ≤7km）再算一次穴场',
              '结合实地勘察/历史名墓对照',   // ← 旧上限 3 时这条会消失
            ],
          },
        },
      }],
    } as never;
    const h = buildFengshuiPrintHTML(four, 'yin');
    expect(h).toContain('结合实地勘察');
    expect(h).toContain('两段式');
  });

  it('⑤ 反证：没有 veinDegradation 时不许产出该标题', () => {
    const plain = buildFengshuiPrintHTML({ results: [{ details: { bestPoints: [] } }] } as never, 'yin');
    expect(plain).not.toContain('数据可信度');
  });
});
