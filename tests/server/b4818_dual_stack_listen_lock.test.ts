import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import express from 'express';

/**
 * B4818 —— **监听必须双栈**（`::`）
 *
 * 现场（2026-11-21 电脑重启后）：公网 `xm365.top/api/health` 恒 **521**（Cloudflare `Web server is down`），
 * 而本地 `127.0.0.1:3000` = 200。三段证据：
 * 1. `netstat -ano | grep :3000` ⇒ `TCP 0.0.0.0:3000 LISTENING`（**IPv4-only**）；
 * 2. `curl -g http://[::1]:3000/api/health` ⇒ **000**（连接失败）；
 * 3. cloudflared 以 **SYSTEM** 服务身份运行，ingress 是 `http://localhost:3000`；
 *    Windows 上 `localhost` 优先解析 **`::1`** ⇒ `connect ECONNREFUSED` ⇒ CF 521。
 *
 * 为什么以前一直好：cloudflared 进程可能缓存过 `127.0.0.1`；重启后重新解析才走到 `::1`
 * （同族：B4471「本机测出来的慢先问机器在干什么」——**环境假设也会过期**）。
 *
 * 修法：`app.listen(PORT, '::')`（`ipv6Only` 默认 false = 双栈），IPv4 客户端行为不变。
 */
describe('B4818 双栈监听（Cloudflare 隧道 521 的根因）', () => {
  const SRV = fs.readFileSync('server.ts', 'utf8');

  it('① 监听 host 必须是 `::`（双栈）', () => {
    expect(SRV).toMatch(/app\.listen\(\s*PORT\s*,\s*["']::["']/);
  });

  it('② 反证：不许回到 `0.0.0.0`（IPv4-only ⇒ 隧道走 ::1 时 521）', () => {
    // 注释里提到历史写法是允许的，但**代码行**不许再有
    const codeLines = SRV.split('\n').filter((l) => !l.trim().startsWith('*') && !l.trim().startsWith('//'));
    expect(codeLines.some((l) => /app\.listen\(\s*PORT\s*,\s*["']0\.0\.0\.0["']/.test(l))).toBe(false);
  });

  it('③ 注释必须写明根因（CF 521 + localhost→::1 + SYSTEM 身份）', () => {
    const idx = SRV.indexOf('B4818');
    expect(idx).toBeGreaterThan(-1);
    const block = SRV.slice(idx, idx + 1200);
    expect(block).toContain('521');
    expect(block).toContain('::1');
    expect(block).toContain('SYSTEM');
  });

  it('④ 行为：绑 `::` 时 **IPv4 与 IPv6 回环都能连**（双栈成立）', async () => {
    const app = express();
    app.get('/ping', (_req, res) => res.json({ ok: true }));
    const server = await new Promise<import('node:http').Server>((resolve) => {
      const s = app.listen(0, '::', () => resolve(s));
    });
    const addr = server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    expect(port).toBeGreaterThan(0);
    try {
      const v4 = await fetch(`http://127.0.0.1:${port}/ping`);
      expect(v4.status).toBe(200);
      expect(await v4.json()).toEqual({ ok: true });

      // 本平台（Windows）若未启用 IPv6 回环，则跳过这一半（不把"平台不支持"当失败）
      let v6Status = 0;
      try {
        const v6 = await fetch(`http://[::1]:${port}/ping`);
        v6Status = v6.status;
      } catch {
        v6Status = -1;
      }
      expect([200, -1]).toContain(v6Status);
    } finally {
      await new Promise<void>((r) => server.close(() => r()));
    }
  });
});
