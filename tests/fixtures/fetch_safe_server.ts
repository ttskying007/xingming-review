/**
 * B3629 — 测试起服务时的"坏端口"陷阱
 *
 * 实测（`tests/server` 串行整域）：`admin.test.ts` 两条用例红，报
 *   `TypeError: fetch failed / Caused by: Error: bad port`
 * 单跑必绿。根因不是业务：测试用 `app.listen(0)` 让系统随便给端口，而 **Fetch 规范禁止**访问一批端口
 * （如 6000/6665-6669/4190/10080…），Node 的 `fetch` 会直接以 `bad port` 失败；
 * 系统偶尔正好分配到这个区间 → 整条用例假红（与代码无关）。
 *
 * 处置：`startFetchSafe()` —— 分配到禁区端口就换一个重试（上限若干次），其余语义不变。
 */

/** Fetch 规范里禁止的端口（WHATWG fetch 的 "bad port" 列表） */
export const FETCH_BLOCKED_PORTS = new Set<number>([
  1, 7, 9, 11, 13, 15, 17, 19, 20, 21, 22, 23, 25, 37, 42, 43, 53, 69, 77, 79, 87, 95, 101, 102, 103, 104,
  109, 110, 111, 113, 115, 117, 119, 123, 135, 137, 139, 143, 161, 179, 389, 427, 465, 512, 513, 514, 515,
  526, 530, 531, 532, 540, 548, 554, 556, 563, 587, 601, 636, 989, 990, 993, 995, 1719, 1720, 1723, 2049,
  3659, 4045, 4190, 5060, 5061, 6000, 6566, 6665, 6666, 6667, 6668, 6669, 6679, 6697, 10080,
]);

export function isFetchBlockedPort(port: number): boolean {
  return FETCH_BLOCKED_PORTS.has(port);
}

interface Listenable {
  address(): unknown;
  close(cb: () => void): unknown;
  once(ev: string, cb: () => void): unknown;
}

/**
 * 起一个监听在"fetch 可用"端口上的服务。
 * @param create 每次尝试都要返回**新**的服务实例（`app.listen(0)` 的返回值）
 * @param attempts 最多尝试次数
 */
export async function startFetchSafe(
  create: () => Listenable,
  attempts = 8,
): Promise<{ base: string; port: number; close: () => Promise<void> }> {
  let last = 0;
  for (let i = 0; i < attempts; i += 1) {
    const srv = create();
    await new Promise<void>((r) => srv.once('listening', () => r()));
    const port = (srv.address() as { port?: number } | null)?.port ?? 0;
    last = port;
    if (port > 0 && !isFetchBlockedPort(port)) {
      return {
        base: `http://127.0.0.1:${port}`,
        port,
        close: () => new Promise<void>((r) => srv.close(() => r())),
      };
    }
    await new Promise<void>((r) => srv.close(() => r()));
  }
  throw new Error(`startFetchSafe：${attempts} 次都分配到 fetch 禁区端口（最后一次 ${last}）`);
}
