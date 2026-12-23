/**
 * B3603 锁：历史库**一致性审计**工具（只读）——四类不一致都必须被点名
 *
 * 为什么需要这把尺子：B3586 把 `resultFull` 挪进 `history_full/<id>.json` 并在**生产库上跑过迁移**。
 * 迁移脚本的"先写 blob → 读回校验 → 才摘内联"只保证**当时**；之后还有无数次保存/删除/归档。
 * 于是需要一个随时可跑的只读检查，回答：引用都能解析吗？字节数对得上吗？有没有孤儿 blob？
 * 归档里的行还能"找回到全文"吗？
 *
 * 本锁用临时目录造出每一类问题，确认工具**都报出来并且退出码为 1**（否则巡检等于摆设）。
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const SCRIPT = path.resolve(process.cwd(), 'scripts', 'audit_history_store.mjs');
let dir = '';
let store = '';
let full = '';
let archive = '';

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'b3603-'));
  store = path.join(dir, 'history_data.json');
  full = path.join(dir, 'history_full');
  archive = path.join(dir, 'history_data.json.archive.jsonl');
  mkdirSync(full, { recursive: true });
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

function run() {
  const env = { ...process.env, HISTORY_DATA_FILE: store, HISTORY_FULL_DIR: full, HISTORY_ARCHIVE_FILE: archive };
  try {
    const out = execFileSync(process.execPath, [SCRIPT, '--json'], { env, encoding: 'utf8' });
    return { code: 0, report: JSON.parse(out.trim().split('\n').pop() as string) };
  } catch (e) {
    const err = e as { status?: number; stdout?: string };
    return { code: err.status ?? -1, report: JSON.parse((err.stdout ?? '').trim().split('\n').pop() as string) };
  }
}

function seedRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'row1', userId: 'u1', type: 'bazi', title: 't',
    birthData: {}, config: {}, summary: {}, createdAt: 1, updatedAt: 1,
    ...overrides,
  };
}

describe('B3603 历史库一致性审计', () => {
  it('锁1：一致时通过（退出码 0），并给出计数', () => {
    const json = JSON.stringify({ lifecycleReport: { ok: 1 } });
    writeFileSync(path.join(full, 'row1.json'), json);
    writeFileSync(store, JSON.stringify({ history: [seedRow({ resultFullRef: 'row1', resultFullBytes: Buffer.byteLength(json) })], updatedAt: 1 }));
    const { code, report } = run();
    expect(code).toBe(0);
    expect(report.ok).toBe(true);
    expect(report.rows).toBe(1);
    expect(report.rowsWithRef).toBe(1);
    expect(report.blobs).toBe(1);
    expect(report.problems).toEqual([]);
  });

  it('锁2：引用指向不存在的 blob → 报 missingBlob，退出码 1', () => {
    writeFileSync(store, JSON.stringify({ history: [seedRow({ resultFullRef: 'ghost', resultFullBytes: 10 })], updatedAt: 1 }));
    const { code, report } = run();
    expect(code).toBe(1);
    expect(report.missingBlob.map((m: { ref: string }) => m.ref)).toEqual(['ghost']);
    expect(report.problems.join(' ')).toContain('blob 缺失');
  });

  it('锁3：孤儿 blob（索引里没有对应行）→ 报 orphanBlobs（磁盘泄漏）', () => {
    writeFileSync(path.join(full, 'orphan1.json'), '{"a":1}');
    writeFileSync(store, JSON.stringify({ history: [], updatedAt: 1 }));
    const { code, report } = run();
    expect(code).toBe(1);
    expect(report.orphanBlobs).toEqual(['orphan1']);
    expect(report.problems.join(' ')).toContain('孤儿 blob');
  });

  it('锁4：字节数不符 / blob 不可解析 → 分别报出（半截文件是真实风险）', () => {
    const good = JSON.stringify({ x: 1 });
    writeFileSync(path.join(full, 'rowA.json'), good);
    writeFileSync(path.join(full, 'rowB.json'), '{"x":');            // 半截 JSON
    writeFileSync(store, JSON.stringify({
      history: [
        seedRow({ id: 'a', resultFullRef: 'rowA', resultFullBytes: Buffer.byteLength(good) + 5 }),
        seedRow({ id: 'b', resultFullRef: 'rowB', resultFullBytes: 5 }),
      ], updatedAt: 1,
    }));
    const { code, report } = run();
    expect(code).toBe(1);
    expect(report.sizeMismatch.map((m: { id: string }) => m.id)).toEqual(['a']);
    expect(report.unparsableBlob.map((m: { id: string }) => m.id)).toEqual(['b']);
  });

  it('锁5：归档行的 blob 已丢失 → 必须报出（否则"找回"是空壳）', () => {
    writeFileSync(store, JSON.stringify({ history: [], updatedAt: 1 }));
    const archivedRow = seedRow({ id: 'arch1', resultFullRef: 'arch1', resultFullBytes: 3 });
    writeFileSync(archive, JSON.stringify({ archivedAt: 2, reason: 'volume', row: archivedRow }) + '\n');
    const { code, report } = run();
    expect(code).toBe(1);
    expect(report.archiveRefMissing.map((m: { id: string }) => m.id)).toEqual(['arch1']);
    expect(report.problems.join(' ')).toContain('空壳');
  });

  it('锁6：残留 .tmp 文件要被点名（写入中断的痕迹）', () => {
    writeFileSync(path.join(full, 'row1.json.tmp'), '{}');
    writeFileSync(store, JSON.stringify({ history: [], updatedAt: 1 }));
    const { report } = run();
    expect(report.problems.join(' ')).toContain('.tmp');
  });
});
