/**
 * B3837 — `verify:prod` 的"公网可达"要走**和服务端同一套出站**
 *
 * 事故（2026-10-27 23:5x）：本机**直连 Cloudflare 边缘全部挂住**
 * （`curl --noproxy '*' https://xm365.top` 15s 超时；`curl -x http://127.0.0.1:7897` → **200 / 1.7s**），
 * 站点本身是好的（隧道在线），可 `npm run verify:prod` 却判 **5/6 失败** ⇒ **假红**。
 * 根因：undici 的 `fetch` **不会自动读 HTTPS_PROXY**，这条判据一直在走直连。
 *
 * 处置：有 `HTTPS_PROXY`/`HTTP_PROXY` 时改用 `EnvHttpProxyAgent`（回环强制直连），
 * 并在结论里**写明出站路径**——"哪条路成功"与"成功"同等重要。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('scripts/verify_prod.mjs', 'utf8');

describe('B3837 公网探测出站', () => {
  it('锁1：按 env 选择出站（EnvHttpProxyAgent + 回环 noProxy）', () => {
    expect(SRC).toContain("const proxyEnv = process.env.HTTPS_PROXY || process.env.https_proxy || process.env.HTTP_PROXY || process.env.http_proxy;");
    expect(SRC).toContain('undici.setGlobalDispatcher(new undici.EnvHttpProxyAgent({ noProxy }));');
    expect(SRC).toContain("'localhost', '127.0.0.1', '::1'");
  });

  it('锁2：结论必须写明出站路径（否则"失败"无法归因）', () => {
    expect(SRC).toContain('出站=${egress}');
    expect(SRC).toContain("let egress = 'direct';");
  });

  it('锁3：代理初始化失败要回退直连并记录原因（不许整条判据挂掉）', () => {
    expect(SRC).toContain('代理初始化失败');
    expect(SRC).toContain('} catch (e) {');
  });

  it('锁4：`.mjs` 里禁止 TS 语法残留（本次踩过：`(e as Error)`）', () => {
    expect(SRC).not.toContain(' as Error)');
  });
});
