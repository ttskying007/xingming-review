/**
 * B3629 锁：测试起服务必须避开 **fetch 禁区端口**
 *
 * 实测（串行整域）：`admin.test.ts` 报 `TypeError: fetch failed / Caused by: Error: bad port`，单跑必绿。
 * 根因：`app.listen(0)` 由系统随便给端口，而 Fetch 规范禁止访问一批端口（6000 / 6665-6669 / 4190 / 10080…），
 * `fetch` 会直接失败 —— 与业务无关的**假红**，而且只在串行整域偶发（B3599 观察到的那类"整域首跑 1–2 红"很可能就是它）。
 */
import { describe, it, expect } from 'vitest';
import net from 'node:net';
import { startFetchSafe, isFetchBlockedPort, FETCH_BLOCKED_PORTS } from '../fixtures/fetch_safe_server.ts';

describe('B3629 fetch 禁区端口', () => {
  it('锁1：禁区表覆盖已知端口，普通高端口不算禁区', () => {
    for (const p of [6000, 6665, 6666, 6667, 6668, 6669, 4190, 10080, 21, 25]) {
      expect(isFetchBlockedPort(p)).toBe(true);
    }
    for (const p of [3000, 3199, 8080, 5173, 40000, 65535]) {
      expect(isFetchBlockedPort(p)).toBe(false);
    }
    expect(FETCH_BLOCKED_PORTS.size).toBeGreaterThan(50);
  });

  it('锁2：startFetchSafe 给出的端口一定能 fetch 通', async () => {
    // B3632 教训：这里原本用裸 TCP `sock.end('ok')`——不是合法 HTTP 响应，fetch 会**一直等响应头**
    // 直到用例 60s 超时（串行整域偶发红，单跑又常绿）。用真 HTTP 服务，语义确定。
    const http = await import('node:http');
    const s = await startFetchSafe(
      () => http.createServer((_req, res) => { res.writeHead(200, { 'content-type': 'text/plain' }); res.end('ok'); }).listen(0) as never,
    );
    try {
      expect(isFetchBlockedPort(s.port)).toBe(false);
      const r = await fetch(`${s.base}/`, { signal: AbortSignal.timeout(5000) });
      expect(r.status).toBe(200);
      expect(await r.text()).toBe('ok');
    } finally {
      await s.close();
    }
  });

  it('锁3：万一前几次都落在禁区，会重试并成功（用注入的假服务验证重试逻辑）', async () => {
    let calls = 0;
    // 假服务：前两次谎报禁区端口，第三次给出正常端口
    const mk = (port: number) => ({
      address: () => ({ port }),
      once: (_ev: string, cb: () => void) => { setTimeout(cb, 0); return undefined; },
      close: (cb: () => void) => { cb(); return undefined; },
    });
    const s = await startFetchSafe(() => { calls += 1; return mk(calls === 1 ? 6666 : calls === 2 ? 6000 : 41234) as never; });
    expect(calls).toBe(3);
    expect(s.port).toBe(41234);
    await s.close();
  });

  it('锁4：一直被禁区命中就如实报错（不许假装成功）', async () => {
    const mk = () => ({
      address: () => ({ port: 6667 }),
      once: (_ev: string, cb: () => void) => { setTimeout(cb, 0); return undefined; },
      close: (cb: () => void) => { cb(); return undefined; },
    });
    await expect(startFetchSafe(() => mk() as never, 3)).rejects.toThrow(/禁区端口/);
  });

  it('锁5：admin.test 已经改用它（不再是裸 listen(0) + addr.port）', async () => {
    const { readFileSync } = await import('node:fs');
    const s = readFileSync('tests/server/admin.test.ts', 'utf8');
    expect(s).toContain("from '../fixtures/fetch_safe_server.ts'");
    expect(s).toContain('startFetchSafe(');
    expect(s).not.toContain('const srv = app.listen(0);');
  });
});
