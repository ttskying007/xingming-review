import { describe, it, expect } from 'vitest';
import { diagnoseImage, normalizeImage } from '../../src/engine/fengshui/yang/floorplan_image_probe';

/** 构造纯色 RGB 图 */
function solid(w: number, h: number, [r, g, b]: [number, number, number]): Uint8Array {
  const rgb = new Uint8Array(w * h * 3);
  for (let i = 0; i < w * h * 3; i += 3) {
    rgb[i] = r; rgb[i + 1] = g; rgb[i + 2] = b;
  }
  return rgb;
}

/** 白底图 + 中央灰色矩形内容 */
function whiteWithGrayBlock(w: number, h: number, bx: number, by: number, bw: number, bh: number): Uint8Array {
  const rgb = solid(w, h, [255, 255, 255]);
  for (let y = by; y < by + bh; y++) {
    for (let x = bx; x < bx + bw; x++) {
      const p = (y * w + x) * 3;
      rgb[p] = 100; rgb[p + 1] = 100; rgb[p + 2] = 100;
    }
  }
  return rgb;
}

describe('diagnoseImage', () => {
  it('深色图判定为 dark', () => {
    const rgb = solid(64, 64, [20, 20, 20]); // 全深灰
    const d = diagnoseImage(rgb, 64, 64);
    expect(d.verdict).toBe('dark');
    expect(d.reason).toContain('深色');
  });

  it('彩色效果图判定为 render', () => {
    const rgb = solid(64, 64, [200, 60, 60]); // 高饱和红
    const d = diagnoseImage(rgb, 64, 64);
    expect(d.verdict).toBe('render');
  });

  it('白底灰线图判定为 cad/floorplan', () => {
    const rgb = whiteWithGrayBlock(64, 64, 8, 8, 48, 48);
    const d = diagnoseImage(rgb, 64, 64);
    expect(['cad', 'floorplan']).toContain(d.verdict);
  });
});

describe('normalizeImage', () => {
  it('深色图反色为白底', () => {
    const rgb = solid(32, 32, [10, 10, 10]);
    const n = normalizeImage(rgb, 32, 32);
    expect(n.inverted).toBe(true);
    expect(n.rgb[0]).toBe(245); // 255 - 10
    expect(n.w).toBe(32);
  });

  it('白边裁剪并返回偏移', () => {
    // 40x40 白底，内容居中 30x30（从 (5,5) 开始，占比 56%）
    const rgb = whiteWithGrayBlock(40, 40, 5, 5, 30, 30);
    const n = normalizeImage(rgb, 40, 40);
    expect(n.cropped).toBe(true);
    expect(n.offsetX).toBeGreaterThanOrEqual(3);
    expect(n.offsetY).toBeGreaterThanOrEqual(3);
    // 裁剪后内容仍在中心
    expect(n.w).toBeLessThan(40);
    expect(n.h).toBeLessThan(40);
  });

  it('内容占满时不裁剪', () => {
    const rgb = solid(32, 32, [200, 200, 200]); // 无白边
    const n = normalizeImage(rgb, 32, 32);
    expect(n.cropped).toBe(false);
    expect(n.w).toBe(32);
    expect(n.h).toBe(32);
  });
});
