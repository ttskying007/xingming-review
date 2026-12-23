import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * B3504 — /api/health 自证字段 + 陈旧产物检测
 *
 * 真实事故（2026-10-22 22:1x 实测线上）：`/api/health` 返回 `uptime=30,930s` → 进程 **13:35 启动**；
 * 而那之后我一直 `npm run build` 重建 dist。于是线上表现为：
 *   - HTML（静态，每次从磁盘读）显示**最新** build-id、是生产模式、robots 正常；
 *   - 但**后端进程还是 8.6 小时前的代码**（连 B3498 的错误留痕都没有）→ 线上留痕探针「打了 400 却没有日志」。
 * 也就是「新前端 + 旧后端」错配，而 build-id 又显示最新，极具误导性。
 *
 * 处置：`/api/health` 增 `buildId`（磁盘现值）/`buildIdAtBoot`/`staleBuild`/`pid`/`node`/`mode`/`engineWorkers`/`errorLog`。
 * 实测（dist :3120）：启动后 staleBuild=false → 重建 dist 不重启 → `buildId` 变、`buildIdAtBoot` 不变、**staleBuild=true**。
 */
const root = resolve(__dirname, '../..');
const src = readFileSync(resolve(root, 'server.ts'), 'utf8');
// B4900：`currentBuildId`/`buildIdCached` 已抽到 `server/build_id.ts`（单一真源）
const buildIdSrc = readFileSync(resolve(root, 'server/build_id.ts'), 'utf8');

describe('B3504 health 自证 + 陈旧检测', () => {
  it('锁1：health 暴露 buildId/buildIdAtBoot/staleBuild/pid 等自证字段（不含路径与凭据）', () => {
    const start = src.indexOf('app.get("/api/health"');
    const end = src.indexOf('app.use(activityLogMiddleware)', start);
    const body = src.slice(start, end > start ? end : start + 2400);   // B3597：字段变多，按块边界切
    for (const f of ['buildId:', 'buildIdAtBoot', 'staleBuild', 'pid: process.pid', 'node: process.version', 'engineWorkers', 'errorLog:']) {
      expect(body).toContain(f);
    }
    // B3597：磁盘余量字段（只给数字，不给路径）
    expect(body).toContain('disk,');
    // 不得泄露磁盘路径/密钥
    expect(body).not.toMatch(/cwd|__dirname.*res|JWT_SECRET|ADMIN_TOKEN/);
  });

  it('锁2：build-id 读取**不缓存**（缓存会让 staleBuild 永远为 false，实测踩过）', () => {
    const seg = buildIdSrc.slice(buildIdSrc.indexOf('export function currentBuildId'), buildIdSrc.indexOf('export function buildIdCached'));
    expect(seg).not.toContain('cachedBuildId');
    expect(seg).toContain("return 'unknown'");
  });

  it('锁3：读取锚定仓库根（与 B3503 同口径，不依赖 cwd）', () => {
    const seg = buildIdSrc.slice(buildIdSrc.indexOf('export function currentBuildId'), buildIdSrc.indexOf('export function buildIdCached'));
    // B5642：改用 esm_paths 的 REPO_ROOT（dev/打包同一根），不再依赖 __dirname
    expect(seg).toContain("path.resolve(REPO_ROOT, 'dist', 'index.html')");
    expect(seg).toContain("path.resolve(process.cwd(), 'dist', 'index.html')");   // 兜底仍在
  });

  it('锁4：staleBuild 只在两个 id 都已知且不同时才为 true', () => {
    const seg = src.slice(src.indexOf('staleBuild:'), src.indexOf('staleBuild:') + 160);
    expect(seg).toContain("onDisk !== 'unknown'");
    expect(seg).toContain("buildIdAtBoot !== 'unknown'");
    expect(seg).toContain('onDisk !== buildIdAtBoot');
  });
});
