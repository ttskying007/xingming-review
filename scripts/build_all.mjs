/**
 * B3608 — **构建不再直接写线上目录**：先建到临时目录，产物齐全才换上去。
 *
 * 由来（2026-10-24 生产日志，真实可查）：
 *   · `server_errors-2026-10-24` 里有一条 `Error: ENOENT: no such file or directory, stat '...\dist\index.html'`
 *     —— 这是**构建期间**真实请求进来时 SPA 找不到首页（`vite build` 会先清空 `dist/`，再花约 2 分钟重新产出）。
 *   · 同一批日志里 `[engine_pool] worker 异常…worker exit 1` ×6，时间点与我的每次构建/重启吻合：
 *     worker 正在从被清空/半写的 `dist/engine_worker.cjs` 加载 → 退出码 1 → 退回主线程（功能不受影响，但日志噪声 + 丢掉非阻塞收益）。
 *
 * 所以：构建过程**一个字节都不写 `dist/`**，只在最后做一次目录切换（毫秒级）。
 * 换上去之前必须确认 `index.html` / `server.cjs` / `engine_worker.cjs` 都在——**坏的构建不许发布**。
 *
 * 用法：
 *   node scripts/build_all.mjs            # 正常构建（暂存目录 dist_next，最后切换）
 *   DIST_DIR=xxx node scripts/build_all.mjs
 *   SKIP_PUBLISH=1 node scripts/build_all.mjs   # 只构建不切换（排查用）
 * 回退：`npm run build:inplace`（旧的内联构建链，直接写 dist/）
 */
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs';
import path from 'node:path';
import { codeDirtyLines } from './lib/build_inputs.mjs';

const root = process.cwd();
const LIVE = 'dist';
const STAGE = process.env.DIST_DIR || 'dist_next';
const stageAbs = path.join(root, STAGE);
const liveAbs = path.join(root, LIVE);
const env = { ...process.env, DIST_DIR: STAGE };

function sh(cmd, envOverride) {
  const r = spawnSync(cmd, { shell: true, stdio: 'inherit', env: envOverride ? { ...env, ...envOverride } : env });
  if ((r.status ?? 1) !== 0) {
    console.error(`\n[build] ✗ 失败：${cmd}（退出码 ${r.status}）——**线上 dist/ 未被动过**`);
    process.exit(r.status ?? 1);
  }
}

function step(name) { console.log(`\n[build] === ${name}`); }

const t0 = Date.now();

// B3628：构建前提醒"顺序"——构建指纹取的是**构建那一刻的源码提交**。
// 若代码还没提交就 build，产物会落在旧提交上：`restart:prod` 之后自证会判"跑的不是当前代码"，
// 而内容其实是对的（B3598/B3622 就是这个坑）。正确顺序：**提交代码 → build → restart → 提交产物**。
try {
  const { execFileSync } = await import('node:child_process');
  const dirty = execFileSync('git', ['status', '--porcelain', '--untracked-files=no'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
    .trim().split(String.fromCharCode(10)).filter(Boolean);
  // B5138：「构建输入」的定义抽到 lib/build_inputs.mjs（与 inject_sw_version 共用，避免两套"脏"口径）
  const codeDirty = codeDirtyLines(dirty.join(String.fromCharCode(10)));
  if (codeDirty.length > 0) {
    console.warn(`[build] ⚠ 有 ${codeDirty.length} 处**构建输入**尚未提交（例如 ${codeDirty[0].trim()}）`);
    console.warn('[build]   产物指纹会落在旧提交上 → restart 后自证可能判“跑的不是当前代码”（内容其实没问题）。');
    console.warn('[build]   建议顺序：先提交代码 → npm run build → npm run restart:prod → 再提交产物。');
    // B3710：**光提醒没用**——这一晚又踩了三次（B3698b / B3708 / B3709）。
    // 提醒是"给人看的"，而人是会连续忽略同一行警告的；改成默认阻断，需要脏构建时显式放行。
    if (process.env.ALLOW_DIRTY_BUILD !== '1') {
      console.error('[build] ❌ 已阻断：先提交构建输入，或显式 `ALLOW_DIRTY_BUILD=1 npm run build`（会标记 -dirty，自证会判非当前代码）。');
      process.exit(1);
    }
    console.warn('[build] ⚠ ALLOW_DIRTY_BUILD=1 → 继续构建，产物指纹将带 -dirty 后缀（自证不会认它是当前代码）。');
    process.env.XMSY_BUILD_DIRTY = '1';
  }
} catch { /* git 不可用就不提醒 */ }

/**
 * B5113 —— **红线 6 的机器判据：默认构建不得让浏览器直连地理上游**。
 *
 * AGENTS §十一 第 6 条写的是「服务端为地理出站唯一通道：客户端零直连地图瓦片/DEM/POI
 * （高德 key 不出现在浏览器网络栈）」。而源码里有两个**构建期逃生门**：
 *   - `VITE_GEO_DIRECT_FALLBACK=true` ⇒ 浏览器直连 `restapi.amap.com`（并去读 `/geo_keys.json` 拿 key）
 *   - `VITE_TILE_PROXY_ENABLED=false`  ⇒ 浏览器直连 `overpass-api.de`
 * 它们本是为「代理坏了就地降级」准备的，但只要 `.env` 里手滑一下，**发出去的构建就是违规的**，
 * 而现有锁只验证「未设该变量时运行期零请求」——**没人管“构建时变量是不是被设了”**。
 *
 * 口径：默认**阻断**；确实要出直连版（仅限本地排查/专项降级）时显式
 * `ALLOW_CLIENT_DIRECT_GEO=1 npm run build`，并会在日志里打出告警。
 */
{
  const { clientDirectGeoViolations, clientDirectGeoAllowed } = await import('./lib/client_direct_geo.mjs');
  const violations = clientDirectGeoViolations(process.env);
  if (violations.length > 0) {
    if (clientDirectGeoAllowed(process.env)) {
      console.warn('[build] ⚠ 客户端直连地理上游已开启（ALLOW_CLIENT_DIRECT_GEO=1）——违反 AGENTS §十一 红线 6，仅限本地排查：');
      for (const v of violations) console.warn(`[build]      · ${v}`);
    } else {
      console.error('[build] ❌ 已阻断：违反 AGENTS §十一 红线 6（服务端为地理出站唯一通道）：');
      for (const v of violations) console.error(`[build]      · ${v}`);
      console.error('[build]    确实要直连版请显式 `ALLOW_CLIENT_DIRECT_GEO=1 npm run build`（不建议发布）。');
      process.exit(1);
    }
  } else {
    console.log('[build] 地理出站模式：服务端唯一通道（红线 6 ✓：客户端不直连高德/Overpass）');
  }
}

step('⓪ 磁盘余量闸（B5064）');
/**
 * B5064 —— 构建前先看余量。
 *
 * 现场：2026-11-24 夜卷用到 99.8%（剩 449MB），`git gc` 在同样余量下 ENOSPC 并残留 471MB 临时包；
 * 而构建要往 `dist_next/` 写 ≈190MB（vite）+ sourcemap，线上 `dist/` 同时存在 ⇒ 余量不足时
 * ENOSPC 会报在 vite/esbuild 深处，看起来像"代码坏了"。
 * 口径：< minMb 阻断（可 `ALLOW_LOW_DISK_BUILD=1` 显式放行）、< warnMb 只警告、取不到不阻断。
 */
{
  const { statfsSync } = await import('node:fs');
  const { classifyDiskHeadroom } = await import('./lib/disk_headroom.mjs');
  let freeMb = null;
  try {
    const st = statfsSync(root);
    freeMb = Math.round((st.bavail * st.bsize) / (1024 * 1024));
  } catch { freeMb = null; }
  const verdict = classifyDiskHeadroom({
    freeMb,
    minMb: Number(process.env.BUILD_MIN_FREE_MB),
    warnMb: Number(process.env.BUILD_WARN_FREE_MB),
  });
  if (verdict.level === 'block') {
    console.error(`[build] ❌ ${verdict.message}`);
    if (process.env.ALLOW_LOW_DISK_BUILD !== '1') {
      console.error('[build] 已阻断（线上 dist/ 未被改动）；确认知情可用 `ALLOW_LOW_DISK_BUILD=1 npm run build`。');
      process.exit(1);
    }
    console.warn('[build] ⚠ ALLOW_LOW_DISK_BUILD=1 → 继续（ENOSPC 风险自担）');
  } else if (verdict.level === 'warn') {
    console.warn(`[build] ⚠ ${verdict.message}`);
  } else {
    console.log(`[build] ${verdict.message}`);
  }
}

step('① 版本注入（public/sw.js）');
sh('npx tsx scripts/inject_sw_version.ts');

step('② 快照线上 assets（保留旧 hash 供已打开页面用）');
/**
 * B4334 —— **快照必须读线上 `dist`，不能继承 `DIST_DIR=dist_next`**。
 *
 * 现场（2026-11-11）：连续三次 `npm run build` 都打印
 * `[assets-retain] 无上一版 assets（首次构建）`、`合并上一版资源 0 个` ——
 * 因为 step ② 的 `sh()` 会带上共享 `env`（`DIST_DIR=dist_next`），而成功切换后 `dist_next` 已被改名，
 * 于是**每次都当作首次构建** ⇒ 保留机制（B3508：给已打开页面保留旧 hash）自 B3608「暂存构建」起**一直是空转**。
 * 修：显式用线上目录（`LIVE_DIST` 可覆盖，:仅测试用）。
 */
sh('node scripts/snapshot_dist_assets.mjs', { DIST_DIR: process.env.LIVE_DIST || 'dist' });

step(`③ vite build → ${STAGE}/`);
rmSync(stageAbs, { recursive: true, force: true });
sh(`npx vite build --outDir ${STAGE} --emptyOutDir`);

step('④ 合并上一版资源（7 天内）');
sh('node scripts/merge_retained_assets.mjs');

step('⑤ Cesium 静态资源');
sh('node scripts/copy_cesium_static.mjs');

step('⑥ 服务端与 worker 打包');
/**
 * B5068 —— **服务端 sourcemap 是 75MB 死重（= 40% 的 dist），全仓无人读**。
 *
 * 现场（2026-11-25）：`dist/server.cjs.map 39MB + dist/engine_worker.cjs.map 36MB = 75MB`，
 * 而 `dist` 总共 188MB。全仓 grep：`--enable-source-maps` / `source-map-support` / `.cjs.map` **0 命中**
 * ⇒ 运行时**从不加载它们**（`start_prod` 就是 `node dist/server.cjs`），栈踪依旧是打包行号。
 * 而本机 D: 已用 **99.9%**：构建峰值 ≈378MB（dist_next + dist）+ `verify:prod` 要求 ≥500MB
 * ⇒ **这 75MB 直接决定了发布能不能做**（B5064 的口径：先量余量）。
 *
 * 取舍：默认**不产** sourcemap（可省 75MB / 40%）；真需要符号化 `server_errors` 的栈踪时
 * `BUILD_SERVER_SOURCEMAP=1 npm run build`（或手工 `node --enable-source-maps dist/server.cjs`）。
 *
 * 注：`package.json` 的 `build:inplace`（旧的内联构建链，本就会 500）**仍带 `--sourcemap`** ——
 * 它是回退通道，且 `package.json` 是构建输入（改了会让新鲜度闸门红，B3421）；要一致就整条链一起改。
 */
const SERVER_SOURCEMAP = process.env.BUILD_SERVER_SOURCEMAP === '1' ? ' --sourcemap' : '';
console.log(`[build] 服务端 sourcemap：${SERVER_SOURCEMAP ? '产（BUILD_SERVER_SOURCEMAP=1，+75MB）' : '不产（默认；需要时设 BUILD_SERVER_SOURCEMAP=1）'}`);
sh(`npx esbuild server.ts --bundle --platform=node --format=cjs --packages=external${SERVER_SOURCEMAP} --outfile=${STAGE}/server.cjs`);
sh(`npx esbuild server/engine_worker.ts --bundle --platform=node --format=cjs --packages=external${SERVER_SOURCEMAP} --outfile=${STAGE}/engine_worker.cjs`);

step('⑦ CSS 颜色兜底');
sh('node scripts/css_color_mix_fix.mjs');

/**
 * B4335 —— **写构建输入指纹清单**（`dist/build-inputs.json`）。
 *
 * 新鲜度检查以后优先按**内容**判，彻底摆脱 `git checkout` / 提交 / CRLF 刷新 mtime 造成的假红
 * （现场：`dist 早于构建输入：server/health_extra.ts（较新 1216s）`，而那一行代码一字未改）。
 */
{
  const { computeInputHashes, writeBuildManifest } = await import('./lib/build_manifest.mjs');
  // B4335b：两侧必须用**同一套输入清单**（首版这里用 CODE_COMMIT_PATHS、检查侧用 INPUT_ROOTS ⇒ 永远差一个 index.html）
  const { INPUT_ROOTS, INPUT_EXCLUDE_PREFIXES } = await import('./check_build_freshness.mjs');
  const hashes = computeInputHashes(process.cwd(), INPUT_ROOTS, INPUT_EXCLUDE_PREFIXES);
  let gitHead = null;
  try {
    gitHead = spawnSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).stdout?.trim() || null;
  } catch { /* git 不可用则不记 */ }
  const m = writeBuildManifest(stageAbs, { gitHead, hashes });
  console.log(`[build] 已写输入指纹清单：${m.count} 个文件 → ${STAGE}/build-inputs.json（gitHead=${gitHead ?? 'n/a'}）`);
}

step('⑧ 产物完整性闸门');
const need = ['index.html', 'server.cjs', 'engine_worker.cjs', 'sw.js'];
const missing = need.filter((f) => !existsSync(path.join(stageAbs, f)));
if (missing.length > 0) {
  console.error(`[build] ✗ 暂存目录缺少 ${missing.join(', ')} —— 拒绝发布，线上 dist/ 未被动过`);
  process.exit(1);
}
const size = statSync(path.join(stageAbs, 'index.html')).size;
if (size < 200) {
  console.error(`[build] ✗ index.html 仅 ${size}B（疑似空壳）—— 拒绝发布，线上 dist/ 未被动过`);
  process.exit(1);
}
if (process.env.SKIP_PUBLISH === '1') {
  console.log(`[build] 已按 SKIP_PUBLISH=1 停在暂存阶段：${STAGE}/（线上未变）`);
  process.exit(0);
}

step('⑨ 切换到线上（B3634：先拷文件、最后换指针——线上任何时刻都有完整的 dist）');
/**
 * 为什么不再用"rename(dist → dist_prev) → rename(dist_next → dist)"：
 * 两条 rename 之间有**亚毫秒级**的"dist 不存在"窗口。真实用户请求撞进去就 500：
 *   `Error: ENOENT: ... stat '...\dist\index.html'`（2026-10-24 prod.log 第 499 行，就发生在 B3631 那次构建）。
 * 现在的顺序：
 *   ① 拷**非指针**文件（assets/* 都是内容哈希新名，写入不影响在用页面；cesium 等静态目录同样只增不改语义）；
 *   ② 再原子替换**指针**（index.html / sw.js / manifest）—— 用临时文件 + rename，读到的永远是完整文件；
 *   ③ 最后清理 dist 里 stage 没有的旧文件（老 index.html 已换掉，旧 chunk 才有资格删）。
 * 失败语义：①失败 → 指针仍是旧的，线上照旧；②失败 → 同上（最多多几个新文件，无用但无害）。
 */
const POINTERS = ['index.html', 'sw.js', 'manifest.webmanifest', 'manifest.json'];
const POINTER_SET = new Set(POINTERS);

/** 原子替换单文件：同目录临时文件 + rename（Windows 上 rename 覆盖已存在文件是原子的） */
function atomicReplaceFile(src, dst) {
  const tmp = `${dst}.swap-${process.pid}`;
  cpSync(src, tmp);
  try {
    renameSync(tmp, dst);
  } catch (e) {
    rmSync(tmp, { force: true });
    // 退化：直接覆盖（窗口更小但非原子，即便如此也比"目录整个消失"好）
    cpSync(src, dst);
    console.warn(`[build] ⚠ 原子替换失败（${e instanceof Error ? e.message : e}），已退化为直接覆盖：${path.basename(dst)}`);
  }
}

/** 递归列出目录下所有相对文件路径 */
function listFiles(dir, prefix = '') {
  const out = [];
  if (!existsSync(dir)) return out;
  for (const ent of readdirSync(dir, { withFileTypes: true })) {
    const rel = prefix ? `${prefix}/${ent.name}` : ent.name;
    const abs = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...listFiles(abs, rel));
    else out.push(rel);
  }
  return out;
}

let published = false;
try {
  const stageFiles = listFiles(stageAbs);
  const nonPointer = stageFiles.filter((f) => !POINTER_SET.has(f));
  // ① 非指针文件：逐文件原子替换（父目录先建好）
  let copied = 0;
  for (const rel of nonPointer) {
    const src = path.join(stageAbs, rel);
    const dst = path.join(liveAbs, rel);
    const dstDir = path.dirname(dst);
    if (!existsSync(dstDir)) cpSync(path.dirname(src), dstDir, { recursive: true }); // 建目录（空目录也带上）
    // 一律复制（**不做"同尺寸就跳过"的优化**：server.cjs 这类非哈希文件名，内容变了尺寸也可能不变，
    // 跳过就会把旧文件留在线上——这种"省几秒 IO"换来的是静默发布错误，不划算）。
    atomicReplaceFile(src, dst);
    copied += 1;
  }
  // ② 指针最后换（这一步才是"上线时刻"）
  for (const name of POINTERS) {
    const src = path.join(stageAbs, name);
    if (!existsSync(src)) continue;
    if (!existsSync(liveAbs)) cpSync(path.dirname(src), liveAbs, { recursive: true });
    atomicReplaceFile(src, path.join(liveAbs, name));
  }
  // ③ 清理旧文件（stage 已没有的）
  const liveSet = new Set(stageFiles);
  let pruned = 0;
  for (const rel of listFiles(liveAbs)) {
    if (liveSet.has(rel)) continue;
    try { rmSync(path.join(liveAbs, rel), { force: true }); pruned += 1; } catch { /* 占用则留到下次 */ }
  }
  published = true;
  console.log(`[build] ✓ 已切换（${STAGE}/ → ${LIVE}/：新增/更新 ${copied} 个，清理 ${pruned} 个，耗时 ${Date.now() - t0}ms）`);
  console.log('[build]   全程 dist/ 始终存在（指针文件原子替换）——切换窗口不再产生 500/404');
} catch (e) {
  console.error(`[build] ✗ 发布失败：${e instanceof Error ? e.message : e}`);
  console.error('[build]   指针文件（index.html/sw.js）未被替换 → 线上仍是上一版，可安全重试 npm run build');
  process.exit(1);
}
if (published) {
  rmSync(stageAbs, { recursive: true, force: true });
  // 清理历史遗留的 dist_prev_* 备份目录
  for (const f of readdirSync(root)) {
    if (/^dist_prev_\d+$/.test(f)) { try { rmSync(path.join(root, f), { recursive: true, force: true }); } catch {} }
  }
  console.log('[build] 提示：产物已更新，但**线上进程仍在跑旧代码** —— 需要 `npm run restart:prod`（或先 `npm run preflight`）');
console.log(`[build] 总耗时 ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}
