/**
 * B3842 — 磁盘占用普查（分类报告）与占比预警
 *
 * 起因：`verify:prod` / `patrol:health` 只看 `freeMb < 500`，而现场 **已用 89.9% / 剩 37GB** 时全绿；
 * 且"剩余空间被谁占着"从来没有一份能自己更新的清单。实测：
 * `补充资料` **16.1GB（gitignored 古籍 PDF，用户资料）**、`docs` 412MB（1,320 个跟踪文件）、
 * `server` 394MB（其中 `history_full/*.json` 249MB **被 git 跟踪**）、`node_modules` 872MB、`dist` 177MB。
 *
 * 核心安全判据：**分桶不能把"看起来能删"的东西判成 regenerable**。
 * 第一版按目录名白名单判定，把 `temp_dading_zip`（**29 个 git 跟踪文件**）判成 `regenerable` ⇒ 加"跟踪文件数"维度。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const SRC = fs.readFileSync('scripts/audit_disk_usage.mjs', 'utf8');
/** B5576：测试跑闸门时证据进临时目录，不改写仓库内已跟踪的证据文件。 */
const EVIDENCE_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'b3842-evidence-'));
const ENV = { ...process.env, XMSY_EVIDENCE_DIR: EVIDENCE_DIR };

describe('B3842 磁盘占用普查', () => {
  it('锁1：分桶顺序——跟踪文件数优先，"可重建"只是名字白名单', () => {
    // 顺序：trackedFiles>0 → regenerable+tracked / （跟踪体积≥99% 才 tracked，否则 tracked+ignored）；
    // 否则 REGENERABLE → regenerable；否则 ignored（B5623：文件数判据升级为体积比例）
    expect(SRC).toContain("if (trackedFiles > 0) {");
    expect(SRC).toContain("if (REGENERABLE.has(name)) return 'regenerable+tracked';");
    expect(SRC).toContain("const mostlyTracked = totalMb > 0 && trackedMb >= totalMb * 0.99;");
    expect(SRC).toContain("return mostlyTracked ? 'tracked' : 'tracked+ignored';");
    expect(SRC).toContain('if (REGENERABLE.has(name)) return \'regenerable\'; // node_modules 也被 gitignore，但它是可重建缓存');
    expect(SRC).toContain("if (ignored) return 'ignored';");
    expect(SRC).toContain('const trackedFiles = gitTrackedFileCount(name);');
  });

  it('锁2：真实跑一遍——证据里 `补充资料` 必须是 ignored（绝不可被判成可重建）', () => {
    execFileSync(process.execPath, ['scripts/audit_disk_usage.mjs'], { encoding: 'utf8', env: ENV });
    const ev = JSON.parse(fs.readFileSync(path.join(EVIDENCE_DIR, '_tmp_b3842_disk_usage.json'), 'utf8'));
    expect(typeof ev.disk.freeMb).toBe('number');
    expect(typeof ev.disk.usedPct).toBe('number');
    const top = ev.top.find((e: { name: string }) => e.name === '补充资料');
    expect(top, '补充资料 应在 Top 列表里（用户资料，最大一块）').toBeTruthy();
    expect(top.bucket).toBe('ignored');
    // dist 主体可重建、但 index.html/sw.js 被跟踪 ⇒ 必须体现"两者都有"
    const dist = ev.top.find((e: { name: string }) => e.name === 'dist');
    expect(dist.bucket).toBe('regenerable+tracked');
    expect(ev.note).toContain('不自动删');
  });

  it('锁3：`--check` 越界才 exit 1（阈值可 env 覆盖，行为锁）', () => {
    // 想办法让它必然越界：min-free 设成一个不可能达到的值
    let code = 0;
    try {
      execFileSync(process.execPath, ['scripts/audit_disk_usage.mjs', '--check'], {
        encoding: 'utf8',
        stdio: 'pipe',
        // B4904：本文件其后 readFileSync 了 health_patrol.mjs（证据隔离闸门按 ±N 行窗口判定），
        // 这里显式传 PATROL_PANELS_LAST_RUN 指向不存在的 fixtures 路径 —— 与其它 patrol 锁同口径
        env: { PATROL_PANELS_LAST_RUN: 'tests/fixtures/_tmp_absent_panels.json', ...ENV, DISK_MIN_FREE_MB: String(1024 * 1024 * 1024) },
      });
    } catch (e) {
      code = (e as { status?: number }).status ?? 1;
    }
    expect(code).toBe(1);
  });

  it('锁4：巡检接上占比预警（阈值 92%，不动 freeMb 的 FAIL 语义）', () => {
    const patrol = fs.readFileSync('scripts/health_patrol.mjs', 'utf8');
    expect(patrol).toContain("diskUsedPct: Number(process.env.PATROL_DISK_USED_PCT || 92),");
    expect(patrol).toContain("add('warn', 'disk_used_pct'");
    expect(patrol).toMatch(/add\(\s*'warn',\s*'disk_low'/); // B5065：<500MB 降为 WARN（450–570MB 是正常波动带，FAIL 会让 preflight 红绿交替）
    expect(patrol).toMatch(/add\(\s*'fail',\s*'disk_critical'/); // 真正的写盘危险在 <200MB
  });
});
