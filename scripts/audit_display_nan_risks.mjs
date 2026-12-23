#!/usr/bin/env node
/**
 * B5515 —— 显示层 NaN 风险静态清单（只读）
 *
 * 只做“候选发现”，不判定对错：把仍在用 `?? 0` / `!= null` / `typeof === 'number'`
 * 拼单位的行列出来，人工分诊「真风险 / 常量安全 / 已判有限」。
 *
 * 用法：
 *   node scripts/audit_display_nan_risks.mjs [--json] [--gate] [--dir <根目录>]
 *
 * --gate：只允许 `SAFE_ALLOWLIST` 内的已分诊条目；出现新风险即 exit 1（不影响 --json 输出）。
 */

import fs from 'node:fs';
import path from 'node:path';
import { stripCommentLines } from './lib/comment_strip.mjs';

const args = process.argv.slice(2);
const AS_JSON = args.includes('--json');
const GATE = args.includes('--gate');
const opt = (name, def) => {
  const i = args.indexOf(name);
  return i >= 0 ? String(args[i + 1] ?? def) : def;
};
const ROOT = path.resolve(opt('--dir', '.'));
const TARGETS = [
  'src/components/visualizations',
  'src/components/panels/yin',
  'src/components/panels/yang',
];
const EXTS = new Set(['.ts', '.tsx']);

/**
 * B5516 —— 已人工分诊为「安全」的条目（file + pattern）。
 * 只允许这里列出的命中；新增即闸门红。**不要**为了过闸把新风险加进来——先修或写明理由。
 */
const SAFE_ALLOWLIST = [
  {
    file: 'src/components/visualizations/EnvFeatureDrawLayer.tsx',
    pattern: 'typeof_round',
    reason: '拖拽方向归一化后写回数据，不是显示字符串',
  },
];

const PATTERNS = [
  { id: 'nullish_zero_round', re: /\?\?\s*0[^\n]*Math\.round|Math\.round[^\n]*\?\?\s*0/, hint: '?? 0 不兜 NaN' },
  { id: 'nullish_zero_pct', re: /\?\?\s*0[^\n]*\*\s*100|\*\s*100[^\n]*\?\?\s*0/, hint: '?? 0 会显示 0% 置信' },
  { id: 'notnull_round_unit', re: /!=\s*null[^\n]*Math\.round[^\n]*(m|°|%|分)/, hint: '!= null 放行 NaN' },
  { id: 'typeof_round', re: /typeof\s+[^\s]+\s*===\s*['"]number['"][^\n]*Math\.round/, hint: "typeof number 不是有限性" },
];

function walk(dir, out) {
  if (!fs.existsSync(dir)) return;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p, out);
    else if (EXTS.has(path.extname(ent.name))) out.push(p);
  }
}

const files = [];
for (const t of TARGETS) walk(path.join(ROOT, t), files);

const hits = [];
for (const f of files) {
  const lines = stripCommentLines(fs.readFileSync(f, 'utf8')).split(/\r?\n/);
  lines.forEach((line, i) => {
    if (!line) return;
    // 已显式判有限的跳过（同一行有 isFinite 视为已处理）
    if (line.includes('Number.isFinite')) return;
    for (const p of PATTERNS) {
      if (p.re.test(line)) {
        hits.push({
          file: path.relative(ROOT, f).split(path.sep).join('/'),
          line: i + 1,
          pattern: p.id,
          hint: p.hint,
          code: line.trim().slice(0, 160),
        });
        break;
      }
    }
  });
}

const byPattern = hits.reduce((acc, h) => {
  acc[h.pattern] = (acc[h.pattern] ?? 0) + 1;
  return acc;
}, {});

const matchedSafe = new Set();
const unsafe = hits.filter((h) => {
  const s = SAFE_ALLOWLIST.find((x) => x.file === h.file && x.pattern === h.pattern);
  if (s) { matchedSafe.add(`${s.file}|${s.pattern}`); return false; }
  return true;
});
const stale = SAFE_ALLOWLIST.filter((x) => !matchedSafe.has(`${x.file}|${x.pattern}`));

const out = {
  scannedFiles: files.length,
  targets: TARGETS,
  hits: hits.length,
  byPattern,
  items: hits,
  gate: GATE ? { unsafe: unsafe.length, stale: stale.length, safe: SAFE_ALLOWLIST.length, repoRoot: fs.existsSync(path.join(ROOT, 'package.json')) } : undefined,
  note: '只列候选，不判定；同文件可能已用 isFinite 包装（本脚本按行跳过含 isFinite 的行）',
};

if (process.env.DISPLAY_NAN_EVIDENCE) {
  fs.mkdirSync(path.dirname(process.env.DISPLAY_NAN_EVIDENCE), { recursive: true });
  fs.writeFileSync(process.env.DISPLAY_NAN_EVIDENCE, JSON.stringify(out, null, 2));
}

if (AS_JSON) {
  console.log(JSON.stringify(out, null, 2));
} else {
  console.log(`扫描 ${files.length} 文件，候选 ${hits.length} 行：${Object.entries(byPattern).map(([k, v]) => `${k}=${v}`).join(' / ')}`);
  for (const h of unsafe) console.log(`- [未豁免] ${h.file}:${h.line} [${h.pattern}] ${h.code}`);
  for (const s of stale) console.log(`- [豁免已失效] ${s.file} [${s.pattern}] ${s.reason}`);
}
// 仓库根（有 package.json）才把「豁免失效」当红：--dir 扫描子目录时豁免天然匹配不到
const IS_REPO_ROOT = fs.existsSync(path.join(ROOT, 'package.json'));
if (GATE && (unsafe.length > 0 || (IS_REPO_ROOT && stale.length > 0))) process.exit(1);
