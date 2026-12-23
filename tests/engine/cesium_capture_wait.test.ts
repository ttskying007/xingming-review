import { describe, expect, it } from 'vitest';

/**
 * captureView 瓦片等待判定纯函数单测（browser 渲染链路无法在 node 实测，
 * 仅覆盖判定逻辑；等待循环/requestRender 路径标注未实测）。
 */
describe('tileWaitDone（截图瓦片等待判定）', () => {
  it('tilesLoaded=true 立即结束等待', async () => {
    const { tileWaitDone } = await import('../../src/engine/fengshui/yang/capture_tile_wait.ts');
    expect(tileWaitDone(true, 0, 10000)).toBe(true);
  });

  it('tilesLoaded 未就绪且未超时 → 继续等待', async () => {
    const { tileWaitDone } = await import('../../src/engine/fengshui/yang/capture_tile_wait.ts');
    expect(tileWaitDone(false, 3000, 10000)).toBe(false);
    expect(tileWaitDone(undefined, 5000, 10000)).toBe(false);
  });

  it('超时兜底结束（防挂死）', async () => {
    const { tileWaitDone } = await import('../../src/engine/fengshui/yang/capture_tile_wait.ts');
    expect(tileWaitDone(false, 10000, 10000)).toBe(true);
    expect(tileWaitDone(undefined, 12000, 10000)).toBe(true);
  });
});
