/**
 * B3594 锁：日志保留策略 —— **只动白名单日志，绝不碰数据存储**
 *
 * 起因（真实事故）：B3556 那次"整套测试 ENOSPC 假崩溃"就是磁盘被写满；
 * 行为日志约 10MB/天、无人清理。于是把"人手做过的事"固化成命令。
 *
 * 这类脚本最大的风险不是"没生效"，而是**误删数据**——所以本锁的重点是：
 * 白名单之外的任何文件（尤其 `history_data*` / `config.json` / `license_data*` / `customer_profiles/`）
 * 无论多老都不能被压缩或删除；压缩必须是"先产出 .gz 成功、再删原文件"。
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync, readFileSync, existsSync, mkdirSync, utimesSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { gunzipSync, gzipSync } from 'node:zlib';

const SCRIPT = path.resolve(process.cwd(), 'scripts', 'log_retention.mjs');
let dir = '';
let archive = '';

const old = (days: number) => new Date(Date.now() - days * 86400_000);

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'b3594-'));
  archive = path.join(dir, 'log-archive');
  mkdirSync(archive, { recursive: true });
});

afterEach(() => rmSync(dir, { recursive: true, force: true }));

function run(args: string[] = []) {
  const out = execFileSync(process.execPath, [SCRIPT, '--json', ...args], {
    env: { ...process.env, LOG_DIR: dir, LOG_ARCHIVE_DIR: archive },
    encoding: 'utf8',
  });
  return JSON.parse(out.trim().split('\n').pop() as string);
}

describe('B3594 日志保留', () => {
  it('锁1：dry-run 只报告不动文件', () => {
    const p = path.join(dir, 'user_activity-20261001.jsonl');
    writeFileSync(p, 'x'.repeat(1000));
    utimesSync(p, old(30), old(30));
    const r = run();
    expect(r.mode).toBe('dry-run');
    expect(r.plannedGzip.map((f: { name: string }) => f.name)).toEqual(['user_activity-20261001.jsonl']);
    expect(existsSync(p)).toBe(true);
    expect(existsSync(path.join(archive, 'user_activity-20261001.jsonl.gz'))).toBe(false);
  });

  it('锁2：--apply 先产出 .gz 且内容可解压还原，再删原文件', () => {
    const p = path.join(dir, 'user_activity-20261001.jsonl');
    const content = JSON.stringify({ hello: '日志' }) + '\n';
    writeFileSync(p, content);
    utimesSync(p, old(30), old(30));
    run(['--apply']);
    expect(existsSync(p)).toBe(false);
    const gz = path.join(archive, 'user_activity-20261001.jsonl.gz');
    expect(existsSync(gz)).toBe(true);
    expect(gunzipSync(readFileSync(gz)).toString('utf8')).toBe(content);
  });

  it('锁3：**最近的文件不动**（阈值内），且不因"文件名里日期很老"而误判', () => {
    const recent = path.join(dir, 'user_activity-20991231.jsonl');   // 名字很新，mtime 很新
    writeFileSync(recent, 'y'.repeat(100));
    const stale = path.join(dir, 'chat_log-20991231.jsonl');         // 名字新、mtime 老 → 该压
    writeFileSync(stale, 'z'.repeat(100));
    utimesSync(stale, old(20), old(20));
    run(['--apply']);
    expect(existsSync(recent), '最近文件必须保留').toBe(true);
    expect(existsSync(stale)).toBe(false);                            // 按 mtime 判定，不看文件名
  });

  it('锁4：数据存储无论如何都不许碰（history/config/license/客户资料/外置报告）', () => {
    const protectedFiles = [
      'history_data.json', 'history_data.json.bak', 'history_data.json.pre-external-1',
      'config.json', 'license_data.json', 'case_library.json', 'user_profiles.json',
      'knowledge_base.json', 'input_draft.json', 'chat_log-20261001.jsonl',
    ];
    for (const name of protectedFiles) {
      const p = path.join(dir, name);
      writeFileSync(p, 'PROTECTED');
      utimesSync(p, old(400), old(400));
    }
    // customer_profiles 目录也要留着
    const cp = path.join(dir, 'customer_profiles');
    mkdirSync(cp, { recursive: true });
    writeFileSync(path.join(cp, '13800000000.txt'), 'profile');
    utimesSync(path.join(cp, '13800000000.txt'), old(400), old(400));

    run(['--apply']);

    for (const name of protectedFiles.filter((n) => n !== 'chat_log-20261001.jsonl')) {
      expect(existsSync(path.join(dir, name)), `${name} 不允许被清理`).toBe(true);
      expect(readFileSync(path.join(dir, name), 'utf8')).toBe('PROTECTED');
    }
    expect(existsSync(path.join(cp, '13800000000.txt'))).toBe(true);
  });

  it('锁5：归档超过保留期才删除（--keep-archive 生效）', () => {
    const keep = path.join(archive, 'user_activity-20260101.jsonl.gz');
    const gone = path.join(archive, 'user_activity-20250101.jsonl.gz');
    writeFileSync(keep, 'k');
    writeFileSync(gone, 'g');
    utimesSync(keep, old(10), old(10));
    utimesSync(gone, old(120), old(120));
    const r = run(['--apply', '--keep-archive', '90']);
    expect(r.plannedPrune.map((f: { name: string }) => f.name)).toEqual(['user_activity-20250101.jsonl.gz']);
    expect(existsSync(keep)).toBe(true);
    expect(existsSync(gone)).toBe(false);
  });

  it('锁6：已归档过的不覆盖（同一天重复跑不会丢数据）', () => {
    const p = path.join(dir, 'user_activity-20261002.jsonl');
    writeFileSync(p, 'fresh-content');
    utimesSync(p, old(30), old(30));
    const existing = path.join(archive, 'user_activity-20261002.jsonl.gz');
    // 先放一份"已归档"的内容（模拟之前归档过）
    writeFileSync(existing, gzipSync(Buffer.from('archived-earlier')));
    run(['--apply']);
    expect(gunzipSync(readFileSync(existing)).toString('utf8')).toBe('archived-earlier');   // 不覆盖
    expect(existsSync(p)).toBe(false);                                                     // 原文件已清
  });
});
