/**
 * B3412：生产产物冒烟（发布检查清单第 1 节自动化项）
 *
 * 做法：起 `node dist/server.cjs`（NODE_ENV=production、临时端口），
 *      等 /api/health 200 后，用 Playwright 遍历 22 个主面板（B4008 补 4 个内容面板；B4811 再补验证/导出报告/数据管理/账户），
 *      断言「面板有内容 + 无 pageerror + 无 console error」，最后关停。
 *
 * 用法：
 *   node scripts/smoke_prod.mjs            # 默认端口 3100
 *   SMOKE_PORT=3210 node scripts/smoke_prod.mjs
 *
 * 前置：已 `npm run build`（需要 dist/server.cjs 与 dist/index.html）。
 * 退出码：0 通过；1 失败（打印失败面板/错误明细）。
 * B4811：面板步骤现在会断言「激活项真的切换到了该 tab」，点击失败不再被吞。
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { installOfflineProbeAuth } from './lib/probe_auth.mjs';
import { probeHeaders } from './lib/probe_headers.mjs';   // B5169：探针自报身份

/**
 * B5576 —— 冒烟证据目录可覆盖。
 * 预检（`preflight`）也会跑冒烟，但它跑的是**闸门**而不是"更新发布证据"；
 * 这里跟随 `XMSY_EVIDENCE_DIR`，人工发布时（不设该变量）仍写 `docs/evidence/`。
 */
const EVID = process.env.XMSY_EVIDENCE_DIR || path.join('docs', 'evidence');
installOfflineProbeAuth();

const PORT = Number(process.env.SMOKE_PORT || 3100);

/**
 * B4909：为冒烟实例准备**隔离的授权台账**（7 个前台隐藏模块临时可见，用于面板渲染验证）。
 * 失败（文件不存在/解析失败）⇒ 退回不隔离并在末尾打印警告（不阻断冒烟）。
 */
const SMOKE_LICENSE_FILE = (() => {
  try {
    const src = path.join(process.cwd(), 'server/data/license_data.json');
    if (!existsSync(src)) return '';
    const data = JSON.parse(readFileSync(src, 'utf8'));
    const HIDDEN = ['aiChat', 'qimen', 'liuyao', 'cesarean', 'comparison', 'dailyfortune', 'synastry'];
    for (const m of HIDDEN) {
      if (data.moduleFlags && data.moduleFlags[m]) data.moduleFlags[m].hidden = false;
    }
    const dir = mkdtempSync(path.join(os.tmpdir(), 'xmsy-smoke-'));
    const out = path.join(dir, 'license_data.json');
    writeFileSync(out, JSON.stringify(data), 'utf8');
    return out;
  } catch {
    return '';
  }
})();

/**
 * B4910：冒烟要写日志，但**不能写进生产统计**（`user_activity` / `chat_log` / `server_errors`）。
 * 复用临时台账所在的 mkdtemp 目录；拿不到 ⇒ 退回不隔离（不阻断冒烟）。
 */
const SMOKE_LOG_DIR = SMOKE_LICENSE_FILE ? path.dirname(SMOKE_LICENSE_FILE) : '';
const BASE = `http://127.0.0.1:${PORT}`;

const fail = (msg) => { console.error('❌ ' + msg); process.exit(1); };

if (!existsSync('dist/server.cjs') || !existsSync('dist/index.html')) {
  fail('缺少 dist/server.cjs 或 dist/index.html —— 请先 npm run build');
}

// B3416 前置闸门：dist 必须晚于构建输入，且 SW build-id 与 HEAD 对齐。
// 背景：B3415 改了引擎却没重建，dist 里跑的是旧逻辑，冒烟本身也可能「假绿」。
const freshness = spawnSync(process.execPath, ['scripts/check_build_freshness.mjs'], { stdio: 'inherit' });
if (freshness.status !== 0) {
  fail('构建产物不新鲜（见上）—— 请重新 npm run build 再冒烟');
}

/** 起生产服务并等健康检查 */
const server = spawn(process.execPath, ['dist/server.cjs'], {
  /**
   * B4909 —— **冒烟实例必须用隔离的 `license_data.json`**：
   *
   * 首版直接继承 `process.env`（无 `LICENSE_DATA_FILE`）⇒ 冒烟实例**读的是生产授权台账**。
   * 本批要临时把 7 个前台隐藏模块设为可见（验证它们的面板真能渲染），
   * 若不改隔离，那等于**在生产配置上做实验**（虽然只是读，但任何写路径都会污染）。
   *
   * 做法：把 `license_data.json` 复制到临时文件、7 个模块 `hidden:false`，`LICENSE_DATA_FILE` 指过去。
   */
  /**
   * B4910 —— **冒烟实例的四类日志全部隔离**。
   *
   * B4909 只隔离了 `LICENSE_DATA_FILE`（顺带让 `client_errors` 也落临时目录 ——
   * 它用 `path.dirname(LICENSE_DATA_FILE)`）。但 `user_activity` / `chat_log` / `server_errors`
   * 各有自己的目录变量，**默认都写 `server/data/`** ⇒ 每次冒烟都会往**真实统计**里塞探针行
   * （B4889 实测单日 17,770 条探针行，正是这种污染）。
   */
  env: {
    ...process.env,
    PORT: String(PORT),
    NODE_ENV: 'production',
    LICENSE_DATA_FILE: SMOKE_LICENSE_FILE,
    ...(SMOKE_LOG_DIR
      ? { ACTIVITY_LOG_DIR: SMOKE_LOG_DIR, CHAT_LOG_DIR: SMOKE_LOG_DIR, ERROR_LOG_DIR: SMOKE_LOG_DIR }
      : {}),
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let serverLog = '';
server.stdout.on('data', (d) => { serverLog += String(d).slice(-4000); });
server.stderr.on('data', (d) => { serverLog += String(d).slice(-4000); });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const waitHealth = async (timeoutMs = 120000) => {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    try {
      const r = await fetch(`${BASE}/api/health`, { signal: AbortSignal.timeout(3000) });
      if (r.ok) return Date.now() - t0;
    } catch { /* 未就绪 */ }
    await sleep(1500);
  }
  return -1;
};

const stop = (code) => {
  try { server.kill('SIGTERM'); } catch { /* ignore */ }
  setTimeout(() => process.exit(code), 300);
};

const bootMs = await waitHealth();
if (bootMs < 0) {
  console.error(serverLog.split('\n').slice(-20).join('\n'));
  fail('生产服务 120s 内未就绪');
}
console.log(`✅ 生产服务就绪（${bootMs}ms，端口 ${PORT}）`);

/**
 * B3794 — **`/api/health` 契约自检**（发布物里的可观测字段不许悄悄消失）。
 *
 * 背景：B3766–B3793 一路往 `/api/health` 加字段（通道冷却、源冷却、DEM range 缓存、高程源、
 * 线程池、内存、瓦片归因），巡检脚本与看门狗都靠这些字段判断。但**没有任何东西保证它们还在**——
 * 一次重构把 `demProxy` 改名、或某分支把 `configWarnings` 删掉，巡检会静默失去判据（"没有读者的观测" 反噬）。
 * 所以：起真实 dist 服务后立刻核对字段清单，缺一个就红。
 */
const HEALTH_CONTRACT = [
  'pid', 'uptime', 'buildId', 'buildIdAtBoot', 'staleBuild',
  'memory', 'disk', 'enginePool', 'demProxy', 'osmChannel',
  'satelliteIndex', 'elevationSource', 'tiles', 'configWarnings',
  // B4311：阴宅 worker 自报（B4310 的观测面；缺了巡检就失去"worker 是否真在干活"的判据）
  'yinWorker',
  /**
   * B4808 —— **清单要覆盖「巡检实际读了什么」**。
   *
   * 现场：`health_patrol.mjs` 读了 **20 个** 顶层键，而契约只写了 15 个 ⇒
   * `aiLlm / caches / eventLoop / overpassProxy / selfCheck3d` 这 5 个**没有闸门**：
   * 哪天谁把它们从 `/api/health` 里删掉/改名，巡检会安静地退化成 NA/OK，而发布门禁全绿。
   * 清单不再手写维护 —— 由 `scripts/lib/health_contract_rules.mjs` 从巡检源码**推导**并比对（锁 `b4808`）。
   */
  'aiLlm', 'caches', 'eventLoop', 'overpassProxy', 'selfCheck3d',
  /**
   * B4809 —— **契约 = 该端点的完整表面**（不是“够我们用的子集”）。
   *
   * 现场：上一步补到 20 个后，
   * `ok / mode / node / ts / engineWorkers / errorLog / ndwiSource / tileUpstream` 八个仍在外面：
   * 其中 **`mode` 与 `ok` 是看门狗真正依赖的**（`prod_watchdog` 要求 `mode==='production'`、`ok===true`），
   * 它们被删掉时巡检/看门狗会“以为健康”，而没有任何闸门会红。
   * 取舍：维持**全集**会让新增字段时必然要动这里（有意为之——“未登记就不存在”）；
   * 锁 `b4808` 里用“当前实例的 live 键集”做**双向**比对。
   */
  'ok', 'mode', 'node', 'ts', 'engineWorkers', 'errorLog', 'ndwiSource', 'tileUpstream',
];
try {
  const hr = await fetch(`${BASE}/api/health`, { signal: AbortSignal.timeout(8000) });
  const h = await hr.json();
  const missing = HEALTH_CONTRACT.filter((k) => !(k in h));
  if (missing.length > 0) {
    fail(`/api/health 缺少契约字段：${missing.join(', ')}（巡检/看门狗会失去判据）`);
  }
  // 关键子字段：巡检脚本直接读它们，缺了就是"静默失去判据"
  const subMissing = [];
  if (!('rangeCacheHits' in (h.demProxy || {}))) subMissing.push('demProxy.rangeCacheHits');
  // B3991：端点级熔断状态必须可见，否则分不清「上游好了」与「熔断未到期」
  if (!('endpointBreakRemainSec' in (h.demProxy || {}))) subMissing.push('demProxy.endpointBreakRemainSec');
  if (!('failedUntil' in (h.osmChannel || {}))) subMissing.push('osmChannel.failedUntil');
  if (!('available' in (h.satelliteIndex || {}))) subMissing.push('satelliteIndex.available');
  if (!('degraded' in (h.elevationSource || {}))) subMissing.push('elevationSource.degraded');
  if (!('disabled' in (h.enginePool || {}))) subMissing.push('enginePool.disabled');
  // B4786：Overpass 通道退避必须可见（failStreak/cooldownMs），否则「退避到第几档」无从核对
  if (!('failStreak' in (((h.overpassProxy || {}).failCache || {}).channel || {}))) subMissing.push('overpassProxy.failCache.channel.failStreak');
  if (!('cooldownMs' in (((h.overpassProxy || {}).failCache || {}).channel || {}))) subMissing.push('overpassProxy.failCache.channel.cooldownMs');
  // B4808：巡检真正读的子字段（缺一个就是"静默失去判据"）
  if (!('lagP95Ms' in (h.eventLoop || {}))) subMissing.push('eventLoop.lagP95Ms');
  if (!('ready' in (h.aiLlm || {}))) subMissing.push('aiLlm.ready');
  if (!('ok' in (h.selfCheck3d || {}))) subMissing.push('selfCheck3d.ok');
  if (!('engine' in (h.caches || {}))) subMissing.push('caches.engine');
  if (!('failCache' in (h.overpassProxy || {}))) subMissing.push('overpassProxy.failCache');
  if (subMissing.length > 0) {
    fail(`/api/health 缺少巡检依赖字段：${subMissing.join(', ')}`);
  }
  console.log(`✅ /api/health 契约（${HEALTH_CONTRACT.length} 顶层 + 12 子字段，pid=${h.pid} build=${String(h.buildId).slice(0, 8)}）`);
} catch (e) {
  fail(`/api/health 契约自检失败：${String(e?.message || e).slice(0, 120)}`);
}

// ① API 层：登录 + 实际做一份完整分析（验证 dist 打包后的引擎在 esbuild 产物里正常）
const apiCheck = async () => {
  const login = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { ...probeHeaders('b5169-smoke_prod'), 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'smoke-prod' }),
  });
  if (!login.ok) return { ok: false, reason: `登录失败 HTTP ${login.status}` };
  const { token } = await login.json();
  if (!token) return { ok: false, reason: '登录无 token' };

  const t0 = Date.now();
  const resp = await fetch(`${BASE}/api/analyze`, {
    method: 'POST',
    headers: { ...probeHeaders('b5169-smoke_prod'), 'Content-Type': 'application/json', Authorization: `Bearer ${token }` },
    body: JSON.stringify({ birthDateTime: '1990-05-12T08:30:00', gender: 'male', longitude: 116.4, latitude: 39.9 }),
    signal: AbortSignal.timeout(180000),
  });
  if (!resp.ok) return { ok: false, reason: `/api/analyze HTTP ${resp.status}` };
  const report = await resp.json();
  const required = ['baziChart', 'ziweiChart', 'tiebanResult', 'shaoziResult', 'huangjiResult', 'dadingResult', 'qimenChart'];
  const missing = required.filter((k) => !report[k]);
  return {
    ok: missing.length === 0,
    ms: Date.now() - t0,
    sections: required.length - missing.length,
    missing,
    reason: missing.length ? `缺字段 ${missing.join(',')}` : undefined,
  };
};

const api = await apiCheck();
if (!api.ok) {
  console.error(`❌ 生产 API 冒烟失败：${api.reason}`);
  stop(1);
}
console.log(`✅ 生产 API 冒烟通过（${api.ms}ms，${api.sections}/7 核心板块齐全）`);

// ①b B3714：**API 入参健壮性**（缺字段 4xx / 值非法 400）。
// 这一晚连续挖出四批"用户能触发但结果不可信"的入参处理错误（500、甚至 200 算出错报告），
// 全部靠同一个扫描器发现 → 把它变成发布门禁的一步，别靠下次想起来。
// C 轮（合法边界必须 2xx）放在探针里手动/夜间跑：它要真算 3 次完整分析，太慢，不适合每次冒烟。
{
  const sweep = spawnSync(process.execPath, ['scripts/probe_b3709_post_endpoints_sweep.mjs'], {
    env: {
      ...process.env,
      PROBE_BASE: BASE,
      PROBE_ROUNDS: 'A,B',
      // B3740：自报探针名 —— 冒烟故意发非法入参，产生的 4xx/5xx 不该被当成"真实用户错误"
      // B4388：名字必须符合服务端认的约定（`probe-*` / `b####`），否则自报等于没报
      //   （原值 `smoke-prod-sweep` 不含该前缀 ⇒ 每天 490+ 条 400 全被当真实用户错误）
      PROBE_NAME: 'probe-smoke-sweep',
      PROBE_OUT: path.join(EVID, '_tmp_b3714_api_input_sweep_smoke.json'),
    },
    encoding: 'utf8',
    timeout: 180_000,
  });
  const tail = String(sweep.stdout || '').trim().split(String.fromCharCode(10)).filter(Boolean).slice(-1)[0] || '';
  if (sweep.status !== 0) {
    console.error(`❌ API 入参健壮性扫描失败（exit ${sweep.status}）`);
    console.error(String(sweep.stdout || '').slice(-1500));
    console.error(String(sweep.stderr || '').slice(-1500));
    stop(1);
  }
  console.log(`✅ API 入参健壮性（缺字段/值非法）${tail}`);
}

// ② 前端：复用面板冒烟探针（支持 PROBE_BASE）
const smoke = spawn(process.execPath, ['scripts/probe_vite7_panel_smoke.mjs'], {
  env: { ...process.env, PROBE_BASE: BASE },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let out = '';
smoke.stdout.on('data', (d) => { out += d; });
smoke.stderr.on('data', (d) => { out += d; });

const code = await new Promise((resolve) => smoke.on('close', resolve));
const start = out.indexOf('{');
let result = null;
if (start >= 0) {
  try { result = JSON.parse(out.slice(start, out.lastIndexOf('}') + 1)); } catch { /* 保留原始输出 */ }
}

if (code !== 0 || !result) {
  console.error(out.slice(-2000));
  stop(1);
} else if (result.failed?.length || result.errors?.length) {
  console.error('失败面板：', JSON.stringify(result.failed));
  console.error('错误：', JSON.stringify(result.errors?.slice(0, 5)));
  /**
   * B4131 — 失败时打印**总耗时 + 最慢 3 个面板**。
   * B4130 那次 89.8s 的失败没有这些数字，只能靠"重跑就绿"猜成偶发；
   * 有了它下次能直接看出"是某一个面板变慢，还是整体都慢"。
   */
  if (result.totalMs != null) console.error(`面板总耗时：${result.totalMs}ms`);
  if (result.slowest?.length) console.error('最慢面板：', JSON.stringify(result.slowest));
  stop(1);
} else {
  console.log(`✅ 生产冒烟通过：${result.total} 个面板全部渲染，0 pageerror / 0 console error`
    + (result.totalMs != null ? `（面板总耗时 ${result.totalMs}ms）` : '')
    + (result.slowest?.length ? `｜最慢 ${result.slowest[0].tab} ${result.slowest[0].ms}ms` : ''));
  /**
   * ③ B3810：**3D 图层自证面**（`emptyIntended` / `subEmpty` 非空即红）。
   *
   * 为什么放进 preflight：B3799 的「洼地水面 `waterQuadsKept 0`」上线以来没人发现——
   * 它只有在**有人跑 3D 并看数字**时才会露头。发布门禁是最自然的"有人跑"。
   * 代价：多一次完整阴宅分析（约 60–90s）；`SMOKE_SKIP_3D=1` 可跳过。
   * 退出码语义：0 通过；3 = 不适用（3D 实例没挂/无洼地数据，不判失败）；其他 = 失败。
   */
  if (process.env.SMOKE_SKIP_3D === '1') {
    console.log('・ 3D 图层自证面：已跳过（SMOKE_SKIP_3D=1）');
  } else {
    const layer3d = spawn(process.execPath, ['scripts/probe_yin3d_layer_stats.mjs'], {
      // B3839b：分开写证据（否则会把阴宅探针的主证据覆盖成"空场景"，令 b3820/b3821/b3822 误红）
      env: { ...process.env, PROBE_BASE: BASE, PROBE_WAIT_MS: process.env.PROBE_WAIT_MS || '70000', PROBE_EVIDENCE_SUFFIX: '_smoke' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let l3out = '';
    layer3d.stdout.on('data', (d) => { l3out += d; });
    layer3d.stderr.on('data', (d) => { l3out += d; });
    const l3code = await new Promise((resolve) => layer3d.on('close', resolve));
    const tail3 = l3out.trim().split(String.fromCharCode(10)).filter(Boolean).slice(-1)[0] || '';
    if (l3code === 0) {
      console.log(`✅ 3D 图层自证面：${tail3.slice(0, 220)}`);
    } else if (l3code === 3) {
      console.log(`・ 3D 图层自证面：不适用（${tail3.slice(0, 160)}）`);
    } else {
      console.error(`❌ 3D 图层自证面未通过（exit ${l3code}）：${tail3.slice(0, 400)}`);
      console.error(l3out.slice(-1200));
      stop(1);
    }
  }
  /**
   * ③a2 B4694：**阴宅 2D 内容级冒烟**（`SMOKE_SKIP_2D=1` 可跳过）。
   *
   * 由来：B4641–B4693 的改动全在 2D（脊谷/洼地/桥梁/水系/寻穴范围/去重/缩放指纹/图例），
   * 而 `probe:panels` 只是**手动**入口 —— 不接进冒烟就等于"没有周期检查"。
   * 代价：一次完整阴宅分析约 **26s**；判据见 `PROBE_ASSERT [yin2d-elements]`（元素数/龙脉/候选穴/水系自洽/分桶自洽）。
   * 退出码语义：0 通过；3 = 不适用；其他 = 失败。
   */
  /**
   * ③a2b B4903：**「住宅布局」（fengshuiHomeLayout）周期检查**（`SMOKE_SKIP_HOME_LAYOUT=1` 可跳过）。
   *
   * 由来：B4901 把探针接进了 `probe:panels`（**手动**入口），但**没接冒烟** ——
   * 与 B4694 的教训同族：「加了探针但不接进冒烟 = 没有周期检查」。
   * 代价：约 **29s**（选预设 → 推算 → 展开）。
   * 退出码语义：0 通过；3 = 不适用；其他 = 失败。
   */
  /**
   * ③a2c B4909：**7 个前台隐藏模块的面板渲染验证**（`SMOKE_SKIP_HIDDEN=1` 可跳过）。
   *
   * 由来：B4908 发现 `audit:hidden-modules` 只是静态判据（文件存在），
   * 而这 7 个模块在 `moduleFlags.hidden=true` 下**导航不渲染**，从来没被真机点过。
   * 本步骤用上面的 `SMOKE_LICENSE_FILE`（7 个临时可见）跑 `probe_b4908_hidden_modules.mjs`。
   * 代价：约 **14s**（7 面板 × 1.8s）。退出码语义 0/1。
   */
  if (!SMOKE_LICENSE_FILE) {
    console.log('・ 隐藏模块面板：跳过（无法创建隔离授权台账）');
  } else if (process.env.SMOKE_SKIP_HIDDEN === '1') {
    console.log('・ 隐藏模块面板：已跳过（SMOKE_SKIP_HIDDEN=1）');
  } else {
    const hm = spawn(process.execPath, ['scripts/probe_b4908_hidden_modules.mjs'], {
      env: { ...process.env, PROBE_BASE: BASE, PROBE_OUT: path.join(EVID, '_tmp_b4908_hidden_modules_smoke.json') },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let hmout = '';
    hm.stdout.on('data', (d) => { hmout += d; });
    hm.stderr.on('data', (d) => { hmout += d; });
    const hmcode = await new Promise((resolve) => hm.on('close', resolve));
    if (hmcode === 0) {
      let p7 = '?';
      try { const j = JSON.parse(hmout.slice(hmout.indexOf('{'))); p7 = `${j.passed}/${j.total}`; } catch { /* 非 JSON */ }
      console.log(`✅ 隐藏模块面板：${p7} 渲染出内容（7 个前台隐藏模块）`);
    } else {
      console.error(`❌ 隐藏模块面板未通过（exit ${hmcode}）`);
      console.error(hmout.slice(-800));
      stop(1);
    }
  }
  if (process.env.SMOKE_SKIP_HOME_LAYOUT === '1') {
    console.log('・ 住宅布局（户型）内容级：已跳过（SMOKE_SKIP_HOME_LAYOUT=1）');
  } else {
    const hl = spawn(process.execPath, ['scripts/probe_b4901_home_layout_panel.mjs'], {
      env: { ...process.env, PROBE_BASE: BASE },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let hlout = '';
    hl.stdout.on('data', (d) => { hlout += d; });
    hl.stderr.on('data', (d) => { hlout += d; });
    const hlcode = await new Promise((resolve) => hl.on('close', resolve));
    if (hlcode === 0) {
      let score = null;
      try { score = JSON.parse(hlout.slice(hlout.indexOf('{'))).overallScore; } catch { /* 非 JSON 输出 */ }
      console.log(`✅ 住宅布局（户型）内容级：综合评分 ${score ?? '?'}/100`);
    } else if (hlcode === 3) {
      console.log('・ 住宅布局（户型）内容级：不适用');
    } else {
      console.error(`❌ 住宅布局（户型）内容级未通过（exit ${hlcode}）`);
      console.error(hlout.slice(-800));
      stop(1);
    }
  }
  if (process.env.SMOKE_SKIP_2D === '1') {
    console.log('・ 阴宅 2D 内容级：已跳过（SMOKE_SKIP_2D=1）');
  } else {
    const layer2d = spawn(process.execPath, ['scripts/probe_b4642_yin2d_elements.mjs'], {
      env: { ...process.env, PROBE_BASE: BASE, PROBE_WAIT_MS: process.env.PROBE_WAIT_MS || '70000' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let l2out = '';
    layer2d.stdout.on('data', (d) => { l2out += d; });
    layer2d.stderr.on('data', (d) => { l2out += d; });
    const l2code = await new Promise((resolve) => layer2d.on('close', resolve));
    const tail2 = l2out.trim().split(String.fromCharCode(10)).filter(Boolean).slice(-1)[0] || '';
    if (l2code === 0) {
      console.log(`✅ 阴宅 2D 内容级：${tail2.slice(0, 240)}`);
    } else if (l2code === 3) {
      console.log(`・ 阴宅 2D 内容级：不适用（${tail2.slice(0, 160)}）`);
    } else {
      console.error(`❌ 阴宅 2D 内容级未通过（exit ${l2code}）：${tail2.slice(0, 400)}`);
      console.error(l2out.slice(-1200));
      stop(1);
    }
  }
  /**
   * ③a B4244：**命理面板"内容级"冒烟**（`SMOKE_SKIP_MINGLI=1` 可跳过）。
   *
   * 面板冒烟的判据是「渲染出文本 + 无 pageerror」（B3879 修过"白屏被判成功"），
   * 但它**不看内容**：只要标题渲染出来就算过 ⇒「报告里算了、面板没显示」这类缺口
   * （B3813/B4214 那两族）一个都抓不到。
   * 本步真排一次盘，再逐面板断言**必须出现的要素**：八字四柱+十神 / 紫微命宫+四化 /
   * 果老星宗宿度 / 神数命数条文。退出码：0 通过；3 不适用；其他 = 失败。
   * 代价：一次完整排盘（本机 8–20s）。
   */
  if (process.env.SMOKE_SKIP_MINGLI === '1') {
    console.log('・ 命理面板内容级：已跳过（SMOKE_SKIP_MINGLI=1）');
  } else {
    const mingli = spawn(process.execPath, ['scripts/probe_mingli_panels_content.mjs'], {
      env: { ...process.env, PROBE_BASE: BASE, PROBE_OUT: path.join(EVID, '_tmp_b4244_mingli_panels_smoke.json') },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let mout = '';
    mingli.stdout.on('data', (d) => { mout += d; });
    mingli.stderr.on('data', (d) => { mout += d; });
    const mcode = await new Promise((resolve) => mingli.on('close', resolve));
    const tailM = mout.trim().split(String.fromCharCode(10)).filter(Boolean).slice(-1)[0] || '';
    if (mcode === 0) {
      console.log(`✅ 命理面板内容级：${tailM.slice(0, 220)}`);
    } else if (mcode === 3) {
      console.log(`・ 命理面板内容级：不适用（${tailM.slice(0, 160)}）`);
    } else {
      console.error(`❌ 命理面板内容级未通过（exit ${mcode}）：${tailM.slice(0, 400)}`);
      console.error(mout.slice(-1200));
      stop(1);
    }
  }
  /**
   * ③a2 B4398：**入参变异扫描**（`npm run probe:mutation` 的判定版）接进冒烟。
   *
   * 由来：B4394–B4397 四批在 7 条链上抓出 **4 个真 500 + 12 处"越界照算"**，
   * 而它们全是靠"先基线再变异"发现的 —— 这种洞 `b3709`（只发缺字段/非法值）**抓不到**：
   * 它从不构造合法基线，所以 `facing:-5`、`bbox` 反序、`resolution:0` 这类"合法形状 + 越界值"
   * 会一路 200 算出报告。本步把那条扫描变成每次发布的硬门禁。
   *
   * 代价：约 35 次请求（含一次 terrain 冷算 ≈9s），实测 **10–25s**；`SMOKE_SKIP_MUTATION=1` 可跳过。
   * 退出码：0 通过 / 3 不适用（登录失败）/ 其他 = 失败（有 5xx 或坏值被接受）。
   */
  if (process.env.SMOKE_SKIP_MUTATION === '1') {
    console.log('・ 入参变异扫描：已跳过（SMOKE_SKIP_MUTATION=1）');
  } else {
    const mut = spawn(process.execPath, ['scripts/probe_b4397_endpoint_mutation_sweep.mjs', '--gate'], {
      env: { ...process.env, PROBE_BASE: BASE, MUTATION_EVIDENCE: path.join(EVID, '_tmp_b4397_mutation_sweep_smoke.json') },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let mutOut = '';
    mut.stdout.on('data', (d) => { mutOut += d; });
    mut.stderr.on('data', (d) => { mutOut += d; });
    const mutCode = await new Promise((resolve) => mut.on('close', resolve));
    const tailMut = mutOut.trim().split(String.fromCharCode(10)).filter(Boolean).slice(-1)[0] || '';
    if (mutCode === 0) {
      console.log(`✅ 入参变异扫描：${tailMut.slice(0, 200)}`);
    } else if (mutCode === 3) {
      console.log(`・ 入参变异扫描：不适用（${tailMut.slice(0, 160)}）`);
    } else {
      console.error(`❌ 入参变异扫描未通过（exit ${mutCode}）：${tailMut.slice(0, 400)}`);
      console.error(mutOut.slice(-1500));
      stop(1);
    }
  }
  /**
   * ③a2b **B5141：engine 缓存从"结构性 na"变成"真判据"**。
   *
   * B5140 实测：巡检永远报 `缓存 engine：hits/req 0/0（无法判定）`，因为我们的任何命令都造不出流量
   * （`/api/calculate` 未登录 401、探针账号登录后 403 无模块授权）。用既有的**自签令牌 + mingli 授权**
   * 打法连做两次相同计算：第 1 次写缓存、第 2 次应命中。
   * 退出码：0 = 命中（缓存真在工作）/**skip 也算 0**；1 = 有流量却 0 命中（键不稳定）；2 = 通道问题。
   */
  if (process.env.SMOKE_SKIP_WARM === '1') {
    console.log('・ engine 缓存实算：已跳过（SMOKE_SKIP_WARM=1）');
  } else {
    const warm = spawn(process.execPath, ['scripts/warm_engine_cache.mjs', '--base', BASE], {
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let wout = '';
    warm.stdout.on('data', (d) => { wout += d; });
    warm.stderr.on('data', (d) => { wout += d; });
    const wcode = await new Promise((resolve) => warm.on('close', resolve));
    const tailW = wout.trim().split(String.fromCharCode(10)).filter(Boolean).slice(-1)[0] || '';
    if (wcode === 0) {
      console.log(`✅ engine 缓存实算：${tailW.slice(0, 200)}`);
    } else {
      console.error(`❌ engine 缓存实算未通过（exit ${wcode}）：${tailW.slice(0, 400)}`);
      console.error(wout.slice(-1000));
      stop(1);
    }
  }

  /**
   * ③a2c **B5142：一次阴宅实算，点亮 3 条"永远 na"的观测项**。
   *
   * 实测（本机）：跑前巡检 `na 7`，其中 `cache_no_traffic fengshui` / `yin_worker_idle` /
   * `satellite_index_unreported` 三条都要求"有过一次阴宅任务"。跑一次后 `na 5`，
   * 并且**暴露出一个此前根本看不见的 warn**：`satellite_index_down`（卫星指数源连续失败 2 次）。
   * 退出码：0 = 已判（含上游跳过）；1 = 通道/授权真有问题。
   */
  if (process.env.SMOKE_SKIP_YIN_WARM === '1') {
    console.log('・ 阴宅实算（点亮观测）：已跳过（SMOKE_SKIP_YIN_WARM=1）');
  } else {
    const yw = spawn(process.execPath, ['scripts/warm_yin_cache.mjs', '--base', BASE], {
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let yout = '';
    yw.stdout.on('data', (d) => { yout += d; });
    yw.stderr.on('data', (d) => { yout += d; });
    const ycode = await new Promise((resolve) => yw.on('close', resolve));
    const tailY = yout.trim().split(String.fromCharCode(10)).filter(Boolean).slice(-1)[0] || '';
    if (ycode === 0) {
      console.log(`✅ 阴宅实算（点亮观测）：${tailY.slice(0, 220)}`);
    } else {
      console.error(`❌ 阴宅实算未通过（exit ${ycode}）：${tailY.slice(0, 400)}`);
      console.error(yout.slice(-1000));
      stop(1);
    }
  }

  /**
   * ③a3 B4496：**跨盘恒定审计**（`npm run audit:degenerate --gate`）接进冒烟。
   *
   * 由来：B4482/4483/4488/4489/4490/4491 **六批都是同一类**——字段存在、但值不随盘/评级变化
   * （恒 `C/60/可断`、恒 98 分、恒 0 分、`diagnosis.scores` 单位混用显示 9000%）。
   * 这类缺陷**单跑任何一条测试都不会红**（字段有值、页面也渲染得出来），只能跨盘比对。
   * 代价：3 个生辰 × `/api/calculate`（缓存命中时 ~1s/次，冷算 5–10s）⇒ 实测 5–30s；
   * `SMOKE_SKIP_DEGENERATE=1` 可跳过。
   */
  if (process.env.SMOKE_SKIP_DEGENERATE === '1') {
    console.log('・ 跨盘恒定审计：已跳过（SMOKE_SKIP_DEGENERATE=1）');
  } else {
    /**
     * B4872 —— `--births` 必须与本地基线一致（**4**）。
     *
     * 现场：冒烟用 **3** 个生辰，而 `audit:degenerate` 的手工复跑默认 **4** 个
     * ⇒ `flattenScalars` 改成"带索引"后，3 样本里多出 5 个"恒定项"
     * （`natalEvidence[0].confidence=80` / `conflictAuditLogs[0].newConfidence=1` /
     * `ziweiDayunReports[0].score=100` / `taiweiReadings[1].score=18`），
     * 而同样代码跑 4 样本是"未登记 0" —— **缩样会得到不同结论**（B4119 口径）。
     * 统一到 4（多约 5s），避免"冒烟红、手工绿"这种最费解的分歧。
     */
    const deg = spawn(process.execPath, ['scripts/audit_degenerate_fields.mjs', '--births', '4', '--gate'], {
      env: { ...process.env, PROBE_BASE: BASE },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let degOut = '';
    deg.stdout.on('data', (d) => { degOut += d; });
    deg.stderr.on('data', (d) => { degOut += d; });
    const degCode = await new Promise((resolve) => deg.on('close', resolve));
    const degLines = degOut.trim().split(String.fromCharCode(10)).filter(Boolean);
    const summary = degLines.find((l) => l.includes('未登记')) ?? degLines.slice(-1)[0] ?? '';
    if (degCode === 0) {
      console.log(`✅ 跨盘恒定审计：${summary.trim().slice(0, 160)}`);
    } else if (degCode === 3) {
      console.log(`・ 跨盘恒定审计：不适用（${summary.trim().slice(0, 120)}）`);
    } else {
      console.error(`❌ 跨盘恒定审计未通过（exit ${degCode}）：${summary.trim().slice(0, 300)}`);
      console.error(degOut.slice(-1500));
      stop(1);
    }
  }
  /**
   * ③b B3939：**把巡检接进发布门禁**（服务就在本进程手上，端口 3100 活着）。
   *
   * 由来：`patrol:health` 一直是"想起来才跑"的手动命令，而它检查的正是冒烟看不见的东西 ——
   * worker 池是否崩过、缓存是否真的命中、瓦片上游归因、自证面新鲜度、内存水位。
   * 这里在收工前对**同一个实例**跑一次：
   *   · exit 1（FAIL，如 worker 池崩过 / 被禁用）⇒ 冒烟失败；
   *   · exit 3（建议性/不适用）与 0（含 WARN）⇒ 放过（WARN 说明"现在不通"这类属性，不是故障）。
   */
  {
    const patrol = spawnSync(process.execPath, ['scripts/health_patrol.mjs', '--url', `${BASE}/api/health`], {
      env: {
        ...process.env,
        PATROL_EVIDENCE_NAME: '_tmp_health_patrol_smoke.json',
        // B3940：用户侧已知阻塞项（open-meteo 额度 / 高德 key 缺失）记为"已接受"，不占 warn；
        // 其余告警（如瓦片上游未命中）仍照常 WARN —— 已接受≠忽略，证据里仍逐条在案。
        PATROL_ACCEPTED_CODES: 'elevation_degraded,config_warning',
        /**
         * B4429 —— **冒烟是压测形态，内存阈值要按压测标定**（B3825「上限 ≈ 实测峰值 ×1.3–1.5」）。
         *
         * 现场（2026-11-14）：冒烟在这一步 FAIL —— `rss 1646MB > 1600MB`。
         * 同一时刻**生产实例只有 468MB**（uptime 数十分钟、GC 跑过）；差额来自冒烟在 4 分钟内
         * 连做 20+ 次分析（14 面板 + `/api/analyze` + `/api/fengshui/yin` + 变异扫描 46 请求 + 3D 自证）
         * —— **堆里全是还没被 GC 收走的临时对象**，而 `PATROL_RSS_MB`(1600) 是**稳态**水位。
         *
         * 标定：实测压测瞬时 **1,646MB** × 1.3 ≈ 2,140 ⇒ 取 **2,400MB**（仍显著低于 `maxHeapMb 4,288`）。
         * **生产巡检的 1,600MB 不改**（稳态口径不变）—— 真实泄漏仍会在 `patrol:health` 里被抓到；
         * 这里只是不让"压测的瞬时高水位"冒充"稳态泄漏"。
         */
        PATROL_RSS_MB: process.env.PATROL_RSS_MB || '2400',
      },
      encoding: 'utf8',
      timeout: 120_000,
    });
    const tailP = String(patrol.stdout || '').trim().split(String.fromCharCode(10)).filter(Boolean).slice(-1)[0] || '';
    if (patrol.status === 1) {
      console.error('❌ 巡检 FAIL（worker 池/关键健康项）');
      console.error(String(patrol.stdout || '').slice(-1500));
      stop(1);
    }
    if (patrol.status === 3) console.log(`・ 巡检：建议性退出（exit 3）${tailP ? '｜' + tailP.slice(0, 160) : ''}`);
    else console.log(`✅ 巡检通过${tailP ? '：' + tailP.slice(0, 200) : ''}`);
  }

  stop(0);
}
