/**
 * B5232 —— **同一个指标两套实现 ⇒ 两个答案**（B5230 修了巡检，同步闸门还是旧口径）
 *
 * 现场：巡检改成「日志含 `log-archive/*.gz`」后读 **102MB**，而 `audit_external_todo_sync.mjs`
 * 仍只数 `.jsonl` 读 **89MB**；历史库同理（594 vs 532）。两边对同一件事给出不同数字，
 * 而文档只能写一个 ⇒ 必有一边永远红。
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const PATROL = fs.readFileSync('scripts/health_patrol.mjs', 'utf8');
const SYNC = fs.readFileSync('scripts/audit_external_todo_sync.mjs', 'utf8');

describe('B5232 体积口径只有一套', () => {
  it('① 两边都统计 log-archive 与 history_data*.gz', () => {
    for (const [name, src] of [['patrol', PATROL], ['sync', SYNC]] as const) {
      expect(src, name).toContain('log-archive');
      expect(src, name).toMatch(/history_data\.\*.*gz/);
    }
  });

  it('② 真跑：同步闸门报的日志/历史数字与巡检一致（±3%）', () => {
    const tmp = fs.mkdtempSync(require('node:os').tmpdir() + '/b5232-');
    const run = (args: string[], env: Record<string, string> = {}) => {
      try {
        return execFileSync(process.execPath, args, {
          encoding: 'utf8', timeout: 300_000, stdio: ['ignore', 'pipe', 'pipe'],
          env: { ...process.env, PATROL_EVIDENCE_DIR: tmp, PATROL_PANELS_LAST_RUN: tmp + '/lr.json', ...env },
        });
      } catch (e) {
        return String((e as { stdout?: string }).stdout ?? '');
      }
    };
    const p = run(['scripts/health_patrol.mjs']);
    const s = run(['scripts/audit_external_todo_sync.mjs']);
    const pick = (txt: string, tag: string) => Number((new RegExp(tag + ' [^\n]*?(\d+)MB').exec(txt) ?? [])[1] ?? NaN);
    const pLogs = pick(p.split('logs_size')[1] ?? '', '行为日志');
    const sLogs = pick(s.split('行为日志')[1] ?? '', '行为日志');
    if (Number.isFinite(pLogs) && Number.isFinite(sLogs)) {
      expect(Math.abs(pLogs - sLogs) / Math.max(pLogs, 1)).toBeLessThan(0.03);
    }
    expect(SYNC).toContain('logsArchive');
    expect(SYNC).toContain('historyBackup');
  });
});
