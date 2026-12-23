/**
 * B4012 — **报告顶层字段的「算了没人看」审计**（阴宅/阳宅 `details` 审计的升级版）。
 *
 * 由来：B3813（阴宅 details 56 字段）与 B3843（阳宅 74 字段）已证明这类审计能找出
 * “引擎算了、前端不读”的字段。但**整份报告**有 **106 个顶层键**（B3988 实测），
 * 其中有的字段很贵（`periodReading` 8.4MB、`lifecycleReport` 5.2MB），若前端从不读，
 * 就是纯浪费（响应体 / 缓存 / 序列化时间），或者意味着**漏显示**。
 *
 * 判据（保守，避免误判）：
 *   只在前端目录里找 `report.<key>` / `r.<key>` / `.␣<key>` 形式的读取；
 *   键名过短（≤3 字符）或过于通用（score/level/name/…）时标记为 `generic`（人工复核），
 *   不直接算“无读者”—— 通用词做严格匹配会大幅误判（B3813/B3843 的教训）。
 *
 * 用法：
 *   node scripts/audit_report_field_consumption.mjs [--json] [--md <path>]
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { assertKnownFlags } from './lib/cli_flags.mjs';

assertKnownFlags(
  process.argv,
  ['--json', '--md'],
  'node scripts/audit_report_field_consumption.mjs [--json] [--md <path>]',
);

const ROOT = process.cwd();
const FRONT_DIRS = ['src/components', 'src/hooks', 'src/stores', 'src/utils', 'src/services', 'src/App.tsx'];
const GENERIC = new Set([
  'score', 'level', 'name', 'type', 'value', 'data', 'items', 'list', 'summary', 'detail', 'details',
  'index', 'count', 'total', 'status', 'meta', 'date', 'year', 'month', 'day', 'hour', 'gender',
]);

function walk(p, out = []) {
  const st = (() => { try { return fs.statSync(p); } catch { return null; } })();
  if (!st) return out;
  if (st.isDirectory()) {
    for (const n of fs.readdirSync(p)) walk(path.join(p, n), out);
  } else if (/\.(ts|tsx)$/.test(p)) out.push(p);
  return out;
}

/** 取报告顶层键（走一次真实编译；失败则退回类型声明解析） */
function reportKeys() {
  try {
    const script = `
      import { compileFullReport } from './src/engine/processor.ts';
      const r = compileFullReport('1990-08-20 10:30:00', 116.4, 39.9, { useTrueSolarTime: false }, 'Asia/Shanghai', '女');
      console.log(JSON.stringify(Object.keys(r)));
    `;
    const tmp = path.join(ROOT, '_tmp_report_keys.ts');
    fs.writeFileSync(tmp, script);
    try {
      const out = execFileSync('npx', ['tsx', tmp], { encoding: 'utf8', timeout: 300_000, stdio: ['ignore', 'pipe', 'ignore'] });
      const line = out.trim().split('\n').filter((l) => l.startsWith('[')).pop();
      return JSON.parse(line);
    } finally {
      fs.rmSync(tmp, { force: true });
    }
  } catch {
    // 回退：从 types.ts 的接口声明里取（可能不全，但不会 0）
    const types = fs.readFileSync('src/engine/types.ts', 'utf8');
    const i = types.indexOf('export interface FullXMSYReport {');
    const body = i >= 0 ? types.slice(i, types.indexOf('\n}', i)) : '';
    return [...body.matchAll(/^\s{2}(\w+)\??\s*:/gm)].map((m) => m[1]);
  }
}

const keys = reportKeys();
const frontFiles = FRONT_DIRS.flatMap((d) => walk(path.join(ROOT, d)));
const frontSrc = frontFiles.map((f) => ({ f, s: fs.readFileSync(f, 'utf8') }));
/**
 * B4243 — **"无读者"必须区分"前端没读"与"根本没人读"**。
 *
 * 现场：本工具报「无读者 1 → reality」，而 `report.reality` **确实有读者**：
 * `src/engine/cross_system/report_event_aggregator.ts`（B216：现实条件供聚合层婚域调制）。
 * 原因是 `FRONT_DIRS` 只含前端目录 —— 于是"仅引擎消费"被说成"没人消费"（B4241 的镜像：
 * 那次是工具看不见*生产者*，这次是看不见*读者*）。
 *
 * 现在分三态：`read`（前端读）/ `engineOnly`（只有引擎读，前端确实用不上）/
 * `none`（**谁都不读** ⇒ 才是真正的死字段）。
 */
const ENGINE_DIRS = ['src/engine'];
const engineFiles = ENGINE_DIRS.flatMap((d) => walk(path.join(ROOT, d)));
const engineSrc = engineFiles.map((f) => ({ f, s: fs.readFileSync(f, 'utf8') }));

const BS = String.fromCharCode(92); // 反斜杠（避免模板/heredoc 吃掉）
const { verdictOf } = await import('./lib/report_field_rules.mjs');
const rows = keys.map((key) => {
  /**
   * B4012b：首版判据漏了两种**最常见的真实写法**，把 63 个字段误判“无读者”
   * （实测 `report?.ziweiDayunReports` 在 ZiweiQizhengSection；`qimenChart` 在 ReportDataExplorerSection 的数据表里）：
   *   ① **可选链** `report?.key`（`report\.key` 匹配不到）；② **字符串字面量** `['qimenChart', '奇门盘']`。
   */
  /**
   * B4012b/c/d：判据经**三次校准**才可信（每次都是“一边倒的数字”暴露的）：
   *   ① 首版只认 `report.key` ⇒ 漏了 **可选链** `report?.key`（63 个字段误判无读者）；
   *   ② 补可选链/字符串字面量后漏了 **多行解构** `const { a, b,` 换行 `c } = report`（剩 5 个）；
   *   ③ 补解构后漏了 **容器名不止 report**（实测 `chart.guolaoPatterns`）（剩 2 个）；
   *   ④ 写这一行时 `\b` 被脚本转义成**退格符**（本仓老坑）—— 所以下面用**字符串包含**而不是正则。
   */
  const CONTAINERS = ['report', 'rep', 'payload', 'fullReport', 'chart', 'data', 'res', 'result', 'r'];
  const esc = key.replace(/[.*+?^${}()|[\]\\]/g, (m) => BS + m);
  const patterns = [
    // 解构单行 `{ …, key } = …`
    new RegExp(`[,{]\\s*${esc}\\s*[,}]\\s*=`),
    // 字符串字面量（数据表/列定义，如 `['qimenChart', '奇门盘']`）
    new RegExp(`['"]${esc}['"]`),
  ];
  // B4012c：**多行解构**（`const { a, b,\n  c } = report;`）—— 单行正则抓不到。
  // 先把每个前端文件里的「解构块」抽出来（从最近的 `{` 到 `} = report|rep|payload|fullReport`），
  // 这些块里的任意标识符都算“被读过”。
  const destructuredKeys = new Set();
  for (const { s: src } of frontSrc) {
    const re = /\}\s*=\s*(?:report|rep|payload|fullReport)\b/g;
    let m;
    while ((m = re.exec(src)) !== null) {
      const close = m.index;
      const open = src.lastIndexOf('{', close);
      if (open < 0) continue;
      const block = src.slice(open + 1, close);
      if (block.length > 4000) continue; // 防御：不是解构块
      for (const id of block.match(/[A-Za-z_$][\w$]*/g) ?? []) destructuredKeys.add(id);
    }
  }

  const readers = [];
  if (destructuredKeys.has(key)) readers.push('(多行解构)');
  const dotted = CONTAINERS.flatMap((c) => [c + '.' + key, c + '?.' + key, c + '?.' + key.replace(/^_/, '')]);
  const hit = (src) => patterns.some((re) => re.test(src)) || dotted.some((d) => src.includes(d));
  for (const { f, s } of frontSrc) {
    if (hit(s)) readers.push(path.relative(ROOT, f));
  }
  // B4243：引擎侧读者（与前端分开记 —— 前端用不上 ≠ 没人用）
  const engineReaders = [];
  for (const { f, s } of engineSrc) {
    if (hit(s)) engineReaders.push(path.relative(ROOT, f));
  }
  const generic = key.length <= 3 || GENERIC.has(key);
  return {
    key,
    readers: readers.length,
    engineReaders: engineReaders.length,
    sample: readers.slice(0, 2),
    engineSample: engineReaders.slice(0, 2),
    generic,
    // B4243：判据抽到 `scripts/lib/report_field_rules.mjs`（可单测）
    verdict: verdictOf({ frontReaders: readers.length, engineReaders: engineReaders.length, generic }),
  };
});

const summary = {
  at: new Date().toISOString(),
  totalKeys: rows.length,
  read: rows.filter((r) => r.verdict === 'read').length,
  engineOnly: rows.filter((r) => r.verdict === 'engineOnly').map((r) => ({ key: r.key, sample: r.engineSample })),
  generic: rows.filter((r) => r.verdict === 'generic').length,
  none: rows.filter((r) => r.verdict === 'none').map((r) => r.key),
  rows,
};

fs.mkdirSync('docs/evidence', { recursive: true });
fs.writeFileSync(process.env.REPORT_CONSUMPTION_FILE || 'docs/evidence/_tmp_b4012_report_consumption.json', JSON.stringify(summary, null, 1));

console.log(`报告顶层键 ${summary.totalKeys} ｜ 前端有读者 ${summary.read} ｜ 仅引擎读者 ${summary.engineOnly.length}`
  + ` ｜ 通用词待人工 ${summary.generic} ｜ **真无读者 ${summary.none.length}**`);
if (summary.engineOnly.length) {
  console.log('  仅引擎读者（前端用不上，但引擎自己在吃）：'
    + summary.engineOnly.map((x) => `${x.key}@${String(x.sample[0] ?? '').split('/').pop()}`).join('、'));
}
if (summary.none.length) console.log('  真无读者：' + summary.none.join('、'));

const mdIdx = process.argv.indexOf('--md');
if (mdIdx > 0) {
  const md = [
    '# 报告顶层字段消费审计（B4012）',
    '',
    `> 生成：${summary.at}｜样本盘 1990-08-20 10:30 女 / 顶层键 **${summary.totalKeys}**`,
    `> 判据：只认前端目录（components/hooks/stores/utils/services/App）里 \`report.<key>\` 这类**具名读取**；≤3 字符或通用词归 \`generic\` 待人工复核。`,
    '',
    '| 字段 | 读者数 | 判定 | 样例读者 |',
    '|---|---|---|---|',
    ...rows
      .slice()
      .sort((a, b) => (a.verdict === b.verdict ? b.readers - a.readers : a.verdict.localeCompare(b.verdict)))
      .map((r) => `| \`${r.key}\` | ${r.readers} | ${r.verdict === 'read' ? '有读者' : r.verdict === 'generic' ? '通用词' : '**无读者**'} | ${r.sample.join(', ') || '—'} |`),
    '',
    `**无读者 ${summary.none.length} 个**：${summary.none.join('、') || '—'}`,
  ];
  fs.writeFileSync(process.argv[mdIdx + 1], md.join('\n') + '\n');
  console.log(`md → ${process.argv[mdIdx + 1]}`);
}

if (process.argv.includes('--json')) console.log(JSON.stringify(summary, null, 1));
