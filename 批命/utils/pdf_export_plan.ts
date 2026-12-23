/**
 * PDF 导出前的画布预算（B4286）
 *
 * 现状：`handleExportPDF` 把整个 `#destiny-report-content` 交给 `html2canvas({ scale: 2 })`，
 * 再用一张 JPEG 铺满整幅 PDF。命书是 LLM 长文（常见 5–10 万字），元素高度可达**数万 CSS 像素**，
 * 乘 `scale: 2` 后远超浏览器 canvas 上限（Chrome 单边约 **32,767px**，还有总面积上限）：
 * 结果可能是**空白 PDF**、只画出上半截、或者抛错后只给一句"PDF导出失败"。
 *
 * 本模块给出**纯决策**：给定元素的 CSS 高度与期望倍率，算出安全倍率或明确拒绝。
 * 诚实边界：这里只做"高度预算"（最常见的失败原因），不处理总面积/显存等更细的限制。
 */

/** Chrome/Blink 单边上限（32,767）留一点余量 */
export const MAX_CANVAS_PX = 32000;
/** 超过这个高度就提醒用户"可能很大" */
export const WARN_CANVAS_PX = 24000;
/** 允许自动降采样到的最低倍率 */
export const MIN_SCALE = 1;

export interface ExportPlan {
  mode: 'single' | 'downscaled' | 'reject';
  /** 实际使用的 scale（reject 时为 0） */
  scale: number;
  /** 预计画布像素高度 */
  canvasPx: number;
  /** 给用户看的说明（reject / downscaled 时非空） */
  message: string;
}

/**
 * 规划导出倍率：
 * - 可选倍率集合 = 期望倍率向下取到 MIN_SCALE（步长 0.25）
 * - 取第一个 `cssHeight × scale ≤ MAX_CANVAS_PX` 的倍率
 * - 都超 ⇒ reject（由调用方提示改用 Word 或分段导出）
 */
export function planCanvasExport(cssHeight: number, desiredScale = 2): ExportPlan {
  const h = Number.isFinite(cssHeight) ? Math.max(0, cssHeight) : 0;
  if (h <= 0) {
    return { mode: 'reject', scale: 0, canvasPx: 0, message: '正文高度为 0（内容尚未渲染），请稍后再试。' };
  }
  const steps: number[] = [];
  for (let s = Math.max(MIN_SCALE, desiredScale); s >= MIN_SCALE - 1e-9; s -= 0.25) {
    steps.push(Math.round(s * 100) / 100);
  }
  for (const s of steps) {
    const px = Math.round(h * s);
    if (px <= MAX_CANVAS_PX) {
      if (s < desiredScale) {
        return {
          mode: 'downscaled',
          scale: s,
          canvasPx: px,
          message: `正文较长（约 ${Math.round(h)}px），已自动降到 ${s}× 以适配浏览器画布上限，清晰度略降。`,
        };
      }
      if (px >= WARN_CANVAS_PX) {
        return { mode: 'single', scale: s, canvasPx: px, message: `正文较长（约 ${Math.round(h)}px），导出可能需要十余秒。` };
      }
      return { mode: 'single', scale: s, canvasPx: px, message: '' };
    }
  }
  return {
    mode: 'reject',
    scale: 0,
    canvasPx: Math.round(h * MIN_SCALE),
    message: `正文过长（约 ${Math.round(h)}px），超出浏览器画布上限，无法一次性导出 PDF。请改用「Word 导出」，或减少补充说明/反馈后重试。`,
  };
}
