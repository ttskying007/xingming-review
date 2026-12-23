/**
 * B4044 — **服务端也要能用 terrarium**（Node 用 pngjs 解码）
 *
 * 由来（B4043 的根因）：服务端跑引擎时，`terrarium` 因 `createImageBitmap/OffscreenCanvas` 不存在
 * 被"按能力排除"⇒ 只剩 copernicus（COG 单块 2.4MB/4.5s，要 4–6 块 ⇒ 27s > 8s 预算）与逐点 API
 * ⇒ **必定降级合成地形**，于是所有分析都跑在同一份 100×100 高斯山包上（B4043 的现场）。
 *
 * 实测（2026-11-08）：terrarium 瓦片 **2.0–3.2s / 21–27KB**，一块 z13 覆盖 1km 窗口 —— 差一个数量级。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('src/engine/fengshui/dem_client.ts', 'utf8');

describe('B4044 服务端 terrarium 解码', () => {
  it('锁1：Node 分支存在（pngjs 解码，动态 import）', () => {
    expect(SRC).toContain("const canDecodeTiles = (typeof createImageBitmap === 'function' && typeof OffscreenCanvas === 'function')");
    expect(SRC).toContain("|| typeof window === 'undefined'");
    expect(SRC).toContain("await import('pngjs')");
    expect(SRC).toContain('PNG.sync.read');
  });

  it('锁2：浏览器分支保持原样（ImageBitmap/OffscreenCanvas）', () => {
    expect(SRC).toContain("if (typeof createImageBitmap === 'function' && typeof OffscreenCanvas === 'function') {");
    expect(SRC).toContain('ctx.getImageData(0, 0, bitmap.width, bitmap.height)');
  });

  it('锁3：terrarium 解码公式一致（R*256 + G + B/256 - 32768），两条分支都不许走样', () => {
    const matches = SRC.match(/\(.*data\[i \* 4\] \* 256 \+ .*\[i \* 4 \+ 1\] \+ .*\[i \* 4 \+ 2\] \/ 256\) - 32768/g) ?? [];
    // 浏览器用 img.data，Node 用 png.data ⇒ 两处公式
    expect(matches.length).toBeGreaterThanOrEqual(2);
  });

  it('锁5（B4044c/d）：zoom=13（z15 单块 10s 必超预算）+ pngjs 用 Node Buffer', () => {
    expect(SRC).toContain('const TERRARIUM_MAX_ZOOM = 13;');
    expect(SRC).toContain("const { Buffer: NodeBuffer } = await import('node:buffer');");
    expect(SRC).toContain('PNG.sync.read(NodeBuffer.from(raw))');
    // 反证：不许回退到 Uint8Array 直传（实测报 readUInt32BE is not a function）
    expect(SRC).not.toContain('PNG.sync.read(buf as never)');
  });

  it('锁4（反证·两处守卫都不许回来）', () => {
    // ① 源链能力判定：必须含 Node 分支
    expect(SRC).not.toContain("const canDecodeTiles = typeof createImageBitmap === 'function' && typeof OffscreenCanvas === 'function';");
    // ② fetchFromTileSource 进门守卫（实测 6ms null 的真凶）
    expect(SRC).not.toContain("if (typeof createImageBitmap === 'undefined' || typeof OffscreenCanvas === 'undefined') return null;");
  });
});
