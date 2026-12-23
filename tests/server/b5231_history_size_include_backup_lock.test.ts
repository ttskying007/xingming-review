/**
 * B5231 —— **历史相关的"备份 gz"也要算**（B5230 同族：搬家/备份没算）
 *
 * 实测（2026-11-28）：`history_data.json.bak.gz` 15.5MB + `history_data.json.pre-external-*.gz` 14.5MB
 * + `history_data.pre-restore.gz` 12.0MB = **42MB**；而 `history_size` 只数 `history_full/`（532MB）
 * ⇒ 报告值**少 42MB**（含备份应为 594MB）。
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const SRC = fs.readFileSync('scripts/health_patrol.mjs', 'utf8');

describe('B5231 历史库体积要含备份 gz', () => {
  it('① 源码统计 history_data*.gz 并并入 bytes', () => {
    expect(SRC).toContain('^history_data.*' + String.fromCharCode(92) + '.gz$');   // 转义必须真转义（B5231 自己踩过：heredoc 把 \. 吃成 .）
    expect(SRC).toContain('backupBytes');
    expect(SRC).toContain('bytes += backupBytes');
  });

  it('② 真跑：读数含"含备份 gz NMB"', () => {
    let out = '';
    try {
      out = execFileSync(process.execPath, ['scripts/health_patrol.mjs'], {
        encoding: 'utf8',
        timeout: 300_000,
        stdio: ['ignore', 'pipe', 'pipe'],
        env: {
          ...process.env,
          PATROL_EVIDENCE_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'b5231-patrol-')),
          PATROL_PANELS_LAST_RUN: path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'b5231-p-')), 'last_run.json'),
        },
      });
    } catch (e) {
      out = String((e as { stdout?: string }).stdout ?? '');
    }
    const line = out.split(String.fromCharCode(10)).find((l) => l.includes('[history_size]') || l.includes('[history_large]')) ?? '';
    expect(line).toContain('含备份 gz');
    const total = Number((/(\d+)MB \//.exec(line) ?? [])[1] ?? NaN);
    const backup = Number((/含备份 gz (\d+)MB/.exec(line) ?? [])[1] ?? NaN);
    expect(total).toBeGreaterThanOrEqual(backup);
  });
});
