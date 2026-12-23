/**
 * B3614 — **部署后一条命令自证**（把今天踩过的坑都变成检查项）
 *
 * 由来：今天连续三次"以为部署完了，其实没有/其实坏了"：
 *   · B3575 通配杀进程 → 生产 520 数小时；
 *   · B3592b 从工具会话拉起 → 会话结束进程消失；
 *   · B3613 先 build 后 commit → 闸门判陈旧 → 我停掉站点后无法启动 → 持续 520。
 * 每次的共同点：我拿**单一判据**（`/api/health` 200）当"部署成功"。
 *
 * 这个脚本把"部署成功"拆成 6 个**互不相同**的判据，任一条不对就退出码 1：
 *   1. 站点可达：GET /api/health → 200 且 ok:true
 *   2. 跑的是当前代码：health.buildId === 本地 HEAD（并显示 staleBuild / buildIdAtBoot）
 *   3. 公网可达：APP_URL/api/health → 200（默认 https://xm365.top，`--local` 跳过）
 *   4. 磁盘余量：health.disk.freeMb ≥ DISK_WARN_MB（默认 500）
 *   5. 历史库自洽：`audit_history_store.mjs --json` 的 ok 字段（只读，不写）
 *   6. 最近 10 分钟没有新的服务端错误（可 `--allow-errors` 跳过，用于已知扫描噪声）
 *
 * 用法：
 *   npm run verify:prod                # 全量（含公网 + 历史库 + 错误窗）
 *   npm run verify:prod -- --local      # 只查本机（离线/发布前）
 *   npm run verify:prod -- --allow-errors
 */
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readFileSync, existsSync } from 'node:fs';
import { isBenignErrorRow, splitRecentErrors, splitRecentErrorsByProcess, sourceHeadArgs, buildIdMatchesHead, extractBuildHash, ancestryArgs } from './lib/prod_check_rules.mjs';
import path from 'node:path';
import { publicFailureHint, popFromCfRay } from './lib/public_failure_hint.mjs';   // B5107：公网红时给处置清单

const execFileAsync = promisify(execFile);
const args = new Set(process.argv.slice(2));
const LOCAL_ONLY = args.has('--local');
const ALLOW_ERRORS = args.has('--allow-errors');
const PORT = Number(process.env.PORT || 3000);
const APP_URL = process.env.APP_URL || 'https://xm365.top';
const BASE = `http://127.0.0.1:${PORT}`;

const results = [];
function record(name, ok, detail) {
  results.push({ name, ok, detail });
  console.log(`${ok ? '✅' : '❌'} ${name}：${detail}`);
}

/**
 * “跑的是当前代码”要拿**源码 HEAD** 比，不是普通 HEAD。
 * 原因：每次发布最后都会有一条 `chore: 同步构建产物` 提交（只动 `dist/`、`index.html`、`public/sw.js`），
 * 它会让普通 HEAD 前进一步，而 buildId 记的是**构建那一刻**的源码提交 —— 拿普通 HEAD 比，
 * 每次正常发布都会“失败”一次（首版实测就是这样，这正是本检查要避免的假警报）。
 */
async function sourceHead() {
  try {
    // B3622：只认「最后一次**代码**提交」——docs/台账/产物提交都不该让部署自证变红
    const { stdout } = await execFileAsync('git', sourceHeadArgs(), { cwd: process.cwd() });
    return stdout.trim();
  } catch { return ''; }
}

/**
 * B3623：刚重启完就自证会**必然假红** —— `start:prod` 说"已后台启动"的那一刻，
 * 进程还没 bind 端口（实测 3–6s）。所以先等健康探针，默认最多 15s（`VERIFY_HEALTH_WAIT_MS` 可调）。
 */
const HEALTH_WAIT_MS = Number(process.env.VERIFY_HEALTH_WAIT_MS || 15000);
async function waitForHealth(base, waitMs) {
  const deadline = Date.now() + waitMs;
  let lastErr = '';
  for (;;) {
    try {
      const r = await fetch(`${base}/api/health`, { signal: AbortSignal.timeout(5000) });
      const j = await r.json();
      return { status: r.status, body: j };
    } catch (e) {
      lastErr = String(e).slice(0, 120);
      if (Date.now() >= deadline) return { status: 0, body: null, err: lastErr, waitedMs: waitMs };
      await new Promise((r2) => setTimeout(r2, 500));
    }
  }
}

// ① 站点可达（含启动等待）
let health = null;
{
  const h = await waitForHealth(BASE, HEALTH_WAIT_MS);
  health = h.body;
  const detail = h.status === 0
    ? `GET ${BASE}/api/health 失败（已等待 ${Math.round(HEALTH_WAIT_MS / 1000)}s）：${h.err}`
    : `GET ${BASE}/api/health → ${h.status} ok=${health?.ok}`;
  record('站点可达', h.status === 200 && health?.ok === true, detail);
}

// ②-b B3648：把 health 里的**可动作配置缺口**打出来（不判失败——它不是"部署没做对"，
// 但部署自证是唯一一次"有人一定会看输出"的时机，配置问题最容易在这里被漏掉）。
const cfgWarnings = Array.isArray(health?.configWarnings) ? health.configWarnings : [];
if (cfgWarnings.length) {
  console.log('⚠ 配置提示（不阻断发布，但需要处理）：');
  for (const w of cfgWarnings) console.log(`   · ${w}`);
}

// B3678：**降级运行**也要在自证输出里可见（如高程主源当日额度耗尽 → 走 terrarium）。
// 与配置提示同款：只打印，不判失败——"降级"不是"故障"，否则每次额度用尽都卡发布。
const elev = health?.elevationSource;
if (elev && elev.degraded === true) {
  const mins = Math.max(0, Math.round((elev.resumeInSec || 0) / 60));
  console.log('⚠ 降级运行（不影响可用性，仅供知情）：');
  console.log(`   · 高程主源 ${elev.primary} 不可用（${elev.degradedReason ?? '原因未提供'}），`
    + `当前走 ${elev.fallback}${elev.resumeInSec ? `，约 ${mins} 分钟后重试主源` : ''}`);
}

// B3696：**AI 上游不可用**也要可见（免费模型常需每日签到，未签到即 402）。
// 同样只打印不判失败——AI 不可用时站点其余功能仍可用（有本地规则降级）。
const ai = health?.aiLlm;
/**
 * B5055 —— **与 `patrol:health`（B5053）对齐：未调用过要说出来，不能静默**。
 *
 * 现场：自证只在 `ready === false` 时打印；而新进程 `ready:true / lastSuccessAt:null / lastFailureAt:null`
 * （**配了但从没调用过**）⇒ 自证**一行都不打**，读的人会以为"AI 已验证可用"。
 * 仍**只打印不判失败**（AI 是可选增强）。
 */
if (ai && ai.configured === true && ai.ready === true && ai.lastSuccessAt == null && ai.lastFailureAt == null) {
  console.log('· AI 文本通道已配置但**本进程尚未调用过**（无法判定是否可用；首次调用可能 402，需到 apinex.bond 签到）');
} else if (ai && ai.configured === true && ai.ready === false) {
  const mins = ai.lastFailureAt ? Math.max(0, Math.round((Date.now() - ai.lastFailureAt) / 60000)) : null;
  console.log('⚠ AI 上游未就绪（不影响站点可用性，仅供知情）：');
  console.log(`   · ${ai.provider} / ${ai.model || '(默认模型)'}：${ai.lastFailureReason ?? '原因未提供'}`
    + `${mins === null ? '' : `（最近一次失败约 ${mins} 分钟前）`}`);
}
/**
 * B4204 — **视觉通道单独报**（与 `patrol:health` 对齐）。
 *
 * B4203 之后 `ai.ready` 只代表**文本通道**（主功能），视觉另有 `visionReady`。
 * 若不单独报，部署自证里"AI 视觉辅助坏了"仍然只有用户在页面上才会发现。
 * 同样**只打印不判失败**：视觉辅助是可选增强，签到前不可用不影响寻龙主流程。
 */
if (ai && ai.configured === true && ai.visionReady === false) {
  const vmins = ai.visionLastFailureAt ? Math.max(0, Math.round((Date.now() - ai.visionLastFailureAt) / 60000)) : null;
  console.log('⚠ AI **视觉**通道未就绪（可选增强，不影响寻龙主流程）：');
  console.log(`   · 最近失败 HTTP ${ai.visionLastFailureStatus ?? 'n/a'}：${ai.visionLastFailureReason ?? '原因未提供'}`
    + `${vmins === null ? '' : `（约 ${vmins} 分钟前）`}`
    + `${ai.visionLastFailureStatus === 402 ? ' → 免费视觉模型需每日签到：到 apinex.bond 签到' : ''}`);
}

// B3722：**内存**也在自证输出里（RSS / 堆 / 宿主），但同样只打印、不判失败。
// 依据 B3721：报告缓存曾按"50 条"限流 ≈ 2.6GB 堆上限的 61%，而这件事只有 OOM 才会暴露。
// 阈值只用于"提醒看一眼"，不作为判据（小内存机与开发机不该用同一把尺子判红）。
const memInfo = health?.memory;
if (memInfo && typeof memInfo.rssMb === 'number') {
  const total = typeof memInfo.totalMemMb === 'number' && memInfo.totalMemMb > 0 ? memInfo.totalMemMb : null;
  const pct = total ? Math.round((memInfo.rssMb / total) * 100) : null;
  const heapPct = typeof memInfo.maxHeapMb === 'number' && memInfo.maxHeapMb > 0
    ? Math.round((memInfo.heapUsedMb / memInfo.maxHeapMb) * 100) : null;
  console.log(`   内存：RSS ${memInfo.rssMb}MB${total ? ` / 宿主 ${total}MB（${pct}%）` : ''}`
    + `，堆 ${memInfo.heapUsedMb}/${memInfo.maxHeapMb}MB${heapPct === null ? '' : `（${heapPct}%）`}`);
  if ((pct !== null && pct >= 60) || (heapPct !== null && heapPct >= 60)) {
    console.log('⚠ 内存占用偏高（不影响判定，建议看一眼缓存规模/并发）：');
    console.log(`   · RSS ${memInfo.rssMb}MB${pct === null ? '' : `（宿主 ${pct}%）`}`
      + `，堆 ${memInfo.heapUsedMb}MB${heapPct === null ? '' : `（上限 ${heapPct}%）`}`);
  }
}

// ② 跑的是当前代码
const head = await sourceHead();
if (health) {
  const buildId = String(health.buildId || '');
  // B3622：相等 → 当前代码；不等时看 build hash 是否是 code head 的**后代**（发布流程里 buildId 通常更新）
  let match = buildIdMatchesHead(buildId, head);
  let how = match ? '相等' : '';
  if (!match && head) {
    const bh = extractBuildHash(buildId);
    if (bh) {
      try {
        await execFileAsync('git', ancestryArgs(head, bh), { cwd: process.cwd() });
        match = true;
        how = `${bh} 是 ${head} 的后代（构建晚于最后一次代码提交）`;
      } catch { how = `${bh} 早于 ${head}`; }
    }
  }
  record('跑的是当前代码', match,
    `health.buildId=${buildId || '(空)'} 源码HEAD=${head || '(取不到)'}${how ? '（' + how + '）' : ''} staleBuild=${health.staleBuild} buildIdAtBoot=${health.buildIdAtBoot || '(无)'} pid=${health.pid ?? '?'}`);
  // ③ 公网
  // B3702：**重启后隧道要缓几秒** —— 单次探测会把"正常的重启窗口"判成"站点不可达"。
  // 实测（今天两次 `restart:prod`）：自动自证判 5/6「公网可达」，而 10 秒后手工 curl 立刻 200，
  // 连续 3 次 1.6–2.4s 都正常。故改为**最多 4 次、间隔 3s**，并在结论里写清试了几次。
  if (!LOCAL_ONLY) {
    /**
     * B3837：**公网探测要走和服务端同一套出站**。
     *
     * 事故（2026-10-27 23:5x）：本机**直连 Cloudflare 边缘全部挂住**
     * （`curl --noproxy '*' https://xm365.top` 15s 超时，`curl -x http://127.0.0.1:7897` **200 / 1.7s**），
     * 而站点其实是好的（隧道在线、`via-proxy` 200）。原因：undici 的 `fetch` **不会自动读 HTTPS_PROXY**，
     * 于是这条判据一直在走"直连"，本机路由一变就变成**假红**（站点明明可达却判部署失败）。
     * 处置：有 `HTTPS_PROXY`/`HTTP_PROXY` 时用 `EnvHttpProxyAgent`（回环强制直连），并在结论里
     * **写明走了哪条路**——"哪条路成功"与"成功"同等重要。
     */
    let egress = 'direct';
    const proxyEnv = process.env.HTTPS_PROXY || process.env.https_proxy || process.env.HTTP_PROXY || process.env.http_proxy;
    if (proxyEnv) {
      try {
        const undici = await import('undici');
        const noProxy = [process.env.NO_PROXY || process.env.no_proxy || '', 'localhost', '127.0.0.1', '::1']
          .filter(Boolean).join(',');
        undici.setGlobalDispatcher(new undici.EnvHttpProxyAgent({ noProxy }));
        egress = `proxy ${proxyEnv}`;
      } catch (e) {
        egress = `direct（代理初始化失败：${String(e?.message ?? e).slice(0, 60)}）`;
      }
    }
    const ATTEMPTS = Number(process.env.VERIFY_PUBLIC_ATTEMPTS ?? 4);
    const GAP_MS = Number(process.env.VERIFY_PUBLIC_GAP_MS ?? 3000);
    let last = '';
    let ok = false;
    let used = 0;
    let lastStatus = null;
    let lastPop = null;
    for (let i = 1; i <= Math.max(1, ATTEMPTS); i++) {
      used = i;
      try {
        const r = await fetch(`${APP_URL}/api/health`, { signal: AbortSignal.timeout(15000) });
        last = `HTTP ${r.status}`;
        lastStatus = r.status;
        lastPop = popFromCfRay(r.headers.get('cf-ray'));
        if (r.status === 200) { ok = true; break; }
      } catch (e) {
        last = String(e).slice(0, 100);
        lastStatus = null;
      }
      if (i < ATTEMPTS) await new Promise((r) => setTimeout(r, Math.max(0, GAP_MS)));
    }
    record('公网可达', ok,
      `GET ${APP_URL}/api/health → ${ok ? '200' : last}（第 ${used}/${Math.max(1, ATTEMPTS)} 次${ok && used > 1 ? '，重启后隧道恢复中' : ''}；出站=${egress}）`);
    /**
     * B5107 —— 公网红的时候，**当场给处置清单**（否则下一次跑到这条红的人要把排除项重做一遍）。
     * 只对 Cloudflare 源站族（520–524）给隧道提示；其他状态给"先看响应体"。
     */
    if (!ok) {
      /**
       * B5111 —— **对照探测**（只在这个分支做，成功路径零额外请求）。
       * 目的：区分「出网坏了」与「只有隧道坏了」—— 本机实测 `www.cloudflare.com/cdn-cgi/trace` 是 200，
       * 而站点是 521，所以这行能把结论钉死，而不是停在“可能在走代理”的猜测上。
       */
      let controlOk = null;
      try {
        const c = await fetch('https://www.cloudflare.com/cdn-cgi/trace', { signal: AbortSignal.timeout(8000) });
        controlOk = c.status === 200;
      } catch {
        controlOk = false;
      }
      const hint = publicFailureHint({ status: lastStatus, localHealthy: true, pop: lastPop, controlOk });
      if (hint) console.log(hint);
    }
  } else {
    record('公网可达', true, '已按 --local 跳过');
  }
  // ④ 磁盘
  const warnMb = Number(process.env.DISK_WARN_MB || 500);
  const free = health.disk?.freeMb;
  record('磁盘余量', typeof free === 'number' ? free >= warnMb : true,
    typeof free === 'number' ? `freeMb=${free}（阈值 ${warnMb}）usedPct=${health.disk?.usedPct}%` : 'health 未提供 disk（老构建）');
}

// ⑤ 历史库自洽（只读）
try {
  const { stdout } = await execFileAsync(process.execPath, ['scripts/audit_history_store.mjs', '--json'], { cwd: process.cwd(), maxBuffer: 32 * 1024 * 1024 });
  const j = JSON.parse(stdout);
  record('历史库自洽', j.ok !== false, `rows=${j.rows ?? '?'} blobs=${j.blobs ?? '?'} problems=${(j.problems || []).length}`);
} catch (e) {
  // 有 problems 时脚本退出码 1 —— 也算"检查跑到了"，但结论是不自洽
  const out = `${e.stdout || ''}`.trim();
  let detail = 'audit 执行失败';
  let ok = false;
  if (out) {
    try {
      const j = JSON.parse(out);
      detail = `rows=${j.rows ?? '?'} blobs=${j.blobs ?? '?'} problems=${(j.problems || []).length}：${(j.problems || []).slice(0, 2).join(' | ')}`;
      ok = false;
    } catch { detail = out.slice(0, 160); }
  } else { detail = `${String(e.message || e).slice(0, 140)}`; }
  record('历史库自洽', ok, detail);
}

// ⑥ 最近 10 分钟服务端错误
if (!ALLOW_ERRORS) {
  const today = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const file = path.join(process.cwd(), 'server/data', `server_errors-${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}.jsonl`);
  if (!existsSync(file)) {
    record('近期无服务端错误', true, '今日无 server_errors 文件');
  } else {
    const cutoff = Date.now() - 10 * 60 * 1000;
    const rows = readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
    // 已知良性行：B3596 起扫描器的畸形路径是**单行 400 留痕**（`[uri] 400 malformed path`），
    // 它是“别人在扫我”的记录，不是我们的故障。若不排除，检查会永远红（首版实测被它绊住）。
    // B3764：按 pid 区分"现役进程错误"与"上一代进程遗留"——修好重启后不再白等 10 分钟窗口。
    const curPid = Number(health?.pid) || null;
    const { current: recent, previous: prevRows, benign: benignCount, upstream: upstreamRows } = splitRecentErrorsByProcess(rows, cutoff, curPid);
    // B4805：**上游 LLM 故障（额度/鉴权/限流/上游 5xx）不是我们的 bug** —— 单独计数并打印，
    // 否则真实用户一撞额度耗尽，发布门禁就红，红线会被训练成"忽略"（B3764 的同一类）。
    const upstreamCount = (upstreamRows ?? []).length;
    if (prevRows.length > 0) {
      console.log(`  ⚠ 另有 ${prevRows.length} 条**上一代进程**（pid=${[...new Set(prevRows.map((r) => r.pid))].join('/')}，当前 pid=${curPid ?? '?'}）的遗留错误——已被本次重启终结，不判失败：${prevRows.slice(0, 1).map((r) => String(r.text || '').slice(0, 60)).join('')}`);
    }
    record('近期无服务端错误', recent.length === 0,
      recent.length === 0
        ? `最近 10 分钟 0 条（已忽略 ${benignCount} 条扫描器 400 留痕 / 探针归因错误${upstreamCount > 0 ? ` / ${upstreamCount} 条**上游 LLM 故障**（额度·鉴权·限流，非本仓代码）` : ''}）`
        : `最近 10 分钟 ${recent.length} 条（当前进程 pid=${curPid ?? '?'}）：${recent.slice(0, 2).map((r) => String(r.text || '').slice(0, 50)).join(' | ')}（另忽略 ${benignCount} 条扫描器留痕 / 探针归因错误${upstreamCount > 0 ? ` / ${upstreamCount} 条上游 LLM 故障` : ''}）`);
  }
} else {
  record('近期无服务端错误', true, '已按 --allow-errors 跳过');
}

const failed = results.filter((r) => !r.ok);

/**
 * **B5139 —— 「公网不可达」是外部阻塞，不该每次都把整条部署自证判红。**
 *
 * 现场：`restart:prod` 从 B5107 起每次都打印「❌ 重启已完成，但部署自证未通过（5/6）」，
 * 唯一红项永远是**公网可达**（Cloudflare 隧道 521，已挂账 40+ 批，需管理员 `Restart-Service Cloudflared`）。
 * 这正是 B5138 写下的那句：**一个永远红的告警，会被训练成"忽略"** —— 一旦被忽略，
 * 真出事（本地也坏了）那天，同一行字就没人看了。
 *
 * 判据（严格前置条件，不是放宽）：
 *   - **本地项全绿** 且 **只有公网这一项红** ⇒ 判 warn（外部阻塞），exit 0，并打印"本地 N/N 通过"；
 *   - 本地有任何一项红 ⇒ 照旧 exit 1（公网红也一起列出来）；
 *   - `VERIFY_PUBLIC_STRICT=1` ⇒ 恢复旧行为（公网红就 exit 1），供"就是要硬门禁"的场合。
 */
const PUBLIC_CHECK = '公网可达';
const publicFailed = failed.filter((r) => r.name === PUBLIC_CHECK);
const localFailed = failed.filter((r) => r.name !== PUBLIC_CHECK);
const publicDowngraded = publicFailed.length > 0 && localFailed.length === 0 && process.env.VERIFY_PUBLIC_STRICT !== '1';

if (failed.length === 0) {
  console.log(`
✅ 部署自证通过（${results.length}/${results.length}）`);
  process.exit(0);
}
if (publicDowngraded) {
  console.log(`
⚠ 本地自证通过（${results.length - publicFailed.length}/${results.length}）；**公网不可达属外部阻塞**（隧道/源站，非本仓代码）：${publicFailed.map((f) => f.detail).join(' | ')}`);
  console.log('  处置：管理员 `Restart-Service Cloudflared`；要按旧口径判红，用 `VERIFY_PUBLIC_STRICT=1 npm run verify:prod`');
  process.exit(0);
}
console.log(`
❌ 部署自证失败：${failed.map((f) => f.name).join('、')}（${results.length - failed.length}/${results.length}）`);
process.exit(1);
