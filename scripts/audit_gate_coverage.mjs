#!/usr/bin/env node
/**
 * B4030 — **闸门覆盖率审计**：哪些审计脚本"有 npm 入口但从不自动跑"
 *
 * 由来（B3791 同族）：「没有读者的观测等于没有观测」——
 * 本仓已有 20+ 个 `audit:*` / `check*` / `patrol*` 脚本，其中一部分只在会话里手动跑过，
 * **发布路径上没有任何强制**。于是它们会慢慢腐化（判据过期、基线没跟、输出路径失效），
 * 而没人会发现 —— 因为从来没人跑。
 *
 * 判据：
 *   1. 收集 `package.json` 里名字匹配 `audit:*` / `check*` / `patrol*` / `smoke*` / `verify:*` 的脚本；
 *   2. 收集"自动执行器"：`scripts/preflight.mjs`、`scripts/verify_prod.mjs`、`scripts/restart_prod.mjs`、
 *      `scripts/smoke_prod.mjs`、`.github/workflows/*`（若有）；
 *   3. 某个脚本若**被任一自动执行器引用**（按 npm script 名或脚本文件名）⇒ covered；
 *   4. 其余分两类：
 *      - `manual-ok`：白名单里写明理由（如"需要真实网络/浏览器/人工判断的探针"）；
 *      - `uncovered`：既没被自动跑、也没写理由 ⇒ `--gate` 时 exit 1。
 *
 * 用法：node scripts/audit_gate_coverage.mjs [--json] [--gate] [--md <path>]
 */
import fs from 'node:fs';
import path from 'node:path';
import { resolveOutPath } from './lib/out_path.mjs';   // B4877b：绝对路径落点
import { bucketArithmetic } from './lib/bucket_arithmetic.mjs'; // B5626：分类完备单一真源

const args = process.argv.slice(2);
const asJson = args.includes('--json');
const gate = args.includes('--gate');
const mdIdx = args.indexOf('--md');
const mdPath = mdIdx >= 0 ? args[mdIdx + 1] : null;
/**
 * B5137：根目录可覆盖（`GATE_COVERAGE_ROOT`），默认 `process.cwd()`。
 * 用途：锁要**注入一个未登记的脚本**来证明"未分类 ⇒ exit 1"不是恒绿，
 * 而注入只能发生在临时根里（不许改仓库的 package.json）。同 `CATALOG_SYNC_ROOT`（B5121）。
 */
const ROOT = process.env.GATE_COVERAGE_ROOT || process.cwd();

const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const scripts = pkg.scripts ?? {};

const CANDIDATE_PREFIX = /^(audit:|check|patrol|smoke|verify:|prune)/;
const candidates = Object.entries(scripts).filter(([name]) => CANDIDATE_PREFIX.test(name));

/**
 * B5137 —— **枚举器只认它自己的前缀**，于是"未覆盖 0"可能只是个假象。
 *
 * 现场：B5134 我新增 `npm run report:test-freshness`，本脚本**根本看不见它**
 * （`report:` 不在 `CANDIDATE_PREFIX` 里）—— 于是我只能把它改名成 `audit:` 才被会计入。
 * 那说明：**新增一个前缀的新闸门，会让覆盖率静默变小，而"未覆盖 0"照样绿**。
 *
 * 处置：把**全部** npm script 分成四类，**任何一类都不得出现"我不知道它是什么"**：
 *   - `gate`：被 `CANDIDATE_PREFIX` 命中（下面逐条判 auto / manual-ok / uncovered）；
 *   - `dev`：开发/运行/测试跑法（`DEV_OPS` 显式列出，每条带一句"它的产出由谁验"）；
 *   - `manual`：`MANUAL_OK` 显式登记（探测类：要 dev server 或授权）；
 *   - `unclassified`：**必须为 0**，否则 exit 1 —— 新脚本不登记就来不了。
 */
const DEV_OPS = {
  // B5645/B5647：发布快照/推远端 —— 要 GitHub PAT 与外网，只能人工；产出由远端 tree 与 scripts/out/*.zip 验
  'publish:snapshot': '生成孤儿单提交快照（本地 git 索引操作）；产出由 scripts/out/*.zip 与远端 tree 计数验',
  'publish:private': '推送快照到 GitHub（需要 PAT + 外网）；产出由远端 `git ls-tree` 与发布会话打印验',

  // 起服务 / 构建 / 清理：它们的**产物**由 `verify:prod`+`smoke_prod` 验，不是"审计入口"
  'dev': '开发服务器（vite middlewareMode），非闸门',
  'start': '生产启动（node dist/server.cjs），产物由 verify:prod 验',
  'start:prod': '同上（别名）',
  'stop:prod': '停服务，非闸门',
  'restart:prod': '重启并在其中跑 verify:prod（本脚本已把它算作自动执行器）',
  'preview': '预览构建产物，非闸门',
  'build': '构建（build_all.mjs）；完整性/红线闸在构建内，结果由 verify:prod 自证',
  'build:inplace': '旧内联构建回退通道，非闸门',
  'clean': '清理产物，非闸门',
  // 跑测试：结论由 `_test_logs` + 本次运行本身给出，不属"审计入口"
  'test': 'vitest 全量（含性能测试排除，见 vitest.config.ts）',
  'test:watch': '同上，watch 模式',
  'test:coverage': '同上，覆盖率模式',
  'test:server:seq': 'tests/server 串行跑法（文档基线口径）',
  'test:seg': '分片跑法总入口（scripts/test_segmented.mjs）',
  'test:seg:components': '分片跑法：components',
  'test:seg:server-utils': '分片跑法：server + utils',
  'test:seg:engine1': '分片跑法：engine shard 1/3',
  'test:seg:engine2': '分片跑法：engine shard 2/3',
  'test:seg:engine3': '分片跑法：engine shard 3/3',
  'test:seg:batch_ming': '分片跑法：批命子项目（B5136 补）',
  'test:seg:src': '分片跑法：src 目录内测试',
  // 静态检查：lint 已进 preflight（B5080），typecheck 在 preflight 里，这里只是单独复跑入口
  'lint': 'eslint src/；已作为 preflight 第 27 条（B5080），这是单独复跑口',
  'lint:fix': '同上，带 --fix（人工判断用，不进自动链）',
  'typecheck': 'tsc --noEmit；preflight 里有同名步骤，这是单独复跑口',
  'preflight': '闸门总入口本身（--skip-build 17 步 / 全量 18 步）',
  'preflight:full': '同上（含 build 的口径）',
};

/** 自动执行器（会被人定期/在发布路径上跑的东西） */
const AUTOMATORS = [
  'scripts/preflight.mjs',
  // B4030：preflight 的子步骤脚本也要算 —— 否则「已间接接入」的闸门会被误判为未覆盖
  'scripts/preflight_fallback_extras.mjs',
  'scripts/preflight_code_hygiene.mjs',
  'scripts/verify_prod.mjs',
  'scripts/restart_prod.mjs',
  'scripts/smoke_prod.mjs',
];
const automatorSources = AUTOMATORS
  .map((f) => path.join(ROOT, f))
  .filter((f) => fs.existsSync(f))
  .map((f) => ({ file: path.relative(ROOT, f).split(path.sep).join('/'), src: fs.readFileSync(f, 'utf8') }));

/**
 * 白名单：**确实不适合自动跑**的（每条必须说清为什么）
 * 注意（B3860）：「理由写错会替错误背书」—— 理由里要点到具体限制。
 */
const MANUAL_OK = {
  // B5687：从五视图运行期探针证据生成矩阵文档（需先跑 probe_b5685，报告型不阻断）
  'matrix:fiveview': '报告型：读五视图探针证据生成 docs/阴宅五视图运行时矩阵_20261222.md；依赖 probe_b5685 实跑',
  // B5683：把 221 个静默兜底候选**分诊**（业务/质量/展示/计数/守卫/格式），报告型、不阻断
  'audit:silent-fallback-triage': '报告型：候选需逐类人工分诊（业务表必须留痕；展示/计数/守卫可保留）',
  // B5679：需要**用户提供的独立标签样本**（labels/predictions JSON）才能算；无样本必须 exit 3，不能编造
  'audit:event-validation': '需要独立留验标签（发生/未发生 + 窗口）与冻结预测；无样本时不计算（exit 3）',
  /**
   * **B5268 —— 探针误写快照的清理工具（默认 dry-run）。**
   * 它**改用户数据**（移走 + 摘索引），绝不能进 preflight；必须由人看候选后点名执行。
   * 由 `tests/server/b5268` 在临时目录里验四条（dry-run 不动文件 / 缺 ids 报错 / 只动点名 / 可恢复）。
   */
  'history:prune-probe-snapshots': '数据操作（默认 dry-run，--apply 需显式 --ids）；由 tests/server/b5268 验证且不进 preflight',
  /**
   * **B5261 —— 展示文本泄漏审计要"真打接口"**（阴宅 2 地块 + 聚合报告 + 阳宅 + 奇门/合盘/罗盘），
   * 所以进不了 preflight（那 17 步不该依赖 3000 端口在跑）。
   * 但**必须有入口**（B5256）：`npm run audit:display-text`，并且 `tests/server/b5257` 每片都会真跑它。
   */
  'audit:display-text': '需运行中的服务（真打 6 个端点）；由 tests/server/b5257 每片实跑，见 B5257–B5260',
  /**
   * B5302 —— 大定接线的**真实报告**闸门（B5292）：一次 compileFullReport 约 9s；
   * 已由 `tests/engine/b5292_lifecycle_dading_audit_lock` 每片正跑+反证各一次，
   * 不再重复进 preflight（否则每次发布多 18s）。
   */
  'audit:lifecycle-dading': '真实 compileFullReport（~9s）验大定接线；由 tests/engine/b5292 正+反证各跑一次，不重复进 preflight',
  /**
   * B5137 —— 探测/运维类（不是"审计入口"，但**必须被看见**）：
   * 它们要 dev server、探针授权令牌、真实 DEM 出站或人工决定，无法进 preflight。
   * 放在 MANUAL_OK 里是为了共用"理由必须写清"这条约束（幽灵条目检查也一起覆盖）。
   */
  /**
   * B5207 —— 文档数字对拍：**故意不进 preflight**（它数的对象里就有"preflight 有多少步"，
   * 把自己塞进去会让文档数字 +1，永远对不上）。由 `tests/server/b5207` 锁在每片跑时执行。
   */
  'audit:doc-count-claims': '不进 preflight（自指：它数 preflight 步数，塞进去会让数字 +1）；由 tests/server/b5207 锁执行',
  /**
   * B5490 —— 紫微古籍缺口对拍：**需要仓外克隆的外部公版目录**（`--dir` / `ORACLE_ZIWEI_DIR`），
   * 本仓不 vendoring 外部文本，也不在 preflight 里联网；只读、不写库。
   * 由 `tests/server/b5490` 用临时夹具验「已覆盖不计入缺失 / 缺目录退出 2」。
   */
  /**
   * B5503 —— 紫微对拍 oracle：**要仓外外部实现导出的 cases.json**（`--dir` / `ORACLE_ZIWEI_DIR`），
   * 本仓不 vendoring 外部文本/不跑外部脚本；只读、不自动改分。
   * 由 `tests/server/b5503` 用临时 cases.json 验 match / implementation_diff / oracle_missing / 缺目录退出 2。
   */
  /**
   * B5515 —— 显示层 NaN 风险清单：静态扫描，只列候选不判定；已修 10 条，剩 1 条为拖拽数据写回（非显示）。
   * 由 `tests/server/b5515` 用临时夹具验三类分类；可手动重跑复核长尾。
   */
  /**
   * B5521 —— 阴宅导出字段覆盖：需要**真实报告**（默认 docs/evidence/_tmp_b4235…）；
   * 未登记的「不导出」键红。由 tests/server/b5521 验证通过/新增键/缺报告三态。
   */
  /**
   * B5524 —— 阳宅导出覆盖：真跑 SSR（tsx），需要真实阳宅报告 fixture；
   * 缺派/空明细/rawBool/NaN 任一红。由 tests/server/b5524 验证三态。
   */
  'audit:yang-export-coverage': '已进 preflight 代码卫生（B5526）；真实阳宅报告 fixture，由 tests/server/b5524 验证三态',
  'audit:yin-export-keys': '已进 preflight 代码卫生（B5527）；真实报告 fixture，由 tests/server/b5521 验证三态',
  'audit:display-nan-risks': '已进 preflight 代码卫生（B5517）；静态清单 + --gate，由 tests/server/b5515/b5516 验证分类与反证',
  /**
   * B5533 —— 阳宅对拍 oracle：需要仓外 cases.json（--dir/ORACLE_YANG_DIR）；只读不自动改分。
   * 由 tests/server/b5533 夹具验证 match/implementation_diff/oracle_missing/缺目录。
   */
  /**
   * B5536 —— 择日简化 oracle（建除/黄道）：需要仓外 cases.json；只读不自动改分。
   * 由 tests/server/b5536 夹具验证三态。
   */
  /**
   * B5544 —— 紫微几何恒等式（64 样例盘）：天梁天相/武曲天相/红鸾天喜；需 tsx，~2s。
   * 由 tests/server/b5544 跑 gate 验证；不进 preflight（避免每次发布多 2s，可手动跑）。
   */
  'audit:oracle-ziwei-geometry': '批量 64 盘几何恒等式（需要 tsx，~2s）；由 tests/server/b5544 验证，手动可跑',
  /**
   * B5550 —— 择日候选日行为契约（固定上下文，非外部对拍）：1.5s，需要 tsx。
   * 由 tests/server/b5550 验证。
   */
  'audit:oracle-zeri-selection': '固定上下文的候选日契约（需要 tsx，~1.5s）；由 tests/server/b5550 验证',
  'audit:oracle-zeri': '需要仓外 cases.json（--dir/ORACLE_ZERI_DIR）；只读对拍，由 tests/server/b5536 夹具验证',
  'audit:oracle-yang': '需要仓外 cases.json（--dir/ORACLE_YANG_DIR）；只读对拍，由 tests/server/b5533 夹具验证',
  'audit:oracle-ziwei': '需要仓外 cases.json（--dir/ORACLE_ZIWEI_DIR）；只读对拍，由 tests/server/b5503 夹具验证',
  'audit:ziwei-classic-gap': '需要仓外外部古籍目录（--dir/ORACLE_ZIWEI_DIR）；只读不写库，由 tests/server/b5490 夹具验证',
  'probe:panels': '七面板实机冒烟：**要 dev server + 探针授权令牌 + Playwright**，无法在 preflight 里跑',
  'probe:mutation': '变异扫描探针：要启动服务并跑真实请求，耗时且需授权',
  'probe:tomb-vein': '阴宅寻龙探针：要真实 DEM 出站 + 授权',
  'probe:calc': '计算报告探针：要登录态与真实计算（分钟级）',
  'logs:retention': '日志按保留策略归档（动作，无判定）',
  'logs:yin-perf': '阴宅性能日志查看（人工阅读）',
  'logs:activity': '活动日志查看（人工阅读）',
  'trim:history-full': '历史库裁剪：保留条数由人工/产品决定（见待裁定项）',
  'migrate:history-full': '历史库迁移（一次性动作）',

  /**
   * B4999 —— `docs/evidence` 体积普查。
   *
   * **为什么不进 preflight**：它不是质量闸门而是**容量观测** —— B4998 的结论是"不清理"，
   * 唯一的失败判据是"总量 > 阀值（默认 200MB）"，而现在只有 75.6MB ⇒ **平时永远不会红**，
   * 放进门禁只是每天多花 3 秒。真需要时一条 `npm run audit:evidence-size --gate` 即可。
   * （B4030 的口径：人工档必须写清"为什么不适合自动跑"，这条就是理由。）
   */
  'audit:evidence-size': '容量观测而非质量闸门：唯一判据是总量 >200MB，当前 75.6MB 永不触发；按需手动跑',
  /**
   * B5020 —— 两档半径的逐座配对。
   * **为什么不进 preflight**：它读的是 `tomb_scores_r<km>km_latest.json` 两个快照，
   * 而那两个快照要分别跑一次 47 座（各 5–10 分钟、依赖 OSM 在线）⇒ 每批门禁里跑不起来；
   * 快照缺失时它按设计 **exit 3（不适用）**，放进 preflight 只会天天 NA。
   */
  'audit:tomb-radius-pair': '消费两份 47 座快照（生成各需 5–10 分钟且依赖 OSM 在线），不适合每批跑；缺快照按设计 exit 3',
  /**
   * B4862 —— 门店/居家的「跨样本恒定字段」审计。
   *
   * **为什么不进 preflight**：①它 `import` 的是 TS 引擎（`shop_layout_engine` / `residential_layout_engine`），
   * `node` 直接跑会 `ERR_MODULE_NOT_FOUND`，必须经 `tsx` 转译（多一层依赖 + 每次 ~3s 冷启动）；
   * ②它要跑 **5 组完整阳宅分析**（`analyzeYangHouse` × 5，约 20s），放进每批门禁会明显拉长。
   * **核心不变量已在 vitest 里锁死**：`tests/engine/b4862_palace_stars_single_source_lock.test.ts`
   * （六条：单一真源 / 真盘不同坐向不同 / 兜底必须标记 / 宫号表 / 行业五行覆盖面板 15 项 / 15 类分出 ≥5 种五行）。
   * 探索性普查按需跑：`npm run audit:layout-degenerate`。
   */
  /**
   * B4867 —— 「三面齐」证据刷新器（生成真实报告 + 导出，重算 inReport/inPdf/hasValue）。
   * 不进 preflight：①要 tsx（import TS 引擎 + `src/utils`）；②要跑一次完整 `compileFullReport`（~7s）
   * + 阴宅/阳宅分析 + 两份导出；③它**写 `docs/evidence/`**（证据刷新是人工/发布动作，
   * 每批跑会让证据在 git 里反复变）。消费方是 `b4563`/`b4564` 的锁。
   */
  'audit:refresh-surface-evidence': 'tsx + 完整报告(~7s) + 写 docs/evidence；证据刷新是发布动作，由 b4563/b4564 消费',
  /** B4873 —— 择日域跨样本恒定（同 layout-degenerate：需 tsx + 5 组 analysis，按需人工跑）。 */
  'audit:zeri-degenerate': 'tsx + 5 组择日（11 流派 × 候选/冲突），核心不变量已由 b4873 锁覆盖，普查按需',
  'audit:layout-degenerate': '需 tsx 转译 TS 引擎 + 5 组分析 ~20s；核心不变量已由 b4862 在 vitest 锁死，普查按需人工跑',
  'audit:dup-functions': '生成 Markdown 报告（写入 docs/），判定版 `audit:dup-functions:gate` 已在 preflight',
  'audit:fallback-domains': '同上：人工分诊版（--classify 报告），闸门版 `audit:fallback-domains:gate` 已在 preflight',
  'audit:fallbacks': '人工分诊版（人类可读清单），闸门版 `audit:fallbacks:gate` 已在 preflight',
  /**
   * B5118 —— 9 个此前"只有路径、没有入口"的脚本统一登记。
   *
   * 背景：它们一直是**孤儿**（既不是 npm script，也没被任何执行器调用），
   * 只能靠"记得路径"手跑 ⇒ `audit_gate_coverage` 根本看不见它们（它只枚举 npm scripts）。
   * 本批把它们注册成 npm script，并逐条写清"为什么不进 preflight"。
   * 其中 `audit:client-api-routes` 已修好误报并**接进 preflight_code_hygiene**（静态、0.6s）。
   */
  'audit:bazi-source-quotes': '要读 docs/gj/txt 全量语料 + 扫 377 文件，且古文存在繁体/异体/OCR 异文（命中失败≠伪造）⇒ 报告型，按批人工跑',
  'audit:report-payload': '要登录后真跑一次 /api/calculate（~7s + 20MB 传输）才拿得到载荷分布；用于决策①的证据刷新，按需人工跑',
  'audit:water-valley': '需要真实 DEM 出站 + 指定地块坐标（可任意地块），依赖网络与上游可用性 ⇒ 不放进每批门禁',
  'audit:ziwei-pattern-anchors': '语料锚定三态分诊（读语料 + 人工复核换锚）⇒ 报告型，不是二元判定',
  'audit:yin-details-consumption': '要连服务端真跑一次阴宅分析（~7s）才能拿到含全部 details 的报告 ⇒ 不放进每批门禁',
  'audit:yang-details-consumption': '同上（真跑阳宅分析取 details）；纯静态无法得知字段是否被渲染消费',
  'check:llm-endpoints': '会真的 ping 每个端点×模型（烧额度），且首次调用可能 402 ⇒ 只在排查 AI 失败时人工跑',
  'check:local-http-no-proxy': '诊断工具：验证"回环请求是否被本机代理劫持"，属一次性取证而非质量闸门',
  /** B5134 —— 分片新鲜度体检：**报告型**（陈述“哪片最旧/哪片没跑”），刻意不做红/绿。 */
  /** B5144 —— 前端耗时报告型：只陈述真实用户 p50/p90 与基线比较，默认不判红（真实机器是外部变量）。 */
  /** B5149 —— 退化输入扫描：要 **运行中的服务**（真发 60 个请求），不能进 preflight。 */
  /** B5154 —— 密钥泄漏扫描：要 **运行中的服务**（真发 8 个请求）。 */
  'audit:secret-leakage': '要运行中的服务：8 个端点 + 配置里全部密钥值比对（+ config.json 是否被 git 跟踪），真发请求',
  /** B5155 —— 未鉴权访问矩阵：**故意发大量未鉴权请求**，受 auth_throttle 约束（20 次 401/60s ⇒ 封 10 分钟）。 */
  'audit:route-auth-matrix': '要运行中的服务 + **必须放慢**：默认 gap 4200ms（14 次/分钟），全量 118 路由约 8–9 分钟；一次性打会把自己 IP 封 10 分钟',
  'audit:api-degenerate': '要运行中的服务：12 个 POST 端点 × 4 种退化 body + 8 个 GET 变体，真发 60 个请求（~30–60s）',
  /** B5162 —— 批命 vite build：进代码卫生（~13.5s，outDir 走系统临时目录）。 */
  /** B5173 —— probe 索引：生成/校验（--check 不写文件）。 */
  'gen:probe-index': '生成 docs/probes_索引.md（带 --check 可只校验不写；锁 b5173 对拍"每个 probe 都在表里"）',
  'audit:batch-ming-build': '自动执行（preflight_code_hygiene 第 32 条）：vite build 到系统临时目录，不碰 批命/dist',
  'audit:calc-timings': '报告型：读 user_activity 的 payload.ms 聚合 p50/p90；真实用户机器/网络属外部变量，默认不判红（--strict 才判）',
  'audit:test-freshness': '报告型：只陈述各片最后一次实跑时间与从未跑过的片；时间型门禁不可用（B5065）',
  'audit:hidden-modules': '需要产品决策（隐藏模块是否恢复），产物是建议而不是判定',
  /** B4606 —— 面板层 150+ 处 slice 里大量是 **AI 提示词拼装**（不是展示），直接做门禁会一片假红；
   * 真展示项由人工按"是否渲染到 DOM"分诊后改用 `visibleReadings`。 */
  'audit:panel-truncation': '报告型：面板 150+ 处 slice 多属 AI 提示词拼装，门禁会大面积假阳性（需先按是否渲染分诊）',
  /** B4393 —— 12 个真实地块（含 DEM/OSM 取数）约 70–150s，且受上游限流，不适合每次 preflight 跑；
   * 它的失败模式是「判据变恒真」（数量级回归），语义已由 `tests/server/b4393_*` 锁住。 */
  'audit:judgement-rate': '需要运行中实例 + 12 地块真分析（约 70–150s，受上游限流）；产物是判据触发率分布，0% 项需人工按语料裁定',
  'audit:tomb-scores': '需要**运行中的实例**且 47 个地块 × 3–10s ≈ 5–8 分钟；产物是"判据对名墓的校准基线"而非二值判定（B4064）',
  'audit:tomb-scores:md': '同上（生成 Markdown 报告版）',
  'audit:report-fields': '生成报告字段消费清单（含"无读者"人工裁定），非二值判定',
  'audit:route-dups': '判定版 `audit:route-dups:gate` 已在 preflight；本条是给人工看白名单理由的版本',
  'audit:unused-exports': '同上：判定版 `audit:unused-exports:gate` 已在 preflight',
  /** B4828 —— 分诊报告型：把 96 个零引用分成「已登记孤儿 / 待裁定」（94 项待人工读文件头），不是二值判定；
   * 判定版（棘轮 ≤96）由 `audit:unused-exports:gate` 在 preflight 跑。 */
  'audit:orphan-exports': '分诊报告型：输出「已登记孤儿 vs 待裁定」清单供人工裁定，判定由 audit:unused-exports:gate 覆盖',
  /** B4841 —— 文档章节编号重复（当前 12 个历史遗留）：重编会打断所有「§15.x」引用，
   * 故只做棘轮报告；`--gate` 由 `tests/server/b4841_*` 锁在测试里跑。 */
  'audit:doc-section-ids': '文档编号重复棘轮（当前 12，历史遗留；重编会打断 §15.x 引用）；判定版在锁里跑',
  /** B4844 —— 门店/居家布局的「引擎产出 vs 面板消费」三态审计（当前两者 0 无读者）；
   * 判定版棘轮在 `tests/server/b4844_*` 锁里跑（接进 preflight 需新增步骤，暂不）。 */
  'audit:layout-design': '报告型：门店/居家布局的字段消费三态（当前 0 无读者）；棘轮在 b4844 锁里',
  'audit:require': '同上：判定版 `audit:require:gate` 是否接入取决于是否需要（当前判定版已在 preflight 之外的候选）',
  'audit:gate-durability': '静态全扫（3190 测试文件 / 3 处设基线为 0），判定版 `audit:gate-durability:gate` 已在 preflight 代码卫生（B4098）',
  'audit:module-env': '静态全扫（17 处模块级 env 常量，标出无 `*ForTest` 钩子者）；判定版 `audit:module-env:gate` 棘轮基线 0（B4174）',
  /**
   * B4360：**报告型**诊断（"失败且很慢的端点"）。不适合当门禁：
   * 结果取决于**实时日志**（今天有没有故障窗口），把它做成 gate 会随流量抖动红/绿；
   * 它的产出是"下一个该修谁"的线索（B4349/B4358/B4359 都是它找出来的），判据本身由 `b4360` 锁覆盖。
   */
  'audit:failing-endpoints': '报告型：读实时日志找"失败且 p50≥1s"的端点（结果随流量波动，不适合当门禁）；判据由 b4360 锁覆盖',
  'audit:ledger-todos': 'B4921：**报告型**（台账散文字样分诊，输出给人读）。若做成门禁，'
    + '台账里任何"登记+未修"的诚实记录都会让 preflight 红 —— 而台账正是**记录缺口**的地方，'
    + '把"记录了缺口"判成失败等于关掉它。判据与口径由 b4921 锁覆盖。',

  'audit:json-outlets': 'B4923：**报告型**（87 个 --json 脚本里 39 个测试未真的 JSON.parse）。'
    + '做成门禁会逼迫给 39 个脚本补"只为凑数"的解析断言，而那些多数是人工看的；'
    + '判据与口径由 b4923 锁覆盖。',
  'audit:catch-swallow': '静态全扫（16 候选），人工裁定版；判定版 `audit:catch-swallow:gate` 已在 preflight 代码卫生（B4091）',
  'audit:field-substitution': '静态全扫（6 候选 / 4 待裁定），人工裁定版；判定版 `audit:field-substitution:gate` 已在 preflight 候选（B4076）',
  'audit:details-gaps': '需要**运行中的实例 + 登录 + 真实阴宅分析**（每个站点 1–3s，且必须传 bbox 才碰网络）；产物是"读者 vs 生产者"缺口清单，需人工裁定 ①②③ 处置（B4071）',
  'audit:yang-details-gaps': '同上（阳宅版，需真实 /api/fengshui/yang 报告）（B4072）',
  'audit:smoke-coverage': '需要跑真实面板（浏览器）；产物是覆盖度建议，冒烟本身已在 preflight',
  /**
   * B4509：两条新入口登记为**人工/场景型**（理由必须写清"为什么不适合每次 preflight 跑"）。
   */
  'audit:zeri-fatal': 'B4548：静态扫描（11 条白名单 × push 生产者），秒级；'
    + '当前缺生产者 0 ⇒ 判据已收敛。**闸门版**为 `tests/engine/b4548_zeri_fatal_producers_lock`（含反证），本命令供人工查清单',
  'audit:surface-coverage': 'B4532：报告型（打印"面板/报告模式/PDF"三面覆盖率，缺口 0）；'
    + '**闸门是同清单驱动的 `b4521`/`b4532` 锁**（含假清单反证），本命令只负责"一眼看全清单"',
  'audit:nested-fields': 'B4501：需要一份**真实 /api/calculate 报告**（登录 + 冷算 5–10s）；'
    + '产物是"二层字段有没有前端读者"的清单，需人工按"该不该展示"裁定；'
    + '其中"补上屏"的部分已由 `b4502` 锁 + `probe_b4502_display`（真机内容级）覆盖',
  'audit:yin3d-accuracy': 'B4507：需要**完整阴宅分析 + 外部 DEM/OSM 取数**（30–90s，受上游限流）；'
    + '产物是"高程分位/渲染偏差/谷深"等分布指标（不是二值判定），阈值随地形类型不同（B4164/B4166/B4170）；'
    + '相关判据已由 `b4439`（渲染偏差）与 `b4407`（谷深）等锁覆盖',
  'audit:calc-segments': 'B4231：需要**运行中的实例**（每个生辰一次冷/暖全量 /api/calculate，3 个生辰约 10–20s 计算）；'
    + '产物是"各段耗时占比"而非二值判定。放在每次 preflight 会平白占掉 worker 池 —— 与 `audit:tomb-scores` 同理',
  'audit:history': '已由 `verify:prod` 第 5 条与 preflight 末尾调用（引用文件名而非 npm 名）',
  'patrol:health': '需要**运行中的生产实例**；已由 `restart:prod` 在部署自证后 advisory 调用',
  'patrol:log': '需要进程日志文件；同上',
  'prune:tmp': '清理动作需人工确认（默认 dry-run），不适合放进发布路径',
  'verify:prod': '本身就是顶层自证命令（由 `restart:prod` 调用）',
};

const rows = candidates.map(([name, cmd]) => {
  const cmdText = String(cmd);
  // 引用判定：① 自动执行器源码里出现 npm 脚本名；② 出现脚本文件名
  const fileMatch = cmdText.match(/scripts\/[\w./-]+\.mjs/);
  const file = fileMatch ? fileMatch[0] : null;
  const referencedBy = automatorSources
    .filter((a) => a.src.includes(name) || (file && a.src.includes(file)))
    .map((a) => a.file);
  const verdict = referencedBy.length > 0
    ? 'auto'
    : (MANUAL_OK[name] ? 'manual-ok' : 'uncovered');
  return { name, cmd: cmdText.slice(0, 120), file, verdict, referencedBy, reason: MANUAL_OK[name] ?? '' };
});

const summary = {
  auto: rows.filter((r) => r.verdict === 'auto').length,
  manualOk: rows.filter((r) => r.verdict === 'manual-ok').length,
  uncovered: rows.filter((r) => r.verdict === 'uncovered').length,
};
const uncovered = rows.filter((r) => r.verdict === 'uncovered');

/**
 * B5137 —— **全量分类**：每个 npm script 必须落进某一类，否则 `unclassified`（闸门红）。
 */
const gateNames = new Set(candidates.map(([n]) => n));
const manualGate = new Set(rows.filter((r) => r.verdict === 'manual-ok').map((r) => r.name));
const classification = { gateAuto: [], gateManual: [], dev: [], manual: [], unclassified: [] };
/** B5626：**四类 + 未分类 = 全量**（未分类必须为 0；这条判据与 B5625 同源） */
for (const name of Object.keys(scripts)) {
  if (gateNames.has(name)) {
    (manualGate.has(name) ? classification.gateManual : classification.gateAuto).push(name);
  } else if (Object.prototype.hasOwnProperty.call(DEV_OPS, name)) {
    classification.dev.push(name);
  } else if (Object.prototype.hasOwnProperty.call(MANUAL_OK, name)) {
    classification.manual.push(name);
  } else {
    classification.unclassified.push(name);
  }
}
/** 反证用：登记了但脚本已删 ⇒ 也要报（否则白名单会长期养着幽灵条目） */
const ghost = [...Object.keys(DEV_OPS), ...Object.keys(MANUAL_OK)].filter((n) => !scripts[n]);

const out = {
  at: new Date().toISOString(),
  total: rows.length,
  summary,
  automators: automatorSources.map((a) => a.file),
  rows,
  classification: {
    counts: {
      scripts: Object.keys(scripts).length,
      gateAuto: classification.gateAuto.length,
      gateManual: classification.gateManual.length,
      dev: classification.dev.length,
      manual: classification.manual.length,
      unclassified: classification.unclassified.length,
    },
    unclassified: classification.unclassified,
    ghost,
    arithmetic: (() => {
      const a = bucketArithmetic([
        ['gateAuto', classification.gateAuto.length], ['gateManual', classification.gateManual.length],
        ['dev', classification.dev.length], ['manual', classification.manual.length],
        ['unclassified', classification.unclassified.length],
      ], Object.keys(scripts).length);
      return { sum: a.sum, total: Object.keys(scripts).length, ok: a.ok, detail: a.detail };
    })(),
  },
};

if (asJson) {
  console.log(JSON.stringify(out, null, 2));
} else {
  console.log(`审计入口 ${out.total} 个 ｜ 自动执行 ${summary.auto} ｜ 人工合理 ${summary.manualOk} ｜ **未覆盖 ${summary.uncovered}**`);
  console.log(`自动执行器：${out.automators.join(' / ')}`);
  for (const r of rows.filter((x) => x.verdict === 'uncovered')) {
    console.log(`  ❌ ${r.name}  ${r.cmd}`);
    console.log(`     处置：接入自动执行器（推荐）或加进 MANUAL_OK 并写清为什么不适合自动跑`);
  }
  if (uncovered.length === 0) console.log('✅ 每个审计入口要么自动执行，要么写明了人工理由');
  /**
   * B5137 —— 全量分类（**这条才是"枚举器没漏项"的证据**；上面那行只证明"它认识的那些都没漏"）
   */
  const c = out.classification.counts;
  console.log(`全量分类：npm script ${c.scripts} 个 = 闸门自动 ${c.gateAuto} + 闸门人工 ${c.gateManual} + 开发/跑法 ${c.dev} + 探测/运维 ${c.manual} + 未分类 ${c.unclassified}`
    + ` ｜ 分类自洽 ${out.classification.arithmetic.detail}`);
  for (const n of out.classification.unclassified) {
    console.log(`  ❌ ${n} —— 新脚本没登记：加进 DEV_OPS（开发/跑法）或 MANUAL_OK（要人工/要服务），或改名成 audit:* 让它进闸门枚举`);
  }
  for (const n of out.classification.ghost) {
    console.log(`  ⚠ ${n} —— 白名单里有、package.json 里已不存在（幽灵条目，删掉）`);
  }
  if (c.unclassified === 0) console.log('✅ 128 个 npm script 全部有归属（不再有"枚举器看不见的脚本"）'.replace('128', String(c.scripts)));
}

fs.mkdirSync(path.join(ROOT, 'docs/evidence'), { recursive: true });
const outFile = process.env.GATE_COVERAGE_OUT || 'docs/evidence/_tmp_b4030_gate_coverage.json';
fs.writeFileSync(resolveOutPath(outFile, ROOT), JSON.stringify(out, null, 2), 'utf8');
if (mdPath) {
  const lines = ['# 闸门覆盖率审计（B4030）', '', `自动执行 ${summary.auto} ｜ 人工合理 ${summary.manualOk} ｜ 未覆盖 ${summary.uncovered}`, '', '| 入口 | 判定 | 被谁调用 |', '|---|---|---|'];
  for (const r of rows) lines.push(`| \`${r.name}\` | ${r.verdict} | ${r.referencedBy.join(', ') || r.reason || '—'} |`);
  fs.writeFileSync(path.join(ROOT, mdPath), lines.join('\n'), 'utf8');
}

if (gate && uncovered.length > 0) process.exit(1);
// B5137：未分类脚本也算红 —— 否则"新增一个前缀"就能让覆盖率静默变小
if (gate && out.classification.counts.unclassified > 0) process.exit(1);
// 幽灵白名单条目：只告警不阻断（可能正在重命名），但必须看得见
process.exit(0);
