/**
 * B4004 — 「三元/多元判断链的 else 分支兜底」扫描器（既有审计的**盲区**）
 *
 * 盲区由来（B3957）：`grep "?? '土'"` 抓不到这种写法 ——
 * ```ts
 * const el = s.includes('金') ? '金' : s.includes('木') ? '木' : '土';   // ← 末尾的 '土' 是判断链的 else
 * ```
 * 它不是"查表兜底"，而是"判断链默认分支"，但后果一样：**缺特征就落成一个具体值**。
 * B3864（点穴坐向 +5）、B4003（纳音三元链 ⇒ 会三元误判）都是这种形态。
 *
 * 判据：
 *   - 行内含 `.includes(` 且 `?` ≥ 2（说明是链式判断）
 *   - 行尾（去分号后）是 `: "具体中文值"`（或 `: '具体中文值'`）
 *   - 该值不是空串、不是「未判定/未归类/未收录/未知」这类诚实哨兵
 *
 * 用法：
 *   node scripts/audit_ternary_else_fallbacks.mjs            # 报告
 *   node scripts/audit_ternary_else_fallbacks.mjs --json     # 机读
 *   node scripts/audit_ternary_else_fallbacks.mjs --md <p>   # 写清单
 *   node scripts/audit_ternary_else_fallbacks.mjs --gate     # 超基线 ⇒ exit 1
 *
 * 基线：`TERNARY_ELSE_BASELINE`（默认取建时实测，见台账 B4004）。
 */
import fs from 'node:fs';
import { evidencePath } from './lib/out_path.mjs';   // B5576：证据目录可覆盖
import path from 'node:path';
import { stripCommentLines } from './lib/comment_strip.mjs';   // B4880：剥注释单一真源
import { assertKnownFlags } from './lib/cli_flags.mjs';

assertKnownFlags(
  process.argv,
  ['--json', '--md', '--gate'],
  'node scripts/audit_ternary_else_fallbacks.mjs [--json] [--md <path>] [--gate]',
);

const ROOTS = (process.env.AUDIT_SCAN_DIRS || 'src/engine').split(',').map((s) => s.trim()).filter(Boolean);
const SENTINELS = /未判定|未归类|未收录|未知|待考|不明|不存在|无法判定/;
/**
 * B4004c：**合法的枚举第三档**白名单（不是兜底）——
 * `isWuhuang ? 'inauspicious' : DAY_JI_STARS.includes(s) ? 'auspicious' : 'neutral'`
 * 里 `neutral` 是吉/凶/中性三档中的一档，判断链已穷尽语义，不是“缺数据”。
 */
const ENUM_TAIL_OK = new Set(['neutral']);

const files = [];
(function walk(d) {
  if (!fs.existsSync(d)) return;
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (p.endsWith('.ts')) files.push(p);
  }
})(ROOTS[0]);
for (const r of ROOTS.slice(1)) {
  (function walk(d) {
    if (!fs.existsSync(d)) return;
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (p.endsWith('.ts')) files.push(p);
    }
  })(r);
}

const hits = [];
for (const f of files) {
  const lines = fs.readFileSync(f, 'utf8').split('\n');
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const code = raw.trim();
    if (!code.includes('.includes(')) continue;
    // B4004b：`?.`（可选链）不是三元问号 —— 首版把 `lnPalace?.mainStars.includes(x) ? a : b`
    // 也算成“三元链”，10 处里 3 处是这类误报。先剥掉可选链再数问号。
    // 同时剥掉 `??`（空值合并）—— 它也是问号字符，会把 `(x ?? []).includes(y) ? a : b` 误判成三元链
    const withoutOptChain = code.split('?.').join('').split('??').join('');
    const q = (withoutOptChain.match(/\?/g) || []).length;
    if (q < 2) continue;
    // 行尾 else 值（允许结尾的分号/逗号/右括号）
    const m = code.match(/:\s*["']([^"']{1,8})["']\s*[;,)）]*\s*$/);
    if (!m) continue;
    const val = m[1];
    if (val === '' || SENTINELS.test(val) || ENUM_TAIL_OK.has(val)) continue;
    hits.push({ file: f, line: i + 1, value: val, code: code.slice(0, 120) });
  }
}

const summary = { at: new Date().toISOString(), scanned: files.length, total: hits.length, hits };
const evidence = process.env.TERNARY_EVIDENCE_FILE || evidencePath('_tmp_b4004_ternary_else.json');
fs.mkdirSync(path.dirname(evidence), { recursive: true });
fs.writeFileSync(evidence, JSON.stringify(summary, null, 1));

console.log(`三元链 else 兜底：${hits.length} 处（扫描 ${files.length} 文件）`);
const byVal = {};
for (const h of hits) byVal[h.value] = (byVal[h.value] ?? 0) + 1;
for (const [v, n] of Object.entries(byVal).sort((a, b) => b[1] - a[1]).slice(0, 8)) {
  console.log(`  · 「${v}」×${n}`);
}

const mdIdx = process.argv.indexOf('--md');
if (mdIdx > 0) {
  const target = process.argv[mdIdx + 1];
  const md = ['# 三元链 else 兜底清单（B4004）', '', `> 生成：${summary.at} ｜ 扫描 ${files.length} 文件 ｜ 命中 **${hits.length}** 处`, ''];
  const seen = new Set();
  for (const h of hits) {
    const key = `${h.file}:${h.line}`;
    if (seen.has(key)) continue;
    seen.add(key);
    md.push(`- 「${h.value}」 @ ${h.file}:${h.line}  \`${h.code}\``);
  }
  fs.writeFileSync(target, md.join('\n') + '\n');
  console.log(`md → ${target}`);
}

if (process.argv.includes('--json')) console.log(JSON.stringify(summary, null, 1));

const GATE = process.argv.includes('--gate');
// 基线：B4004 建时实测 7 处（6 处三合/季节链兜底已清 + 1 处合法枚举档已入白名单）⇒ **0**
const BASELINE = Number(process.env.TERNARY_ELSE_BASELINE || 0);
if (GATE && hits.length > BASELINE) {
  console.error(`✗ 三元链 else 兜底 ${hits.length} 处 > 基线 ${BASELINE}`);
  for (const h of hits.slice(0, 20)) console.error(`  · 「${h.value}」 ${h.file}:${h.line}`);
  process.exit(1);
}
