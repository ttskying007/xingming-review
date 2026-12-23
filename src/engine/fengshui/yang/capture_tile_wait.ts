/**
 * 截图瓦片等待判定（纯函数，独立模块避免测试导入拉起整个 Cesium 库）：
 * globe.tilesLoaded 为 true（影像+地形全就绪）或超时即结束等待。
 * tilesLoaded 为 undefined（Globe 尚未就绪）视为未就绪，继续等至超时。
 */
export function tileWaitDone(tilesLoaded: boolean | undefined, elapsedMs: number, timeoutMs: number): boolean {
  if (tilesLoaded === true) return true;
  return elapsedMs >= timeoutMs;
}
