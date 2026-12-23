/**
 * B4056 — 水交则龙止的**分数标定**：3m 高差即饱和到 100 ⇒ 无法据此挑最优
 *
 * 实测（2026-11-08，真实地块）：3 处交汇结穴候选**全是 100 分**，导出写「前 3：100分 · 100分 · 100分」。
 * 原式 `min(100, 40 + heightDiff * 20)` 在 heightDiff ≥ 3m 就撞顶。
 *
 * 新式 `40 + 60 × min(1, heightDiff/10)` ⇒ 3m→58、6m→76、10m+→100（工程标定，非古籍；古籍不给分）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { detectWaterConfluenceXue } from '../../src/engine/fengshui/yin/dragon_vein';

const SRC = fs.readFileSync('src/engine/fengshui/yin/dragon_vein.ts', 'utf8');

function makeDem(bumpM: number) {
  const W = 40, H = 40, RES = 20;
  const lat0 = 34.38, lng0 = 109.25;
  const dLat = RES / 111320;
  const dLng = RES / (111320 * Math.cos((lat0 * Math.PI) / 180));
  const data: number[] = new Array(W * H).fill(100);
  // 隆起**偏离交汇点**（交汇点在网格中心 20,20；隆起在 24,24 ≈ 80m 外）——
  // 否则交汇点本身就在峰顶，`maxElev > confElev + 0.3` 永不成立（第一版就是这么假红的）
  for (let r = 0; r < H; r += 1) for (let c = 0; c < W; c += 1) {
    const d = Math.hypot(r - 24, c - 24);
    if (d <= 4) data[r * W + c] = 100 + bumpM * (1 - d / 4);
  }
  const bbox: [number, number, number, number] = [
    lng0 - (W / 2) * dLng, lat0 - (H / 2) * dLat,
    lng0 + (W / 2) * dLng, lat0 + (H / 2) * dLat,
  ];
  return { width: W, height: H, resolution: RES, bbox, data } as never;
}

describe('B4056 水交则龙止分数标定', () => {
  it('锁1（源码）：新式在位，旧式不许回来', () => {
    expect(SRC).toContain('Math.round(Math.min(100, 40 + 60 * Math.min(1, heightDiff / 10)))');
    expect(SRC).not.toContain('Math.min(100, 40 + heightDiff * 20)');
  });

  it('锁2（行为·分数有区分度）：不同高差给出不同分数，不是一片 100', () => {
    const mk = (bump: number) => {
      const lat0 = 34.38, lng0 = 109.25;
      const ew = { direction: '西', distance: 300, flowType: '横水', source: 'osm',
        path: [[lat0, lng0 - 0.002], [lat0, lng0], [lat0, lng0 + 0.002]] } as never;
      const ns = { direction: '南', distance: 300, flowType: '逆水', source: 'osm',
        path: [[lat0 - 0.002, lng0], [lat0, lng0], [lat0 + 0.002, lng0]] } as never;
      const out = detectWaterConfluenceXue(makeDem(bump), [ew, ns] as never);
      return out[0]?.score ?? null;
    };
    const s3 = mk(3);
    const s8 = mk(8);
    expect(s3).not.toBeNull();
    expect(s8).not.toBeNull();
    // 3m 不应直接 100（旧式会）；8m 应明显高于 3m
    expect(s3!).toBeLessThan(100);
    expect(s8!).toBeGreaterThan(s3!);
  });
});
