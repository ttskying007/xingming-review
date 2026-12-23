/**
 * B3578 — 发布前门禁**一键跑**（把散落在文档里的步骤固化成命令）
 *
 * 为什么：发布门禁一直是"几段命令 + 几条经验"（四片必须串行、build 后必须重启、冒烟含新鲜度闸门…），
 * 靠人记住就会漏（B3575 就是"改完没重启"的变体事故）。这里把顺序与判定写成脚本：
 *
 *   node scripts/preflight.mjs                 # 默认：测试语法 → tsc → build → 新鲜度 → 发布物自洽 → 生产冒烟 → 历史库 → 依赖
 *   node scripts/preflight.mjs --with-tests    # 额外先跑四片**串行**回归（约 40–60 分钟）
 *   node scripts/preflight.mjs --skip-build    # 只验（不重建，产物已是最新时用）
 *
 * 设计取舍：
 *  - 四片**串行**（并行会让每片线程数相乘、CPU 超卖 → 成片 300s 超时假红，B3559 踩过）；
 *  - 任一步失败**立即停**并打印该步最后 40 行输出（不把失败埋在长日志里）；
 *  - 不做任何"自动修复"：失败就退出非 0，交给人和台账。
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawnOptionsFor, describeSpawnFailure } from './lib/spawn_rules.mjs';
import { assertKnownFlags } from './lib/cli_flags.mjs';
import { writeFailureLog, pruneFailureLogs } from './lib/preflight_log.mjs';

/**
 * B4426 —— **未知参数必须报错**（B3948 同族）：
 * 实测 `node scripts/preflight.mjs --skip-build --bogus-step` 会**静默忽略** `--bogus-step` 并全绿，
 * 于是"我传了参数但没生效"和"参数不适用"看起来完全一样。
 */
assertKnownFlags(process.argv, ['--with-tests', '--skip-build'], 'npm run preflight -- [--with-tests] [--skip-build]');
const argv = process.argv.slice(2);
const withTests = argv.includes('--with-tests');
const skipBuild = argv.includes('--skip-build');
const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
// 直接调本地 bin：`npm exec -- tsc` 在 Windows 上会瞬间失败且没有输出（首版就踩了）
const TSC_BIN = resolve('node_modules', 'typescript', 'bin', 'tsc');
const VITEST_BIN = resolve('node_modules', 'vitest', 'vitest.mjs');

/**
 * B5576 —— **预检是"跑闸门"，不是"更新证据"**。
 *
 * 此前每跑一次 `preflight` 都会把 `docs/evidence/` 下十几个**已跟踪**的 `_tmp_b*.json`
 * 改写（内容仅 `at` 变）⇒ `git status` 必脏，"工作区保持干净"的验收被静默破坏。
 * 这里给**整棵子进程树**注入 `XMSY_EVIDENCE_DIR`（gitignored 的 fixtures 目录），
 * 闸门脚本只要支持 `evidenceDir()/evidencePath()` 就不会再碰仓库证据。
 * （人工更新仓库证据时去掉这个变量单跑对应脚本。）
 */
if (!process.env.XMSY_EVIDENCE_DIR) {
  const evid = resolve('tests', 'fixtures', '_audit_preflight');
  mkdirSync(evid, { recursive: true });
  process.env.XMSY_EVIDENCE_DIR = evid;
}

const steps = [];
function run(label, cmd, args, opts = {}) {
  const t0 = Date.now();
  process.stdout.write(`\n▶ ${label}\n`);
  try {
    const out = execFileSync(cmd, args, spawnOptionsFor(cmd, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: opts.timeout ?? 3_600_000 }));
    const ms = Date.now() - t0;
    steps.push({ label, ok: true, ms });
    if (opts.showTail) {
      const tail = String(out).trim().split('\n').slice(-(opts.tailLines ?? 6)).join('\n');
      if (tail) process.stdout.write(tail + '\n');
    }
    return String(out);
  } catch (e) {
    const ms = Date.now() - t0;
    steps.push({ label, ok: false, ms });
    const out = `${e?.stdout ?? ''}\n${e?.stderr ?? ''}`.trim();
    // B3618：spawn 层失败时 stdout/stderr 可能是空的 —— 必须换成可读原因，否则“失败但没有原因”
    const tail = (out || describeSpawnFailure(e, cmd)).split('\n').slice(-40).join('\n');
    process.stdout.write(`✗ ${label} 失败（${Math.round(ms / 1000)}s）\n${tail}\n`);
    /**
     * B4426 —— 失败证据**落盘**（此前只打到 stdout；重定向到临时文件一 rm 就没了，
     * B4425 那次就是这样"返回 1 却再也说不出为什么"）。
     */
    try {
      const file = writeFailureLog({ label, output: out || describeSpawnFailure(e, cmd), steps: [...steps], argv: process.argv.slice(2) });
      pruneFailureLogs(process.env.PREFLIGHT_LOG_DIR ?? 'server/data');
      process.stdout.write(`（失败日志已保存：${file}）
`);
    } catch { /* 留档失败不许掩盖真正的门禁失败 */ }
    summarize(false);
    process.exit(1);
  }
}

function summarize(ok) {
  /**
   * B4981 —— **步数必须自报**（不再靠"数源码里 `run(` 的行数"）。
   *
   * 现场：`scripts/preflight.mjs` 里 `run(` **17 个调用点**，但**运行时 20 步**
   * （有循环把 `run(` 展开成多步）⇒ AGENTS 里 26 处写"17 步"**全是错的**，
   * 而 `b3653` 锁8 锁的正是"`run(` 行数 == 17" ⇒ **锁住的是源码形状，不是用户看到的步数**（B4978 同族）。
   *
   * 正解：汇总行**自己报步数**（`共 N 步`），锁与文档都引用这个自报值。
   */
  const pass = steps.filter((s) => s.ok).length;
  process.stdout.write(`\n──────── 门禁汇总（共 ${steps.length} 步：✓ ${pass} / ✗ ${steps.length - pass}） ────────\n`);
  for (const s of steps) {
    process.stdout.write(`${s.ok ? '✓' : '✗'} ${s.label}  ${(s.ms / 1000).toFixed(1)}s\n`);
  }
  process.stdout.write(ok
    ? '\n全部门禁通过 ✅（记得：build 之后必须重启生产进程，否则线上仍跑旧代码 → 用 `npm run restart:prod`）\n'
    : '\n门禁未通过 ❌\n');
}

// ① 四片串行回归（可选，最耗时）
if (withTests) {
  for (const n of [1, 2, 3, 4]) {
    const out = run(`vitest --shard=${n}/4（串行）`, process.execPath, [VITEST_BIN, 'run', `--shard=${n}/4`], { showTail: true, tailLines: 3 });
    // 额外硬校验：失败文件数必须为 0（防止只看 "Tests passed" 漏掉整文件加载失败）
    const failedFiles = /Test Files\s+(\d+) failed/.exec(out);
    if (failedFiles && Number(failedFiles[1]) > 0) {
      process.stdout.write(`✗ shard${n}/4 有 ${failedFiles[1]} 个测试文件失败\n`);
      summarize(false);
      process.exit(1);
    }
  }
}

// ② B3786：**测试文件语法**（几秒；tsc 不管 tests 目录，vitest 只在 "Test Files N failed" 里说真话）
run('测试文件语法（tests/**/*.test.ts）', process.execPath, ['scripts/check_test_syntax.mjs', '--quiet'], { showTail: true, tailLines: 2 });

/**
 * ②-b B3899：**测试不许改写 tracking 证据**（0.3s 静态扫描）
 * 由来：B3894/B3896 两次实测 —— 测试把脚本输出写回 `docs/evidence/_tmp_*.json`，会
 * ①让工作区永远脏（真改动被淹没）②并行测试互相覆盖同一份文件 ⇒ 假红与假绿同时发生。
 * 这类问题单测看不出来（单跑都绿），只有"整片跑完看 `git status`"才看得见，因此放进发布门禁。
 */
run('证据隔离（测试不许改写 docs/evidence）', process.execPath, ['scripts/check_evidence_isolation.mjs', '--gate'], {
  showTail: true,
  tailLines: 3,
});

// ③ 类型检查
if (!existsSync(TSC_BIN)) {
  process.stdout.write(`✗ 找不到 ${TSC_BIN}（依赖未安装？）
`);
  summarize(false);
  process.exit(1);
}
run('tsc --noEmit', process.execPath, [TSC_BIN, '--noEmit']);

/**
 * ③-b B3942：**重复导出函数棘轮**（纯静态 ~0.4s）。
 * 由来：皇极曾有两份 `calcSeasonalModifier`，B3865 只修一份、另一份带旧 bug 活了三批（B3922）。
 * 基线取当日实测（当前 8），每完成一次收敛同步下调 —— 新增重复名会立刻红，而不是"还在旧上限内"。
 */
run('重复导出函数（棘轮）', process.execPath, ['scripts/audit_duplicate_engine_functions.mjs', '--gate-dup'], {
  showTail: true,
  tailLines: 3,
});

/**
 * ③-b1 B4030：**代码卫生**（require 使用 + 零引用导出棘轮，纯静态 ~10s）。
 * 由来：这两个闸门此前只在会话里手动跑（B4025 建 require 闸门、B4016 建导出棘轮），
 * 也就是**发布路径上没有任何强制** —— 而「有闸门但从不执行」和「没有闸门」等价（B3791 同族）。
 * 用 `audit:gate-coverage --gate` 一次普查就全暴露出来了（26 个入口里 4 个未覆盖）。
 */
run('代码卫生（require 使用 + 零引用导出棘轮）', process.execPath, ['scripts/preflight_code_hygiene.mjs'], {
  showTail: true,
  tailLines: 4,
});

/**
 * ③-b2 B4024：**路由重复闸门**（纯静态 ~0.2s）。
 * 由来：`/api/content/:key` 与 `/api/geo/reverse`+`/api/geo/geocode` 各有两个处理者，
 * 后者**永不命中**（Express 先到先得）；B3637/B3704/B2528 三批修复都写在了死代码里，
 * 线上从未生效，而锁照着死代码写还全绿。
 * 判据：跨文件同 (method, path) = 0；`app.use` 与限流中间件不计；白名单需写具体理由。
 */
run('路由重复（跨文件同 method+path）', process.execPath, ['scripts/audit_route_duplicates.mjs', '--gate'], {
  showTail: true,
  tailLines: 3,
  // B5576：落点交给 `XMSY_EVIDENCE_DIR`（写仓库证据曾让每次 preflight 都脏）
});

/**
 * ③-c B3943：**兜底闸门族**（B3862/B3868/B3876/B3909 四道闸门，纯静态合计 ~5.5s）。
 * 这四道闸门此前只在会话里手动跑（`npm run audit:*`），也就是说：
 * 「缺数据落成具体结论」这条不变量，在发布路径上**没有任何强制**。
 * 现状（本批实测）：族内兜底 exit 0（other 20）｜互比棘轮 0 处｜域型白名单 semantic 0｜域外 verdict 0。
 */
run('兜底闸门·族内（未留痕）', process.execPath, ['scripts/audit_fengshui_silent_fallbacks.mjs', '--gate'], {
  showTail: true,
  tailLines: 3,
});
run('兜底闸门·互比棘轮（0 处）', process.execPath, ['scripts/audit_fallback_comparisons.mjs', '--gate'], {
  showTail: true,
  tailLines: 3,
});
run('兜底闸门·域型白名单（semantic 0）', process.execPath, ['scripts/check_fallback_whitelist_domains.mjs', '--classify', '--gate'], {
  showTail: true,
  tailLines: 3,
});
// B3953：同一次运行里再棘轮 proper（专有名词兜底 ≤70）—— 不新增步骤，只多一个参数
run('兜底闸门·域外 verdict（0）+ proper（0）+ numeric（≤3）', process.execPath, ['scripts/audit_domain_fallbacks.mjs', '--gate-verdict', '--gate-proper', '--gate-numeric'], {
  showTail: true,
  tailLines: 3,
});

// B4010：把两条**基线 0** 的闸门也接进门禁（此前只能手动跑 ⇒ 「有闸门」但没人跑）。
// 两者都很快（<3s），合并成**一步**，只让步骤数 +1：
//   ① `audit_zeroish_fallbacks --gate`：`?? 0` 落在**索引/落宫**位置（0 = 第一宫/子位）
//   ② `audit_ternary_else_fallbacks --gate`：判断链 else 分支兜具体值（`? … : '土'`，grep 抓不到）
run('兜底闸门·zeroish 索引类（0）+ 三元链 else（0）', process.execPath, ['scripts/preflight_fallback_extras.mjs'], {
  showTail: true,
  tailLines: 4,
});

// ④ 构建（改过 src/ 必须重建；产物陈旧会被下一步的新鲜度闸门拒绝）
if (!skipBuild) run('vite build + server bundle', npmCmd, ['run', 'build'], { showTail: true, tailLines: 3 });

  /**
   * **B5181 —— 重建 dist 之后必须提醒"进程还在跑旧代码"。**
   *
   * 现场（B5180）：跑完整 `preflight`（含 build）后立刻 `patrol:health`，报
   * `✗ [stale_build] buildId=69c44d95c 与 boot=b0e4b32e6 不一致（进程跑旧代码）`。
   * 这不是缺陷，是**工作流的必然结果**：preflight 只建不重启。把它们连起来说清楚，
   * 下一个人就不会去查"为什么构建完还红"。
   */
  console.log('\n  ⚠ dist 已重建，但**进程仍跑旧代码** —— 上线请接着跑 `npm run restart:prod`'
    + '（`restart:prod` 内会自动跑 `verify:prod`；不重启的话 `patrol:health` 会报 stale_build）');

// ⑤ 新鲜度闸门
run('构建新鲜度闸门', process.execPath, ['scripts/check_build_freshness.mjs'], { showTail: true, tailLines: 4 });

// ⑤-b B3676：**发布物自洽**——index.html 引用的每个本地资源都必须存在（否则浏览器白屏）
run('发布物自洽（dist 资源引用）', process.execPath, ['scripts/check_dist_assets.mjs'], { showTail: true, tailLines: 3 });
/**
 * B3841：`dist/assets` 体积不设闸门就会无限涨（实测一次 815MB / 8,677 文件，磁盘余量仅 90%）。
 * 归零策略在构建期跑过，这里只做**检查**。
 * B5065：**判据只认"策略被违反"**（同名份数超限 / 超字节上限 / 级联淘汰）；
 * 只有年龄原因的过期残留只算警告（构建期会自动清）—— 否则**7 天不构建 preflight 必红**，
 * 而旧注释「有可淘汰项说明有人在 build_all 之外重建过」是错的（实测那 8 个文件来自正常构建）。
 */
run('发布物体积（保留策略 --check）', process.execPath, ['scripts/prune_retained_assets.mjs', '--check'], {
  showTail: true,
  tailLines: 4,
});

// ⑥ 生产冒烟（起 dist :3100，API 7 板块 + 14 面板）
run('生产冒烟（API + 面板）', process.execPath, ['scripts/smoke_prod.mjs'], { showTail: true, tailLines: 5 });

// ⑦ B3646：历史库自洽（只读）——verify:prod 里有这条，但门禁也应该有：
//    索引与 history_full/ 的 blob 对不上（丢文件/多孤儿/字节不符）时，保存与找回都会"看起来成功"。
run('历史库自洽（只读 audit:history）', process.execPath, ['scripts/audit_history_store.mjs', '--json'],
  { showTail: true, tailLines: 3 });

// ⑧ B3687：依赖安全（critical/high 即失败；moderate 仅提示；离线不阻断）
//    由来：2026-10-25 一天内把 audit 从 8 项（high 4）压到 0，但**没有任何机制阻止它涨回去**。
run('依赖安全（npm audit：critical/high 阻断）', process.execPath, ['scripts/check_deps_audit.mjs'],
  { showTail: true, tailLines: 3 });

summarize(true);
