/**
 * B5627 —— **巡检汇总行「先完备、后判定」**（B5626 helper 的落地）
 *
 * 现场：`health_patrol` / `prod_log_patrol` 的汇总行把五类（ok/warn/fail/na/accepted）
 * 拼成一行打印，**却没有做加法** —— 一旦新增档位或某个 `level` 拼错，
 * 那一项就从汇总里静默消失，而退出码只看 `fail`（=0）⇒ 假绿。
 *
 * 本锁：①两个巡检都 import `bucket_arithmetic`（单一真源）；
 * ②跑 `prod_log_patrol`（夹具，不押当天日志）汇总行各类之和 == 总数；②b 有 FAIL 时算术也成立；
 * ③`health_patrol` 快照带 `arithmeticOk`；
 * ④反证：helper 本身对"少一类"必须 ok=false（b5626 已锁，这里再钉一次调用点）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { bucketArithmetic } from '../../scripts/lib/bucket_arithmetic.mjs';

/**
 * B5630 —— **算术锁不许押当天日志**。
 *
 * 原来 ② 直接 `execFileSync(node scripts/prod_log_patrol.mjs)`：只要真实 `prod.log` 里
 * 有一个 FAIL（例如"非优雅结束 1 次"，这是真实世界随时会发生的事），`execFileSync` 就抛，
 * 于是**"汇总行算术"这条锁因与它无关的原因变红**（实测 2026-12-10 撞上）。
 * 现在：给**夹具**（确定性输入），并显式断言"有 FAIL 时算术也成立"。
 */
const T = (offsetMs: number) => `[${new Date(Date.now() - 3600_000 + offsetMs).toISOString()}] `;

function fixture(lines: string[]): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'b5627-'));
  const f = path.join(dir, 'prod.log');
  fs.writeFileSync(f, lines.join('\n'), 'utf8');
  return f;
}

const runPatrol = (file: string): { code: number | null; out: string } => {
  const r = spawnSync(process.execPath,
    ['scripts/prod_log_patrol.mjs', '--file', file, '--hours', '24'],
    { encoding: 'utf8', timeout: 240_000 });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
};

const summaryLine = (out: string) => out.split(String.fromCharCode(10)).find((l) => l.startsWith('汇总：')) ?? '';
const parseSummary = (line: string) => ({
  nums: [...line.matchAll(/(?:fail|warn|na|ok) (\d+)/g)].map((m) => Number(m[1])),
  total: Number(/共 (\d+) 项/.exec(line)?.[1]),
});

describe('B5627 巡检汇总算术', () => {
  it('① 两个巡检都接 bucket_arithmetic（单一真源）', () => {
    for (const f of ['scripts/health_patrol.mjs', 'scripts/prod_log_patrol.mjs']) {
      const src = fs.readFileSync(f, 'utf8');
      expect(src, `${f} 未接 helper`).toContain("from './lib/bucket_arithmetic.mjs'");
      expect(src).toContain('bucketArithmetic(');
    }
  });

  it('② 跑 prod_log_patrol（夹具）：汇总行各类之和 == 总数', () => {
    const f = fixture([
      T(0) + '[config] 环境: production',
      T(20) + 'Fullstack server booted on port 3000',
      T(60) + '[shutdown] 收到 restart:prod：停止接收新请求',
    ]);
    const { code, out } = runPatrol(f);
    expect(code, out).toBe(0);
    const line = summaryLine(out);
    expect(line, '缺汇总行').toContain('共');
    const { nums, total } = parseSummary(line);
    expect(nums.length).toBe(4);
    expect(nums.reduce((a, b) => a + b, 0)).toBe(total);
    expect(line).not.toContain('分类之和');
  }, 240_000);

  it('②b 反证：有 FAIL 时算术同样要成立（不靠 exit 0 才算过）', () => {
    const f = fixture([
      T(0) + '[config] 环境: production',
      T(20) + 'Fullstack server booted on port 3000',
      T(600_000) + '[config] 环境: production',   // 上一段没有 shutdown ⇒ FAIL ungraceful_exit
      T(600_020) + 'Fullstack server booted on port 3000',
    ]);
    const { code, out } = runPatrol(f);
    expect(code).toBe(1);                          // 这次**就该**红
    const line = summaryLine(out);
    const { nums, total } = parseSummary(line);
    expect(nums.reduce((a, b) => a + b, 0)).toBe(total);
    expect(line).not.toContain('分类之和');
  }, 240_000);

  it('③ health_patrol 快照带 arithmeticOk（证据可查，不靠肉眼加）', () => {
    const src = fs.readFileSync('scripts/health_patrol.mjs', 'utf8');
    expect(src).toContain('arithmeticOk');
    expect(src).toContain("['ok', okCount], ['warn', warns.length], ['fail', fails.length],");
  });

  it('④ 反证：少一类 ⇒ helper ok=false 且 detail 写出差额', () => {
    const bad = bucketArithmetic([['ok', 8], ['warn', 0], ['fail', 0], ['na', 9]], 18);
    expect(bad.ok).toBe(false);
    expect(bad.missing).toBe(1);
    expect(bad.detail).toContain('差 1');
  });
});
