#!/usr/bin/env node
/**
 * B4076 — **"A 缺失时用 B 顶替"必须标注来源**（B4075 的同型普查）
 *
 * B4075 现场：`input.door || input.facing`、`input.master || input.sitting` ——
 * 用户没给门/主时**用另一个字段顶替**，结果直接进评分与吉凶。
 * 既有兜底闸门扫的是 `X[k] || '默认字面量'`（proper/numeric/verdict 分档），
 * **"同对象两个字段互相顶替"不在其判据里**（B3862 的 `fallback-cmp` 只扫"两侧同默认值再比较"）。
 *
 * 本工具判据：`obj.A || obj.B` / `obj.A ?? obj.B`（A ≠ B，同一对象）⇒ 候选。
 * 三档：
 *   ✅ documented   —— 该文件里出现 `provenance`/`推定`/`assumed`/`顶替` 等留痕
 *   ⚠ review        —— 无留痕（需人工判断"顶替是否有依据 + 是否影响结论"）
 *
 * 用法：node scripts/audit_field_substitution.mjs [--json] [--md <path>] [--gate]
 */
import fs from 'node:fs';
import path from 'node:path';
import { stripCommentLines } from './lib/comment_strip.mjs';   // B4880：剥注释单一真源

const args = process.argv.slice(2);
const JSON_OUT = args.includes('--json');
const GATE = args.includes('--gate');
const mdIdx = args.indexOf('--md');
const MD_OUT = mdIdx >= 0 ? args[mdIdx + 1] : null;
const BASELINE = Number(process.env.FIELD_SUB_BASELINE ?? 4);

const ROOT = process.cwd();
const SCAN_DIRS = ['src/engine/fengshui', 'src/engine/bazi', 'src/engine/ziwei'];

const DOC_MARKERS = ['provenance', '推定', 'assumed', '顶替', 'substitut'];
/**
 * B4076b — **只扫"输入对象"**（`input` / `yangInput` / `yinInput` / `cfg`）的字段顶替。
 *
 * 首版宽扫得 77 个候选，其中 65 个是假阳性：
 *   · `tags.waterway || tags.natural`（OSM 标签"取第一个存在的"）—— 不是缺数据顶替；
 *   · `c.sittingMountain ?? c.sitting`（**别名**，同一含义的两个字段名）—— 无害。
 * 真正的问题域只有一个：**用户没给 A，就拿 B 顶上，而 B 的含义不同**（B4075 的 `door || facing`）。
 */
const INPUT_OBJS = new Set(['input', 'yangInput', 'yinInput', 'cfg', 'params', 'opts']);
// obj.A || obj.B（同名对象、不同字段）
const RE = /\b([a-zA-Z_][a-zA-Z0-9_]*)\.([a-zA-Z_][a-zA-Z0-9_]*)\s*(\|\||\?\?)\s*\1\.([a-zA-Z_][a-zA-Z0-9_]*)/g;

const hits = [];
function walk(dir) {
  const abs = path.join(ROOT, dir);
  if (!fs.existsSync(abs)) return;
  for (const e of fs.readdirSync(abs, { withFileTypes: true })) {
    const p = path.join(abs, e.name);
    if (e.isDirectory()) { walk(path.relative(ROOT, p)); continue; }
    if (![".ts", ".tsx"].some((ext) => e.name.endsWith(ext))) continue;
    const src = fs.readFileSync(p, 'utf8');
    // B4880：预剥注释（行号不变）—— 原来在 forEach 里用 `if (/^\s*(\*|\/\/|\/\*)/.test(line)) return;`
    const lines = stripCommentLines(src).split(String.fromCharCode(10));
    const documented = DOC_MARKERS.some((m) => src.includes(m));
    lines.forEach((line, i) => {
      RE.lastIndex = 0;
      let m;
      while ((m = RE.exec(line))) {
        const [, obj, a, op, b] = m;
        if (a === b) continue; // 同字段不算
        if (!INPUT_OBJS.has(obj)) continue; // 宽扫模式才看非输入对象
        hits.push({
          file: path.relative(ROOT, p).split(String.fromCharCode(92)).join('/'),
          line: i + 1,
          expr: `${obj}.${a} ${op} ${obj}.${b}`,
          documented,
          verdict: documented ? 'documented' : 'review',
        });
      }
    });
  }
}
for (const d of SCAN_DIRS) walk(d);

const review = hits.filter((h) => h.verdict === 'review');
const out = {
  at: new Date().toISOString(),
  batch: 'B4076',
  scannedDirs: SCAN_DIRS,
  total: hits.length,
  documented: hits.length - review.length,
  review: review.length,
  baseline: BASELINE,
  hits: hits.sort((a, b) => Number(a.documented) - Number(b.documented)),
};

if (MD_OUT) {
  const lines = [
    '# 「A 缺失时用 B 顶替」普查（B4076）', '',
    `扫描 ${SCAN_DIRS.join(' + ')}｜候选 ${hits.length}｜已留痕 ${out.documented}｜待裁定 **${out.review}**`, '',
    '## ⚠ 待裁定（无 provenance/推定 留痕）', '',
    ...review.map((h) => `- \`${h.file}:${h.line}\` — \`${h.expr}\``), '',
    '## ✅ 已留痕', '',
    ...hits.filter((h) => h.documented).map((h) => `- \`${h.file}:${h.line}\` — \`${h.expr}\``), '',
  ];
  fs.writeFileSync(MD_OUT, lines.join('\n'), 'utf8');
}

if (JSON_OUT) console.log(JSON.stringify(out, null, 2));
else {
  console.log(`候选 ${hits.length}｜已留痕 ${out.documented}｜待裁定 ${out.review}（基线 ${BASELINE}）`);
  for (const h of review) console.log(`  ⚠ ${h.file}:${h.line}  ${h.expr}`);
}

if (GATE && review.length > BASELINE) {
  console.error(`\n❌ 待裁定 ${review.length} > 基线 ${BASELINE}（新增"字段顶替"必须留 provenance 或登记理由）`);
  process.exit(1);
}
process.exit(0);
