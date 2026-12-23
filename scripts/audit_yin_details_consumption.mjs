/**
 * B3813 — **阴宅 `details` 字段消费审计**：引擎算出来的字段，前端到底有没有人看？
 *
 * 由来：本月已两次遇到"功能存在≠功能可见"（B3799 洼地水面从未画出、B3804 `landmarksDrawn` 统计时机错）。
 * 那两次是**画**的层面；这一层是**数据**的层面：引擎往 `details` 里塞了 56 个顶层字段，
 * 只要没人读，"算了"就等于"没有"（AGENTS §〇.7 的"前端显示遗漏"）。
 *
 * 判据（第二版，补上了"带类型断言"与"解构"两种真实写法）：
 *   ① `details?.key` / `details.key`
 *   ② `(…details as any)?.key`（`useYinDerived` 几乎全是这种，第一版因此漏报一大片）
 *   ③ `{ a, key } = …details`（解构）
 *   ④ `details['key']`（下标）／同行出现 details 且含该 key 字面量
 * **不认**任意对象上的同名属性访问——那会让 `.dem` `.facing` `.bestPoints` 这类通用词把 56 个字段全判成"有人读"。
 *
 * B4032 扩展：**三面覆盖矩阵**（面板 / 3D / 导出）。同一字段"面板有、3D 没有、导出没有"是真实缺口
 * —— B4019/B4020/B4022 接进 2D 面板后，B4027 才补 3D、B4028 才补导出，**三批才补齐一个字段**。
 * 判据按文件归属切三面（见 SURFACES），输出 `--matrix` 时打表格。
 *
 * 用法：
 *   node scripts/audit_yin_details_consumption.mjs
 *   node scripts/audit_yin_details_consumption.mjs --json
 *   node scripts/audit_yin_details_consumption.mjs --md docs/阴宅details字段消费审计_20261027.md
 */
import fs from 'node:fs';
import { stripComments } from './lib/comment_strip.mjs';   // B5648：注释里的 `details.dem` 不是读者
import path from 'node:path';

const args = process.argv.slice(2);
const asJson = args.includes('--json');
const mdIdx = args.indexOf('--md');
const mdOut = mdIdx >= 0 ? args[mdIdx + 1] : null;

const ROOT = process.cwd();
const ENGINE_FILE = path.join(ROOT, 'src/engine/fengshui/yin/index.ts');

function walk(dir, out = []) {
  let names = [];
  try { names = fs.readdirSync(dir); } catch { return out; }
  for (const name of names) {
    const p = path.join(dir, name);
    const st = fs.statSync(p);
    if (st.isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(name)) out.push(p);
  }
  return out;
}

const src = fs.readFileSync(ENGINE_FILE, 'utf8');
const anchor = 'const details: Record<string, unknown> = {';
const start = src.indexOf(anchor);
if (start < 0) {
  console.error('✗ 找不到 details 定义（引擎结构变了？请更新本脚本的锚点）');
  process.exit(1);
}
let depth = 0;
let end = -1;
for (let j = src.indexOf('{', start); j < src.length; j++) {
  if (src[j] === '{') depth += 1;
  else if (src[j] === '}') { depth -= 1; if (depth === 0) { end = j + 1; break; } }
}
const block = src.slice(start, end);
const keys = [...block.matchAll(/\n {4}([A-Za-z_][A-Za-z0-9_]*):/g)].map((m) => m[1]);

const readerFiles = [
  ...walk(path.join(ROOT, 'src/components')),
  ...walk(path.join(ROOT, 'src/engine')).filter((f) => f !== ENGINE_FILE),
  ...walk(path.join(ROOT, 'src/hooks')),
  ...walk(path.join(ROOT, 'src/utils')),
  ...walk(path.join(ROOT, 'src/services')),
];
// 注意：`path.relative` 在 Windows 返回反斜杠 ⇒ 面归属正则（`^src/components/…`）会全落空。
// 统一转成 `/`（B4030 同坑）。
const readerSources = readerFiles.map((f) => ({
  file: path.relative(ROOT, f).split(path.sep).join('/'),
  // B5648：**先剥注释再数读者**（`YinResultsPanel` 的说明文字里写着 `details.dem.metadata…`，
  // 首版把它当成第 6 个读者 ⇒ 锁 3 从 5 涨到 6，判据自己把自己弄红）
  text: stripComments(fs.readFileSync(f, 'utf8')),
}));

/**
 * B4032：**三面归属**（按文件路径判定，避免"同名 key 出现在别的面里"被误算）
 * - panel：阴宅面板与 hooks/派生层
 * - scene3d：3D 场景与其引擎
 * - report：导出/打印/PDF
 */
const SURFACES = {
  panel: [/^src\/components\/panels\/yin\//, /^src\/components\/panels\/FengshuiYinPanel\.tsx$/, /^src\/hooks\//, /^src\/stores\//],
  scene3d: [/^src\/components\/visualizations\/YinTerrain3DScene\.tsx$/, /^src\/engine\/fengshui\/yin\/yin_terrain_3d_engine\.ts$/],
  report: [/^src\/utils\/fengshui_pdf_export\.ts$/, /^src\/utils\/report_/, /^src\/components\/panels\/ExportPanel\.tsx$/],
};
function surfaceOf(file) {
  for (const [name, res] of Object.entries(SURFACES)) {
    if (res.some((re) => re.test(file))) return name;
  }
  return null;
}

/**
 * 动态正则里的变量必须转义（B3656 的闸门会扫这个）：
 * 这里 `key` 虽然来自源码里的标识符（`[A-Za-z_][A-Za-z0-9_]*`），但**不靠这个前提吃饭**——
 * 一旦以后有人换个来源（比如从 JSON 读字段名），未转义就会变成"字符类退化"。
 */
function escapeRe(s) {
  return String(s).replace(new RegExp('[.*+?^${}()|[]\\]', 'g'), '\\$&');
}


/** 五种真实读取的判据（正则用 String.raw 写，避免层层转义走样） */
function readerPatterns(key) {
  const k = escapeRe(key);
  return [
    // B4060：`details.bestPoints[i].<key>` 这类**嵌套字段**也要算（此前只认 details 顶层）
    new RegExp(String.raw`bestPoints[^
]{0,120}\.${k}`),
    new RegExp(String.raw`details\s*\??\.\s*${k}\b`),
    // 类型断言里的类型可能含分号/花括号（`as { a: string; b: number }`），不能用 `[^;]` 截断——
    // 实测 `veinDegradation` 就是这么被漏掉的（useYinDerived 全是这种写法）。
    new RegExp(String.raw`details\s+as\s+[\s\S]{0,400}?\)\s*\??\.\s*${k}\b`),
    new RegExp(String.raw`\{[^}]{0,400}\b${k}\b[^}]{0,400}\}\s*=\s*[^;\n]{0,80}details`),
    new RegExp(String.raw`details\s*(\?\.)?\[\s*['"]${k}['"]\s*\]`),
    new RegExp(String.raw`details[^\n]*['"]${k}['"]`),
    // B5421：导出层用 fsPick/pickStr 动态取 details 字段（不写 `details.key`）也算读者
    new RegExp(String.raw`(?:fsPick|pick|pickStr|pickArr)\s*\([^
]{0,120}['"]${k}['"]`),
  ];
}

const rows = keys.map((key) => {
  const pats = readerPatterns(key);
  const hits = readerSources.filter((r) => pats.some((re) => re.test(r.text)));
  const reBare = new RegExp(String.raw`\b${key}\b`);
  const bareMentions = readerSources.filter((r) => reBare.test(r.text)).length;
  // B4032：按面归类（同一字段可能只在某几面被读）
  const surfaces = new Set();
  for (const h of hits) {
    const sf = surfaceOf(h.file);
    if (sf) surfaces.add(sf);
  }
  return {
    key,
    readers: hits.length,
    files: hits.slice(0, 4).map((h) => h.file),
    bareMentions,
    status: hits.length > 0 ? 'consumed' : 'no-reader',
    surfaces: ['panel', 'scene3d', 'report'].filter((x) => surfaces.has(x)),
    /** B4032：只在一面被读的字段 —— 真正的"显示遗漏"候选（尤其 advisory 类判据） */
    singleSurface: surfaces.size === 1 ? [...surfaces][0] : (surfaces.size === 0 ? null : 'multi'),
  };
});

const consumed = rows.filter((r) => r.status === 'consumed');
const noReader = rows.filter((r) => r.status === 'no-reader');

/** B4032：三面覆盖矩阵（哪些字段只有一面/两面消费者） */
const surfaceCounts = { panel: 0, scene3d: 0, report: 0, none: 0, multi: 0 };
for (const r of rows) {
  if (r.status !== 'consumed') { surfaceCounts.none += 1; continue; }
  if (r.singleSurface === 'multi') surfaceCounts.multi += 1;
  else if (r.singleSurface) surfaceCounts[r.singleSurface] += 1;
}
const singleSurfaceRows = rows.filter((r) => r.status === 'consumed' && r.singleSurface && r.singleSurface !== 'multi');

const summary = {
  engineFile: path.relative(ROOT, ENGINE_FILE),
  fields: rows.length,
  consumed: consumed.length,
  noReader: noReader.length,
  surfaceCounts,
  singleSurfaceKeys: singleSurfaceRows.map((r) => `${r.key}@${r.singleSurface}`),
  noReaderKeys: noReader.map((r) => r.key),
  rows,
};

if (asJson) {
  process.stdout.write(JSON.stringify(summary, null, 1) + '\n');
} else {
  console.log(`阴宅 details 字段：${rows.length}（有人读 ${consumed.length} / 无读者 ${noReader.length}）`);
  if (noReader.length) console.log(`无读者：${noReader.map((r) => r.key).join(', ')}`);
}

if (mdOut) {
  const LF = String.fromCharCode(10);
  const lines = [
    '# 阴宅 `details` 字段消费审计（B3813）',
    '',
    `> 引擎：\`${summary.engineFile}\`；字段 ${rows.length} 个：**有人读 ${consumed.length} / 无读者 ${noReader.length}**。`,
    '> 判据：`details?.key` / `(…details as any)?.key` / 解构 / 下标 / 同行字面量；**不认**任意对象上的同名属性。',
    '',
    '| 字段 | 状态 | 读者数 | 代表读者 |',
    '|---|---|---|---|',
    ...rows.map((r) => `| \`${r.key}\` | ${r.status === 'consumed' ? '✅ 有人读' : '❌ 无读者'} | ${r.readers} | ${r.files.map((f) => `\`${f}\``).join('<br>') || '—'} |`),
    '',
    '## 待裁定（无读者）',
    ...(noReader.length
      ? noReader.map((r) => `- \`${r.key}\`（同名提及 ${r.bareMentions} 处）：**该给前端** / **该删** / **纯内部调试**？`)
      : ['（无）']),
  ];
  fs.mkdirSync(path.dirname(path.resolve(mdOut)), { recursive: true });
  fs.writeFileSync(mdOut, lines.join(LF) + LF, 'utf8');
  console.log(`✓ 已写出 ${mdOut}`);
}
