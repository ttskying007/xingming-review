#!/usr/bin/env node
/**
 * B5162 —— **批命子项目的 `vite build` 不在任何闸门里**
 *
 * 由来：B5131 给 `批命/` 加了 `tsc --noEmit`（能抓类型错），但**构建**没进闸门。
 * `tsc` 抓不到的东西正好是构建期的：vite 配置写坏、入口/别名解析失败、资源缺失、
 * 插件报错 —— 而 `批命/` 是**独立部署**的子应用，坏了不会在主应用的门禁里显形。
 *
 * 做法：`vite build --outDir <系统临时目录> --emptyOutDir` —— **不碰 `批命/dist`**（那是被 gitignore 的产物，
 * 但也不该被审计脚本重写，否则并行跑的两个进程会互相覆盖）。
 *
 * 用法：
 *   node scripts/audit_batch_ming_build.mjs [--json]
 * 退出码：0 = 构建成功；1 = 构建失败；2 = 前置缺失（无 批命/vite.config.ts 或 vite 不可用）。
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { assertKnownFlags } from './lib/cli_flags.mjs';

const argv = process.argv.slice(2);
assertKnownFlags(argv, ['--json'], 'node scripts/audit_batch_ming_build.mjs [--json]');
const asJson = argv.includes('--json');

const SUB = path.join(process.cwd(), '批命');
const VITE_BIN = path.join(process.cwd(), 'node_modules', 'vite', 'bin', 'vite.js');

function main() {
  if (!existsSync(path.join(SUB, 'vite.config.ts'))) {
    console.error('[批命build] 找不到 批命/vite.config.ts');
    process.exit(2);
  }
  if (!existsSync(VITE_BIN)) {
    console.error('[批命build] 找不到 node_modules/vite/bin/vite.js');
    process.exit(2);
  }
  const outDir = mkdtempSync(path.join(os.tmpdir(), 'b5162-batch-ming-'));
  const started = Date.now();
  let ok = false;
  let out = '';
  try {
    out = execFileSync(process.execPath, [VITE_BIN, 'build', '--outDir', outDir, '--emptyOutDir'], {
      cwd: SUB,
      encoding: 'utf8',
      timeout: 600_000,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    ok = true;
  } catch (e) {
    const err = e ?? {};
    out = `${err.stdout ?? ''}${err.stderr ?? ''}`;
    ok = false;
  } finally {
    rmSync(outDir, { recursive: true, force: true });
  }
  const ms = Date.now() - started;
  const tail = out.trim().split(String.fromCharCode(10)).filter(Boolean).slice(-1)[0] ?? '';
  if (asJson) {
    process.stdout.write(JSON.stringify({ ok, ms, tail: tail.slice(0, 200) }, null, 1) + String.fromCharCode(10));
  } else {
    console.log(`${ok ? '✓' : '✗'} 批命 vite build：${(ms / 1000).toFixed(1)}s ${tail.slice(0, 120)}`);
    if (!ok) console.log(out.slice(-1200));
  }
  process.exit(ok ? 0 : 1);
}

main();
