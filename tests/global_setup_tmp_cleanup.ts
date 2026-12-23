/**
 * B3556 — vitest 全局 setup：开工前清理**测试遗留的临时目录**（防 C: 被写满）
 *
 * 事故：本仓库大量测试用 `mkdtempSync(join(tmpdir(), 'b3xxx-'))` 造临时目录，但**多数没有清理**。
 * 累积到 7.4GB 后 C: 盘 100% → 整套 `tests/server` 成片 `ENOSPC`（连 `writeFileSync` 都失败），
 * 表现为"120+ 文件 0 test"的假崩溃——排查花了很久，其实只是磁盘满。
 *
 * 只删「测试前缀 + 目录」且 mtime 早于 6 小时（不干扰同机并行跑的其它 vitest 进程）。
 */
import { readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const PATTERN = /^b\d{3,4}[a-zA-Z0-9_]*-/;   // b3534-xxxx / b3554-xxxx / b2683-xxxx
const MAX_AGE_MS = 6 * 3600 * 1000;

export default function setup() {
  const root = tmpdir();
  let removed = 0;
  let bytes = 0;
  let entries: string[] = [];
  try { entries = readdirSync(root); } catch { return; }
  for (const name of entries) {
    if (!PATTERN.test(name)) continue;
    const p = join(root, name);
    try {
      const st = statSync(p);
      if (!st.isDirectory()) continue;
      if (Date.now() - st.mtimeMs < MAX_AGE_MS) continue;
      rmSync(p, { recursive: true, force: true });
      removed++;
      bytes += st.size;
    } catch { /* 忽略：被占用/权限 */ }
  }
  if (removed) console.log(`[tests/setup] 清理 ${removed} 个测试遗留临时目录`);
}
