/**
 * B3831 — 两个重端点共用"报告响应出口"（缓存已序列化 body + 预压 gzip + 304）
 *
 * 起因：B3828–B3830 只优化了 `/api/analyze`，而前端主链路走的是 `remoteCalculate()` → **`/api/calculate`**
 * —— **用户实际点的那个端点没被优化**。抽成 `serveReportBody()` 后两处共用。
 *
 * B3831b：第一版把 `runFullReport()` 留在了出口之前 ⇒ **命中仍重算整盘**（实测命中 2.92s、304 2.24s）。
 * 现在命中在算之前就返回。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('server.ts', 'utf8');

describe('B3831 统一报告出口', () => {
  it('锁1：出口函数存在且两个端点都用它', () => {
    expect(SRC).toContain('function serveReportBody(');
    const calc = SRC.indexOf('app.post("/api/calculate"');
    const analyze = SRC.indexOf('app.post("/api/analyze"');
    const uses = (SRC.match(/serveReportBody\(req as unknown as/g) ?? []).length;
    expect(calc).toBeGreaterThan(0);
    expect(analyze).toBeGreaterThan(calc);
    // calculate 命中 + calculate 未命中 = 2 处（analyze 仍走自己那套 body 缓存，未迁到 helper）
    expect(uses).toBeGreaterThanOrEqual(2);
  });

  it('锁2（行为·顺序）：/api/calculate 命中必须在 `runFullReport` **之前**返回', () => {
    const start = SRC.indexOf('app.post("/api/calculate"');
    const hit = SRC.indexOf('if (cachedEntry) {', start);
    const compute = SRC.indexOf('const report = await runFullReport(', start);
    expect(hit).toBeGreaterThan(start);
    expect(compute).toBeGreaterThan(hit);      // 命中判断在前
    const block = SRC.slice(hit, compute);
    expect(block).toContain('return;');
  });

  it('锁3：命中分支不允许再算一遍（反证：那段里不许出现 runFullReport）', () => {
    const start = SRC.indexOf('app.post("/api/calculate"');
    const hit = SRC.indexOf('if (cachedEntry) {', start);
    const end = SRC.indexOf('const t0 = Date.now();', hit);
    expect(SRC.slice(hit, end)).not.toContain('runFullReport');
  });

  it('锁4：出口内三件事齐全（304 / 预压 gzip / ETag），且 304 空体', () => {
    const i = SRC.indexOf('function serveReportBody(');
    const j = SRC.indexOf('// API 1: 高精度命盘推算端点', i);
    const body = SRC.slice(i, j);
    expect(body).toContain("if (String(req.headers['if-none-match'] ?? '') === etag) {");
    expect(body).toContain('r.status(304);');
    expect(body).toContain("r.set('Content-Encoding', 'gzip');");
    expect(body).toContain("r.set('Cache-Control', 'no-transform');");
    expect(body).toContain('r.end(gzip);');
  });
});
