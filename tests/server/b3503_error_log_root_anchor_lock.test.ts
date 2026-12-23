import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * B3503 — 错误日志目录锚定仓库根（不依赖 cwd）
 *
 * 起因：线上 400 探针（`POST /api/auth/status` 畸形 JSON）返回 400，却**没有生成 server_errors 文件**。
 * 两种可能：①进程 cwd 不是仓库根（cwd 相对路径会写到别处，机制静默失效）②部署跑的是另一份 checkout。
 * 无论哪种，cwd 依赖都是不该有的脆弱点 —— 定位规则改为「仓库根锚定」：
 *   dev  `__dirname = <root>/server` → 上一级 = 仓库根；
 *   打包 `__dirname = <root>/dist`   → 上一级 = 仓库根；
 *   两者都不成立（如 vitest 的 tests/server）→ 回退 cwd。
 *
 * 端到端证据（dist 从 `/tmp/b3503cwd` 启动，cwd 故意不在仓库内）：
 *   畸形 JSON → 400，日志落在**仓库** `server/data/server_errors-2026-10-22.jsonl`，临时 cwd 内无写入。
 */
const root = resolve(__dirname, '../..');
const EVIDENCE = resolve(root, 'docs/evidence/_tmp_b3503_cwd_root_anchor.jsonl');

describe('B3503 错误日志目录锚定', () => {
  it('锁1：定位逻辑以 __dirname 上一级为候选根，且回退 cwd', () => {
    const src = readFileSync(resolve(root, 'server/error_log.ts'), 'utf8');
    // B5642：ESM 下没有 __dirname ⇒ 锚点由 esm_paths 的 REPO_ROOT 提供（仍是"本文件上一级的根"，不依赖 cwd）
    expect(src).toContain('const rootCandidate = REPO_ROOT;');
    expect(src).toContain("from './esm_paths.ts'");
    expect(src).toContain("existsSync(path.join(rootCandidate, 'server'))");
    expect(src).toContain("path.resolve(process.cwd(), 'server', 'data')");   // 兜底仍在
    // ERROR_LOG_DIR 覆盖优先（测试/运维可指定）
    expect(src).toContain('if (process.env.ERROR_LOG_DIR) return process.env.ERROR_LOG_DIR;');
  });

  it('锁2：端到端证据在案——cwd 在仓库外时日志仍落仓库内', () => {
    expect(existsSync(EVIDENCE)).toBe(true);
    const rows = readFileSync(EVIDENCE, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l));
    expect(rows.length).toBeGreaterThanOrEqual(1);
    expect(rows[0].text).toContain('请求体 JSON 解析失败');
    expect(rows[0].text).toContain('content-length=');
  });
});
