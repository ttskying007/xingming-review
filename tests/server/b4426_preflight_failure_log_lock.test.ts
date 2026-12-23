/**
 * B4426 —— preflight 失败时**证据落盘**（B4425 那次返 1 却无从归因）
 *
 * 现场：`npm run preflight -- --skip-build` 返回 **1**、`grep -c ❌` = 2，
 * 而输出被我重定向进 `_tmp_bp.log` 后**当场 rm** ⇒ 两次重跑全绿，再也说不出第一次为什么红。
 *
 * 处置：`scripts/lib/preflight_log.mjs`（`failureLogName` / `buildFailureLog` /
 * `writeFailureLog` / `pruneFailureLogs`），preflight 失败分支调用它并打印路径。
 *
 * 判据：
 *  ① 正文包含失败步骤标签 + 完整输出 + 各步汇总（缺一不可）；
 *  ② 文件名带时间戳且**字典序 = 时间序**（prune 依赖此性质）；
 *  ③ prune 只留最近 N 份，且**不碰**非本前缀文件（`server_errors-*.jsonl` 之类绝不能被误删）；
 *  ④ **反证**：接线断了（preflight.mjs 不再调用 writeFailureLog）⇒ 立刻红。
 */
import { describe, it, expect, afterAll } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { failureLogName, buildFailureLog, writeFailureLog, pruneFailureLogs, LOG_PREFIX } from '../../scripts/lib/preflight_log.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'b4426-'));
afterAll(() => { try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* ignore */ } });

describe('B4426 preflight 失败留档', () => {
  it('① 正文含标签 + 输出 + 各步汇总', () => {
    const text = buildFailureLog({
      label: '构建新鲜度闸门',
      output: 'dist 落后于 HEAD：abc123',
      steps: [{ label: 'tsc', ok: true, ms: 1200 }, { label: '构建新鲜度闸门', ok: false, ms: 300 }],
      argv: ['--skip-build'],
    });
    expect(text).toContain('preflight 失败：构建新鲜度闸门');
    expect(text).toContain('dist 落后于 HEAD：abc123');
    expect(text).toContain('✓ tsc  1.2s');
    expect(text).toContain('✗ 构建新鲜度闸门  0.3s');
    expect(text).toContain('--skip-build');
  });

  it('② 文件名带时间戳，且字典序 = 时间序', () => {
    const a = failureLogName(new Date('2026-11-13T01:00:00Z'));
    const b = failureLogName(new Date('2026-11-13T02:00:00Z'));
    expect(a.startsWith(LOG_PREFIX)).toBe(true);
    expect([b, a].sort()).toEqual([a, b]);
  });

  it('③ prune 只留最近 N 份，且不碰非本前缀文件', () => {
    for (let i = 0; i < 5; i += 1) {
      writeFailureLog({
        label: `step-${i}`, output: 'x', steps: [], argv: [],
        dir, at: new Date(Date.UTC(2026, 10, 13, 0, i)),
      });
    }
    const foreign = path.join(dir, 'server_errors-2026-11-13.jsonl');
    fs.writeFileSync(foreign, '{"keep":true}\n');
    const dropped = pruneFailureLogs(dir, 2);
    expect(dropped.length).toBe(3);
    const left = fs.readdirSync(dir).filter((f) => f.startsWith(LOG_PREFIX));
    expect(left.length).toBe(2);
    expect(left.some((f) => f.includes('04'))).toBe(true); // 最新一份保留
    expect(fs.existsSync(foreign)).toBe(true);             // 别人的日志文件不许动
  });

  it('⑤ 未知参数必须 exit 2（不许静默忽略后照样全绿）', () => {
    const src = fs.readFileSync('scripts/preflight.mjs', 'utf8');
    expect(src).toContain("assertKnownFlags(process.argv, ['--with-tests', '--skip-build']");
    // 行为级：真跑一次带假参数，必须 2（且不应跑到任何门禁）
    const r = spawnSync(process.execPath, ['scripts/preflight.mjs', '--bogus-step'], { encoding: 'utf8' });
    expect(r.status).toBe(2);
    expect(`${r.stdout}${r.stderr}`).toContain('未知参数');
  });

  it('④ 反证：preflight.mjs 必须真的调用 writeFailureLog 且打印路径', () => {
    const src = fs.readFileSync('scripts/preflight.mjs', 'utf8');
    expect(src).toContain('writeFailureLog(');
    expect(src).toContain('pruneFailureLogs(');
    expect(src).toContain('失败日志已保存');
    // 不许把留档放在"成功路径"里充数：调用点必须在 catch 分支（`summarize(false)` 之前）
    const failIdx = src.indexOf('summarize(false)');
    const callIdx = src.indexOf('writeFailureLog(');
    expect(callIdx).toBeGreaterThan(-1);
    expect(callIdx).toBeLessThan(failIdx);
  });
});
