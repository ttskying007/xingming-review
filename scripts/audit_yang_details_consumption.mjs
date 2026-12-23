/**
 * B3843 — **阳宅（yang）流派 `details` 字段消费审计**：引擎算出来的字段，前端有没有人看？
 *
 * 由来：B3813 已对阴宅 `details` 做过同样的事（56 字段 / 54 有读者）。阳宅是另一条 P0 域，
 * 且结构更碎：**20+ 个流派插件**各自往 `details` 里塞自己的字段 —— 任何一个字段没人读，
 * 用户看到的就是"这个流派只给了一句结论"（AGENTS §〇.7 的"前端显示遗漏"）。
 *
 * 判据（沿用 B3813 的五种真实写法，锚点换成通用 `details`）：
 *   ① `details?.key` / `details.key`  ② `(…details as any)?.key`
 *   ③ 解构 `{ …, key } = …details`    ④ `details['key']`    ⑤ 同行 `details` + 字面量 key
 * **不认**任意对象上的同名属性（否则 `score`/`level` 这类通用词会把全部字段判成"有人读"）。
 *
 * 边界（诚实）：只取插件 `details` 的**第一层**键；嵌套对象内部键不单独统计。
 *
 * 用法：
 *   node scripts/audit_yang_details_consumption.mjs
 *   node scripts/audit_yang_details_consumption.mjs --json
 *   node scripts/audit_yang_details_consumption.mjs --md docs/阳宅details字段消费审计_20261028.md
 */
import fs from 'node:fs';
import path from 'node:path';
import { evidenceDir } from './lib/out_path.mjs';   // B5576：证据目录可覆盖（测试不写仓库）

const args = process.argv.slice(2);
const asJson = args.includes('--json');
/** `--check`：存在"真无读者"字段则 exit 1（给巡检/门禁用；`generic` 不算缺陷） */
const asCheck = args.includes('--check');
const mdIdx = args.indexOf('--md');
const mdOut = mdIdx >= 0 ? args[mdIdx + 1] : null;
const ROOT = process.cwd();
const YANG_DIR = path.join(ROOT, 'src/engine/fengshui/yang');

function walk(dir, out = []) {
  let names = [];
  try {
    names = fs.readdirSync(dir);
  } catch {
    return out;
  }
  for (const name of names) {
    const p = path.join(dir, name);
    const st = fs.statSync(p);
    if (st.isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(name)) out.push(p);
  }
  return out;
}

function escapeRe(s) {
  return String(s).replace(new RegExp('[.*+?^${}()|[]\\]', 'g'), '\\$&');
}

/** 从 `details: {` 起做括号匹配，返回块文本与起始位置 */
function detailsBlocks(src) {
  const blocks = [];
  const re = /details\s*:\s*\{/g;
  let m;
  while ((m = re.exec(src)) !== null) {
    const open = src.indexOf('{', m.index);
    let depth = 0;
    let end = -1;
    for (let j = open; j < src.length; j++) {
      if (src[j] === '{') depth += 1;
      else if (src[j] === '}') {
        depth -= 1;
        if (depth === 0) {
          end = j + 1;
          break;
        }
      }
    }
    if (end > 0) blocks.push({ text: src.slice(open, end), at: m.index });
  }
  return blocks;
}

/** 第一层键：`key:` 与简写 `key,`（按行首缩进 2 空格判断层级；块本身从 `{` 开始） */
function firstLevelKeys(block) {
  const keys = new Set();
  const body = block.slice(1, -1);
  let depth = 0;
  for (const rawLine of body.split(String.fromCharCode(10))) {
    const line = rawLine.trim();
    if (depth === 0) {
      const m = /^([A-Za-z_][A-Za-z0-9_]*)\s*:/.exec(line);
      const m2 = /^([A-Za-z_][A-Za-z0-9_]*)\s*,?$/.exec(line);
      if (m) keys.add(m[1]);
      else if (m2 && m2[1] !== 'return') keys.add(m2[1]);
    }
    for (const ch of line) {
      if (ch === '{' || ch === '[' || ch === '(') depth += 1;
      else if (ch === '}' || ch === ']' || ch === ')') depth -= 1;
    }
  }
  return [...keys];
}

const pluginFiles = walk(YANG_DIR).filter((f) => !/\/(index|scoring|types)\.ts$/.test(f));
const schools = [];
for (const file of pluginFiles) {
  const src = fs.readFileSync(file, 'utf8');
  const keys = new Set();
  for (const b of detailsBlocks(src)) for (const k of firstLevelKeys(b.text)) keys.add(k);
  if (keys.size > 0) {
    schools.push({ file: path.relative(ROOT, file), keys: [...keys].sort() });
  }
}

const allKeys = [...new Set(schools.flatMap((s) => s.keys))].sort();

const readerFiles = [
  ...walk(path.join(ROOT, 'src/components')),
  ...walk(path.join(ROOT, 'src/hooks')),
  ...walk(path.join(ROOT, 'src/utils')),
  ...walk(path.join(ROOT, 'src/services')),
].filter((f) => !f.includes(`${path.sep}engine${path.sep}`));
const readerSources = readerFiles.map((f) => ({ file: path.relative(ROOT, f), text: fs.readFileSync(f, 'utf8') }));

function readerPatterns(key) {
  const k = escapeRe(key);
  return [
    new RegExp(String.raw`details\s*\??\.\s*${k}\b`),
    new RegExp(String.raw`details\s+as\s+[\s\S]{0,400}?\)\s*\??\.\s*${k}\b`),
    new RegExp(String.raw`\{[^}]{0,400}\b${k}\b[^}]{0,400}\}\s*=\s*[^;\n]{0,80}details`),
    new RegExp(String.raw`details\s*(\?\.)?\[\s*['"]${k}['"]\s*\]`),
    new RegExp(String.raw`details[^\n]*['"]${k}['"]`),
  ];
}

/**
 * **第二版判据（关键修正）**：第一版把"没有按名字读"直接判成 `no-reader`，
 * 结果 74 个字段里 60 个"无读者" —— **假红**。阳宅面板有两处**通用展开**：
 *   · `SchoolsDetailSection.formatDetailRows(details)` → `Object.entries(details)`（每个流派的折叠卡）
 *   · `YangResultCards`「详细数据」→ `Object.entries(details).filter(skipKeys…)`
 * 只要 `details` 流进这些通用展开，**字段就会被看到**（只是没有专门排版）。
 * 于是状态改成三态：`direct`（按名字读/专门展示）｜`generic`（只有通用展开）｜`none`（真看不到）。
 */
const GENERIC_PATTERNS = [
  /Object\.(entries|keys|values)\(\s*[^)]{0,120}details/,
  /formatDetailRows\(\s*[^)]{0,120}details/,
  /formatDetailValue\(\s*[^)]{0,120}details/,
];
const genericReaderFiles = readerSources.filter((r) => GENERIC_PATTERNS.some((re) => re.test(r.text)));
const hasGenericExpansion = genericReaderFiles.length > 0;

const rows = allKeys.map((key) => {
  const pats = readerPatterns(key);
  const hits = readerSources.filter((r) => pats.some((re) => re.test(r.text)));
  const bare = new RegExp(String.raw`\b${escapeRe(key)}\b`);
  return {
    key,
    readers: hits.length,
    files: hits.slice(0, 3).map((h) => h.file),
    bareMentions: readerSources.filter((r) => bare.test(r.text)).length,
    schools: schools.filter((s) => s.keys.includes(key)).map((s) => path.basename(s.file, '.ts')),
    status: hits.length > 0 ? 'direct' : hasGenericExpansion ? 'generic' : 'none',
  };
});

const noReader = rows.filter((r) => r.status === 'none');
const genericOnly = rows.filter((r) => r.status === 'generic');
const direct = rows.filter((r) => r.status === 'direct');
const summary = {
  at: new Date().toISOString(),
  schoolFiles: schools.length,
  fields: rows.length,
  direct: direct.length,
  genericOnly: genericOnly.length,
  noReader: noReader.length,
  genericReaderFiles: genericReaderFiles.map((r) => r.file),
  noReaderKeys: noReader.map((r) => r.key),
  genericOnlyKeys: genericOnly.map((r) => r.key),
  perSchool: schools.map((s) => ({
    file: s.file,
    keys: s.keys.length,
    noReader: s.keys.filter((k) => noReader.some((r) => r.key === k)),
  })),
  rows,
};

if (asJson) {
  process.stdout.write(JSON.stringify(summary, null, 1) + String.fromCharCode(10));
} else {
  console.log(
    `阳宅 details 字段：${rows.length}（来自 ${schools.length} 个流派文件）｜` +
      `专门展示 ${direct.length} / 仅通用展开 ${genericOnly.length} / **真无读者 ${noReader.length}**`,
  );
  console.log(`通用展开位置：${genericReaderFiles.map((r) => r.file).join('、') || '（未发现）'}`);
  if (noReader.length) console.log(`真无读者：${noReader.map((r) => r.key).join(', ')}`);
}

if (asCheck && noReader.length > 0) {
  console.error(`✗ 有 ${noReader.length} 个字段既没有按名字读、也没有通用展开：${noReader.map((r) => r.key).join(', ')}`);
  process.exit(1);
}

const YANG_EVIDENCE_DIR = evidenceDir('B3843_EVIDENCE_DIR');
// 相对路径按仓库根解析（脚本可能从非仓根 cwd 被调用）
const YANG_EVIDENCE_ABS = path.isAbsolute(YANG_EVIDENCE_DIR) ? YANG_EVIDENCE_DIR : path.join(ROOT, YANG_EVIDENCE_DIR);
fs.mkdirSync(YANG_EVIDENCE_ABS, { recursive: true });
fs.writeFileSync(path.join(YANG_EVIDENCE_ABS, '_tmp_b3843_yang_details.json'), JSON.stringify(summary, null, 1));

if (mdOut) {
  const LF = String.fromCharCode(10);
  const lines = [
    '# 阳宅 `details` 字段消费审计（B3843）',
    '',
    `> 流派文件 ${schools.length} 个；字段 ${rows.length} 个：**专门展示 ${direct.length} / 仅通用展开 ${genericOnly.length} / 真无读者 ${noReader.length}**。`,
    '> 判据：①按名字读（`details?.key`／类型断言／解构／下标／同行字面量）→ `direct`；',
    '> ②只被通用展开（`Object.entries(details)` / `formatDetailRows(details)`）→ `generic`；③都没有 → `none`。',
    '> **不认**任意对象上的同名属性（否则 `score`/`level` 会把全部字段判成有人读）。',
    '> 边界：只统计 `details` 第一层键（嵌套对象内部键不单列）。',
    '',
    `通用展开位置：${genericReaderFiles.map((r) => `\`${r.file}\``).join('、') || '（未发现）'}`,
    '',
    '## 真无读者（= 算了但看不到，需修）',
    '',
    ...(noReader.length
      ? noReader.map((r) => `- \`${r.key}\`（出现在 ${r.schools.join('、') || '?'}）`)
      : ['（无）—— 所有字段至少能被通用表格列出']),
    '',
    '## 仅通用展开（能看见，但没有专门排版；UX 优先级信号）',
    '',
    ...(genericOnly.length
      ? genericOnly.map((r) => `- \`${r.key}\`（${r.schools.join('、')}）`)
      : ['（无）']),
    '',
    '## 按流派',
    '',
    '| 流派文件 | 字段数 | 无读者 |',
    '|---|---|---|',
    ...summary.perSchool.map((s) => `| \`${s.file}\` | ${s.keys} | ${s.noReader.length ? s.noReader.map((k) => `\`${k}\``).join(' ') : '—'} |`),
    '',
    '## 全部字段',
    '',
    '| 字段 | 状态 | 读者数 | 代表读者 | 流派 |',
    '|---|---|---|---|---|',
    ...rows.map(
      (r) =>
        `| \`${r.key}\` | ${r.status === 'consumed' ? '✅' : '❌'} | ${r.readers} | ${r.files.map((f) => `\`${f}\``).join('<br>') || '—'} | ${r.schools.join('、')} |`,
    ),
    '',
  ];
  fs.writeFileSync(mdOut, lines.join(LF));
  console.log(`已写 ${mdOut}`);
}
