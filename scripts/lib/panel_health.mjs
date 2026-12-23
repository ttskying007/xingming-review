/**
 * B3879 — **面板"渲染健康度"判据**（纯函数，供探针与锁共用）
 *
 * 由来（P0，2026-10-28 B3878）：阳宅面板因 chunk 环抛出
 * `Cannot access 'qt' before initialization`，主区只剩
 * `⚠️ fengshuiYang加载失败 … 重试加载 刷新页面`（≈40 字符）。
 * 而当时的冒烟判据只有 `mainText.length > 20` ⇒ **白屏被判成"渲染成功"**，
 * `verify:prod` 6/6 一路绿灯，问题靠人肉实机探针才发现。
 *
 * 判据现在有两道：
 *   ①长度下限（默认 **30** 字符）——只挡"近乎空白"；实测「姓名学」面板正常态约 58 字符，
 *     把下限设 60 会误伤（B3879 首跑真被误伤过一次）；
 *   ②**失败文案标记**（加载失败/重试加载/刷新页面/…）—— 出现即不健康，无论多长。
 */
export const PANEL_FAIL_MARKERS = [
  '加载失败',
  '重试加载',
  '刷新页面',
  'Cannot access',
  'before initialization',
  'Something went wrong',
  'Unexpected Application Error',
  'chunk',
];

/**
 * @param {string} text 主内容区文本（已压缩空白）
 * @param {{minChars?: number}} [opts]
 */
export function isPanelHealthy(text, opts = {}) {
  const minChars = opts.minChars ?? 30;
  const t = String(text ?? '').replace(/\s+/g, ' ').trim();
  const hit = PANEL_FAIL_MARKERS.find((m) => t.includes(m));
  if (hit) return { ok: false, reason: `出现失败文案「${hit}」`, chars: t.length };
  if (t.length < minChars) return { ok: false, reason: `内容过短（${t.length} < ${minChars}）`, chars: t.length };
  return { ok: true, chars: t.length };
}
