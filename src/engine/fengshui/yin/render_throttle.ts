/**
 * B3644 — 降载渲染的**纯逻辑**（便于在 node 下测，不依赖 WebGL）
 *
 * 背景（B3641 CPU profile）：阴宅 3D 在分析/取图期间持续 60fps 渲染，与瓦片取图抢主线程——
 * 同一批 36 块瓦片"页面内直取 457ms"，同期却要 5–12s。取图期间屏幕上本来只有半张贴图，
 * 60fps 没有收益，所以把出帧压到 ~10fps，取完立刻恢复。
 *
 * 这里只放纯函数：给"现在 / 上次出帧 / 最小间隔"，返回"要不要等多久再出帧"。
 * **不许返回 -1 之类的哨兵**——0 表示可以立刻出帧，正数表示延后多少毫秒再 request。
 */
export function frameDelayMs(now: number, lastRenderAt: number, capMs: number): number {
  if (!(capMs > 0)) return 0;
  if (!(lastRenderAt > 0)) return 0;
  const since = now - lastRenderAt;
  if (!Number.isFinite(since) || since < 0) return 0; // 时钟回拨/首帧 → 立刻出帧
  return since < capMs ? capMs - since : 0;
}
