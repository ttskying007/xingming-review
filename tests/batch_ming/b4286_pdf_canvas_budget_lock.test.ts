/**
 * B4286 —— PDF 导出把整份命书渲染成**一张超大 canvas**（超出浏览器上限 ⇒ 空白/半截/抛错）
 *
 * 现场：`html2canvas(element, { scale: 2 })` + 一张 JPEG 铺满整幅 PDF。
 * 命书是 LLM 长文（5–10 万字），元素高度可达数万 CSS 像素；`×2` 后远超 Chrome 单边上限（约 32,767px），
 * 而且**没有任何高度检查**：用户要么拿到空白 PDF、要么只看到上半截，要么只得到"PDF导出失败"。
 *
 * 处置：`批命/utils/pdf_export_plan.ts` 的 `planCanvasExport(cssHeight, desiredScale)`：
 *  - 逐级降采样（2 → 1.75 → … → 1）直到 `height × scale ≤ 32000`；
 *  - 降到 1 仍超 ⇒ `reject` 并给出**可执行的替代方案**（改用 Word 导出 / 减少补充说明）；
 *  - 高度 0（内容未渲染）⇒ 也 reject 并说明原因。
 */
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import { MAX_CANVAS_PX, WARN_CANVAS_PX, MIN_SCALE, planCanvasExport } from '../../批命/utils/pdf_export_plan.ts';

const PANEL = fs.readFileSync('批命/components/AnalysisPanel.tsx', 'utf8');

describe('B4286 PDF 画布预算', () => {
  it('① 常规高度：单页导出，不降采样、无提示', () => {
    const p = planCanvasExport(5000, 2);
    expect(p).toMatchObject({ mode: 'single', scale: 2, canvasPx: 10000, message: '' });
  });

  it('② 临界告警：接近上限时仍单页，但给出"可能十余秒"的提示', () => {
    const p = planCanvasExport(WARN_CANVAS_PX / 2 + 1, 2); // ×2 后略超 WARN
    expect(p.mode).toBe('single');
    expect(p.scale).toBe(2);
    expect(p.message).toContain('十余秒');
  });

  it('③ 超单边上限：自动降采样，且 canvasPx ≤ 32000', () => {
    const p = planCanvasExport(20000, 2); // ×2 = 40000 > 32000
    expect(p.mode).toBe('downscaled');
    expect(p.scale).toBeLessThan(2);
    expect(p.scale).toBeGreaterThanOrEqual(MIN_SCALE);
    expect(p.canvasPx).toBeLessThanOrEqual(MAX_CANVAS_PX);
    expect(p.message).toContain('清晰度略降');
  });

  it('④ 极端长度：降到 1× 仍超 ⇒ reject，并给出可执行替代方案', () => {
    const p = planCanvasExport(40000, 2); // ×1 = 40000 > 32000
    expect(p.mode).toBe('reject');
    expect(p.scale).toBe(0);
    expect(p.message).toContain('Word 导出');
    expect(p.message).toContain('减少补充说明');
  });

  it('⑤ 边界：高度 0 / NaN / 负数都 reject 且说明"尚未渲染"', () => {
    for (const h of [0, NaN, -100]) {
      const p = planCanvasExport(h, 2);
      expect(p.mode).toBe('reject');
      expect(p.message).toContain('尚未渲染');
    }
  });

  it('⑥ 反证：旧写法（固定 scale:2、无预算）在 20000px 时必然越界', () => {
    expect(20000 * 2).toBeGreaterThan(MAX_CANVAS_PX);   // 旧：直接超限
    expect(planCanvasExport(20000, 2).canvasPx).toBeLessThanOrEqual(MAX_CANVAS_PX); // 新：降采样后不超
  });

  it('⑦ 面板已接线：先算 plan、reject 早退、scale 与 ratio 都用 plan.scale', () => {
    expect(PANEL).toContain('const plan = planCanvasExport(element.scrollHeight, 2);');
    expect(PANEL).toContain("if (plan.mode === 'reject') {");
    expect(PANEL).toContain('scale: plan.scale');
    expect(PANEL).toContain('pdfWidth / (imgWidth / plan.scale)');
    expect(PANEL).toContain('(imgHeight / plan.scale) * ratio');
  });
});
