#!/usr/bin/env node
/**
 * **B5233 闸门**：巡检的 `na` 不许"无处可查"。
 *
 * 校验：巡检源码里出现的每个 na reason 都在 `scripts/lib/patrol_na_registry.mjs` 登记，
 * 且每条都有 why + （flip 或 structural）。
 *
 * 用法：`node scripts/audit_patrol_na_registry.mjs [--gate]`
 * 退出码：0 通过；1 未登记/字段缺失（`--gate` 时）
 */
import fs from 'node:fs';
import { PATROL_NA_REGISTRY, validateRegistry, extractNaReasons } from './lib/patrol_na_registry.mjs';

const gate = process.argv.includes('--gate');
/**
 * 测试可覆盖扫描根（`PATROL_NA_SRC` / `PATROL_NA_LIB_DIR`）——
 * 反证"未登记会红"必须在临时文件上做，不能改真源（B5135 同法）。
 */
const SRC_PATH = process.env.PATROL_NA_SRC || 'scripts/health_patrol.mjs';
const LIB_DIR = process.env.PATROL_NA_LIB_DIR || 'scripts/lib';
const src = fs.readFileSync(SRC_PATH, 'utf8');
// 同扫 scripts/lib/*.mjs —— 部分 na 由 helper 返回 { level:'na', code:'…' }（B5233 自己踩过：只扫巡检漏 5 个）
const libSources = fs.readdirSync(LIB_DIR).filter((f) => f.endsWith('.mjs'))
  .map((f) => fs.readFileSync(`${LIB_DIR}/${f}`, 'utf8'));
const { literal, fromLib, all: used } = extractNaReasons(src, libSources);
const missing = used.filter((r) => !(r in PATROL_NA_REGISTRY));
const unused = Object.keys(PATROL_NA_REGISTRY).filter((r) => !used.includes(r));
const bad = validateRegistry();

const flip = used.filter((r) => PATROL_NA_REGISTRY[r]?.flip);
const structural = used.filter((r) => PATROL_NA_REGISTRY[r]?.structural);

console.log(`巡检 na reason：${used.length} 个（literal ${literal.length} + lib ${fromLib.length}｜可翻 ${flip.length} / 结构性 ${structural.length}）`);
if (flip.length) {
  console.log('可翻（跑完立刻可判）：');
  for (const r of flip) console.log(`  · ${r} → ${PATROL_NA_REGISTRY[r].flip}`);
}
if (structural.length) {
  console.log('结构性（永远不会自己变好）：');
  for (const r of structural) console.log(`  · ${r}：${PATROL_NA_REGISTRY[r].structural}`);
}
if (unused.length) console.log(`· 登记但未使用（不是错误）：${unused.join(', ')}`);

let fail = false;
if (missing.length) { console.error(`✗ 未登记 ${missing.length} 个：${missing.join(', ')}（去 scripts/lib/patrol_na_registry.mjs 补 why + flip/structural）`); fail = true; }
if (bad.length) { console.error(`✗ 注册表问题 ${bad.length} 条：${bad.join(' / ')}`); fail = true; }
if (!fail) console.log('✅ 每个 na 都能回答"怎么翻"或"为什么永远翻不了"');
process.exit(fail && gate ? 1 : fail ? 1 : 0);
