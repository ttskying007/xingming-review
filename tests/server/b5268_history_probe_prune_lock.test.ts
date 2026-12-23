/**
 * B5268 —— **探针误写的快照：给工具，但默认不动用户数据**
 *
 * 背景（B5267）：临时探针用 `deviceId:'p'` 绕过 `probe-` 前缀保护，5 个 19.8MB 整盘快照
 * 写进了真实历史库（594MB → 693MB）。根因已修，但**已经写进去的**怎么办？
 *
 * 纪律：历史库是**用户数据目录**（同 `补充资料` 那条红线）⇒ 工具必须：
 *  - 默认 `--dry-run`（只列候选 + 可回收 MB）；
 *  - `--apply` 必须显式给 `--ids=`，且**移走而非删除**（隔离目录 + 索引备份 + 恢复说明）。
 *
 * 本锁在临时目录里验证四条：dry-run 不动文件、缺 ids 报错、apply 只动点名的、可恢复。
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const SCRIPT = 'scripts/history_probe_snapshot_prune.mjs';

function fixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'b5268-'));
  const full = path.join(root, 'history_full');
  fs.mkdirSync(full, { recursive: true });
  const entries = [
    { resultId: 'probeA', title: '男·1996-06-22 12:00', createdAt: 1 },
    { resultId: 'probeB', title: '男·1996-06-22 12:00', createdAt: 2 },
    { resultId: 'realC', title: '女·1984-12-10 10:00', createdAt: 3 },
  ];
  fs.writeFileSync(path.join(root, 'history_data.json'), JSON.stringify({ history: entries, updatedAt: 0 }), 'utf8');
  for (const e of entries) fs.writeFileSync(path.join(full, `${e.resultId}.json`), JSON.stringify({ big: 'x'.repeat(200) }), 'utf8');
  return { root, full, dataFile: path.join(root, 'history_data.json'), quarantine: path.join(root, 'q') };
}

const run = (fx: ReturnType<typeof fixture>, args: string[] = []) => {
  try {
    return {
      code: 0,
      out: execFileSync(process.execPath, [SCRIPT, ...args], {
        encoding: 'utf8', timeout: 60_000, stdio: ['ignore', 'pipe', 'pipe'],
        env: { ...process.env, HISTORY_DATA_FILE: fx.dataFile, HISTORY_FULL_DIR: fx.full, HISTORY_QUARANTINE_DIR: fx.quarantine },
      }),
    };
  } catch (e) {
    return {
      code: (e as { status?: number }).status ?? 1,
      out: String((e as { stdout?: string }).stdout ?? '') + String((e as { stderr?: string }).stderr ?? ''),
    };
  }
};

describe('B5268 探针快照清理工具', () => {
  it('① 默认 dry-run：列出候选但**不动任何文件**', () => {
    const fx = fixture();
    try {
      const r = run(fx);
      expect(r.code).toBe(0);
      expect(r.out).toContain('候选 2 个');
      expect(r.out).toContain('默认 dry-run');
      expect(fs.existsSync(path.join(fx.full, 'probeA.json'))).toBe(true);
      expect(fs.readFileSync(fx.dataFile, 'utf8')).toContain('probeA');
      expect(fs.existsSync(fx.quarantine)).toBe(false);
    } finally { fs.rmSync(fx.root, { recursive: true, force: true }); }
  });

  it('② `--apply` 缺 `--ids=` ⇒ exit 2（默认不批量清）', () => {
    const fx = fixture();
    try {
      const r = run(fx, ['--apply']);
      expect(r.code).toBe(2);
      expect(r.out).toContain('必须同时给 --ids=');
    } finally { fs.rmSync(fx.root, { recursive: true, force: true }); }
  });

  it('③ `--apply --ids=probeA`：移走点名的那一个，真实条目不受影响，且留了索引备份', () => {
    const fx = fixture();
    try {
      const r = run(fx, ['--apply', '--ids=probeA']);
      expect(r.code).toBe(0);
      expect(fs.existsSync(path.join(fx.full, 'probeA.json'))).toBe(false);   // 已移走
      expect(fs.existsSync(path.join(fx.full, 'realC.json'))).toBe(true);     // 真实条目仍在
      expect(fs.existsSync(path.join(fx.full, 'probeB.json'))).toBe(true);    // 没点名的仍在
      const idx = fs.readFileSync(fx.dataFile, 'utf8');
      expect(idx).not.toContain('"probeA"');
      expect(idx).toContain('realC');
      const q = fs.readdirSync(fx.quarantine, { recursive: true }) as string[];
      expect(q.some((n) => String(n).includes('probeA.json'))).toBe(true);    // 隔离而非删除
      expect(q.some((n) => String(n).includes('history_data.index.bak.json'))).toBe(true);
      expect(r.out).toContain('恢复方法');
    } finally { fs.rmSync(fx.root, { recursive: true, force: true }); }
  });

  it('④ 不认识的 id ⇒ exit 2（防手抖误传）', () => {
    const fx = fixture();
    try {
      const r = run(fx, ['--apply', '--ids=realC']);
      expect(r.code).toBe(2);
      expect(r.out).toContain('不在候选里');
      expect(fs.existsSync(path.join(fx.full, 'realC.json'))).toBe(true);
    } finally { fs.rmSync(fx.root, { recursive: true, force: true }); }
  });
});
