#!/usr/bin/env node
/**
 * B5131 —— **子项目 `批命/` 的类型检查从来不在任何自动闸门里**
 *
 * 现场（2026-11-26）：主仓 `preflight` / `preflight_code_hygiene` / `verify:prod` 里
 * **一次都没有提到 `批命`**（`grep 批命 scripts/preflight*.mjs` 为空）。
 * 而 `批命` 是**独立部署**的 vite 工程（`batch_ming` 有 49 文件 / 262 用例的测试，
 * 但那测的是源码行为，**不保证它还能编译**）。
 * ⇒ 它坏掉时只有"有人手动 `cd 批命 && npm run build`"才会发现 —— 与 B5080（lint 从不进 preflight）同族。
 *
 * 本脚本只跑 **`tsc --noEmit`**（不产 `dist/`、不碰构建产物），约 5–10s，适合每批门禁。
 * 完整 `vite build` 仍留给手动/发布时（它要写 `批命/dist`，且耗时 ~30s）。
 *
 * 用法：
 *   node scripts/audit_batch_ming_typecheck.mjs          # 失败 ⇒ exit 1
 *   node scripts/audit_batch_ming_typecheck.mjs --json
 */
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { assertKnownFlags } from './lib/cli_flags.mjs';

const argv = process.argv.slice(2);
assertKnownFlags(argv, ['--json'], 'node scripts/audit_batch_ming_typecheck.mjs [--json]');
const AS_JSON = argv.includes('--json');

const TSC = path.join('node_modules', 'typescript', 'bin', 'tsc');
const PROJ = path.join('批命', 'tsconfig.json');

if (!existsSync(PROJ)) {
  console.error(`❌ 找不到 ${PROJ} —— 子项目结构变了，请复核本闸门的前提`);
  process.exit(2);
}

let code = 0;
let out = '';
try {
  out = execFileSync(process.execPath, [TSC, '--noEmit', '-p', PROJ], {
    encoding: 'utf8',
    timeout: 300_000,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
} catch (e) {
  code = (e?.status ?? 1) || 1;
  out = String(e?.stdout ?? '') + String(e?.stderr ?? '');
}

const errors = out.split(/\r?\n/).filter((l) => /error TS\d+/.test(l));

if (AS_JSON) {
  process.stdout.write(JSON.stringify({ ok: code === 0, code, errors: errors.slice(0, 20) }, null, 1) + String.fromCharCode(10));
} else if (code === 0) {
  console.log('批命/ 类型检查通过（tsc --noEmit，不产 dist）');
} else {
  console.error(`❌ 批命/ 类型检查失败（${errors.length} 条）：`);
  for (const l of errors.slice(0, 10)) console.error('   ' + l.trim().slice(0, 160));
}
process.exit(code === 0 ? 0 : 1);
