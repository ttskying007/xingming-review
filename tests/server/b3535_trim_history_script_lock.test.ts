import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

/**
 * B3535 — 历史库超大 resultFull 的瘦身工具（默认 dry-run）
 *
 * 实据：`server/data/history_data.json` 116MB（raw），**22 行里 6 行占 116MB**
 * （每行 13–27MB，产生于单行 25MB 上限之前）。老记录保着整盘报告只会拖慢每次 load。
 *
 * 口径：每个用户保留最新 N 条 resultFull（默认 3），其余降级为元数据（行不删）；默认 **dry-run**，
 * `--apply` 才改并先写 `.pre-trim.bak.gz`。
 *
 * 实测：keep=0 → 清理 6 行、可省 **116.1MB**；keep=1 → 清 1 行、省 13MB；keep=3 → 0 行（每人 full ≤3）。
 */
const root = resolve(__dirname, '../..');
const SCRIPT = resolve(root, 'scripts/trim_history_full.mjs');

const makeFile = (rows: unknown[]) => {
  const dir = mkdtempSync(join(tmpdir(), 'b3535-'));
  const f = join(dir, 'history_data.json');
  writeFileSync(f, JSON.stringify({ history: rows, updatedAt: 1 }), 'utf8');
  return { dir, f };
};

const run = (file: string, args: string[]) =>
  JSON.parse(execFileSync(process.execPath, [SCRIPT, ...args], {
    env: { ...process.env, HISTORY_DATA_FILE: file }, encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }));

describe('B3535 历史瘦身脚本', () => {
  it('锁1：默认 dry-run 不改文件，只报告可省多少', () => {
    const big = 'x'.repeat(2_000_000);
    const { f } = makeFile([
      { id: 'a', userId: 'u1', type: 'bazi', title: 't', createdAt: 1, updatedAt: 5, resultFull: { big } },
      { id: 'b', userId: 'u1', type: 'bazi', title: 't', createdAt: 2, updatedAt: 6, resultFull: { big } },
    ]);
    const before = readFileSync(f, 'utf8');
    const out = run(f, ['--keep', '1']);
    expect(out.mode).toBe('dry-run');
    expect(out.rowsTrimmed).toBe(1);
    expect(out.freedMb).toBeGreaterThan(0.5);
    expect(readFileSync(f, 'utf8')).toBe(before);   // 未改
  });

  it('锁2：--apply 真降级（行保留、resultFull 置 null）并留 .pre-trim.bak.gz', () => {
    const big = 'x'.repeat(1_000_000);
    const { f } = makeFile([
      { id: 'new', userId: 'u1', type: 'bazi', title: 'new', createdAt: 9, updatedAt: 9, resultFull: { big } },
      { id: 'old', userId: 'u1', type: 'bazi', title: 'old', createdAt: 1, updatedAt: 1, resultFull: { big } },
    ]);
    const out = run(f, ['--keep', '1', '--apply']);
    expect(out.rowsTrimmed).toBe(1);
    const after = JSON.parse(readFileSync(f, 'utf8'));
    expect(after.history).toHaveLength(2);                        // 行没被删
    const old = after.history.find((r: { id: string }) => r.id === 'old');
    const neu = after.history.find((r: { id: string }) => r.id === 'new');
    expect(old.resultFull).toBeNull();
    expect(neu.resultFull).toBeTruthy();
    expect(existsSync(`${f}.pre-trim.bak.gz`)).toBe(true);
  });

  it('锁3：keep=0 表示全部降级（`0 || 3` 的坑已修）', () => {
    const { f } = makeFile([
      { id: 'a', userId: 'u1', type: 'bazi', title: 't', createdAt: 1, updatedAt: 1, resultFull: { x: 'y' } },
      { id: 'b', userId: 'u2', type: 'bazi', title: 't', createdAt: 1, updatedAt: 1, resultFull: { x: 'y' } },
    ]);
    const out = run(f, ['--keep', '0', '--apply']);
    expect(out.rowsTrimmed).toBe(2);
  });
});
