/**
 * B1450：全量测试分段跑（工程债修复——B1449 台账 #5）
 *
 * 背景：批次锁（B1xxx 语证/对拍/显示锁）累计后 tests/engine 达 1038 文件，
 * 单进程全量 vitest run > 30 分钟（工具/CI 超时截断，无法作为完成验证门）。
 *
 * 方案：按目录+shard 顺序分段，每段独立 vitest 进程（maxForks 5 配额独占），
 * 日志落 _test_logs/<seg>.log，末尾输出 JSON 汇总；任一段失败退出码非 0。
 *
 * 用法：
 *   node scripts/test_segmented.mjs                # 全部段
 *   node scripts/test_segmented.mjs engine-1      # 只跑指定段
 *   node scripts/test_segmented.mjs --list        # 列出段
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync, statSync, readFileSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { parseVitestTotals } from './lib/vitest_summary.mjs';
import { TEST_SEGMENT_KEYS, mergeSegmentSummary } from './lib/test_segments.mjs';   // B5134：分片 key 单一真源

const SEGMENTS = [
  { key: 'components', args: ['run', 'tests/components'] },
  { key: 'server-utils', args: ['run', 'tests/server', 'tests/utils'] },
  // B1450：engine shard 并发下重计算锁（compileFullReport 顶层执行 48-51s）超 30s 默认阈，
  // 提至 120s 防误报（仅 shard 跑法生效，不影响默认 npx vitest 30s 阈）
  { key: 'engine-1', args: ['run', 'tests/engine', '--shard=1/3', '--test-timeout=120000'] },
  { key: 'engine-2', args: ['run', 'tests/engine', '--shard=2/3', '--test-timeout=120000'] },
  { key: 'engine-3', args: ['run', 'tests/engine', '--shard=3/3', '--test-timeout=120000'] },
  // B5136：批命子项目（51 文件 / 262 用例）—— 它在 `tests/**` 的 include 里，分片跑法此前**漏了它**
  { key: 'batch_ming', args: ['run', 'tests/batch_ming'] },
  { key: 'src', args: ['run', 'src'] },
];

const arg = process.argv[2];
if (arg === '--list') {
  console.log(SEGMENTS.map((s) => s.key).join('\n'));
  process.exit(0);
}

const only = arg && !arg.startsWith('-') ? arg : null;
const segs = only ? SEGMENTS.filter((s) => s.key === only) : SEGMENTS;
if (segs.length === 0) {
  console.error(`unknown segment: ${only} (use --list)`);
  process.exit(2);
}

const root = process.cwd();
const logDir = path.join(root, '_test_logs');
mkdirSync(logDir, { recursive: true });

/**
 * B5134：key 清单必须与 `lib/test_segments.mjs` 一致 —— 否则体检方会漏报某一片
 * （“两处各写一份清单，迟早漂开”正是本会话反复修的类）。
 */
{
  const here = SEGMENTS.map((x) => x.key).slice().sort().join(',');
  const there = TEST_SEGMENT_KEYS.slice().sort().join(',');
  if (here !== there) {
    console.error(`[seg] ❌ 分片 key 与 test_segments.mjs 不一致：脚本=${here} ｜ 真源=${there}`);
    process.exit(1);
  }
}

const results = [];
for (const seg of segs) {
  const logFile = path.join(logDir, `${seg.key}.log`);
  console.log(`[seg] ${seg.key} → vitest ${seg.args.join(' ')}`);
  const t0 = Date.now();
  const r = spawnSync('npx', ['vitest', ...seg.args], {
    cwd: root,
    encoding: 'utf8',
    shell: process.platform === 'win32',
    maxBuffer: 64 * 1024 * 1024,
  });
  const durMs = Date.now() - t0;
  const out = (r.stdout ?? '') + (r.stderr ?? '');
  writeFileSync(logFile, out, 'utf8');
  /**
   * B4470：解析抽到 `scripts/lib/vitest_summary.mjs`（可单测）。旧实现漏了"带 skipped"的写法 ⇒ `tests=0/0`。
   */
  const totals = parseVitestTotals(out);
  const failed = totals.failed;
  const passed = totals.passed;
  const total = totals.total;
  if (!totals.parsed) {
    console.warn(`[seg] ⚠ ${seg.key} 未能解析 vitest 汇总行（rc=${r.status}）—— 读数不可用，请看 ${path.relative(root, logFile)}`);
  }
  /**
   * **B5237 —— 分片红要能区分「真红」与「机器被压住的红」。**
   *
   * 现场：同一份代码，`server-utils` 先 799.6s（1 红）、再 1,091.4s（7 红）；7 条单独复跑**全过**，
   * 报错清一色 `Test timed out in 60000ms` / `spawnSync ETIMEDOUT` —— 是负载不是缺陷。
   * 没有负载记录时，下一次只能重新考古"这 7 条到底是不是坏的"。
   * 现记录 `loadAvg1m` / `freeMemMb` / `durMs`：红的条目自带"当时机器什么状态"。
   */
  const entry = {
    key: seg.key, rc: r.status, durMs, failed, passed, skipped: totals.skipped, parsed: totals.parsed, total,
    loadAvg1m: Number(os.loadavg()[0].toFixed(2)),
    freeMemMb: Math.round(os.freemem() / 1048576),
    logFile: path.relative(root, logFile), logBytes: existsSync(logFile) ? statSync(logFile).size : 0,
  };
  results.push(entry);
  console.log(`[seg] ${seg.key} rc=${r.status} ${ (durMs / 1000).toFixed(1) }s tests=${passed}/${total}`
    + `${totals.skipped ? ` skipped=${totals.skipped}` : ''}${failed ? ` FAILED=${failed}` : ''}`);
}

const allOk = results.every((r) => r.rc === 0);
/**
 * B5134 —— **按 key 合并**，不再整体覆盖。
 *
 * 旧实现每次只写本轮结果 ⇒ `summary.json` 永远只有**最后一次跑的那一片**，
 * 「哪一片多久没跑 / 从来没跑」完全看不见（B5133 的教训：盲区在很久没跑的片里）。
 * 现：每片保留**最后一次**实跑（含 `at`），体检脚本据此报「最旧的一片」与「从未跑过」。
 */
const summaryPath = path.join(logDir, 'summary.json');
let prevSegments = [];
try {
  const prev = JSON.parse(readFileSync(summaryPath, 'utf8'));
  if (Array.isArray(prev?.segments)) prevSegments = prev.segments;
} catch { /* 首次读取或文件损坏：从空开始 */ }
const at = new Date().toISOString();
const merged = mergeSegmentSummary(prevSegments, results, at);
const summary = { ok: allOk, updatedAt: at, ranThisTime: merged.ranThisTime, segments: merged.segments };
writeFileSync(summaryPath, JSON.stringify(summary, null, 2), 'utf8');
console.log('[seg] summary → _test_logs/summary.json ' + (allOk ? 'ALL GREEN' : 'HAS FAILURES'));
process.exit(allOk ? 0 : 1);
