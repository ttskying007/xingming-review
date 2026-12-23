/**
 * B3829 — 命中时发**预压 gzip**：压缩一次、命中复用（gzip 20MB 要 200–300ms）
 *
 * 实测：命中端到端 558–696ms 几乎全被"每次压 20MB"占据；未命中路径 5s 级，不在乎多压一次。
 * 缓存值从 `{json}` 扩展为 `{json, gzip}`，命中直接发 1–2MB 预压包。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('server.ts', 'utf8');

describe('B3829 预压 gzip', () => {
  it('锁1：命中路径按 Accept-Encoding 发预压包，并设置 Content-Encoding/Vary', () => {
    // B3829d：正则加 `/i`；B3831 起同一逻辑也进了 `serveReportBody`（两处都要有）
    // 两处（/api/analyze 与 serveReportBody）都要按 Accept-Encoding 判定；用**行级**判定避免转义歧义
    const wantsGzipLines = SRC.split(String.fromCharCode(10)).filter((l) => l.includes('wantsGzip') && l.includes('gzip'));
    expect(wantsGzipLines.length).toBeGreaterThanOrEqual(2);
    /**
     * B4227 迁移（**锁能力不锁字面量**）：命中路径只复用**压自命中文本**的 `entry.gzipHit`。
     * 上一版复用 `entry.gzip`，而它压的是"上次未命中"的文本（标着 miss）⇒ 客户端看到错误标签。
     * 判据不变：命中路径必须能拿到/生成一份可复用的压缩包。
     */
    expect(SRC).toContain('let gz = entry.gzipHit;');
    expect(SRC).toContain("res.set('Content-Encoding', 'gzip');");
    expect(SRC).toContain("res.set('Vary', 'Accept-Encoding');");
    // B3829b：用 `res.end` 而非 `res.send(Buffer)` —— 后者会退回 chunked（实测 Transfer-Encoding: chunked）
    expect(SRC).toContain('res.end(gz);');
    expect(SRC).toContain('res.end(missGzip);');
    // 显式 Content-Length：否则 Buffer 走 chunked，客户端/反代拿不到长度
    expect((SRC.match(/res.set\('Content-Length', String\(/g) ?? []).length).toBeGreaterThanOrEqual(2);
    // compression 中间件一碰到这个包就会去掉 Content-Length 退回 chunked ⇒ 必须声明 no-transform
    expect((SRC.match(/res.set\('Cache-Control', 'no-transform'\)/g) ?? []).length).toBeGreaterThanOrEqual(2);
  });

  it('锁2：未命中时压一次并一起缓存（key 里带 gzip）', () => {
    // B3829d：预压失败不再静默（改成 warn + 退回明文）
    /**
     * B4227：未命中的压缩对象改成**标好 miss 的文本**（`body` 已是 miss 文本，语义不变），
     * 且**不再把 miss 的包写进缓存**（缓存只存规范文本，命中时按需生成 hit 包）。
     */
    expect(SRC).toContain("try { missGzip = zlib.gzipSync(Buffer.from(body, 'utf8')); } catch (e) {");
    expect(SRC).toContain("console.warn('[analyze] gzip 预压失败，退回明文响应：'");
    // B3830：写入时还带上 etag
    // B4227：缓存条目只存 `{json: canonBody, etag}`（gzip 在命中路径按需生成并缓存到 `gzipHit`）
    expect(SRC).toContain('bodies: { ...prevBodies, [variant]: { json: canonBody, etag: missTag } }');
    expect(SRC).toContain('const entrySize = Buffer.byteLength(canonBody) * 2 + (missGzip?.length ?? 0);');
  });

  it('锁3：缓存占用计入 gzip 包体积（否则字节上限会低估）', () => {
    expect(SRC).toContain('setCache(cacheKey, { bodies: { ...prevBodies, [variant]: { json: canonBody');
    expect(SRC).toContain('}, entrySize);');
  });

  it('锁4：不支持的客户端仍回明文（不许因为"想要 gzip"就发压缩包）', () => {
    const i = SRC.indexOf('if (wantsGzip) {', SRC.indexOf('if (cached?.bodies?.[variant])'));
    const j = SRC.indexOf('return res.send(hitBody);', i);
    expect(j).toBeGreaterThan(i);
    const block = SRC.slice(i, j);
    expect(block).toContain('if (gz) {');
    // 压缩分支以 `res.end(gz); return;` 收尾（见锁1），**明文兜底**必须仍在
    expect(block).toContain('res.end(gz);');
    expect(block).toContain("res.type('application/json');");
    expect(SRC.slice(j, j + 160)).toContain('return res.send(hitBody);');
  });
});
