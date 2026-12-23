/**
 * B3698 锁：方形形态学**可分离**（先横后纵 ≡ k×k 窗口），且与旧的暴力实现在随机掩膜上**逐像元一致**
 *
 * 由来（实机 timings 打点）：`/api/imagery/analyze` 冷启动 8s 里 **7.1s 全在 extractRoadSegments → openMask**。
 * z18 下 `maxRoadHalfWidthM=12 / pixelSizeM≈0.57` → **k≈21**，方形窗口 43×43=1,849 次/像素 × 768×768 ≈ **10.9 亿次**。
 * 分离后是 O(w·h·k)（行一趟 + 列一趟滑动窗口），结果必须与暴力版**完全相同**——
 * 因为这是"算法等价改写"，不是"功能近似"。
 */
import { describe, it, expect } from 'vitest';
import { erodeMask, dilateMask, openMask } from '../../server/imagery_analysis.ts';

/** 旧实现（暴力 k×k 窗口，边界外按 0）——用来做等价性反证 */
function bruteErode(mask: Uint8Array, w: number, h: number, k: number): Uint8Array {
  if (k <= 0) return Uint8Array.from(mask);
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let all = 1;
      for (let dy = -k; dy <= k && all; dy++) {
        const yy = y + dy;
        if (yy < 0 || yy >= h) { all = 0; break; }
        for (let dx = -k; dx <= k; dx++) {
          const xx = x + dx;
          if (xx < 0 || xx >= w || !mask[yy * w + xx]) { all = 0; break; }
        }
      }
      out[y * w + x] = all;
    }
  }
  return out;
}

function bruteDilate(mask: Uint8Array, w: number, h: number, k: number): Uint8Array {
  if (k <= 0) return Uint8Array.from(mask);
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let any = 0;
      for (let dy = -k; dy <= k && !any; dy++) {
        const yy = y + dy;
        if (yy < 0 || yy >= h) continue;
        for (let dx = -k; dx <= k; dx++) {
          const xx = x + dx;
          if (xx >= 0 && xx < w && mask[yy * w + xx]) { any = 1; break; }
        }
      }
      out[y * w + x] = any;
    }
  }
  return out;
}

/** 确定性伪随机（不用 Math.random，保证可复现） */
function makeMask(w: number, h: number, seed: number, density: number): Uint8Array {
  const out = new Uint8Array(w * h);
  let s = seed >>> 0;
  for (let i = 0; i < out.length; i++) {
    s = (s * 1664525 + 1013904223) >>> 0;
    out[i] = (s / 2 ** 32) < density ? 1 : 0;
  }
  return out;
}

function same(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

describe('B3698 可分离形态学', () => {
  it('锁1：腐蚀 —— 随机掩膜 × 多种 k，与暴力实现**逐像元一致**', () => {
    for (const k of [1, 2, 5, 21]) {
      for (const density of [0.2, 0.6, 0.95]) {
        const w = 37, h = 29;
        const m = makeMask(w, h, 12345 + k * 7, density);
        expect(same(erodeMask(m, w, h, k), bruteErode(m, w, h, k))).toBe(true);
      }
    }
  });

  it('锁2：膨胀 —— 同上（含边界外按 0 的语义）', () => {
    for (const k of [1, 3, 12]) {
      for (const density of [0.05, 0.4]) {
        const w = 31, h = 33;
        const m = makeMask(w, h, 999 + k, density);
        expect(same(dilateMask(m, w, h, k), bruteDilate(m, w, h, k))).toBe(true);
      }
    }
  });

  it('锁3：openMask = dilate(erode(·))，与"暴力腐蚀+暴力膨胀"一致', () => {
    const w = 25, h = 25, k = 3;
    const m = makeMask(w, h, 424242, 0.5);
    const fast = openMask(m, w, h, k);
    const brute = bruteDilate(bruteErode(m, w, h, k), w, h, k);
    expect(same(fast, brute)).toBe(true);
  });

  it('锁4：k=0 原样返回；全 1 掩膜在大 k 下仍全 1（内部区域）', () => {
    const m = new Uint8Array(16).fill(1);
    expect(same(erodeMask(m, 4, 4, 0), m)).toBe(true);
    const big = new Uint8Array(64 * 64).fill(1);
    const e = erodeMask(big, 64, 64, 5);
    expect(e[32 * 64 + 32]).toBe(1);       // 中心保持
    expect(e[0]).toBe(0);                  // 边界按 0 → 腐蚀掉
  });

  it('锁5：**性能**——768×768 / k=21 必须在宽松上限内完成（旧实现实测 ~7s）', () => {
    const w = 768, h = 768;
    const m = new Uint8Array(w * h);
    // 画几条"道路"状细长条 + 噪点
    for (let y = 100; y < 140; y++) for (let x = 50; x < 700; x++) m[y * w + x] = 1;
    for (let i = 0; i < 5000; i++) m[(i * 977) % (w * h)] = 1;
    const t0 = Date.now();
    openMask(m, w, h, 21);
    const ms = Date.now() - t0;
    // 相对口径：旧实现 7,000ms 量级；新实现必须快两个数量级左右（给足余量，取 1200ms 硬上限）
    expect(ms).toBeLessThan(1200);
  });
});
