import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * B3505 — 响应头暴露「构建号 + 是否陈旧」
 *
 * 背景（B3504 实测的真实事故）：只 `npm run build` 不重启 → 静态资源最新、后端进程还是旧的，
 * 而 build-id 显示最新，极具误导。B3504 让 `/api/health` 能看出来，但没人会主动去查；
 * 本批把信息放到**每个响应头**上：`X-Build-Id`（磁盘现值）+ `X-Stale-Build: 1`（进程旧了）。
 *
 * 实测（dist :3121）：
 *   启动后 `curl -I /` → 只有 `X-Build-Id: …zett`
 *   重建 dist 不重启 → `X-Build-Id: …3vu0` + **`X-Stale-Build: 1`**（`/api/health` 同样带）
 */
const root = resolve(__dirname, '../..');
const src = readFileSync(resolve(root, 'server.ts'), 'utf8');
// B4900：mtime 缓存已抽到 `server/build_id.ts`
const buildIdSrc = readFileSync(resolve(root, 'server/build_id.ts'), 'utf8');

describe('B3505 陈旧构建响应头', () => {
  it('锁1：每个响应都带 X-Build-Id，陈旧时额外带 X-Stale-Build: 1', () => {
    expect(src).toContain("res.setHeader('X-Build-Id', id)");
    expect(src).toContain("res.setHeader('X-Stale-Build', '1')");
    // 只有「两个 id 都已知且不同」才标记（避免启动早期或未知时误报）
    expect(src).toContain("if (buildIdAtBoot !== 'unknown' && id !== 'unknown' && id !== buildIdAtBoot)");
  });

  it('锁2：走 mtime 缓存，不每请求读 10KB 文件', () => {
    expect(buildIdSrc).toContain('lastBuildMtimeMs = -1');
    expect(buildIdSrc).toContain('if (st.mtimeMs !== lastBuildMtimeMs)');
    // 中间件本体不得直接调用会读盘的 currentBuildId()
    const start = src.indexOf('app.use((_req: express.Request, res: express.Response, next: express.NextFunction) => {');
    const end = src.indexOf('next();', start);
    const body = src.slice(start, end);
    expect(body).toContain('currentBuildIdCheap()');
    expect(body).not.toContain('currentBuildId()');   // 中间件里不得直接读盘
  });
});
