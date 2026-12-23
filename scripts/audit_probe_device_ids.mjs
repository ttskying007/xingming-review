#!/usr/bin/env node
/**
 * B4912 闸门：探针 `deviceId` 必须 `probe-` 前缀，例外必须自带临时数据隔离。
 * 用法：node scripts/audit_probe_device_ids.mjs [--gate] [--json]
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { auditProbeDeviceIds } from './lib/probe_device_rules.mjs';
import { assertKnownFlags } from './lib/cli_flags.mjs';

const argv = process.argv.slice(2);
assertKnownFlags(argv, ['--gate', '--json'], 'node scripts/audit_probe_device_ids.mjs [--gate] [--json]');
const GATE = argv.includes('--gate');
const AS_JSON = argv.includes('--json');

const dir = 'scripts';
const files = readdirSync(dir)
  .filter((f) => f.startsWith('probe_') && f.endsWith('.mjs'))
  .map((f) => ({ file: join(dir, f), src: readFileSync(join(dir, f), 'utf8') }));

const r = auditProbeDeviceIds(files);
if (AS_JSON) {
  console.log(JSON.stringify({ probes: files.length, ...r }, null, 1));
} else {
  console.log(`探针 ${files.length} 个 ｜ 非 probe- 前缀 ${r.violations.length + r.exempt.length} 个（隔离豁免 ${r.exempt.length} 个）`);
  for (const e of r.exempt) console.log(`  · 豁免 ${e.file}  deviceId=${e.deviceId}（同文件有临时隔离）`);
  for (const v of r.violations) console.error(`  ✗ ${v.file}  deviceId=${v.deviceId}（不带 probe- 且无临时隔离 ⇒ 会写生产历史库）`);
  if (r.ok) console.log('✓ 全部合规');
}
process.exit(GATE && !r.ok ? 1 : 0);
