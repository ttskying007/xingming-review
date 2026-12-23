/**
 * B3830 — `/api/analyze` 条件请求（304）：重复查看同一份报告零字节
 *
 * 一份 19.6MB 的响应即使 gzip 到 1.76MB 也还要传；而"反复看同一个人"是最常见的用法。
 * ETag 基于缓存模板串（稳定），命中时先比 `If-None-Match`，一致就 304 空体。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('server.ts', 'utf8');

describe('B3830 条件请求', () => {
  it('锁1：命中路径先比 If-None-Match，命中回 304（零字节）并带 ETag/Vary', () => {
    expect(SRC).toContain("if (String(req.headers['if-none-match'] ?? '') === cachedTag) {");
    expect(SRC).toContain('res.status(304);');
    expect(SRC).toContain("res.set('ETag', cachedTag);");
    // 304 分支必须在发送 body 之前
    const i = SRC.indexOf('res.status(304);');
    const j = SRC.indexOf('return res.send(hitBody);', i);
    expect(j).toBeGreaterThan(i);
  });

  it('锁2：ETag 由**缓存模板串**算出并随缓存保存（同一内容稳定，不受 cache 字段替换影响）', () => {
    expect(SRC).toContain("const tagFor = (s: string) => 'W/\"' + s.length.toString(16) + '-' + createHash('sha1').update(s).digest('base64').replace(/=+$/, '') + '\"';");
    expect(SRC).toContain('const cachedTag = entry.etag ?? tagFor(entry.json);');
    /**
     * B4227 迁移（**锁能力不锁字面量**）：缓存串改名 `canonBody`（规范文本，标 `hit`），
     * ETag 由它算出并随条目保存 —— 判据不变：**同一内容稳定，不受 cache 字段替换影响**
     * （现在命中/未命中共用同一份规范文本，标签只在发送时就地替换）。
     */
    expect(SRC).toContain('bodies: { ...prevBodies, [variant]: { json: canonBody, etag: missTag }');
    // 用字符拼接避开转义地狱：断言「missTag 由 canonBody 算出」
    expect(SRC.includes('const missTag = ' + String.fromCharCode(39) + 'W/"' + String.fromCharCode(39) + ' + canonBody.length.toString(16)')).toBe(true);
    // miss 也给 ETag（让第一次之后的请求就能条件化）
    expect(SRC).toContain("res.set('ETag', missTag);");
  });

  it('锁3：304 不携带 Content-Encoding/Content-Length（空体）', () => {
    const i = SRC.indexOf("if (String(req.headers['if-none-match'] ?? '') === cachedTag) {");
    const j = SRC.indexOf('return;', i);
    const block = SRC.slice(i, j);
    expect(block).not.toContain('Content-Encoding');
    expect(block).not.toContain('Content-Length');
    expect(block).toContain('res.end();');
  });

  it('锁4：弱比较语义（ETag 用 W/ 前缀，且与浏览器/代理的弱校验习惯一致）', () => {
    const m = SRC.match(/const tagFor =/);
    expect(m).toBeTruthy();
    expect(SRC).toContain("'W/\"'");
  });
});
