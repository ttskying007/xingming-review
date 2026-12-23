/**
 * B3661 锁：历史库自检**必须把"归档保留的 blob"算作在用**（否则假失败）
 *
 * 实测踩到（2026-10-25 03:25）：`verify:prod` 判「历史库自洽 5/6」，报 2 个"孤儿 blob"。
 * 查下去：那 2 个 blob 属于**被体积裁剪归档**的行（`history_data.json.archive.jsonl` 里的 row 带 resultFullRef）。
 * 而 B3587 的设计明确写着「**归档/裁剪不删 blob**」，目的是让 `restore:history` 能拿回完整全文。
 * 于是 audit 把"有意保留的 blob"当孤儿 → **检查器自己错了**，还让部署自证假失败。
 *
 * 本锁用临时 store 覆盖两个方向：
 *   ① 归档行 + 它的 blob → 必须**通过**（不算孤儿）
 *   ② 既不在索引、也不在归档的 blob → 必须**报孤儿**（不许因为放宽了 ①就把②也放过）
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = process.cwd();
const SCRIPT = path.join(ROOT, 'scripts', 'audit_history_store.mjs');

const runAudit = (env: Record<string, string>) => {
  try {
    const out = execFileSync(process.execPath, [SCRIPT, '--json'], {
      cwd: ROOT, encoding: 'utf8', env: { ...process.env, ...env },
    });
    return { code: 0, json: JSON.parse(out.trim().split('\n').pop() as string) };
  } catch (e) {
    const err = e as { status?: number; stdout?: string };
    const raw = String(err.stdout ?? '').trim().split('\n').pop() ?? '{}';
    let json: unknown = null;
    try { json = JSON.parse(raw); } catch { /* 保留 null */ }
    return { code: err.status ?? -1, json: json as Record<string, unknown> | null };
  }
};

describe('B3661 历史库自检与归档', () => {
  it('锁1：归档行保留的 blob 不算孤儿 → 审计通过（这正是 verify:prod 假失败的根因）', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'b3661a-'));
    const store = path.join(dir, 'history_data.json');
    const full = path.join(dir, 'history_full');
    const archive = `${store}.archive.jsonl`;
    fs.mkdirSync(full, { recursive: true });
    // 索引里 1 行（活跃），归档里 1 行（体积裁剪），两个 blob 都在
    fs.writeFileSync(store, JSON.stringify({
      history: [{ id: 'live1', userId: 'u', type: 'yin', title: 't', createdAt: 1, updatedAt: 1, resultFullRef: 'live1', resultFullBytes: 2 }],
      updatedAt: 1,
    }), 'utf8');
    fs.writeFileSync(path.join(full, 'live1.json'), '{}', 'utf8');
    fs.writeFileSync(path.join(full, 'arch1.json'), '{}', 'utf8');
    fs.writeFileSync(archive, JSON.stringify({ archivedAt: 1, reason: 'volume', row: { id: 'arch1', resultFullRef: 'arch1', resultFullBytes: 2 } }) + '\n', 'utf8');

    const r = runAudit({ HISTORY_DATA_FILE: store, HISTORY_FULL_DIR: full, HISTORY_ARCHIVE_FILE: archive });
    expect(r.code).toBe(0);
    expect((r.json as { orphanBlobs?: unknown[] })?.orphanBlobs ?? []).toEqual([]);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('锁2（反证）：既不在索引也不在归档的 blob 仍必须被报孤儿（放宽①不能放过②）', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'b3661b-'));
    const store = path.join(dir, 'history_data.json');
    const full = path.join(dir, 'history_full');
    const archive = `${store}.archive.jsonl`;
    fs.mkdirSync(full, { recursive: true });
    fs.writeFileSync(store, JSON.stringify({ history: [], updatedAt: 1 }), 'utf8');
    fs.writeFileSync(path.join(full, 'ghost.json'), '{}', 'utf8');
    fs.writeFileSync(archive, '', 'utf8');

    const r = runAudit({ HISTORY_DATA_FILE: store, HISTORY_FULL_DIR: full, HISTORY_ARCHIVE_FILE: archive });
    expect(r.code).toBe(1);
    expect((r.json as { orphanBlobs?: string[] })?.orphanBlobs ?? []).toContain('ghost');
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('锁3：源码级——孤儿判定必须在归档扫描之后，且同时排除索引 ref 与归档 ref', () => {
    const src = fs.readFileSync(SCRIPT, 'utf8');
    const archiveIdx = src.indexOf('archivedRefs');
    const orphanIdx = src.indexOf('report.orphanBlobs.push');
    expect(archiveIdx).toBeGreaterThan(-1);
    expect(orphanIdx).toBeGreaterThan(archiveIdx);
    expect(src).toContain('refInUse.has(id) || archivedRefs.has(id)');
  });
});
