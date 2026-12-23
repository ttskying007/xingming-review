import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { atomicWriteJson } from '../../server/atomic_file.ts';

/**
 * B3534 — 超大 JSON 文件跳过 `.bak` 轮换（避免每次写入复制上百 MB）
 *
 * 实据：`server/data/history_data.json` 197MB，而 `atomicWriteJson` 每次写入前 `copyFileSync(file, .bak)`
 * → 每保存一条历史额外写盘 197MB（磁盘已 92%）。`.bak` 只是损坏回退，对超大文件代价远超收益。
 *
 * 口径：主文件 > `JSON_BAK_MAX_MB`（默认 64）跳过复制并只提示一次；小文件行为完全不变。
 */
const made: string[] = [];
// B3556：临时目录清理（否则每跑一次留 100KB+，长期累积）
afterEach(() => { for (const d of made.splice(0)) { try { rmSync(d, { recursive: true, force: true }); } catch { /* 忽略 */ } } });
const tmp = () => { const d = mkdtempSync(join(tmpdir(), 'b3534-')); made.push(d); return d; };
// B3556：阈值改为每次调用现读 → 测试用 50KB 阈值 + 100KB 文件即可，
// 不再真的造 65MB（5 fork × 数个 65MB 字符串会 OOM，实测把 tests/server 打成成片 "0 test"）。
const KEY = 'JSON_BAK_MAX_MB';
let prev: string | undefined;
beforeEach(() => { prev = process.env[KEY]; process.env[KEY] = '0.05'; });
afterEach(() => { if (prev === undefined) delete process.env[KEY]; else process.env[KEY] = prev; });

describe('B3534 大文件跳过 .bak', () => {
  it('小文件：仍生成 .bak（既有行为不变）', () => {
    const dir = tmp();
    const f = join(dir, 'small.json');
    atomicWriteJson(f, { a: 1 }, false);
    atomicWriteJson(f, { a: 2 }, false);   // 第二次写才有旧版本可轮换
    expect(existsSync(`${f}.bak`)).toBe(true);
    expect(JSON.parse(readFileSync(`${f}.bak`, 'utf8')).a).toBe(1);
    expect(JSON.parse(readFileSync(f, 'utf8')).a).toBe(2);
  });

  // B3552 起口径变更：超大文件不再"永不轮换"，而是**按间隔（默认 6h）轮换**。
  // 本用例相应调整为「首次写仍会生成 .bak（作为快照），紧接着再写才跳过」。
  it('超大文件：首次写生成快照、紧接着再写跳过（间隔轮换，B3552 口径）', () => {
    const dir = tmp();
    const f = join(dir, 'big.json');
    // 造一个 > 阈值（本例 50KB）的文件
    const big = 'x'.repeat(100 * 1024);
    writeFileSync(f, JSON.stringify({ blob: big }), 'utf8');
    expect(statSync(f).size).toBeGreaterThan(50 * 1024);
    const before = statSync(f).size;
    atomicWriteJson(f, { blob: 'x'.repeat(100 * 1024) }, false);   // 首次：生成快照
    expect(existsSync(`${f}.bak`)).toBe(true);
    const bakSize = statSync(`${f}.bak`).size;
    atomicWriteJson(f, { blob: 'y'.repeat(100 * 1024) }, false);   // 紧接着再写：未过期 → 跳过
    expect(statSync(`${f}.bak`).size).toBe(bakSize);      // 没有重复复制巨量数据
    expect(JSON.parse(readFileSync(f, 'utf8')).blob.startsWith('y')).toBe(true);
    expect(before).toBeGreaterThan(0);
  });

  it('阈值可配且 0=禁用（B3556 起**每次调用现读**，测试可直接调环境变量）', () => {
    const src = readFileSync('server/atomic_file.ts', 'utf8');
    expect(src).toContain('process.env.JSON_BAK_MAX_MB ?? 64');
    // B3556：由模块级常量改为函数现读（否则测试只能造 65MB 文件，并行下 OOM）
    expect(src).toContain('function jsonBakMaxMb()');
    expect(src).toContain('const capMb = jsonBakMaxMb();');
    // 0 语义：capMb > 0 才判"大文件"；0 = 不跳过大文件轮换（走小文件路径，即每次轮换）
    expect(src).toContain('capMb > 0 && sizeMb > capMb');
    // 行为级验证：阈值 50KB + 100KB 文件 → 命中大文件分支（本文件其余用例已覆盖）
    expect(src).toContain('jsonBakMaxMb()');
  });

});
