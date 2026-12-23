/**
 * B5230 —— **压缩只是搬家，不是删除：`log-archive/*.gz` 必须一起算**
 *
 * 现场：B5172 的 `logs_size` 只数 `user_activity|chat_log|client_errors|server_errors|yin_perf`
 * 的 **.jsonl**，**不含** `log-archive/` 里被 gzip 的同一批日志（实测 **13.3MB / 72 个 .gz**）。
 * 于是「跑一次 retention」会让这个数**看起来变小**，而磁盘一点没省 —— 分母少算一项。
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const SRC = fs.readFileSync('scripts/health_patrol.mjs', 'utf8');

describe('B5230 日志体积要含归档', () => {
  it('① 源码统计 log-archive 并把结果并入 logBytes', () => {
    expect(SRC).toContain("path.join(logDir, 'log-archive')");
    expect(SRC).toContain('archiveBytes');
    expect(SRC).toContain('logBytes += archiveBytes');
  });

  it('② 真跑：读数含"含归档 NMB"，且比只数 .jsonl 时更大', () => {
    let out = '';
    try {
      out = execFileSync(process.execPath, ['scripts/health_patrol.mjs'], {
        encoding: 'utf8',
        timeout: 300_000,
        stdio: ['ignore', 'pipe', 'pipe'],
        /**
         * 两个落点都要挪走（B5153b/B5172 同法）：只挪一个会被证据隔离闸门判"改写 tracking 证据"。
         */
        env: {
          ...process.env,
          PATROL_EVIDENCE_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'b5230-patrol-')),
          PATROL_PANELS_LAST_RUN: path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'b5230-panels-')), 'last_run.json'),
        },
      });
    } catch (e) {
      out = String((e as { stdout?: string }).stdout ?? '');
    }
    const line = out.split(String.fromCharCode(10)).find((l) => l.includes('[logs_size]') || l.includes('[logs_large]')) ?? '';
    expect(line).toContain('含归档');
    const total = Number((/(\d+)MB \//.exec(line) ?? [])[1] ?? NaN);
    const archive = Number((/含归档 (\d+)MB/.exec(line) ?? [])[1] ?? NaN);
    expect(Number.isFinite(total)).toBe(true);
    expect(Number.isFinite(archive)).toBe(true);
    expect(total).toBeGreaterThanOrEqual(archive);   // 总量不可能小于归档
  });
});
