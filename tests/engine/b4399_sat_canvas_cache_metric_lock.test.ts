/**
 * B4399 —— 「画布 IDB 缓存从不命中」是**看错指标**：那行 `mem/idb/net` 是**瓦片级**计数
 *
 * 现场：`probe_b3637` 的日志 `卫星贴图 36 块 … 缓存 mem0/idb0/net66` 看起来像"跨会话画布缓存失效"。
 * 实测直接读 IDB（无头浏览器内）：
 * ```
 * key  : 12|1536x1536|109.060178,34.201520,109.496822,34.561880|0,0
 * rec  : { blob: 726760 B, type: 'image/jpeg', ageMin: 1 }
 * store: getFromIdb(key) → 726760 B ｜ stats.idb = 1
 * ```
 * ⇒ **缓存是好的**：命中时会走"命中合成缓存（IDB 跨会话）"分支，压根不会打印那行 compose 日志。
 *
 * 本批只改**指标语义**（不改缓存行为）：
 *  - compose 分支 `canvasCache: 'miss'`（原来是 `false`，与"命中内存"的 `true` 混在同一字段里）；
 *  - 日志把"瓦片级命中"写清楚，并显式标注"画布缓存 miss"及其原因。
 *
 * 判据：
 *  ① 源码：compose 分支写 `canvasCache: 'miss'`，日志含「瓦片级命中」与「画布缓存 miss」；
 *  ② 类型：`lastSatTileStats.canvasCache` 允许 `'miss'`（否则调用方读不出来）；
 *  ③ **反证**：命中分支仍然写 `'idb'` / `true`（不许把两类命中混成一个值）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const ENGINE = fs.readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf8');

describe('B4399 卫星贴图缓存指标语义', () => {
  it('① compose 分支标注 canvasCache:miss + 日志区分瓦片级/画布级', () => {
    expect(ENGINE).toContain("canvasCache: 'miss'");
    expect(ENGINE).toContain('瓦片级命中');
    expect(ENGINE).toContain('画布缓存 miss');
    // **compose 的 perfTrace 行**也要写清楚（有两个日志点：一个 logger.xxx 一个 perfTrace）
    expect(ENGINE).toContain('瓦片级 mem${st.memory}/idb${st.idb}/net${st.network}｜画布缓存 miss');
  });

  it('② 类型允许 miss（否则调用方无法区分"未命中"与"命中内存"）', () => {
    expect(ENGINE).toMatch(/canvasCache\?:\s*boolean\s*\|\s*'idb'\s*\|\s*'miss'/);
    expect(ENGINE).toContain("canvasCache: boolean | 'idb' | 'miss'");
  });

  it('③ 反证：命中分支仍写 idb/true（不许把两类命中混成一个值）', () => {
    expect(ENGINE).toContain("canvasCache: canvasFromIdb ? 'idb' : true");
  });
});
