/**
 * B3793 — **进程日志巡检**：把 `prod.log` 里的"启动/退出/重试"变成可读的数。
 *
 * 依赖 B3792 给每行加的 ISO 时间戳（没有时间戳的行会被统计成 `legacyLines` 并提示）。
 * 回答三个此前只能靠"行序猜"的问题：
 *   ① 这次启动花了多久（从第一行到 `booted on port`）——端口重试期间会明显变长；
 *   ② 窗口内退出过几次、原因各是什么（`[shutdown] 收到 …`），**无 shutdown 记录的退出 = 非优雅退出**；
 *   ③ 端口占用重试发生过几次（B3764/B3781 的现场证据）。
 *
 * 用法：
 *   node scripts/prod_log_patrol.mjs                 # 默认看 24h
 *   node scripts/prod_log_patrol.mjs --hours 6 --json
 *   node scripts/prod_log_patrol.mjs --file x.log
 *
 * 退出码：0 = 无 FAIL；1 = 有 FAIL；3 = 不适用（日志文件不存在 / 窗口内无带时间戳的行）。
 */
import fs from 'node:fs';
import path from 'node:path';
import { bucketArithmetic } from './lib/bucket_arithmetic.mjs'; // B5627：汇总行必须先完备再判定

const argv = process.argv.slice(2);
const asJson = argv.includes('--json');
const opt = (name, fallback) => {
  const i = argv.indexOf(name);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback;
};
const hours = Number(opt('--hours', process.env.PATROL_LOG_HOURS || 24));
const file = path.resolve(opt('--file', process.env.PROD_LOG_FILE || 'server/data/prod.log'));

const TS_RE = /^\[(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z)\] ?(.*)$/;
const BOOT_RE = /Fullstack server booted on port (\d+)/;
/**
 * B5630 —— **启动计时只能从"启动标记"起算**。
 *
 * 现场：`slow_boot` 报「有启动耗时 **23657s**（6.57h）> 60s」。真相是**停机时长**：
 * 16:25:14 那次重启（有 `[shutdown]`，正常）启动完成后，下一行 `[engine_pool] worker 池就绪`
 * 被当成"下一次启动的第一行"；而该进程 16:47 后没了（无 shutdown 记录 = 非优雅结束），
 * 直到 22:59 才重新启动 ⇒ `22:59:31 − 16:25:14 = 23657s` 被算成"启动耗时"。
 *
 * 判据修正：计时锚点必须是**真正的启动序列第一行**（`[config] 环境:`，每次启动恰好一行；
 * 实测 360 次启动 / 360 行，1:1）。拿不到锚点就记 **null（未知）**，不猜。
 */
const START_RE = /^\[config\] 环境:/;
// 原因可能是 `restart:prod`（含 ASCII 冒号）⇒ 只在**全角冒号**处切；没有全角冒号则退回取首个词
const SHUTDOWN_RE = /^\[shutdown\] 收到 ([^：]+)：/;
const SHUTDOWN_FALLBACK_RE = /^\[shutdown\] 收到 (\S+)/;
const PORT_BUSY_RE = /端口 \d+ 被占用（第 (\d+)\/(\d+) 次/;
const ERR_RE = /(❌|\bERROR\b|\[error\]|失败（|异常:)/;

const results = [];
function add(level, code, detail, hint) {
  results.push({ level, code, detail, ...(hint ? { hint } : {}) });
}

function finish() {
  const fails = results.filter((r) => r.level === 'fail');
  const warns = results.filter((r) => r.level === 'warn');
  const nas = results.filter((r) => r.level === 'na');
  if (asJson) {
    process.stdout.write(JSON.stringify({ file, hours, at: new Date().toISOString(), results }, null, 1) + '\n');
  } else {
    const icon = { ok: '✓', warn: '⚠', fail: '✗', na: '·' };
    process.stdout.write(`\n进程日志巡检 ${file}（最近 ${hours}h）\n`);
    for (const r of results) {
      process.stdout.write(`${icon[r.level]} [${r.code}] ${r.detail}${r.hint ? `  → ${r.hint}` : ''}\n`);
    }
    // B5153：同 health_patrol —— 汇总行要带 ok 与总数（没有分母的分数会骗人）
    const okCount = results.filter((r) => r.level === 'ok').length;
    // B5627：各类之和必须等于总数（新增档位/拼错 level 时不许静默消失）
    const arith = bucketArithmetic([['ok', okCount], ['warn', warns.length], ['fail', fails.length], ['na', nas.length]], results.length);
    process.stdout.write(`
汇总：fail ${fails.length} / warn ${warns.length} / na ${nas.length} / ok ${okCount}（共 ${results.length} 项）`
      + (arith.ok ? '' : ` ✗ 分类之和 ${arith.sum} ≠ ${results.length}`) + `
`);
  }
  if (nas.length > 0) process.exit(3);
  process.exit(fails.length > 0 ? 1 : 0);
}

function main() {
  if (!fs.existsSync(file)) {
    add('na', 'no_log_file', `${file} 不存在（尚未用 start:prod 后台启动过？）`);
    return finish();
  }
  const raw = fs.readFileSync(file, 'utf8');
  const lines = raw.split('\n');
  const since = Date.now() - hours * 3600_000;

  /** 真·历史：首个带时间戳的行**之前**的无时间戳行（B3792 之前的写入） */
  let legacyLines = 0;
  /** 首个带时间戳的行**之后**的无时间戳行（worker 线程/子进程 stdout，不经 console 补丁） */
  let liveNoTsLines = 0;
  let seenTimestamped = false;
  const noTsPrefixes = new Map();
  /** 本次启动的计时锚点（只在 `[config] 环境:` 行设置）；null ⇒ 本次启动耗时**未知** */
  let bootStartAt = null;
  /** 锚点之前最后一行的时刻（= 上一段会话的最后一行）⇒ 用于量"离上一次输出隔了多久" */
  let bootAnchorPrevLineAt = null;
  /** 上一行（带时间戳）的时刻 */
  let lastLineAt = null;
  const boots = [];          // { at, port, durationMs|null, gapFromPrevLineMs|null }
  const shutdowns = [];      // { at, reason }
  const portRetries = [];    // { at, attempt, total }
  const errors = [];         // { at, text }
  let windowLines = 0;

  for (const line of lines) {
    const m = TS_RE.exec(line);
    if (!m) {
      if (!line.trim()) continue;
      /**
       * B5630 —— **无时间戳不等于"历史"**。实测（2026-12-10）：17,200 行无时间戳行出现在
       * *首个带时间戳的行之后*，全是 `[perf] compileFullReport 总计…` / `[runner:huangji]` / `[寻龙]`
       * —— **engine worker 线程**的输出：console 补丁只打在**主线程**（`installLogTimestamps`），
       * worker 是独立 V8 上下文，直接写同一个 stdout。
       * 原来一律记成「B3792 之前的历史」，于是这 17,200 行**既没被统计、又被说成"不用管"**。
       */
      if (!seenTimestamped) legacyLines += 1;
      else {
        liveNoTsLines += 1;
        const pre = /^\[([^\]]{1,24})\]/.exec(line.trim());
        const key = pre ? `[${pre[1]}]` : '(无前缀)';
        noTsPrefixes.set(key, (noTsPrefixes.get(key) || 0) + 1);
      }
      continue;
    }
    seenTimestamped = true;
    const at = Date.parse(m[1]);
    if (!Number.isFinite(at)) continue;
    const body = m[2];
    if (at < since) { bootStartAt = null; lastLineAt = at; continue; }
    const prevLineAt = lastLineAt;
    lastLineAt = at;
    windowLines += 1;

    // 只认启动标记作锚点（B5630）——此前"窗口内任意一行"都当锚点，于是把停机时长当启动耗时
    if (START_RE.test(body)) {
      if (bootStartAt === null) { bootStartAt = at; bootAnchorPrevLineAt = prevLineAt; }
      continue;
    }

    const boot = BOOT_RE.exec(body);
    if (boot) {
      boots.push({
        at,
        port: Number(boot[1]),
        durationMs: bootStartAt === null ? null : at - bootStartAt,
        gapFromPrevLineMs: bootAnchorPrevLineAt === null ? null : bootStartAt - bootAnchorPrevLineAt,
      });
      bootStartAt = null;          // 本次启动结束
      bootAnchorPrevLineAt = null;
      continue;
    }
    const sd = SHUTDOWN_RE.exec(body) || SHUTDOWN_FALLBACK_RE.exec(body);
    if (sd) {
      shutdowns.push({ at, reason: sd[1].trim() });
      // B3793 修正：停机行**不能**当作下一次启动的起点，否则"停机→端口重试→启动"会被算成
      // 一次 80s 的慢启动（实测把一次正常重启报成 FAIL slow_boot）。启动计时从停机之后的第一行算。
      bootStartAt = null;
      continue;
    }
    // 任何 `[shutdown]` 行都表示"这一段会话结束了"（第二行「在途请求已结束」也要算）
    if (body.startsWith('[shutdown]')) { bootStartAt = null; continue; }
    const busy = PORT_BUSY_RE.exec(body);
    if (busy) { portRetries.push({ at, attempt: Number(busy[1]), total: Number(busy[2]) }); continue; }
    if (ERR_RE.test(body)) errors.push({ at, text: body.slice(0, 140) });
  }

  if (windowLines === 0) {
    add('na', 'no_window_lines',
      `最近 ${hours}h 内没有带时间戳的日志行（B3792 之前的历史行没有时间，无法按窗口统计）`,
      '时间戳自 B3792 起生效；更早的历史只能整体看');
    return finish();
  }

  // ── 启动次数 / 耗时 ──
  if (boots.length === 0) {
    add('warn', 'no_boot_marker', `窗口内 ${windowLines} 行日志但**没有** boot 标记（进程可能一直在跑）`);
  } else {
    const durations = boots.map((b) => b.durationMs).filter((d) => typeof d === 'number');
    const maxD = durations.length ? Math.max(...durations) : null;
    const unknown = boots.filter((b) => b.durationMs === null).length;
    const last = boots[boots.length - 1];
    add('ok', 'boots',
      `窗口内启动 ${boots.length} 次；最近一次 ${new Date(last.at).toISOString()}（端口 ${last.port}）` +
      (last.durationMs !== null ? `，启动耗时 ${last.durationMs}ms（自启动标记起，含端口重试；不含 bundle 加载）` : '，启动耗时未知（无启动标记）'));
    if (unknown > 0) {
      // B5630：拿不到锚点就说不出来源（老日志/窗口起点）——**不许拿别的行凑一个数**
      add('warn', 'boot_duration_unknown',
        `${unknown}/${boots.length} 次启动无法计时（窗口起点之前的启动标记不在窗口内 / 无 \`[config] 环境:\` 行）`,
        '想看那次耗时就把 --hours 调大，让它的启动标记落进窗口');
    }
    if (maxD !== null && maxD > 60_000) {
      add('fail', 'slow_boot', `有启动耗时 ${Math.round(maxD / 1000)}s > 60s（端口重试/磁盘/依赖慢）`,
        '查同窗口的"端口被占用"与 server_errors');
    } else if (maxD !== null && maxD > 15_000) {
      add('warn', 'slow_boot', `最慢启动 ${Math.round(maxD / 1000)}s（>15s）`);
    }

  }

  /**
   * 退出：**按"会话"配对**，不是"启动数 - 停机数"。
   *
   * 反例（第一版就这么写错了）：当前进程正在运行 ⇒ 只有 boot、没有 shutdown，
   * 用减法会把它算成"非优雅退出"，于是每跑一次都报一次 FAIL —— **假红比不报更糟**。
   * 正确口径：对每个 boot，若它与下一个 boot 之间出现过 shutdown ⇒ 优雅；若没有、
   * 但后面还有别的 boot ⇒ 该会话非优雅结束；最后一个 boot 且无 shutdown ⇒ 正在运行（不计）。
   */
  const events = [
    ...boots.map((b) => ({ at: b.at, kind: 'boot' })),
    ...shutdowns.map((s2) => ({ at: s2.at, kind: 'shutdown', reason: s2.reason })),
  ].sort((a, b) => a.at - b.at);
  const reasonCount = shutdowns.reduce((acc, s2) => { acc[s2.reason] = (acc[s2.reason] || 0) + 1; return acc; }, {});
  let closed = 0;
  const ungracefulSessions = [];
  let openBoot = null;
  for (const ev of events) {
    if (ev.kind === 'boot') {
      if (openBoot !== null) ungracefulSessions.push({ at: openBoot.at, nextAt: ev.at }); // 上一段没有 shutdown 就又启动了
      openBoot = { at: ev.at };
      continue;
    }
    if (openBoot !== null) { closed += 1; openBoot = null; }
  }
  const stillRunning = openBoot !== null;
  if (closed > 0) {
    add('ok', 'graceful_exits',
      `优雅停机 ${closed} 次（${Object.entries(reasonCount).map(([k, v]) => `${k}×${v}`).join('，')}）`);
  } else {
    add('ok', 'no_exit_in_window', '窗口内没有停机记录');
  }
  if (ungracefulSessions.length > 0) {
    // B5630：把"离上一段会话最后一行隔了多久"也写出来 —— 6 小时的间隙通常是**机器休眠/断电/被强杀**，
    // 不是代码崩溃；给读者一个能区分的数，而不是只能去翻日志尾部。
    const gapText = ungracefulSessions
      .map((u) => {
        const g = boots.find((b) => b.at === u.nextAt)?.gapFromPrevLineMs;
        return g === null || g === undefined ? '间隔未知' : `间隔 ${Math.round(g / 60_000)} 分钟`;
      })
      .slice(0, 3).join('、');
    add('fail', 'ungraceful_exit',
      `**非优雅结束 ${ungracefulSessions.length} 次**（起于 ${ungracefulSessions.map((u) => new Date(u.at).toISOString()).slice(0, 3).join('、')}；下一次启动：${gapText}）—— 崩溃/被强杀/机器休眠/端口重试耗尽`,
      '查 server/data/server_errors-*.jsonl 与同时间点的 prod.log 尾部；间隔数小时多为机器休眠/关机，不是代码崩溃');
  }
  if (stillRunning) {
    add('ok', 'session_open', '最后一个会话仍在运行（无 shutdown 记录属正常）');
  }
  /**
   * B5656b —— **"发布重启"不是 churn**。
   *
   * 现场：本会话一天内 `npm run restart:prod` 十几次（每次构建后部署），旧判据只看
   * `boots.length > 12` ⇒ 把**正常的发布节奏**报成"进程在反复重启"（warn）。
   * 真正该报的是**非优雅重启**（上一段没有 shutdown 就又启动 = 崩溃/被强杀），
   * 那个数上面已经算好了（`ungracefulSessions`）。
   */
  if (ungracefulSessions.length > 2) {
    add('warn', 'restart_churn',
      `非优雅重启 ${ungracefulSessions.length} 次（>2）—— 崩溃/被强杀为主；窗口内共启动 ${boots.length} 次`);
  } else if (boots.length > 12) {
    add('ok', 'restart_churn',
      `窗口内启动 ${boots.length} 次，其中非优雅 ${ungracefulSessions.length} 次（≤2）—— 属发布重启，不计 churn`);
  }

  // ── 端口占用重试（B3764/B3781 现场）──
  if (portRetries.length > 0) {
    const maxAttempt = Math.max(...portRetries.map((r) => r.attempt));
    add('warn', 'port_busy_retry',
      `端口占用重试 ${portRetries.length} 次（最高第 ${maxAttempt}/${portRetries[portRetries.length - 1].total} 次）`,
      '占用者常是本机代理的瞬时出站连接（B3764）；频繁出现说明端口选择或代理配置要改');
  }

  // ── 错误行（日志里的"失败/异常"）──
  if (errors.length > 0) {
    const byText = new Map();
    for (const e of errors) {
      const sig = e.text.replace(/\d+/g, 'N').slice(0, 60);
      byText.set(sig, (byText.get(sig) || 0) + 1);
    }
    const top = [...byText.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
    add(errors.length > 20 ? 'warn' : 'ok', 'error_lines',
      `错误类日志行 ${errors.length} 条；Top：${top.map(([t, n]) => `${t}×${n}`).join(' ｜ ')}`);
  }

  if (legacyLines > 0) {
    // 历史行没有时间戳是既成事实（B3792 之前），不是"当前有问题"⇒ 只如实报告，不报警
    add('ok', 'legacy_lines',
      `${legacyLines} 行没有时间戳，且**在首个带时间戳的行之前**（确属 B3792 之前的历史），只能按文件顺序参考`);
  }
  if (liveNoTsLines > 0) {
    const top = [...noTsPrefixes.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
    add('warn', 'no_ts_lines',
      `${liveNoTsLines} 行没有时间戳，且**在首个带时间戳的行之后**（不是历史）：${top.map(([k, n]) => `${k}×${n}`).join(' ｜ ')}`,
      '这是 worker 线程/子进程的输出（console 补丁只在主线程）⇒ 它们不参与任何"按时间窗口"的统计；要分析耗时需在 worker 内自行打时间戳');
  }

  return finish();
}

main();
