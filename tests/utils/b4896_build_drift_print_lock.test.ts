import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { formatBuildDrift } from '../../scripts/lib/build_drift.mjs';

/**
 * B4896 —— `buildDrift` **只在 JSON 里**（人类读的路径看不到）
 *
 * B4895 让漂移能定位到端点，但它只出现在 `--json` 输出。而 `log_window_summary` 的**主用途**
 * 是"人打开看"——**加了检测但人看不到 = 0 消费者**（B3813 第 N 次）。
 *
 * 抽 `formatBuildDrift(drift, max=5)` 纯函数（脚本 import 就跑，没法直接断言打印），
 * 调用方 `if (driftLine) console.log(...)` —— **空数组返回空串**，天然不打印。
 */

const D = (endpoint: string, slow: string, fast: string, s: number, f: number) => ({
  endpoint, slowBuild: slow, fastBuild: fast, slowP50: s, fastP50: f,
  ratio: Math.round((s / f) * 100) / 100, slowN: 5, fastN: 5,
});

describe('B4896 漂移的人类可读行', () => {
  it('① **空 ⇒ 空串**（调用方据此不打印，避免空行）', () => {
    expect(formatBuildDrift([])).toBe('');
    expect(formatBuildDrift(undefined as never)).toBe('');
    expect(formatBuildDrift(null as never)).toBe('');
  });

  it('② 单条格式：`endpoint slow(ms) vs fast(ms) ratio×`', () => {
    expect(formatBuildDrift([D('POST /api/x', 'old', 'new', 25_000, 15_000)]))
      .toBe('POST /api/x old(25000ms) vs new(15000ms) 1.67×');
  });

  it('③ 多条用 ` ｜ ` 连接（与其它行一致）', () => {
    const s = formatBuildDrift([D('POST /api/x', 'old', 'new', 25_000, 15_000), D('POST /api/y', 'a', 'b', 9_000, 3_000)]);
    expect(s.split(' ｜ ')).toHaveLength(2);
    expect(s).toContain('POST /api/y a(9000ms) vs b(3000ms) 3×');
  });

  it('④ `max` 截断（默认 5，防日志刷屏）', () => {
    const many = Array.from({ length: 9 }, (_, i) => D(`POST /api/e${i}`, 'a', 'b', 9000, 3000));
    expect(formatBuildDrift(many).split(' ｜ ')).toHaveLength(5);
    expect(formatBuildDrift(many, 2).split(' ｜ ')).toHaveLength(2);
  });

  it('⑤ `log_window_summary` **真的调它**（**反证**：不许内联 `.map().join()`）', () => {
    const src = fs.readFileSync('scripts/log_window_summary.mjs', 'utf8');
    expect(src).toContain('formatBuildDrift');
    expect(src).toMatch(/const driftLine = formatBuildDrift\(d\.buildDrift\)/);
    expect(src).toMatch(/if \(driftLine\) console\.log/);
    // 反证：不许再出现"内联 map 拼漂移"的老写法
    expect(src).not.toMatch(/d\.buildDrift\s*\.map\(/);
  });

  it('⑥ 单构建（`unknown` 一条）时**不打印**（条件在调用方）', () => {
    const src = fs.readFileSync('scripts/log_window_summary.mjs', 'utf8');
    // 打印被 `if (d.buildDistribution.length > 0 && ...)` 包着
    // 全文件断言（窗口大小会随注释漂移 —— B4297 的教训）
    expect(src).toMatch(/buildDistribution\.length > 0/);
  });
});
