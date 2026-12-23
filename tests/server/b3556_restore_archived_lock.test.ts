import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/**
 * B3556 — 归档记录必须**可一键找回**（B3554 只做了"归档"，恢复手段此前是手写脚本）
 *
 * 本锁跑真脚本、真文件：归档 2 条 → dry-run 不写盘 → --apply 写回 → 再跑幂等不重复。
 */
let dir = '';
const KEY = 'HISTORY_DATA_FILE';
const ARCH = 'HISTORY_ARCHIVE_FILE';
const backup: Record<string, string | undefined> = {};

const run = (extra: string[] = []) => {
  const out = execFileSync(process.execPath, ['--experimental-strip-types', 'scripts/restore_history_archived.mjs', ...extra], {
    encoding: 'utf8', env: { ...process.env },
  });
  return JSON.parse(out.slice(out.indexOf('{')));
};

beforeEach(() => {
  backup[KEY] = process.env[KEY]; backup[ARCH] = process.env[ARCH];
  dir = mkdtempSync(join(tmpdir(), 'b3556-'));
  process.env[KEY] = join(dir, 'history_data.json');
  process.env[ARCH] = join(dir, 'history_archive.jsonl');
  writeFileSync(process.env[KEY], JSON.stringify({ history: [{ id: 'kept', userId: 'u1', type: 'bazi', title: 'kept', createdAt: 1 }], updatedAt: 1 }), 'utf8');
  writeFileSync(process.env[ARCH], [
    JSON.stringify({ archivedAt: 10, reason: 'volume', row: { id: 'a1', userId: 'u1', type: 'bazi', title: 'A1', createdAt: 2 } }),
    JSON.stringify({ archivedAt: 11, reason: 'count>100', row: { id: 'a2', userId: 'u2', type: 'bazi', title: 'A2', createdAt: 3 } }),
    '',
  ].join('\n'), 'utf8');
});

afterEach(() => {
  try { rmSync(dir, { recursive: true, force: true }); } catch { /* 忽略 */ }
  for (const k of [KEY, ARCH]) {
    if (backup[k] === undefined) delete process.env[k]; else process.env[k] = backup[k];
  }
});

describe('B3556 归档恢复脚本', () => {
  it('锁1：dry-run 只报告不写盘', () => {
    const r = run();
    expect(r.ok).toBe(true);
    expect(r.mode).toBe('dry-run');
    expect(r.restorable).toBe(2);
    const store = JSON.parse(readFileSync(process.env[KEY]!, 'utf8'));
    expect(store.history.map((h: { id: string }) => h.id)).toEqual(['kept']);
  });

  it('锁2：--apply --ids=a1 只写回指定 id，且保留原有行', () => {
    const r = run(['--ids=a1', '--apply']);
    expect(r.restorable).toBe(1);
    const store = JSON.parse(readFileSync(process.env[KEY]!, 'utf8'));
    expect(store.history.map((h: { id: string }) => h.id).sort()).toEqual(['a1', 'kept']);
  });

  it('锁3：幂等 —— 重复 apply 不产生重复行；--user 过滤生效', () => {
    run(['--apply']);
    const again = run(['--apply']);
    expect(again.restorable).toBe(0);
    expect(again.skippedAlreadyInStore.sort()).toEqual(['a1', 'a2']);
    const store = JSON.parse(readFileSync(process.env[KEY]!, 'utf8'));
    expect(store.history.map((h: { id: string }) => h.id).sort()).toEqual(['a1', 'a2', 'kept']);
    // --user 过滤
    const byUser = run(['--user=u2']);
    expect(byUser.matched).toBe(1);
  });
});

import { existsSync as _exists, readdirSync as _readdir } from 'node:fs';
import { describe as _d, it as _i, expect as _e } from 'vitest';

/**
 * B3556 补：归档默认路径必须**跟随 store**（否则测试/多环境会把归档写进生产目录）
 * 实测事故：`history.test.ts` 的裁剪把 58.7MB 测试垃圾写进了真实 `server/data/history_archive.jsonl`。
 */
_d('B3556 归档路径隔离', () => {
  _i('默认归档位于 store 同目录（<store>.archive.jsonl），不落 server/data', async () => {
    const dir2 = mkdtempSync(join(tmpdir(), 'b3556p-'));
    const store2 = join(dir2, 'store.json');
    const prevData = process.env.HISTORY_DATA_FILE;
    const prevArch = process.env.HISTORY_ARCHIVE_FILE;
    process.env.HISTORY_DATA_FILE = store2;
    delete process.env.HISTORY_ARCHIVE_FILE;
    writeFileSync(store2, JSON.stringify({ history: [], updatedAt: 0 }), 'utf8');
    try {
      const src = readFileSync('server/routes/history.ts', 'utf8');
      _e(src).toContain('process.env.HISTORY_ARCHIVE_FILE ?? `${historyFilePath()}.archive.jsonl`');
      // 真跑：脚本在无 ARCH 环境变量时应到 store 旁边找
      const out = execFileSync(process.execPath, ['--experimental-strip-types', 'scripts/restore_history_archived.mjs'], {
        encoding: 'utf8', env: { ...process.env },
      });
      const r = JSON.parse(out.slice(out.indexOf('{')));
      _e(r.archivePath).toBe(`${store2}.archive.jsonl`);
      _e(r.archivePath.includes('server/data')).toBe(false);
    } finally {
      if (prevData === undefined) delete process.env.HISTORY_DATA_FILE; else process.env.HISTORY_DATA_FILE = prevData;
      if (prevArch === undefined) delete process.env.HISTORY_ARCHIVE_FILE; else process.env.HISTORY_ARCHIVE_FILE = prevArch;
    }
  });
});
