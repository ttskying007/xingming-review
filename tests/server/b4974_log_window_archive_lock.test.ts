import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

/**
 * B4974 —— **日志窗看不到已归档的日期**（`logs:retention` 把 >7 天压进 `log-archive/`）
 *
 * 现场（B4973 收口时）：`tests/server` 整片 **6 文件 / 13 用例红**，全是"日志窗"锁
 * （`b4307` / `b4348` …），而它们读的是**固定历史日期** `20261111`：
 * 那个文件已被归档到 `server/data/log-archive/user_activity-20261111.jsonl.gz`，
 * 而 `log_window_summary.mjs` **只查 `DATA_DIR`**（`server/data/`）⇒ `existsSync` 全 false
 * ⇒ **0 请求** ⇒ 所有"这里面应该有 X 条"的断言全红。
 *
 * 处置：`resolveLogFile()` 按「同目录明文 → 同目录 `.gz` → `log-archive/` 明文 → `log-archive/`.gz」找；
 * `readJsonl` 支持**显式 `.gz` 后缀**（旧实现会把 `.gz` 当明文读 ⇒ 0 行）。
 */

describe('B4974 日志窗支持归档目录', () => {
  const SRC = 'scripts/log_window_summary.mjs';

  it('① 有 `resolveLogFile`，且依次查 `log-archive/`', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    expect(s).toContain('function resolveLogFile(');
    expect(s).toContain("const ARCHIVE_DIR = join(DATA_DIR, 'log-archive')");
    expect(s).toContain('join(ARCHIVE_DIR, name)');
  });

  it('② `readJsonl` 支持**显式 `.gz` 后缀**（旧实现当明文读 ⇒ 0 行）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    expect(s).toContain("file.endsWith('.gz')");
  });

  it('③ 两处调用都走 `resolveLogFile`（行为日志 + 服务端错误）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    expect(s).toMatch(/const base = resolveLogFile\(`user_activity-\$\{day\}\.jsonl`\)/);
    expect(s).toMatch(/const base = resolveLogFile\(`server_errors-/);
  });

  it('④ **真跑**：已归档的 `20261111` 现在能读出请求（>1000）', () => {
    const out = execFileSync(process.execPath, ['scripts/log_window_summary.mjs', '20261111', '20261111', '--json'], {
      encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 180_000,
    });
    const d = JSON.parse(out).days[0];
    expect(d.requests).toBeGreaterThan(1000);
    expect(d.appRouteTableSize).toBeGreaterThan(100);
  });

  it('⑤ **反证**：不存在的日期仍是 0 天（不是"什么都读得到"）', () => {
    const out = execFileSync(process.execPath, ['scripts/log_window_summary.mjs', '20991231', '20991231', '--json'], {
      encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 120_000,
    });
    expect(JSON.parse(out).days.length).toBe(0);
  });
});
