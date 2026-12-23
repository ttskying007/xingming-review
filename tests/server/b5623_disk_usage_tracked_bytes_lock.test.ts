/**
 * B5623 —— **磁盘普查把"ignored 的 707MB"算成了"git 跟踪"**（量纲混用）
 *
 * 现场（改前）：
 *   报告：`分类：… ｜ tracked 1944.9MB ｜ …`，`server 837.4MB [tracked]`
 *   实测：`git ls-files` 全部跟踪文件 **995.1MB**；`server/` 跟踪部分只有 **1MB**，
 *        剩下 836MB 是被 `.gitignore` 挡掉的 `server/data/history_full`（707MB）+ 缓存。
 * 根因：`gitTrackedFileCount('server')` 只回答"目录里有没有跟踪文件"（104 个 .ts），
 * 却拿**整个目录的 du** 去当"跟踪体积" ⇒ 文件级判据解释目录级体积。
 *
 * 本锁：①`server`/`批命`/`tests` 必须是 `tracked+ignored` 并**分开报**；
 * ②分桶跟踪部分之和 ≈ `git ls-files` 实测（±5%，防"判据自己漂"）；
 * ③纯跟踪目录（docs/models）仍是 `tracked`；④补充资料仍是 `ignored`（不可删）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const EVIDENCE_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'b5623-evidence-'));
const ENV = { ...process.env, XMSY_EVIDENCE_DIR: EVIDENCE_DIR };

describe('B5623 磁盘普查跟踪体积', () => {
  it('① 混合目录必须 tracked+ignored 且分开报（server / 批命 / tests）', () => {
    execFileSync(process.execPath, ['scripts/audit_disk_usage.mjs'], { encoding: 'utf8', env: ENV });
    const ev = JSON.parse(fs.readFileSync(path.join(EVIDENCE_DIR, '_tmp_b3842_disk_usage.json'), 'utf8'));
    const get = (n: string) => ev.top.find((e: { name: string }) => e.name === n);
    for (const n of ['server', '批命', 'tests']) {
      const e = get(n);
      expect(e, `${n} 应在 Top 列表`).toBeTruthy();
      expect(e.bucket, `${n} 应为 tracked+ignored`).toBe('tracked+ignored');
      expect(typeof e.trackedMb).toBe('number');
      expect(typeof e.untrackedMb).toBe('number');
      expect(e.trackedMb + e.untrackedMb).toBeGreaterThanOrEqual(e.mb - 0.2);
    }
    // server：跟踪部分必须**远小于**总量（707MB history_full 是 ignored）
    const server = get('server');
    expect(server.trackedMb).toBeLessThan(server.mb * 0.05);
    expect(server.untrackedMb).toBeGreaterThan(500);
  });

  it('② 自洽：分桶跟踪部分 ≈ git ls-files 实测（±5%）', () => {
    execFileSync(process.execPath, ['scripts/audit_disk_usage.mjs'], { encoding: 'utf8', env: ENV });
    const ev = JSON.parse(fs.readFileSync(path.join(EVIDENCE_DIR, '_tmp_b3842_disk_usage.json'), 'utf8'));
    expect(ev.trackedAllMb).toBeGreaterThan(500);
    expect(ev.trackedDriftPct).toBeLessThanOrEqual(5);
    // 与直接实测对拍（独立算一遍）
    const out = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' });
    let bytes = 0;
    for (const f of out.split('\0')) {
      if (!f) continue;
      try { bytes += fs.statSync(f).size; } catch { /* ignore */ }
    }
    expect(Math.abs(ev.trackedAllMb - bytes / 1048576)).toBeLessThan(1);
  });

  it('③ 纯跟踪目录仍 tracked；用户资料仍 ignored', () => {
    execFileSync(process.execPath, ['scripts/audit_disk_usage.mjs'], { encoding: 'utf8', env: ENV });
    const ev = JSON.parse(fs.readFileSync(path.join(EVIDENCE_DIR, '_tmp_b3842_disk_usage.json'), 'utf8'));
    const get = (n: string) => ev.top.find((e: { name: string }) => e.name === n);
    expect(get('docs').bucket).toBe('tracked');
    expect(get('补充资料').bucket).toBe('ignored');
    expect(get('补充资料').trackedMb ?? 0).toBe(0);
  });
});
