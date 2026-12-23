/**
 * B3742 — **合成画布跨挂载缓存**（用户反馈「3D 卫星视图很慢、缓存效果差」）
 *
 * 已有缓存只到「瓦片」层（内存 LRU + IDB 14 天）。重新打开 3D 时引擎仍要
 * 把 12–36 块瓦片重新解码 + 逐条 drawImage 合成 1024²/2048² 画布（实测 0.3–1.5s）。
 * 同一地点同一 zoom 的画布逐字节相同 → 缓存合成结果是纯赚。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const ENGINE = () => fs.readFileSync(path.join(process.cwd(), 'src', 'engine', 'fengshui', 'yin', 'yin_terrain_3d_engine.ts'), 'utf8');

describe('B3742 合成画布缓存', () => {
  it('锁1：命中路径必须**在建画布之前**返回（否则等于没省）', () => {
    const s = ENGINE();
    const hitIdx = s.indexOf('getCachedSatCanvas(planKey)');
    const createIdx = s.indexOf("document.createElement('canvas')", s.indexOf('private async buildSatelliteTexture'));
    expect(hitIdx).toBeGreaterThan(0);
    expect(createIdx).toBeGreaterThan(hitIdx);
  });

  it('锁2：只有全部瓦片到齐才缓存（缺口画布缓存会长期错）', () => {
    const s = ENGINE();
    expect(s).toContain('if (failed === 0) {');
    expect(s).toContain('putCachedSatCanvas(planKey, canvas)');
    // 反证：写缓存必须被 failed===0 包住（"失败也缓存"会把缺口长期固化）
    const idx = s.indexOf('putCachedSatCanvas(planKey, canvas)');
    const guard = s.lastIndexOf('if (failed === 0) {', idx);
    expect(guard).toBeGreaterThan(0);
    expect(idx - guard).toBeLessThan(120);
  });

  it('锁3：上限有界 + 最旧淘汰（容量必须由"一张占多少 × 允许几张"算出来）', () => {
    const s = ENGINE();
    expect(s).toContain('SAT_CANVAS_CACHE_MAX = 2');
    expect(s).toContain('while (satCanvasCache.size > SAT_CANVAS_CACHE_MAX)');
    // 注释里要写明体积依据（2048²×4B≈16MB/张）
    expect(s).toContain('16MB');
  });

  /**
   * B4399 按能力迁移：未命中从 `false` 改成显式 `'miss'`。
   * 原因：`false` 与"命中内存"的 `true` 混在同一字段，读日志的人会把 compose 分支的
   * `mem0/idb0/net66` 当成"画布跨会话缓存坏了"（实测 IDB 取回 726 KB JPEG、`stats.idb=1`）。
   * 能力不变：**命中 / 未命中都必须可区分且可观测**。
   */
  it('锁4：命中/未命中都要可观测（stats.canvasCache：true | idb | miss）', () => {
    const s = ENGINE();
    expect(s).toContain("canvasCache: canvasFromIdb ? 'idb' : true");
    expect(s).toContain("canvasCache: 'miss'");
    expect(s).not.toContain('canvasCache: false');
  });

  it('锁5：缓存键必须与贴图计划签名同源（bbox+zoom+画布+偏移），不得用坐标近似', () => {
    const s = ENGINE();
    expect(s).toContain('getCachedSatCanvas(planKey)');
    expect(s).toContain('putCachedSatCanvas(planKey, canvas)');
  });
});
