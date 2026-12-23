/**
 * B3755 — `fetch('/api/...')` 在 **Node 里直接抛 `Failed to parse URL`**（第三次踩同一个坑）
 *
 * 已确诊三处（全是"毫秒级失败+静默 null"，最难查的一类）：
 *  ① B3750 `dem_client.postOverpassAttempt` → 真实水系/道路从未进来；
 *  ② **B3755** `yin/satellite_index.fetchBand` → NDWI/NDVI 恒 null（1ms 返回），"卫星水体交叉校验"一直空转；
 *  ③ **B3755** `audit/fallback_log.flushFallbacks` → 兜底审计只收到浏览器侧记录，服务端降级一条都传不上去。
 *
 * 规则：`src/engine/**` 里服务端也会跑的代码，打自己的 HTTP API 一律用 `selfUrl()/selfBase()`；
 * 纯浏览器层（components/hooks/services）保持相对路径。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

/** 服务端会执行的引擎文件（必须 selfUrl） */
const SERVER_EXECUTED = [
  'src/engine/fengshui/dem_client.ts',
  'src/engine/fengshui/yin/satellite_index.ts',
  'src/engine/audit/fallback_log.ts',
];

describe('B3755 服务端自调用必须绝对 URL', () => {
  it('锁1（行为）：selfUrl 在 Node 下产出绝对回环 URL，浏览器下原样返回', async () => {
    const prev = process.env.PORT;
    process.env.PORT = '3917';
    delete process.env.XMSY_SELF_BASE;
    try {
      const { selfUrl, selfBase } = await import('../../src/utils/self_url.ts');
      expect(selfBase()).toBe('http://127.0.0.1:3917');
      expect(selfUrl('/api/dem/ndwi?bbox=1,2,3,4')).toBe('http://127.0.0.1:3917/api/dem/ndwi?bbox=1,2,3,4');
      expect(selfUrl('api/x')).toBe('http://127.0.0.1:3917/api/x');
      process.env.XMSY_SELF_BASE = 'http://10.0.0.5:8080/';
      expect(selfUrl('/api/y')).toBe('http://10.0.0.5:8080/api/y');
    } finally {
      if (prev === undefined) delete process.env.PORT; else process.env.PORT = prev;
      delete process.env.XMSY_SELF_BASE;
    }
  });

  it('锁2（源码）：三个服务端执行文件里不得再出现裸相对 fetch 站内 API', () => {
    for (const rel of SERVER_EXECUTED) {
      const s = fs.readFileSync(path.join(ROOT, rel), 'utf8');
      // 只检查真的 fetch 调用（注释里写"以前是 fetch('/api/…')"允许存在）
      const offenders = s
        .split('\n')
        .filter((l) => /fetch\(\s*['"`]\/api\//.test(l) && !l.trim().startsWith('//') && !l.includes('* '));
      expect({ file: rel, offenders }).toEqual({ file: rel, offenders: [] });
    }
  });

  it('锁3（源码）：satellite_index 走 selfUrl 且失败要打点（"没数据"与"拿不到"必须分得清）', () => {
    const s = fs.readFileSync(path.join(ROOT, 'src/engine/fengshui/yin/satellite_index.ts'), 'utf8');
    expect(s).toContain("selfUrl(`/api/dem/ndwi?bbox=");
    expect(s).toContain("recordAndFlush('yin-satidx'");
  });

  it('锁4（源码）：fallback_log 走 selfUrl（否则服务端降级全部传不上去）', () => {
    const s = fs.readFileSync(path.join(ROOT, 'src/engine/audit/fallback_log.ts'), 'utf8');
    expect(s).toContain("selfUrl('/api/audit/fallbacks')");
  });

  it('锁5b（源码）：DEM 代理/逐点高程的站内路径也必须绝对化（否则服务端永远合成 DEM）', () => {
    const s = fs.readFileSync(path.join(ROOT, 'src/engine/fengshui/dem_client.ts'), 'utf8');
    // 代理包装器内：站内路径 → selfUrl
    expect(s).toContain('const url2 = isProxyPath ? selfUrl(url) : url;');
    expect(s).toContain('await fetch(url2, init);');
    // 逐点高程代理路径：模块级绝对化（/api/dem/elevation）
    expect(s).toContain("const OPEN_METEO_URL = OPEN_METEO_URL_RAW.startsWith('/') ? selfUrl(OPEN_METEO_URL_RAW) : OPEN_METEO_URL_RAW;");
  });

  it('锁5：dem_client 与 self_url 单一真源（不许各自维护一份回环基址）', () => {
    const dem = fs.readFileSync(path.join(ROOT, 'src/engine/fengshui/dem_client.ts'), 'utf8');
    expect(dem).toContain('const SELF_BASE = selfBase();');
    expect(dem).not.toContain("process.env.XMSY_SELF_BASE ||");
  });
});

/**
 * B3756 — 兜底审计「接收侧」必须用自己的缓冲
 *
 * 实测（temp dist server + 真实分析）：`GET /api/admin/audit/fallbacks` 恒 `{"fallbacks":[]}`，
 * 而内部 `id` 一直递增到 7 —— 说明记录**写进去了又被清掉**。
 * 根因：服务端进程里引擎也调 `recordAndFlush()`，于是"待上报缓冲"和"接收缓冲"是同一个数组：
 * 引擎 flush → POST 路由 `recordFallback()` 写入 → `flushFallbacks()` 成功后 `clearFallbacks()` 全清。
 */
describe('B3756 兜底审计接收侧缓冲隔离', () => {
  it('锁6（行为）：flush 只清已发送的那批，接收侧记录必须留得住', async () => {
    const mod = await import('../../src/engine/audit/fallback_log.ts');
    mod.clearFallbacks();
    mod.clearServerFallbacks();

    // 用 stub 替换 fetch：模拟"服务端路由收到 items 后写入接收侧缓冲"（与生产 server.ts 同一函数）。
    const origFetch = globalThis.fetch;
    globalThis.fetch = (async (_url: unknown, init?: { body?: string }) => {
      const items = (JSON.parse(String(init?.body ?? '{}')).items ?? []) as Array<Record<string, string>>;
      for (const it of items) mod.recordServerFallback(it.module, it.reason, it.fallback, it.detail);
      return { ok: true } as unknown as Response;
    }) as typeof fetch;
    try {
      mod.recordFallback('yin-satidx', '卫星 NDWI 栅格不可用', '跳过卫星交叉校验', '上游不可达');
      // 发送期间又新增一条（旧实现 clearFallbacks 会把它一起抹掉）
      expect(mod.fallbackCount()).toBe(1);
      const ok = await mod.flushFallbacks();
      expect(ok).toBe(true);
      expect(mod.fallbackCount()).toBe(0); // 客户端待上报缓冲已清
      const server = mod.listServerFallbacks(); // **接收侧必须留得住**（修复前是 0）
      expect(server.length).toBe(1);
      expect(server[0].module).toBe('yin-satidx');
      expect(server[0].reason).toContain('NDWI');
    } finally {
      globalThis.fetch = origFetch;
      mod.clearFallbacks();
      mod.clearServerFallbacks();
    }
  });

  it('锁7（源码）：路由写接收侧、后台读接收侧', () => {
    const serverTs = fs.readFileSync(path.join(ROOT, 'server.ts'), 'utf8');
    expect(serverTs).toContain('recordServerFallback(');
    const admin = fs.readFileSync(path.join(ROOT, 'server', 'routes', 'admin.ts'), 'utf8');
    expect(admin).toContain('listServerFallbacks()');
    expect(admin).toContain('clearServerFallbacks()');
  });
});
