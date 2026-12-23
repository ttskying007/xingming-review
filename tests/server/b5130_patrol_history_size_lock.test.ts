/**
 * B5130 —— **历史库 `resultFull` 体积从来没进过巡检**
 *
 * 现场（2026-11-26）：`server/data/history_full/` 已有 **22 个文件 / 493MB**（每保存一张盘约 +20MB），
 * 而 `patrol:health` 此前只报 rows/blobs/problems，**不报体积** —— 卷上最大的**可控**增长项反而看不见。
 * 对比：`docs/evidence` 有 200MB 容量闸、`dist` 有保留策略闸，唯独这块没有。
 *
 * 阈值是**用量型**（`PATROL_HISTORY_MB`，默认 800），不是“几天没裁就红”那种**时间炸弹**
 * （B5065 已证时间型判据不可用）。提示只给**真有效**的动作（B5065：别把 no-op 写成建议）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const SRC = fs.readFileSync('scripts/health_patrol.mjs', 'utf8');

/** 起一个只回 health 的本地 stub，并给一个隔离的历史库目录 */
async function withStub<T>(histMb: number, fn: (args: { health: string; hist: string }) => Promise<T>): Promise<T> {
  const http = await import('node:http');
  const hist = fs.mkdtempSync(path.join(os.tmpdir(), 'b5130-'));
  // 造一个 histMb 大小的稀疏文件（stat 得到正确 size，不占实际磁盘）
  const f = path.join(hist, 'x.json');
  fs.writeFileSync(f, '');
  fs.truncateSync(f, histMb * 1024 * 1024);
  const server = http.createServer((_req, res) => {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({
      ok: true, pid: 1, uptime: 60, buildId: 'stub', staleBuild: false,
      memory: { rssMb: 100, heapUsedMb: 50 }, disk: { freeMb: 5000, usedPct: 30 },
    }));
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  try {
    return await fn({ health: `http://127.0.0.1:${port}/api/health`, hist });
  } finally {
    await new Promise<void>((r) => server.close(() => r()));
    fs.rmSync(hist, { recursive: true, force: true });
  }
}

async function runPatrol(health: string, hist: string, extraEnv: Record<string, string> = {}) {
  const { stdout } = await execFileAsync(
    process.execPath,
    ['scripts/health_patrol.mjs', '--url', health, '--json'],
    {
      maxBuffer: 16 * 1024 * 1024,
      timeout: 180_000,
      env: {
        ...process.env,
        HISTORY_FULL_DIR: hist,
        PATROL_SKIP_PUBLIC: '1',
        PATROL_EVIDENCE_NAME: 'tests/fixtures/_audit_b5130/patrol.json',
        ...extraEnv,
      },
    },
  );
  return JSON.parse(stdout.slice(stdout.indexOf('{')));
}

describe('B5130 历史库体积进巡检', () => {
  it('① 正常体量 ⇒ ok `history_size`，明细含 MB 与文件数', async () => {
    await withStub(30, async ({ health, hist }) => {
      const j = await runPatrol(health, hist);
      const hit = (j.results ?? []).find((r: { code: string }) => r.code === 'history_size');
      expect(hit, JSON.stringify((j.results ?? []).map((r: { code: string }) => r.code))).toBeTruthy();
      expect(hit.level).toBe('ok');
      expect(hit.detail).toMatch(/30MB/);
      expect(hit.detail).toMatch(/1 个文件/);
    });
  });

  it('② 超阈值 ⇒ warn `history_large`，提示指向**真有效**的动作', async () => {
    await withStub(50, async ({ health, hist }) => {
      const j = await runPatrol(health, hist, { PATROL_HISTORY_MB: '10' });
      const hit = (j.results ?? []).find((r: { code: string }) => r.code === 'history_large');
      expect(hit).toBeTruthy();
      expect(hit.level).toBe('warn');           // 用量型 ⇒ warn，不是 fail（fail 留给代码侧）
      expect(hit.hint).toContain('audit_disk_usage');
      expect(hit.hint).toContain('trim:history-full');
    });
  });

  it('③ 反证·阈值是**用量型**而非时间型：同一目录换阈值即可翻面，不依赖“多少天没裁”', async () => {
    await withStub(20, async ({ health, hist }) => {
      const low = await runPatrol(health, hist, { PATROL_HISTORY_MB: '5' });
      const high = await runPatrol(health, hist, { PATROL_HISTORY_MB: '500' });
      const find = (j: { results?: { code: string }[] }, code: string) => (j.results ?? []).some((r) => r.code === code);
      expect(find(low, 'history_large')).toBe(true);
      expect(find(high, 'history_size')).toBe(true);
    });
  });

  it('④ 源码口径：阈值读 env、目录可覆盖、且不写成 fail', () => {
    expect(SRC).toContain("process.env.PATROL_HISTORY_MB || 800");
    expect(SRC).toContain("process.env.HISTORY_FULL_DIR");
    expect(SRC).toContain("add('warn', 'history_large'");
    expect(SRC).not.toContain("add('fail', 'history_");
  });
});
