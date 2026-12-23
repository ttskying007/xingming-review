/**
 * B3486 — 一键生产模式启动（对外服务必须走这条，不要用 npm run dev）
 *
 * 背景（真实事故 + 线上实测 2026-10-22）：
 *   `https://xm365.top/` 一直在跑 `npm run dev`（Vite 开发服务器）：
 *     - HTML 里是 `/@vite/client` + `/src/main.tsx?t=...`（每个模块按需编译，首页 TTFB **2.1–4.1s**）；
 *     - 生产构建做了 dev-only `noindex,nofollow`，公开域名**被搜索引擎屏蔽**（推广等于白做）；
 *     - dev 会暴露 `@fs/D:/...` 本地路径；HMR 走 ws:// 在 HTTPS 页面被浏览器拦（Mixed Content）。
 *   而手工切生产要记 3 个环境变量（NODE_ENV / APP_URL / 端口），容易漏 → 本脚本一次搞定。
 *
 * 做的事：
 *   1. 构建产物存在性 + 新鲜度闸门（复用 scripts/check_build_freshness.mjs，陈旧直接拒绝启动）
 *   2. 注入 `NODE_ENV=production`、`APP_URL`（默认 https://xm365.top）
 *   3. 端口占用检测（3000 被 dev 占用时给出明确提示，而不是 EADDRINUSE 堆栈）
 *   4. 启动 `node dist/server.cjs`（dist 静态托管：无 @fs、无按需编译、无 HMR）
 *
 * 用法：
 *   npm run start:prod                 # 默认 PORT=3000，APP_URL=https://xm365.top
 *   PORT=8080 npm run start:prod
 *   APP_URL=https://example.com npm run start:prod
 *   SKIP_FRESHNESS=1 npm run start:prod   # 明确知情时跳过新鲜度闸门（不推荐）
 *
 * 预热（PREWARM）要不要开？B3496 实测（dist，8 核）：
 *   | 配置 | 首个新命例 | 预热**进行中**到达的请求 |
 *   |---|---|---|
 *   | 不开（默认） | 16,027ms | — |
 *   | PREWARM=1, ENGINE_WORKERS=2 | 7,707ms | **17,418ms（更差）** |
 *   | PREWARM=1, ENGINE_WORKERS=1 | 7,835ms | **21,510ms（最差，排在预热后面）** |
 *   → 结论：**默认不开**。只在「已知重启后一段时间没有流量」时开，例如夜间发布：
 *     PREWARM=1 PREWARM_DELAY_MS=120000 npm run start:prod
 *   （PREWARM_DELAY_MS 让预热错峰到启动 2 分钟后，避开刚启动的访问高峰）
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, rmSync, writeFileSync, openSync, closeSync } from 'node:fs';
// B5063：prod.log 一天 13MB 且从不轮转（见 scripts/lib/prod_log_rotation.mjs 头部实测）
import { rotateProdLogIfNeeded, describeRotation } from './lib/prod_log_rotation.mjs';

const PORT = Number(process.env.PORT || 3000);
const APP_URL = process.env.APP_URL || 'https://xm365.top';

function die(msg) {
  console.error(`❌ ${msg}`);
  process.exit(1);
}

// ── 1. 产物存在性 ────────────────────────────────────────────
for (const f of ['dist/server.cjs', 'dist/index.html', 'dist/engine_worker.cjs']) {
  if (!existsSync(f)) die(`缺少构建产物 ${f} —— 先执行 npm run build`);
}

// ── 2. 新鲜度闸门（陈旧产物宁可不启动；但**站点已经下线**时另当别论）──────
// B3613 由来（2026-10-24 11:08 实测踩到）：B3612 是「先 build、后 commit」→ HEAD 前进 →
// 闸门判定陈旧 → `start:prod` 拒绝启动；而我此时已经把线上停掉了（为了验证停机语义），
// 于是站点**一直 520**，直到手动 `SKIP_FRESHNESS=1` 才恢复。
// 结论：闸门要保护的是“正在跑的进程”；站点已经下线时它没有任何东西可保护，
// 此时拒绝启动只会把“窗口”变成“事故”。改为：端口无人监听 → 大声警告 + 允许启动；
// 端口有进程 → 维持 B3589 的拒绝（不碰线上）。
/** 端口是否已有进程监听（.mjs 里不写 TS 标注：node 只对 .ts 做类型剥离） */
// B3632：端口探测下沉到共享规则（连接优先 + bind 兜底；原来 bind 0.0.0.0 漏判 IPv6-only 监听）
const { portListening } = await import('./lib/prod_check_rules.mjs');

if (process.env.SKIP_FRESHNESS !== '1') {
  try {
    // stdio 显式 pipe：否则子进程 stderr 会被继承、错误详情要打印两遍（实测）
    const out = execFileSync(process.execPath, ['scripts/check_build_freshness.mjs'], {
      encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
    });
    const line = out.split('\n').find((l) => l.includes('构建产物新鲜')) || out.trim().split('\n').pop();
    console.log(line.trim());
  } catch (e) {
    // 闸门脚本自己已打印「❌ …」明细 → 这里过滤掉重复行，只补结论与修法（B3496 顺带修噪）
    const detail = `${e.stdout || ''}${e.stderr || ''}`
      .split('\n')
      .filter((l) => l.trim() && !l.trim().startsWith('❌'))
      .join('\n')
      .trim();
    const down = !(await portListening(PORT));
    if (!down) {
      die(`构建产物陈旧，且端口 ${PORT} 上已有进程在跑 —— 拒绝动手${detail ? '\n' + detail : ''}\n→ 先执行 npm run build，再 npm run restart:prod`);
    }
    console.warn(`⚠ 构建产物陈旧（HEAD 已前进），但端口 ${PORT} 目前**没有进程在监听**（站点下线中）${detail ? '\n' + detail : ''}`);
    console.warn('  已按“先恢复服务”处理：用现有 dist 产物启动。若源码确实有改动，随后请 npm run build 并 npm run restart:prod。');
    console.warn('  想明确跳过这道闸门：SKIP_FRESHNESS=1 npm run start:prod');
  }
}

// ── 3. 端口占用检测（给出可比堆栈更清楚的指引）───────────────
// B3632：同一套探测（连接优先）——原来只 bind 0.0.0.0，IPv6-only 监听会漏判成"端口空闲"
const portFree = !(await portListening(PORT));
if (!portFree) {
  die(
    `端口 ${PORT} 已被占用——很可能 npm run dev 还在跑。\n` +
    `   请先停掉那个窗口（Ctrl+C），或换端口：PORT=8080 npm run start:prod`,
  );
}

// ── 4. 启动生产服务 ─────────────────────────────────────────
console.log(`[start:prod] NODE_ENV=production APP_URL=${APP_URL} PORT=${PORT}`);
console.log('[start:prod] 静态托管 dist/（无 @fs、无按需编译、无 HMR、index 不含 dev-only noindex）');

/**
 * B3592b：默认**后台运行（detached）+ 日志落盘**。
 *
 * 事故（今天两次）：以 `npm run start:prod` 从某个终端/工具会话里启动，`stdio:'inherit'` 让子进程
 * 绑在那个会话上；**会话一结束（工具调用返回、窗口关闭），生产进程跟着没了**，站点直接 000，
 * 而 `/api/health` 又是每次我用来判断"线上好不好"的唯一依据 —— 于是我把"自己启动方式"读成"线上故障"。
 * 生产进程不该依赖谁启动它。
 *
 * `FOREGROUND=1 npm run start:prod` 保留前台继承日志（调试用）；
 * 后台模式的日志写 `server/data/prod.log`，停止用 `npm run stop:prod`（或 restart:prod）。
 */
const FOREGROUND = process.env.FOREGROUND === '1';
const LOG_FILE = process.env.PROD_LOG_FILE || 'server/data/prod.log';
// B5063：**打开前**轮转（进程运行中重命名自己的 stdout fd 不安全）
if (!FOREGROUND) {
  const rot = rotateProdLogIfNeeded(LOG_FILE);
  if (rot.rotated) console.log(`[start:prod] 生产日志${describeRotation(rot)}`);
  else if (rot.reason && rot.reason !== '未达上限') console.warn(`[start:prod] 生产日志轮转跳过：${rot.reason}`);
}
/**
 * B5063 —— `logs:retention` 有机制但**从没人跑**（同 B4334「机制存在 ≠ 机制在跑」）。
 *
 * 现场（2026-11-24）：`user_activity-20261116.jsonl` 已 **8 天**仍是 **20MB 明文**；
 * 该脚本的保留策略是">7 天压进 `log-archive/`"，而唯一调用方式是人手打命令。
 * 实测手动跑一次：**20.0MB → 0.59MB（回收 19.4MB）**，读端（`log_archive_reader`）本就支持 `.gz`（B4974）。
 *
 * 口径：开机**先跑一次**（applied），失败只 warn（日志归档不该拦住站点启动）；
 * `LOG_RETENTION_ON_START=0` 可关闭（排查"为什么日志被压了"时用）。
 */
if (process.env.LOG_RETENTION_ON_START !== '0') {
  try {
    const out = execFileSync(process.execPath, ['scripts/log_retention.mjs', '--apply'], { encoding: 'utf8' });
    const lines = out.split(/\r?\n/).filter((l) => /已回收|待压缩/.test(l));
    if (lines.length) console.log(`[start:prod] 日志保留策略：${lines[lines.length - 1].trim()}`);
  } catch (e) {
    console.warn(`[start:prod] 日志保留策略跳过（${e?.message ?? e}）`);
  }
}
let stdio = 'inherit';
let logFd = null;
if (!FOREGROUND) {
  try {
    logFd = openSync(LOG_FILE, 'a');
    stdio = ['ignore', logFd, logFd];
  } catch (e) {
    console.warn(`[start:prod] 无法打开日志 ${LOG_FILE}（${e?.message ?? e}）→ 退回前台模式`);
    stdio = 'inherit';
  }
}

const child = spawn(process.execPath, ['dist/server.cjs'], {
  stdio,
  detached: !FOREGROUND,
  env: { ...process.env, NODE_ENV: 'production', APP_URL, PORT: String(PORT) },
});
if (!FOREGROUND && logFd !== null) {
  child.unref();
  try { closeSync(logFd); } catch { /* 忽略 */ }
  console.log(`[start:prod] 已后台启动 pid=${child.pid}，日志：${LOG_FILE}`);
  console.log('[start:prod] 停止：npm run stop:prod ｜ 重启：npm run restart:prod');
}

// B3514：写 pid 文件，供 `npm run restart:prod` 精准停掉旧进程（而不是让用户去猜窗口/任务管理器）
const PID_FILE = process.env.PROD_PID_FILE || 'server/data/prod.pid';
const cleanupPid = () => { try { if (existsSync(PID_FILE)) rmSync(PID_FILE); } catch { /* 忽略 */ } };
try { writeFileSync(PID_FILE, String(child.pid), 'utf8'); } catch { /* 写不了不影响启动 */ }

child.on('exit', (code, signal) => {
  cleanupPid();
  if (signal) process.kill(process.pid, signal);
  else process.exit(code ?? 0);
});
for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => { try { child.kill(sig); } catch { /* 已退出 */ } });
}
// 后台模式：子进程独立存活，父进程退出时不能删 pid 文件（否则 restart/stop 找不到它）；
// 清理交给 stop_prod / restart_prod 与子进程自身的退出。
if (FOREGROUND) process.on('exit', cleanupPid);
