/**
 * B4461 —— 日志窗脚本：**日期写错会静默返回"没有数据"**（B3947 同族第二次）
 *
 * 由来（2026-11-16 我自己踩的）：`node scripts/log_window_summary.mjs 2026-11-16 2026-11-17`
 * 只打印标题、零行数据 —— 文件名是 `user_activity-20261116.jsonl`，而 `from` 带着连字符，
 * `dateRange()` 拼出无效日期后**循环直接空转**。比报错危险：**看起来像"今天没有真实用户"**。
 *
 * 判据：
 *  ① `2026-11-16` 与 `20261116` 输出**同一份统计**（都不是"空"）；
 *  ② 非法日期（13 月 / 4 月 31 日 / 位数不对）⇒ **exit 2** + 用法里列出接受的三种写法；
 *  ③ 起止反序 ⇒ exit 2；
 *  ④ 区间内没有日志文件 ⇒ 打印显式警告（含目录与文件样例），**不再只有标题**；
 *  ⑤ 反证：合法区间但中间缺日 ⇒ 只跳过缺的那天，不整段吞掉（沿用 B3570 行为）。
 */
import { describe, it, expect } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const mkFixture = () => {
  const dir = mkdtempSync(join(tmpdir(), 'b4461-'));
  const rows = [
    { ts: 1, type: 'request', ip: '9.9.9.9', ua: 'Mozilla/5.0 (Windows NT 10.0)', userId: 'u_real', path: 'GET /api/health', status: 200, durationMs: 12 },
    { ts: 2, type: 'request', ip: '9.9.9.9', ua: 'node', path: 'POST /api/analyze', status: 200, durationMs: 900 },
  ];
  writeFileSync(join(dir, 'user_activity-20261116.jsonl'), rows.map((r) => JSON.stringify(r)).join('\n') + '\n', 'utf8');
  return dir;
};

function run(args: string[], dir: string) {
  const r = spawnSync(process.execPath, ['scripts/log_window_summary.mjs', ...args], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, ACTIVITY_LOG_DIR: dir },
  });
  return { code: r.status, out: (r.stdout ?? '') + (r.stderr ?? '') };
}

describe('B4461 日志窗日期参数不许静默空转', () => {
  it('① 连字符与紧凑写法统计一致（都不是空）', () => {
    const dir = mkFixture();
    try {
      const a = run(['20261116', '20261116'], dir);
      const b = run(['2026-11-16', '2026-11-16'], dir);
      expect(a.code).toBe(0);
      expect(b.code).toBe(0);
      // 真实请求数（1 条浏览器 UA；node 那条归探针）
      expect(a.out).toContain('真实 1');
      expect(b.out).toContain('真实 1');
      expect(b.out).toContain('20261116');
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  it('② 非法日期 ⇒ exit 2 且打印接受的写法', () => {
    const dir = mkFixture();
    try {
      for (const bad of ['2026-13-45', '20260431', '2026111', 'not-a-date']) {
        const r = run([bad], dir);
        expect(r.code, bad).toBe(2);
        expect(r.out).toContain('日期参数无法识别');
        expect(r.out).toContain('2026-11-16');
      }
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  it('③ 起止反序 ⇒ exit 2', () => {
    const dir = mkFixture();
    try {
      const r = run(['20261117', '20261116'], dir);
      expect(r.code).toBe(2);
      expect(r.out).toContain('起始日期晚于结束日期');
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  it('④ 区间内没有文件 ⇒ 显式警告（不是只有标题）', () => {
    const dir = mkdtempSync(join(tmpdir(), 'b4461-empty-'));
    try {
      const r = run(['20261120'], dir);
      expect(r.code).toBe(0);
      expect(r.out).toContain('区间内没有任何日志文件');
      expect(r.out).toContain('user_activity-20261120.jsonl');
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  it('⑤ 反证：缺中间某天时只跳过那天（不整段吞掉）', () => {
    const dir = mkFixture();
    try {
      const r = run(['20261115', '20261117'], dir);
      expect(r.code).toBe(0);
      expect(r.out).toContain('== 20261116');           // 只有 16 号有数据
      expect(r.out).not.toContain('== 20261115');
      expect(r.out).not.toContain('== 20261117');
      expect(r.out).not.toContain('区间内没有任何日志文件');
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});
