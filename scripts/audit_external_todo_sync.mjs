#!/usr/bin/env node
/**
 * B5197 —— **「外部依赖一页纸」的数字必须与实测同步**（否则它会变成新的化石）。
 *
 * 由来（B5185 现场）：一页纸 ⑦ 写 112MB/21 文件，第二天实测 87MB/19 文件；
 * ⑤ 写了「可清理 32.1MB」，而工具口径实测「可淘汰 0MB」。**静态文档挡不住漂移**。
 *
 * 判据（只做**本地、确定性**的三项；AI 通道要出站 ⇒ 不在此处，见文档里的命令）：
 *   ① `history_full` 合计 MB   与文档数字偏差 ≤ 10%
 *   ② 行为日志合计 MB          与文档数字偏差 ≤ 25%（增长快，允许更大漂移）
 *   ③ `dist/assets` 可淘汰 MB  与文档数字偏差 ≤ 2MB（几乎应恒 0）
 *
 * 用法：node scripts/audit_external_todo_sync.mjs [--json]
 * 退出码：0 = 一致；1 = 有漂移（提示改文档或改环境）。
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { assertKnownFlags } from './lib/cli_flags.mjs';

const argv = process.argv.slice(2);
/**
 * **B5201**：默认**不出站**（闸门要快且确定）；`--with-network` 才额外核对 ① AI 通道。
 */
assertKnownFlags(argv, ['--json', '--with-network'], 'node scripts/audit_external_todo_sync.mjs [--json] [--with-network]');
const WITH_NETWORK = argv.includes('--with-network');
const asJson = argv.includes('--json');
const DOC_PATH = 'docs/外部依赖与待办_20261127.md';

/** 目录合计字节（只算普通文件） */
function dirBytes(dir, filter = () => true) {
  let bytes = 0;
  let files = 0;
  for (const n of readdirSync(dir)) {
    let st;
    try {
      st = statSync(path.join(dir, n));
    } catch {
      continue;
    }
    if (!st.isFile() || !filter(n)) continue;
    bytes += st.size;
    files += 1;
  }
  return { mb: Math.round(bytes / (1024 * 1024)), files };
}

/** 文档里"最新实测"那段附近的数字（按段落取，避免命中历史值） */
export function numbersInDoc(doc) {
  // 逐行匹配 + `new RegExp`（避免正则字面量里的转义在跨平台写入时被吃掉）
  const lines = doc.split(String.fromCharCode(10));
  const fromLine = (test, pattern) => {
    const line = lines.find((l) => test(l)) ?? "";
    const m = new RegExp(pattern).exec(line);
    return m ? Number(m[1]) : NaN;
  };
  return {
    // 6：取舍表那行（实测：22 文件 / 493MB / …）
    // 6：用**小节标题**取数（`## 6 历史库 493MB …`）——标题里那个数就是本页的权威值，唯一且稳定
    historyMb: fromLine((l) => l.startsWith("## ⑥ 历史库") || l.startsWith("## 6 历史库"), "([0-9]+)MB"),
    // 7：现状行（… 合计 87MB …）
    logsMb: fromLine((l) => l.includes("现状") && l.includes("合计"), "合计 [*]*([0-9]+)MB"),
    // 5：保留策略口径行（→ 可淘汰 0 个 0MB）
    assetsDroppableMb: fromLine((l) => l.includes("保留策略口径"), "可淘汰 [0-9]+ 个 ([0-9]+)MB"),
  };
}


async function main() {

  const doc = readFileSync(DOC_PATH, 'utf8');
  const declared = numbersInDoc(doc);

  const historyFull = dirBytes(path.join('server', 'data', 'history_full'));
  // B5232：与巡检同口径 —— 历史备份 gz 也是同一批数据（实测 42MB）
  const historyBackup = dirBytes(path.join('server', 'data'), (n) => /^history_data.*[.]gz$/.test(n));
  const history = { mb: historyFull.mb + historyBackup.mb, files: historyFull.files + historyBackup.files };
  /**
   * **B5232 —— 与巡检同口径：日志必须含 `log-archive/*.gz`（B5230 修的正是这个）。**
   *
   * 现场：巡检改成"含归档"后读 102MB，而本脚本仍只数 .jsonl 读 89MB ——
   * **同一个指标两套实现 ⇒ 两个答案**（B5225 同族）。这里直接复用巡检的入口/归档两段。
   */
  const logsLive = dirBytes(path.join('server', 'data'), (n) => /^(user_activity|chat_log|client_errors|server_errors|yin_perf)-[0-9]{8}[.]jsonl$/.test(n));
  const logsArchive = dirBytes(path.join('server', 'data', 'log-archive'));
  const logs = { mb: logsLive.mb + logsArchive.mb, files: logsLive.files + logsArchive.files };

  /** ③ 用"按保留策略可淘汰"的真口径（与 prune 工具一致：maxPerBase=3） */
  function assetsDroppable() {
    const dir = path.join('dist', 'assets');
    let entries = [];
    try {
      entries = readdirSync(dir).map((n) => {
        const st = statSync(path.join(dir, n));
        return { n, size: st.size, mtime: st.mtimeMs };
      });
    } catch {
      return { mb: 0, files: 0 };
    }
    const groups = new Map();
    for (const e of entries) {
      const m = /^(.+)-[A-Za-z0-9_-]{8}\.(js|css|png|woff2?|svg)$/.exec(e.n);
      const base = m ? `${m[1]}.${m[2]}` : e.n;
      if (!groups.has(base)) groups.set(base, []);
      groups.get(base).push(e);
    }
    let drop = 0;
    for (const arr of groups.values()) {
      arr.sort((a, b) => b.mtime - a.mtime);
      drop += arr.slice(3).reduce((a, x) => a + x.size, 0);
    }
    return { mb: Math.round(drop / (1024 * 1024)), files: entries.length };
  }

  const assets = assetsDroppable();

  const checks = [
    {
      key: 'history',
    /** 单向：只对**增长**报警（缩小是好事，不该红） */
    growOnly: true,
      declared: declared.historyMb,
      measured: history.mb,
      tolerance: Math.max(10, Math.round(declared.historyMb * 0.1)),
      detail: `历史库(含备份) ${history.mb}MB / ${history.files} 个文件（文档写 ${declared.historyMb}MB）`,
    },
    {
      key: 'logs',
    growOnly: true,
      declared: declared.logsMb,
      measured: logs.mb,
      tolerance: Math.round(Math.max(1, declared.logsMb) * 0.25),
      detail: `行为日志 ${logs.mb}MB / ${logs.files} 个文件（文档写 ${declared.logsMb}MB）`,
    },
    {
      key: 'assets',
      declared: declared.assetsDroppableMb,
      measured: assets.mb,
      tolerance: 2,
      detail: `dist/assets 可淘汰 ${assets.mb}MB（文档写 ${declared.assetsDroppableMb}MB；共 ${assets.files} 个文件）`,
    },
  ];

  /**
   * **B5203 —— 增长型指标只对"涨"报警。**
   *
   * 现场：容差写成双侧 ±10%/±25% ⇒ **缩减**（清理之后）也会红，而"变小"恰恰是做对了。
   * 现：`history`/`logs` 单向（只判超上限）；`assets` 仍是双侧（少删/多删都值得看）。
   */
  const isDrift = (c) => {
    if (!Number.isFinite(c.declared)) return true;
    if (c.growOnly) return c.measured - c.declared > c.tolerance;
    return Math.abs(c.measured - c.declared) > c.tolerance;
  };
  const drift = checks.filter(isDrift);
  /** B5201：可选核对 ①（失败不判红，只标记未核对） */
  let aiNote = '未核对（默认不出站；加 --with-network 或跑 npm run check:llm-endpoints）';
  if (WITH_NETWORK) {
    try {
      const { execFileSync } = await import('node:child_process');
      const out = execFileSync(process.execPath, ['scripts/check_llm_endpoints.mjs'], { encoding: 'utf8', timeout: 120_000 });
      const m = new RegExp('可用组合 ([0-9]+)' + String.fromCharCode(92) + '/([0-9]+)').exec(out);
      aiNote = m ? ('实测可用组合 ' + m[1] + '/' + m[2] + '（文档写 0/13）') : '解析不到「可用组合」行';
    } catch (e) {
      // check_llm_endpoints 在「0 可用」时本来就 exit 1 —— 那不是核对失败，要从 stdout 读结果
      const out = String((e && e.stdout) || '') + String((e && e.stderr) || '');   // 两个流都读（脚本可能走 console.error）
      const m = new RegExp('可用组合 ([0-9]+)' + String.fromCharCode(92) + '/([0-9]+)').exec(out);
      aiNote = m ? ('实测可用组合 ' + m[1] + '/' + m[2] + '（文档写 0/13）') : '核对失败（出站受限）—— 不判红';
    }
  }

  if (asJson) {
    process.stdout.write(JSON.stringify({ doc: DOC_PATH, checks, drift: drift.map((d) => d.key) }, null, 1) + String.fromCharCode(10));
  } else {
    console.log(`外部待办页数字同步（${DOC_PATH}）：`);
    for (const c of checks) {
      const ok = !drift.includes(c);
    const delta = c.measured - c.declared;
      const dir = delta === 0 ? '' : (delta > 0 ? `，比文档 +${delta}MB` : `，比文档 ${delta}MB（缩小）`);
    console.log(`  ${ok ? '✓' : '✗'} ${c.detail}（容差 ${c.growOnly ? '只判增长 >' : '±'}${c.tolerance}MB${dir}）`);
    }
    console.log('  · ① AI 通道：' + aiNote);
  if (drift.length === 0) console.log('✅ 三项本地数字与文档一致（AI 通道需网络，见文档内命令）');
    else console.log(`✗ 有 ${drift.length} 项漂移：${drift.map((d) => d.key).join(', ')} —— 请改文档数字或核对环境`);
  }

  return drift.length === 0 ? 0 : 1;
}

const RUN_AS_SCRIPT = Boolean(process.argv[1] && process.argv[1].split(String.fromCharCode(92)).join('/').endsWith('scripts/audit_external_todo_sync.mjs'));
if (RUN_AS_SCRIPT) process.exit(await main());

