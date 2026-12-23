/**
 * B3514 — 一条命令重启生产进程（`npm run restart:prod`）
 *
 * 为什么需要：B3504 揪出「只 build 不重启 = 新前端 + 旧后端」，而线上当前正是这个状态
 * （`/api/health` 的 `uptime` 已 12 小时）。让用户去翻窗口/任务管理器找 PID 很容易再出错，
 * 所以由 `start:prod` 写 pid 文件、本脚本按 pid 精准优雅停止并重新拉起。
 *
 * 行为：
 *   1. 读 `server/data/prod.pid`（可用 `PROD_PID_FILE` 覆盖）
 *   2. 没有 pid 文件 → 明确提示「当前进程不是用 start:prod 启动的」，给出两条出路，退出码 1
 *   3. 有 → SIGTERM 等待 ≤15s；仍存活则 SIGKILL；确认端口释放后转发 `start_prod.mjs`
 *
 * B3589（我把自己坑了一次）：原实现**先停进程、再由 start_prod 做新鲜度闸门**——
 * 于是"代码改了但没 build"时会出现：旧进程被停掉 → start 拒绝启动 → **站点直接下线**，
 * 而且这时 pid 文件已删、再跑一次 restart 会报"找不到 prod.pid"。
 * 现在：**先做新鲜度检查，不新鲜就当场退出（线上进程一根汗毛不动）**，通过后才停→启。
 *
 * 用法：npm run restart:prod（默认 PORT=3000 / APP_URL=https://xm365.top，同 start:prod）
 */
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';

const PID_FILE = process.env.PROD_PID_FILE || 'server/data/prod.pid';
const PORT = Number(process.env.PORT || 3000);

// ===== B3589：新鲜度**前置**检查（必须在停进程之前）=====
// 理由见文件头：先停后检会把站点停在下线状态。
/** B3613：端口是否已有进程监听（用于区分“保护线上”与“恢复下线”两种处境） */
// B3632：端口探测下沉到共享规则（连接优先 + bind 兜底；原来 bind 0.0.0.0 漏判 IPv6-only 监听）
const { portListening } = await import('./lib/prod_check_rules.mjs');

try {
  const { checkBuildFreshness } = await import('./check_build_freshness.mjs');
  const { problems } = checkBuildFreshness(process.cwd());
  if (problems.length > 0) {
    // B3613：站点**已经下线**时，“不碰线上”就没有保护对象——此时拒绝只会把窗口拖成事故
    const down = !(await portListening(PORT));
    if (!down) {
      console.error([
        '❌ 构建产物不新鲜，**已放弃重启（线上进程未被动过，站点仍在服务）**：',
        ...problems.map((p) => `   · ${p}`),
        '   先执行 `npm run build`，再 `npm run restart:prod`。',
      ].join('\n'));
      process.exit(1);
    }
    console.warn(`⚠ 构建产物不新鲜，但端口 ${PORT} 上**没有进程在监听**（站点下线中）—— 继续重启以恢复服务`);
    console.warn('   若源码确有改动，恢复后请立刻 npm run build && npm run restart:prod');
  }
} catch (e) {
  // 检查器本身出问题时不阻断运维（但要说清"跳过"），避免把"检查失败"变成"不能重启"
  console.warn(`[restart] 新鲜度检查跳过（${e?.message ?? e}）`);
}

if (!existsSync(PID_FILE)) {
  console.error(
    `❌ 未找到 ${PID_FILE} —— 说明当前线上进程不是用 \`npm run start:prod\` 启动的，无法精准重启。\n` +
    `   请先手动停掉那个进程（原来的终端窗口 Ctrl+C / 任务管理器结束 node），然后执行：\n` +
    `     npm run start:prod\n` +
    `   之后再有版本更新，就可以直接用 \`npm run restart:prod\` 一条命令重启。`,
  );
  process.exit(1);
}

let pid = NaN;
try { pid = Number(readFileSync(PID_FILE, 'utf8').trim()); } catch { /* 落到下面 */ }
if (!Number.isFinite(pid) || pid <= 0) {
  console.error(`❌ ${PID_FILE} 内容非法（pid=${pid}），请手动处理后再启动。`);
  process.exit(1);
}

const alive = (p) => { try { process.kill(p, 0); return true; } catch { return false; } };

if (!alive(pid)) {
  console.log(`[restart] pid ${pid} 已不存在 → 直接启动新进程`);
} else {
  /**
   * B3599c：先用**哨兵文件**请它优雅停机（Windows 上 SIGTERM 不可捕获，等于硬杀）。
   * 进程每 500ms 轮询 `server/data/shutdown.request.json`，看到 pid 是自己就开始停收新请求、等在途请求。
   */
  const REQUEST_FILE = process.env.SHUTDOWN_REQUEST_FILE || 'server/data/shutdown.request.json';
  let sentinel = false;
  try {
    writeFileSync(REQUEST_FILE, JSON.stringify({ pid, reason: 'restart:prod', at: Date.now() }), 'utf8');
    sentinel = true;
  } catch { sentinel = false; }
  if (sentinel) {
    console.log(`[restart] 已写入停机请求文件 → 等待 ${pid} 优雅停机（在途请求最多 12s）…`);
    const tS = Date.now();
    while (alive(pid) && Date.now() - tS < 14000) await new Promise((r) => setTimeout(r, 200));
    if (!alive(pid)) console.log('[restart] 旧进程已优雅退出');
  }
  if (alive(pid)) {
    console.log(`[restart] 协作停机未生效 → 向 ${pid} 发送 SIGTERM`);
    try { process.kill(pid, 'SIGTERM'); } catch { /* 忽略 */ }
  }
  const t0 = Date.now();
  // B3599：服务端有优雅停机（默认 12s 等待在途请求）→ 这里的等待窗口放宽到 20s，
  // 否则会在它还在收尾时就 SIGKILL，等于白做优雅停机。
  while (alive(pid) && Date.now() - t0 < 20000) {
    await new Promise((r) => setTimeout(r, 300));
  }
  if (alive(pid)) {
    console.warn('[restart] 20s 内未退出 → SIGKILL（优雅停机未能在窗口内完成）');
    try { process.kill(pid, 'SIGKILL'); } catch { /* 忽略 */ }
    await new Promise((r) => setTimeout(r, 800));
  }
  console.log('[restart] 旧进程已停止');
}

try { if (existsSync(PID_FILE)) rmSync(PID_FILE); } catch { /* 忽略 */ }

/**
 * **B5188 —— 日志保留策略"有工具没人跑"，改成部署时每天自动跑一次。**
 *
 * 现场（B5172/B5182）：`logs:retention`（默认 dry-run）**没有排程**，`user_activity` 以 ≈14MB/天
 * 长期增长；巡检只会在 600MB 时告警 —— 也就是说"能自动做又不危险的事"一直没人做。
 *
 * 策略（保守、可关）：
 * - 只在**部署路径**（restart:prod）里跑，不在 preflight 里跑（preflight 应是只读的体检）；
 * - **每天最多一次**（stamp 文件 `server/data/.log-retention.stamp` 记日期）；
 * - 默认 `--apply`（压缩 >7 天到 `log-archive/`，保留 90 天）；`LOG_RETENTION_AUTO=0` 可关；
 * - 失败**不阻断发布**（只是维护动作）。
 */
try {
  if (process.env.LOG_RETENTION_AUTO === '0') {
    console.log('[restart] 日志保留：已跳过（LOG_RETENTION_AUTO=0）');
  } else {
    const stamp = path.join('server', 'data', '.log-retention.stamp');
    const today = new Date().toISOString().slice(0, 10);
    let last = '';
    try { last = readFileSync(stamp, 'utf8').trim(); } catch { /* 首次 */ }
    if (last === today) {
      console.log(`[restart] 日志保留：今天（${today}）已跑过，跳过`);
    } else {
      const r = spawnSync(process.execPath, ['scripts/log_retention.mjs', '--apply'], { encoding: 'utf8', timeout: 120_000 });
      const out = String(r.stdout ?? '').split(String.fromCharCode(10)).filter((l) => l.includes('待压缩') || l.includes('待清理')).join(' ');
      if ((r.status ?? 1) === 0) {
        console.log(`[restart] 日志保留：已执行（${today}）${out ? ` —— ${out.trim()}` : ''}`);
        try { writeFileSync(stamp, today, 'utf8'); } catch { /* 写不了就算了，下次还会跑 */ }
      } else {
        console.log('[restart] 日志保留：执行失败（不阻断发布）—— 可手动 `npm run logs:retention -- --apply`');
      }
    }
  }
} catch (e) {
  console.log(`[restart] 日志保留：异常（不阻断发布）：${String(e?.message ?? e).slice(0, 80)}`);
}

// 交给 start:prod（含新鲜度闸门与端口预检），前台运行保持日志可见
const child = spawn(process.execPath, ['scripts/start_prod.mjs'], {
  stdio: 'inherit',
  env: { ...process.env, PORT: String(PORT) },
});
child.on('exit', async (code, signal) => {
  if (signal) { process.kill(process.pid, signal); return; }
  if ((code ?? 0) !== 0) process.exit(code ?? 1);
  // B3623：重启完**自动自证**——不然"重启成功"只是我以为成功（今天已踩过三次）。
  // 显式退出：`--no-verify`（或 VERIFY_AFTER_RESTART=0）跳过。
  if (process.argv.includes('--no-verify') || process.env.VERIFY_AFTER_RESTART === '0') {
    console.log('[restart] 已跳过部署自证（--no-verify）');
    process.exit(0);
  }
  /**
   * B4969 —— **自证前先等新进程稳定**（不改结构、不重试，只加一段等待）。
   *
   * 现场（B4967）：`restart:prod` 报"部署自证未通过"，而**紧接着单跑 `verify:prod` 得到 6/6**
   * —— 同一构建、几秒之隔。`verify_prod` 的"公网可达"与"历史库自洽"在刚重启的窗口里会读到冷态。
   * 处置：**spawn 前 `await` 3 秒**（B4967 曾试过"失败重试"，因重排嵌套结构把语法改坏而回退）。
   */
  await new Promise((r) => setTimeout(r, Number(process.env.VERIFY_SETTLE_MS ?? 3000)));
  console.log(String.fromCharCode(10) + '[restart] 运行部署自证（npm run verify:prod）…');
  const verify = spawn(process.execPath, ['scripts/verify_prod.mjs'], {
    stdio: 'inherit',
    env: { ...process.env, PORT: String(PORT) },
  });
  verify.on('exit', (vcode) => {
    // B3791：自证之后跑一次**健康巡检**（advisory：只打报告，不让历史遗留的 WARN 卡住发布）。
    // 目的：让 osmChannel / satelliteIndex / demProxy.rangeCache* / elevationSource / enginePool
    // 这些"打点出来的数字"每次发布都被读一遍，而不是等人想起来 curl。
    const patrol = spawn(process.execPath, ['scripts/health_patrol.mjs', '--advisory', '--url', `http://127.0.0.1:${PORT}/api/health`], {
      stdio: 'inherit',
      env: { ...process.env, PORT: String(PORT) },
    });
    patrol.on('exit', () => {
      // B3793：再看一眼**进程日志**（启动耗时 / 退出原因 / 端口重试）——同样 advisory，不阻断发布。
      // 注意本文件是 ESM：这里用已导入的 spawn，别用 require（require 在 ESM 里不存在，
      // 被 try/catch 吞掉就变成"巡检悄悄不跑"，正是本项目反复踩的"沉默的 catch"）。
      const logPatrol = spawn(process.execPath, ['scripts/prod_log_patrol.mjs', '--hours', '24'], { stdio: 'inherit' });
      logPatrol.on('exit', (lcode) => {
        if (lcode !== 0) console.log('[restart] （日志巡检有告警，见上；不阻断发布）');
        if ((vcode ?? 0) === 0) {
          console.log('[restart] ✅ 重启完成且部署自证通过');
        } else {
          console.error('[restart] ❌ 重启已完成，但部署自证未通过（见上）—— 站点可能仍不可用');
        }
        process.exit(vcode ?? 1);
      });
      logPatrol.on('error', () => {
        if ((vcode ?? 0) === 0) console.log('[restart] ✅ 重启完成且部署自证通过（日志巡检未执行）');
        process.exit(vcode ?? 1);
      });
    });
    patrol.on('error', () => {
      if ((vcode ?? 0) === 0) console.log('[restart] ✅ 重启完成且部署自证通过（健康巡检未执行）');
      process.exit(vcode ?? 1);
    });
  });
});
