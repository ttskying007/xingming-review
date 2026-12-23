/**
 * B4417 —— **"只拿到 overview 粗层"不许当作成功**
 *
 * 背景（B4416 实测）：冷启动 `readRasters` 超时后服务端改读 COG 内建概览层，
 * 响应 `{ cache:'stale', degraded:true, resolution:**215** }`；而链上下一条 terrarium 是**几十米级**。
 * 继续用 215m = 拿更差的数据冒充成功，直接拉低寻龙/水系/龙脉精度。
 *
 * 处置：
 *   · 服务端：overview 兜底时打 **`overviewFallback: true`**（与"网格上限导致的分辨率缩放"区分开）；
 *   · 客户端：见到 `overviewFallback === true` ⇒ `return null`（换下一源）；`VITE_DEM_ALLOW_OVERVIEW=1` 可放行（诊断）。
 *
 * 判据：
 *  ① 服务端只在 overview 兜底处置位，且**不**在 stale/网格上限分支误标；
 *  ② 客户端用 `viteEnvValue`（不许直接读 `import.meta.env`，B3758）；
 *  ③ 反证：允许开关存在（`VITE_DEM_ALLOW_OVERVIEW`），否则诊断时无法复现"用粗层"的路径。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { vi } from 'vitest';
import { fetchFromCopernicusGl30 } from '../../src/engine/fengshui/dem_client.ts';

const SERVER = fs.readFileSync('server/routes/dem_proxy.ts', 'utf8');
const CLIENT = fs.readFileSync('src/engine/fengshui/dem_client.ts', 'utf8');

describe('B4417 概览层不算成功', () => {
  it('① 服务端：只在 overview 兜底处置位，stale 分支不误标', () => {
    expect(SERVER).toContain('if (await readOverview()) { degraded = true; overviewFallback = true; return; }');
    expect(SERVER).toContain('...(overviewFallback ? { overviewFallback: true } : {})');
    const staleIdx = SERVER.indexOf("cache: 'stale', degraded: true");
    expect(staleIdx).toBeGreaterThan(0);
    const staleBlock = SERVER.slice(Math.max(0, staleIdx - 600), staleIdx);
    expect(staleBlock).not.toContain('...(overviewFallback ? { overviewFallback: true } : {})');
  });

  it('② 客户端：见到 overviewFallback 就换源，且环境读取走 viteEnvValue', () => {
    expect(CLIENT).toContain("j.overviewFallback === true");
    /**
     * B5045 —— **按能力迁移**（原判据在 B5040 之后是反的）。
     *
     * 原判据要求"必须走 `viteEnvValue('VITE_DEM_ALLOW_OVERVIEW')`、不许出现 `import.meta`"，
     * 理由是 B3758（**服务端** bundle 里 `import.meta.env` 是 undefined）。
     * 但 B5038/B5040 实测证明：`viteEnvValue()` 是**动态下标**，Vite 不会把它内联进客户端产物
     * ⇒ 这个开关在浏览器里**恒 false**（"有开关"和"开关生效"被它分开了）。
     * 现状是"字面量成员访问 + try/catch"：客户端能被 Vite 内联，服务端被 try/catch 兜住。
     * ⇒ 判据改为「必须字面量访问 AND 有 try/catch」，并**反证不许退回动态 helper**。
     */
    expect(CLIENT).toContain('import.meta.env?.VITE_DEM_ALLOW_OVERVIEW');
    expect(CLIENT).toContain('catch { return false; }');
    const codeLines = CLIENT.split(String.fromCharCode(10)).filter((l) => !/^\s*(\*|\/\/|\/\*)/.test(l));
    expect(codeLines.some((l) => l.includes("viteEnvValue('VITE_DEM_ALLOW_OVERVIEW')")), '不许退回动态 helper（B5040）').toBe(false);
  });

  it('③ 反证：放行开关存在（诊断/对比时需要能拿到粗层）', () => {
    expect(CLIENT).toContain("=== '1'");
    expect(CLIENT).toContain('不当作成功，改用下一数据源');
  });
});

describe('B4417 行为级：overview 响应必须返回 null（换源）', () => {
  const coarse = {
    ok: true, width: 2, height: 2, bbox: [120, 30, 120.01, 30.01], resolution: 215,
    validRate: 1, elevations: [1, 2, 3, 4], cache: 'stale', degraded: true, overviewFallback: true,
  };

  /** 按请求里的 width/height 回等长 elevations（否则客户端会因长度不符判失败，测不到被测逻辑） */
  const stubWith = (payload: Record<string, unknown>) => {
    vi.stubGlobal('fetch', (async (input: unknown) => {
      const url = String(input);
      const w = Number(new URL(url).searchParams.get('width') ?? 0) || 2;
      const h = Number(new URL(url).searchParams.get('height') ?? 0) || 2;
      const body = { ...payload, width: w, height: h, elevations: new Array(w * h).fill(123) };
      return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
    }) as never);
  };

  it('④ overviewFallback:true ⇒ null（不当作成功）', async () => {
    stubWith(coarse);
    const grid = await fetchFromCopernicusGl30([120, 30, 120.01, 30.01], 30, 256);
    expect(grid).toBeNull();
    vi.unstubAllGlobals();
  });

  it('⑤ 反证：没有 overviewFallback（只是网格上限缩放）⇒ 正常返回（别把诚实换算也拦掉）', async () => {
    stubWith({ ...coarse, overviewFallback: undefined, cache: undefined });
    const grid = await fetchFromCopernicusGl30([120, 30, 120.01, 30.01], 30, 256);
    expect(grid).not.toBeNull();
    vi.unstubAllGlobals();
  });
});
