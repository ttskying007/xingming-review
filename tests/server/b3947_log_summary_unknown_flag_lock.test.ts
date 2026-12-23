/**
 * B3947 — 日志窗脚本的**未知参数必须报错**（静默忽略会把"我用错了"伪装成"没有数据"）
 *
 * 由来：B3946 我按直觉传 `--hours 12`，被 `filter(a => !a.startsWith('--'))` 吞掉，
 * 输出只剩标题 —— 看起来像"今天没有日志"，实际是我参数用错。
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const SRC = fs.readFileSync('scripts/log_window_summary.mjs', 'utf8');

function run(args: string[]): { code: number; out: string } {
  try {
    // B4231：`--json` 的输出随日志量增长（实测单日 22k 行），默认 maxBuffer 1MB 会 ENOBUFS
    // （`execFileSync` 抛出的错误 `status` 为 null ⇒ 看起来像"脚本失败"，其实是缓冲区不够）
    const out = execFileSync(process.execPath, ['scripts/log_window_summary.mjs', ...args], {
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    });
    return { code: 0, out };
  } catch (e) {
    const err = e as { status?: number; stdout?: string; stderr?: string };
    return { code: err.status ?? 1, out: `${err.stdout ?? ''}${err.stderr ?? ''}` };
  }
}

describe('B3947 日志窗参数校验', () => {
  it('锁1：未知参数 ⇒ exit 2 且打印用法（不静默）', () => {
    const r = run(['--hours', '12']);
    expect(r.code).toBe(2);
    expect(r.out).toContain('未知参数：--hours');
    expect(r.out).toContain('用法：node scripts/log_window_summary.mjs');
    expect(r.out).toContain('不是 --hours');
  });

  it('锁2：已知参数仍可用（--json 不报错；日期参数照常）', () => {
    const r = run(['--json']);
    expect(r.code).toBe(0);
    expect(r.out.trim().startsWith('{')).toBe(true);
  });

  /**
   * B4193 迁移：**能力不变、成员变了**。
   * 原话「白名单只有 --json / --help」在 B4189 加 `--profile` 后不成立（那是正确的红）。
   * 迁移后锁的是**机制**：白名单是显式集合、三个已知参数都在里面、未知参数 exit 2。
   * ⇒ 再加第四个参数时，只需把它加进这里，而"未知参数 exit 2"这条永远不会被放宽。
   */
  it('锁3：白名单是显式集合（含 --json/--help/--profile），且未知参数 exit 2', () => {
    const m = SRC.match(/const KNOWN_FLAGS = new Set\(\[([^\]]*)\]\)/);
    expect(m, '必须保持显式白名单（不许改成"什么都接受"）').toBeTruthy();
    for (const f of ['--json', '--help', '--profile']) expect(m![1]).toContain(`'${f}'`);
    expect(SRC).toContain('process.exit(2)');
  });
});
