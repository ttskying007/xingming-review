import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { existsSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { atomicWriteJson } from '../../server/atomic_file.ts';

/**
 * B3552 — 大文件 `.bak` 改为「按间隔轮换」，不再"永不轮换"
 *
 * 起因（B3551 的真实代价）：B3534 为省掉「每次写入复制 197MB」直接关掉了大文件的 `.bak`，
 * 结果一次写探针之后**没有任何写入前快照可比对**，无法证明「有没有删掉用户旧行」——
 * 省了 IO，却把唯一的后悔药弄没了。
 *
 * 新口径：超过 `JSON_BAK_MAX_MB`（默认 64）的文件**按 `JSON_BAK_MIN_INTERVAL_MS`（默认 6h）轮换**：
 * 无 `.bak` 或已过期 → 复制；未过期 → 跳过（并只提示一次）。
 *
 * 实测：65MB 文件首次写 → `.bak` 生成；紧接着再写 → 跳过（`.bak` 内容仍是上一版）；
 *      把 `.bak` 的 mtime 回拨 7 小时再写 → 重新轮换为新版本。
 */
// B3556：阈值每次调用现读 → 用 50KB 阈值 + 100KB 文件（不再造 65MB，避免并行 OOM）
const KEY = 'JSON_BAK_MAX_MB';
let prev: string | undefined;
const dirs: string[] = [];
afterEach(() => { for (const d of dirs.splice(0)) { try { rmSync(d, { recursive: true, force: true }); } catch { /* 忽略 */ } } });
beforeEach(() => { prev = process.env[KEY]; process.env[KEY] = '0.05'; });
afterEach(() => { if (prev === undefined) delete process.env[KEY]; else process.env[KEY] = prev; });
const big = (dir: string, name: string) => {
  const f = join(dir, name);
  writeFileSync(f, JSON.stringify({ v: 1, blob: 'x'.repeat(100 * 1024) }), 'utf8');
  return f;
};

describe('B3552 大文件 .bak 按间隔轮换', () => {
  it('锁1：首次写生成 .bak，紧接着再写跳过（.bak 保持上一版的大文件快照）', () => {
    const dir = mkdtempSync(join(tmpdir(), 'b3552-'));
    dirs.push(dir);
    const f = big(dir, 'big.json');            // 1.0 版（65MB）
    atomicWriteJson(f, { v: 2, blob: 'y'.repeat(100 * 1024) }, false);   // 首次：无 .bak → 轮换
    expect(existsSync(`${f}.bak`)).toBe(true);
    const bak = JSON.parse(readFileSync(`${f}.bak`, 'utf8'));
    expect(bak.v).toBe(1);                     // .bak 是写入前那一版（大文件）
    atomicWriteJson(f, { v: 3, blob: 'z'.repeat(100 * 1024) }, false);   // 立即再写：未过期 → 跳过
    expect(JSON.parse(readFileSync(`${f}.bak`, 'utf8')).v).toBe(1);            // 仍是 v1，没有重复复制
    expect(JSON.parse(readFileSync(f, 'utf8')).v).toBe(3);                     // 主文件照常更新
  });

  it('锁2：`.bak` 过期（回拨 7 小时）后会重新轮换', () => {
    const dir = mkdtempSync(join(tmpdir(), 'b3552b-'));
    dirs.push(dir);
    const f = big(dir, 'big.json');
    atomicWriteJson(f, { v: 2, blob: 'y'.repeat(100 * 1024) }, false);
    expect(JSON.parse(readFileSync(`${f}.bak`, 'utf8')).v).toBe(1);
    const old = new Date(Date.now() - 7 * 3600 * 1000);
    utimesSync(`${f}.bak`, old, old);
    atomicWriteJson(f, { v: 4, blob: 'z'.repeat(100 * 1024) }, false);
    // 过期后应重新轮换 → .bak 变成"写入前"那一版（v=2）
    expect(JSON.parse(readFileSync(`${f}.bak`, 'utf8')).v).toBe(2);
  });

  it('锁3：小文件行为不变（每次写都轮换）', () => {
    const dir = mkdtempSync(join(tmpdir(), 'b3552c-'));
    dirs.push(dir);
    const f = join(dir, 'small.json');
    atomicWriteJson(f, { v: 1 }, false);
    atomicWriteJson(f, { v: 2 }, false);
    atomicWriteJson(f, { v: 3 }, false);
    expect(JSON.parse(readFileSync(`${f}.bak`, 'utf8')).v).toBe(2);   // .bak 是上一版
  });
});
