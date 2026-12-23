#!/usr/bin/env node
/**
 * B5619 —— **「山名 → 卦名」静默兜底闸门**（`MOUNTAIN_TO_GUA[x] || '坎'` 这一族）
 *
 * 为什么单独设闸：B3859 / B5615 / B5616 / B5617 / B5618 五批都是同一个坑——
 * 一个不认识的坐向被**静默**当成「坎」，于是八星/九宫/游年/纳甲整盘换卦，
 * 报告照出、结论照给。每次都是"人工普查 + 各自加数组"，越加越散。
 *
 * 判据（静态，~0.3s）：
 *  - 扫 `src/engine/fengshui/**` 里 `(MOUNTAIN_TO_GUA|SITTING_TO_GUA|NAJIA)[...]  ||/??  '字面量'`；
 *  - **注释行不算**（`*`/`//`/`/*` 开头）；
 *  - 合法出口只有三种：
 *    ① 同行调用统一留痕 `traceMountainFallback(` 或 `tracedGua(`；
 *    ② 上一行有 `B5619 guarded:` 说明（必须写清"为什么恒命中/为什么是诚实缺省"）；
 *    ③ 登记在 `REGISTRY`（file + 片段 + 理由）——用于跨模块/非坐向场景。
 *  - 未命中任何出口 ⇒ 红；登记项已不存在 ⇒ 红（防陈旧白名单）。
 *
 * 用法：`node scripts/audit_fengshui_gua_fallback.mjs [--json] [--gate] [--selftest]`
 */
import fs from 'node:fs';
import path from 'node:path';
import { evidencePath, resolveOutPath } from './lib/out_path.mjs';
import { stripCommentLines } from './lib/comment_strip.mjs'; // B4879：剥注释单一真源

const ROOT = 'src/engine/fengshui';
const PATTERN = /(MOUNTAIN_TO_GUA|SITTING_TO_GUA|NAJIA)\s*\[[^\]]*\]\s*(\|\||\?\?)\s*(['"])([^'"]*)\3/g;
const TRACE_CALL = /(traceMountainFallback|tracedGua|tracedHeluo|tracedFangua|tracedSitting|traced)\s*\(/;
const GUARD_MARK = 'B5619 guarded';
/**
 * 留痕调用**不会**被上面的正则命中（`?? traceMountainFallback(...)` 没有字面量），
 * 所以另设一个下限：`traceMountainFallback('gua', …)` 的调用点数量只许涨不许跌。
 * 否则"把兜底改成留痕"这一步会被静默回退（改成 `|| '坎'` 反而少一处命中）。
 */
const TRACE_CALL_PATTERN = /traceMountainFallback\('gua'/g;
const TRACE_CALL_FLOOR = 9;

/** ③ 登记项：file（相对仓库根）+ 该行必须包含的片段 + 理由 */
const REGISTRY = [];

function listFiles(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name).replace(/\\/g, '/');
    if (e.isDirectory()) listFiles(p, out);
    else if (/\.(ts|tsx)$/.test(e.name)) out.push(p);
  }
  return out;
}

export function scanSource(source) {
  const hits = [];
  const lines = source.split('\n');
  // B4879：整行注释必须先剥（否则 JSDoc 里的示例会被当成代码命中）
  const codeLines = stripCommentLines(source).split('\n');
  codeLines.forEach((codeLine, i) => {
    if (!codeLine.trim()) return;
    const line = lines[i];
    const trimmed = line.trim();
    PATTERN.lastIndex = 0;
    let m;
    while ((m = PATTERN.exec(line))) {
      // 说明可写在**上方 3 行内**（多行注释块很常见），不许跨更远
      const prev = [lines[i - 1] ?? '', lines[i - 2] ?? '', lines[i - 3] ?? ''].join('\n');
      hits.push({
        line: i + 1,
        table: m[1],
        fallback: m[4],
        text: trimmed,
        traced: TRACE_CALL.test(line),
        guarded: prev.includes(GUARD_MARK) || line.includes(GUARD_MARK),
      });
    }
  });
  return hits;
}

export function auditSources(files) {
  const violations = [];
  const used = new Set();
  const stats = { files: files.length, fallbacks: 0, traced: 0, guarded: 0, registered: 0, traceCalls: 0 };
  for (const file of files) {
    const source = fs.readFileSync(file, 'utf8');
    stats.traceCalls += (source.match(TRACE_CALL_PATTERN) ?? []).length;
    for (const hit of scanSource(source)) {
      stats.fallbacks += 1;
      if (hit.traced) { stats.traced += 1; continue; }
      if (hit.guarded) { stats.guarded += 1; continue; }
      const reg = REGISTRY.find((r) => r.file === file && hit.text.includes(r.snippet));
      if (reg) { stats.registered += 1; used.add(reg); continue; }
      violations.push({ rule: 'unregistered_fallback', file, ...hit });
    }
  }
  if (stats.traceCalls < TRACE_CALL_FLOOR) {
    violations.push({ rule: 'trace_calls_floor', detail: { got: stats.traceCalls, floor: TRACE_CALL_FLOOR } });
  }
  // 陈旧登记
  for (const r of REGISTRY) {
    if (!used.has(r)) violations.push({ rule: 'stale_registry', file: r.file, snippet: r.snippet });
  }
  return { violations, stats };
}

function selftest() {
  const bad = [
    "const g = MOUNTAIN_TO_GUA[sitting] || '坎';",
    "  const f = NAJIA[facing] ?? '离';",
    "// const x = MOUNTAIN_TO_GUA[a] || '坎';",   // 注释：不算
    "const ok = MOUNTAIN_TO_GUA[s] ?? traceMountainFallback('gua', s, '坎');",
  ].join('\n');
  const hits = scanSource(bad);
  const caught = hits.filter((h) => !h.traced && !h.guarded).length;
  // 陈旧登记判据：临时塞一条必然用不到的登记，必须报 stale
  REGISTRY.push({ file: '__selftest__.ts', snippet: 'nope', reason: 'selftest' });
  const stale = auditSources([]).violations.some((v) => v.rule === 'stale_registry');
  REGISTRY.pop();
  // 留痕写法的兜底值是**调用**，正则根本不会命中；注释行命中必须被跳过
  const okSelf = caught === 2 && hits.length === 2 && stale;
  console.log(`self-test：注释行跳过、留痕行不算兜底；未留痕 ${caught} 条（期望 2）｜登记陈旧可见 ${stale}`);
  return okSelf ? 0 : 1;
}

if (process.argv[1]?.endsWith('audit_fengshui_gua_fallback.mjs')) {
  const args = process.argv.slice(2);
  if (args.includes('--selftest')) process.exit(selftest());

  const files = listFiles(ROOT).sort();
  const { violations, stats } = auditSources(files);
  const ok = violations.length === 0;
  const out = {
    at: new Date().toISOString(),
    ...stats,
    registry: REGISTRY.length,
    violations: violations.slice(0, 20),
    violationCount: violations.length,
    ok,
    note: '山名→卦名兜底必须留痕（traceMountainFallback/tracedGua）或写 B5619 guarded 说明；未登记即红，登记陈旧也红',
  };
  const outPath = resolveOutPath(process.env.FENGSHUI_GUA_FALLBACK_EVIDENCE || evidencePath('_tmp_b5619_gua_fallbacks.json'));
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(out, null, 1), 'utf8');

  if (args.includes('--json')) console.log(JSON.stringify(out, null, 1));
  else {
    console.log(`山名→卦名兜底：${stats.files} 文件｜字面兜底 ${stats.fallbacks} 处`
      + `（说明 ${stats.guarded} / 登记 ${stats.registered}）｜留痕调用 ${stats.traceCalls}（下限 ${TRACE_CALL_FLOOR}）`
      + `｜违例 ${violations.length}${ok ? ' ✅' : ' ✗'}`);
    for (const v of violations) console.log(`  ✗ ${v.rule} ${v.file}:${v.line} — ${v.text ?? v.snippet}`);
  }
  if (args.includes('--gate') && !ok) process.exit(1);
  process.exit(0);
}
