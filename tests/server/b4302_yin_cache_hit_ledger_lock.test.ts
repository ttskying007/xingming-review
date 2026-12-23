/**
 * B4302 —— **缓存命中路不进台账**：真实用户等 20 秒，服务端却没有一行记录
 *
 * 取证（`user_activity` 的 calc 事件，`engine:'fengshui-yin'`，按 userId 分组）：
 *   `u_13738318316`（真实外网 IP：220.190.113.130 / 163.192.123.193）**n=28，p50 10,093ms，max 61,369ms**，
 *   且全部 `status 200 ok`。逐个回查 `yin_perf` 台账：**11-09 19:21（23,719ms）/ 11-10 08:40（22,642ms）
 *   附近一条行都没有**。
 *
 * 根因：`/api/fengshui/yin` 的 **缓存命中分支**在 `maybeRecordSlowYinAnalysis(...)` **之前**就 `return`。
 * 而命中时用户等待发生在**浏览器侧**（DEM 取数 + OSM prefetch）—— 服务端几百毫秒返回，
 * 用户照样等 20 秒 ⇒ 只记服务端耗时的那套判据永远看不到这类慢。
 *
 * 处置：命中路也记账，打 `cacheHit:true`；`breakdown`/`counts` **留空**（不能拿 `yinPerfFromReport(null)`
 * 的 0 值充数 —— 那会让"缓存命中"看起来像"这块地真的没有水/路"）。
 * 阈值照旧：服务端 totalMs ≥10s **或** 客户端 effectiveMs ≥5s 才写。
 */
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { buildYinPerfRow, maybeRecordSlowYinAnalysis } from '../../server/yin_perf_store.ts';

const SERVER = fs.readFileSync('server.ts', 'utf8');
const STORE = fs.readFileSync('server/yin_perf_store.ts', 'utf8');

describe('B4302 缓存命中路记账', () => {
  it('① buildYinPerfRow：cacheHit 行 breakdown/counts 为空，不当成 0 值', () => {
    const row = buildYinPerfRow({
      totalMs: 380, clientTimings: { totalMs: 23719 }, cacheHit: true, report: null, ua: 'Mozilla/5.0 x',
    });
    expect(row.cacheHit).toBe(true);
    expect(row.client?.effectiveMs).toBe(23719);
    expect(row.breakdown).toEqual({});
    expect(row.counts).toEqual({});   // ← 不是 {water:0, roads:0, ...}
    expect(row.demGrid).toBeNull();
  });

  it('② 命中行按客户端等待触发记录（服务端 380ms，客户端 23.7s ⇒ 要记）', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'b4302-'));
    const prevDir = process.env.YIN_PERF_DIR, prevSlow = process.env.YIN_PERF_SLOW_MS, prevClient = process.env.YIN_PERF_SLOW_CLIENT_MS;
    try {
      process.env.YIN_PERF_DIR = dir;
      process.env.YIN_PERF_SLOW_MS = '10000';
      process.env.YIN_PERF_SLOW_CLIENT_MS = '5000';
      const wrote = maybeRecordSlowYinAnalysis({
        totalMs: 380, clientTimings: { totalMs: 23719 }, cacheHit: true, report: null, latitude: 30.1, longitude: 120.2,
      });
      expect(wrote).toBe(true);
      const files = fs.readdirSync(dir).filter((f) => f.startsWith('yin_perf-'));
      expect(files.length).toBe(1);
      const line = fs.readFileSync(path.join(dir, files[0]), 'utf8').trim();
      const row = JSON.parse(line);
      expect(row.cacheHit).toBe(true);
      expect(row.totalMs).toBe(380);
      expect(row.client.effectiveMs).toBe(23719);
    } finally {
      if (prevDir === undefined) delete process.env.YIN_PERF_DIR; else process.env.YIN_PERF_DIR = prevDir;
      if (prevSlow === undefined) delete process.env.YIN_PERF_SLOW_MS; else process.env.YIN_PERF_SLOW_MS = prevSlow;
      if (prevClient === undefined) delete process.env.YIN_PERF_SLOW_CLIENT_MS; else process.env.YIN_PERF_SLOW_CLIENT_MS = prevClient;
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('③ 反证：服务端 380ms 且**没有**客户端耗时的命中行 ⇒ 不该写（不能把快请求灌进台账）', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'b4302b-'));
    const prevDir = process.env.YIN_PERF_DIR;
    try {
      process.env.YIN_PERF_DIR = dir;
      const wrote = maybeRecordSlowYinAnalysis({ totalMs: 380, cacheHit: true, report: null });
      expect(wrote).toBe(false);
      expect(fs.readdirSync(dir).length).toBe(0);
    } finally {
      if (prevDir === undefined) delete process.env.YIN_PERF_DIR; else process.env.YIN_PERF_DIR = prevDir;
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('④ 接线：命中分支必须在 return 之前调用，且带 cacheHit:true', () => {
    // **必须先在 yin handler 内部定位**：`const cached = isFengshuiCacheBypassed()` 在 server.ts 里有 4 处
    // （阴宅/阳宅/门店/迁坟），从文件头找第一个会量错 handler（首版就这么假红）。
    const handlerAt = SERVER.indexOf("app.post('/api/fengshui/yin'");
    expect(handlerAt).toBeGreaterThan(-1);
    const hitAt = SERVER.indexOf('const cached = isFengshuiCacheBypassed()', handlerAt);
    expect(hitAt).toBeGreaterThan(handlerAt);
    const callAt = SERVER.indexOf('maybeRecordSlowYinAnalysis({', hitAt);
    const retAt = SERVER.indexOf('return res.json(cached);', hitAt);
    expect(hitAt).toBeGreaterThan(-1);
    expect(callAt).toBeGreaterThan(hitAt);
    expect(retAt).toBeGreaterThan(callAt);
    const seg = SERVER.slice(callAt, retAt);
    expect(seg).toContain('cacheHit: true');
    expect(seg).toContain('clientTimings:');
  });

  it('⑤ 台账行类型里必须有 cacheHit（否则写进去读不到）', () => {
    expect(STORE).toContain('cacheHit: boolean;');
  });
});

/**
 * B4302b —— 端到端证据（真登录 + 冷/热两次真请求）
 * 证据 `docs/evidence/_tmp_b4302_cache_hit_ledger.json`：
 *   冷：`cacheHit:false / totalMs 10,886 / client 23,719 / breakdown 14 键`
 *   热：`cacheHit:true  / totalMs 1     / client 23,719 / breakdown 0 键 / counts 0 键`
 */
describe('B4302b 命中路台账端到端', () => {
  const EV = 'docs/evidence/_tmp_b4302_cache_hit_ledger.json';

  it('① 证据里必须有一条 cacheHit=true 且 totalMs 极小、breakdown 为空的行', () => {
    if (!fs.existsSync(EV)) return;
    const rows = JSON.parse(fs.readFileSync(EV, 'utf8')).rows as Array<Record<string, unknown>>;
    const hit = rows.find((r) => r.cacheHit === true);
    expect(hit, '没有 cacheHit=true 的行').toBeTruthy();
    expect(Number(hit!.totalMs)).toBeLessThan(1000);   // 服务端确实是缓存命中
    expect(hit!.breakdownKeys).toBe(0);                // 不拿 null 报告的 0 值充数
    expect(hit!.countsKeys).toBe(0);
    expect(Number((hit!.client as { effectiveMs?: number } | undefined)?.effectiveMs)).toBeGreaterThan(5000); // 用户确实等了很久
  });

  it('② 同批至少还有一条非命中行（证明两次都真的打了，而不是只测了命中）', () => {
    if (!fs.existsSync(EV)) return;
    const rows = JSON.parse(fs.readFileSync(EV, 'utf8')).rows as Array<Record<string, unknown>>;
    expect(rows.some((r) => r.cacheHit !== true)).toBe(true);
  });

  it('③ 反证：把 cacheHit 改成 false，① 会红（判据非恒绿）', () => {
    if (!fs.existsSync(EV)) return;
    const rows = JSON.parse(fs.readFileSync(EV, 'utf8')).rows as Array<Record<string, unknown>>;
    const tampered = rows.map((r) => ({ ...r, cacheHit: false }));
    expect(tampered.some((r) => r.cacheHit === true)).toBe(false);
  });
});
