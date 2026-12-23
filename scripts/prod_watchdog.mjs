/**
 * B3576 — 生产进程看门狗（**脚本就绪，未安装**；安装属主机层变更，需用户确认）
 *
 * 为什么需要：B3575 的事故暴露了一个结构性风险 —— 本部署**没有任何进程守护**。
 * 进程一停（不管是崩溃、被误杀、还是窗口被关），站点立刻 `520`，而且**没人会收到通知**。
 *
 * 两种用法：
 *   1. **单次检查**（推荐配操作系统的计划任务，每 1–2 分钟跑一次）：
 *        node scripts/prod_watchdog.mjs --once
 *      不健康（连续失败达到阈值且已过冷却）→ 自己调 `npm run restart:prod`。
 *   2. **常驻循环**（手工调试用）：`node scripts/prod_watchdog.mjs`
 *
 * 判定逻辑（纯函数 `decideAction`，被单测覆盖）：
 *   - 健康 → `none`（并清零失败计数）
 *   - 未达阈值 → `wait`
 *   - 达阈值但冷却未过 → `cooldown`（防"重启风暴"）
 *   - 达阈值且冷却已过 → `restart`
 *
 * 安全：
 *   - **从不 kill 别的进程**，只调用 `npm run restart:prod`（它按 `prod.pid` 精确终止）；
 *   - 没有任何 pid 文件时 restart 会拒绝盲杀（B3514 已固化），看门狗只报错不硬来；
 *   - 动作与判定全部写 `server/data/watchdog.jsonl`（一行一次），便于事后复盘。
 */
import { existsSync, appendFileSync, mkdirSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { spawnOptionsFor, describeSpawnFailure } from './lib/spawn_rules.mjs';
import { dirname, resolve } from 'node:path';

const BASE = process.env.WATCHDOG_BASE || process.env.APP_URL || 'http://127.0.0.1:3000';
const INTERVAL_MS = Number(process.env.WATCHDOG_INTERVAL_MS ?? 30_000);
const TIMEOUT_MS = Number(process.env.WATCHDOG_TIMEOUT_MS ?? 8_000);
const FAIL_THRESHOLD = Number(process.env.WATCHDOG_FAIL_THRESHOLD ?? 3);
const COOLDOWN_MS = Number(process.env.WATCHDOG_COOLDOWN_MS ?? 5 * 60_000);
const LOG = process.env.WATCHDOG_LOG ?? resolve(process.cwd(), 'server', 'data', 'watchdog.jsonl');
const STATE = process.env.WATCHDOG_STATE ?? resolve(process.cwd(), 'server', 'data', 'watchdog_state.json');

/**
 * 纯判定：给定当前健康状态与历史，决定这一刻该做什么。
 * @param {{healthy:boolean, consecutiveFailures:number, now:number, lastRestartAt:number|null,
 *          threshold?:number, cooldownMs?:number}} s
 * @returns {'none'|'wait'|'cooldown'|'restart'}
 */
export function decideAction(s) {
  const threshold = s.threshold ?? FAIL_THRESHOLD;
  const cooldownMs = s.cooldownMs ?? COOLDOWN_MS;
  if (s.healthy) return 'none';
  if (s.consecutiveFailures < threshold) return 'wait';
  if (s.lastRestartAt !== null && s.lastRestartAt !== undefined && s.now - s.lastRestartAt < cooldownMs) return 'cooldown';
  return 'restart';
}

export async function checkHealth(base = BASE, timeoutMs = TIMEOUT_MS) {
  try {
    const res = await fetch(`${base.replace(/\/$/, '')}/api/health`, { signal: AbortSignal.timeout(timeoutMs) });
    if (!res.ok) return { healthy: false, status: res.status, detail: `HTTP ${res.status}` };
    const body = await res.json();
    // 健康 ≠ 能服务：还要求它是**生产模式**且产物不陈旧（这两个字段 B3504 起才有，缺字段说明跑的是旧进程）
    const problems = [];
    if (body?.ok !== true) problems.push('ok!=true');
    if (body?.mode && body.mode !== 'production') problems.push(`mode=${body.mode}`);
    if (body?.staleBuild === true) problems.push('staleBuild=true');
    if (!body?.buildId) problems.push('no buildId（旧版本进程？）');
    return {
      healthy: problems.length === 0,
      status: res.status,
      detail: problems.length ? problems.join(', ') : 'healthy',
      buildId: body?.buildId ?? null,
      uptime: body?.uptime ?? null,
      staleBuild: body?.staleBuild ?? null,
      mode: body?.mode ?? null,
      pid: body?.pid ?? null,
    };
  } catch (e) {
    return { healthy: false, status: 0, detail: `connect failed: ${e?.name ?? ''} ${e?.message ?? e}`.slice(0, 160) };
  }
}

function readState() {
  try {
    if (!existsSync(STATE)) return { consecutiveFailures: 0, lastRestartAt: null };
    const s = JSON.parse(readFileSync(STATE, 'utf8'));
    return { consecutiveFailures: Number(s?.consecutiveFailures ?? 0), lastRestartAt: s?.lastRestartAt ?? null };
  } catch {
    return { consecutiveFailures: 0, lastRestartAt: null };
  }
}

function writeState(s) {
  try {
    mkdirSync(dirname(STATE), { recursive: true });
    appendFileSync(STATE, '');                    // 确保父目录存在
    // 覆盖写（状态只有一份）
    import('node:fs').then((fs) => fs.writeFileSync(STATE, JSON.stringify(s)));
  } catch { /* 状态写失败不影响主流程 */ }
}

function logEvent(row) {
  try {
    mkdirSync(dirname(LOG), { recursive: true });
    appendFileSync(LOG, `${JSON.stringify({ ts: Date.now(), base: BASE, ...row })}\n`, 'utf8');
  } catch { /* 日志失败不影响主流程 */ }
}

/**
 * 统一走 npm（B3619）：Windows 上 `.cmd` 必须经 shell，否则 status=null、没有任何输出，
 * 看门狗就会永远"重启失败"却给不出原因（等于装了也白装 —— 与 B3618 同一个坑）。
 */
function runNpm(args, timeout = 180_000) {
  const cmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  try {
    const out = execFileSync(cmd, args, spawnOptionsFor(cmd, {
      encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout,
    }));
    return { ok: true, out: String(out).slice(-400) };
  } catch (e) {
    return { ok: false, out: describeSpawnFailure(e, cmd).slice(-400) };
  }
}

function restartProd() {
  return runNpm(['run', 'restart:prod']);
}

/** `--selftest-spawn`：用**同一套 spawn 规则**跑一次 `npm --version`，证明重启通道真的可用 */
if (process.argv.includes('--selftest-spawn')) {
  const r = runNpm(['--version'], 60_000);
  console.log(JSON.stringify({ spawnOk: r.ok, out: r.out.replace(/\s+$/, '') }));
  process.exit(r.ok ? 0 : 1);
}

async function tick({ applyRestart }) {
  const health = await checkHealth();
  const state = readState();
  const consecutiveFailures = health.healthy ? 0 : state.consecutiveFailures + 1;
  const action = decideAction({
    healthy: health.healthy, consecutiveFailures, now: Date.now(), lastRestartAt: state.lastRestartAt,
    threshold: FAIL_THRESHOLD, cooldownMs: COOLDOWN_MS,
  });
  let restartResult = null;
  let lastRestartAt = state.lastRestartAt;
  if (action === 'restart' && applyRestart) {
    restartResult = restartProd();
    if (restartResult.ok) lastRestartAt = Date.now();
  }
  writeState({ consecutiveFailures: restartResult?.ok ? 0 : consecutiveFailures, lastRestartAt });
  logEvent({ action, health, consecutiveFailures, restart: restartResult });
  return { action, health, consecutiveFailures, restart: restartResult };
}

// B3576：主入口判定必须**严格**——首版用 `import.meta.url.endsWith(argv[1] 的 basename)`，
// 在被 vitest import 时误判成主入口 → 直接进了常驻循环把测试挂死（600s 超时）。
// 改为"文件 URL 完全一致"，import 场景永不为真。
import { pathToFileURL } from 'node:url';
const isMain = Boolean(process.argv[1]) && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const once = process.argv.includes('--once');
  const dry = process.argv.includes('--dry-run');
  if (once) {
    const r = await tick({ applyRestart: !dry });
    console.log(JSON.stringify({ ...r, mode: dry ? 'once-dry-run' : 'once' }, null, 2));
    process.exit(r.action === 'restart' && !dry && !r.restart?.ok ? 1 : 0);
  } else {
    console.log(`[watchdog] 常驻模式：每 ${INTERVAL_MS}ms 检查 ${BASE}（阈值 ${FAIL_THRESHOLD} 次，冷却 ${COOLDOWN_MS}ms）`);
    for (;;) {
      const r = await tick({ applyRestart: !dry });
      if (r.action !== 'wait' || !r.health.healthy) console.log(`[watchdog] ${r.action} · ${r.health.detail}`);
      await new Promise((res) => setTimeout(res, INTERVAL_MS));
    }
  }
}
