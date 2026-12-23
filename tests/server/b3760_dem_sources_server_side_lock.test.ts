/**
 * B3760 — 服务端跑引擎时，**DEM 主源全被"只有浏览器才有"的守卫挡掉**了
 *
 * 实测（B3759 的源结果行，加打点后第一次看清）：
 *   `copernicus-gl30=null@37ms | terrarium=null@36ms | open-meteo=timeout@8019ms | …`
 * 两个主源 36ms 就返回 null —— 不是网络慢，是**代码根本没发请求**：
 *  ① `fetchFromCopernicusGl30` 第一行 `if (typeof window === 'undefined') return null;`（历史遗留）
 *  ② terrarium 前缀是站内相对路径 `/api/tiles/terrarium/…`，Node 侧 `fetch` 直接抛错
 * 结果：服务端阴宅分析**永远**降级成合成地形（8s 后），而 `/api/dem/copernicus` 本身是好的。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const DEM = path.join(process.cwd(), 'src', 'engine', 'fengshui', 'dem_client.ts');

describe('B3760 DEM 主源必须能在服务端工作', () => {
  it('锁1（源码）：Copernicus 不再以 window 有无作为可执行条件', () => {
    const s = fs.readFileSync(DEM, 'utf8');
    expect(s).not.toContain("if (typeof window === 'undefined') return null; // 仅浏览器端（经本服务代理）");
    expect(s).toContain('fetchDemProxyWithRetry(selfUrl(`/api/dem/copernicus?');
  });

  it('锁2（源码）：terrarium 代理前缀服务端绝对化', () => {
    const s = fs.readFileSync(DEM, 'utf8');
    expect(s).toContain('const prefix = prefixRaw.startsWith(\'/\') ? selfUrl(prefixRaw) : prefixRaw;');
  });

  it('锁3（行为）：服务端（无 window）调用 Copernicus 必须真的发出请求而不是立即 null', async () => {
    const mod = await import('../../src/engine/fengshui/dem_client.ts');
    let calls = 0;
    const origFetch = globalThis.fetch;
    globalThis.fetch = (async () => {
      calls += 1;
      return { ok: false, status: 400, json: async () => ({ ok: false }), arrayBuffer: async () => new ArrayBuffer(0) } as unknown as Response;
    }) as typeof fetch;
    try {
      const r = await mod.fetchFromCopernicusGl30([109.2691, 34.3723, 109.2879, 34.3911], 30, 32);
      expect(r).toBeNull();          // 代理拒绝 → null（设计内降级）
      expect(calls).toBeGreaterThan(0); // 但**必须尝试过**（修复前是 0：守卫直接返回）
    } finally {
      globalThis.fetch = origFetch;
    }
  }, 60000);
});

describe('B3760 续：terrarium 按能力排除', () => {
  it('锁4（源码·B4044 能力迁移）：**浏览器 AND Node 都能解 PNG** 才进源链（不留误导性失败行）', () => {
    const s = fs.readFileSync(DEM, 'utf8');
    /**
     * B3760 原意：「没有解码能力就不进源链」。B4044 补了 Node（pngjs）分支后，
     * 能力判定必须变成 `浏览器能力 || 服务端`，否则服务端会被永久挡在 terrarium 门外
     * （这正是"所有分析都在合成地形上"的根因之一）。
     */
    expect(s).toContain("const canDecodeTiles = (typeof createImageBitmap === 'function' && typeof OffscreenCanvas === 'function')");
    expect(s).toContain("|| typeof window === 'undefined'");
    expect(s).toContain("await import('pngjs')");
    expect(s).toContain('...tileSources,');
    // 反证：源链（sources = [...]）里不许再出现写死的 terrarium（能力门内那一处允许）
    const chain = s.slice(s.indexOf('let sources: SourceEntry[];'), s.indexOf('// 4. 并行尝试各数据源'));
    expect(chain).not.toMatch(/name: 'terrarium'/);
  });
});
