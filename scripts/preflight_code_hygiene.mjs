/**
 * B4030 — preflight 的「代码卫生」合并步骤：require 使用 + 零引用导出棘轮。
 *
 * 为什么合并成一步：`b3653` 锁盯着 preflight 步骤数（每次 +1 都要有理由）。
 * 两条都是**纯静态**、秒级、且都有明确基线：
 *  - `audit_require_usage --gate`：无理由的 `require()`（ESM 下测试永远测不到）必须为 0；
 *  - `audit_unused_exports --gate`：真零引用导出 ≤ 0（硬门禁；B4859 剥注释修正后真值归 0）；
 *  - `audit_gate_coverage --gate`：**每个审计入口要么自动执行、要么写明人工理由**
 *    （B4030 的自指问题：这个闸门自己也得被自动跑，否则它会被自己判为"未覆盖"）；
 *  - `audit_gate_evidence --gate`：**每个判定型闸门都要有"它会红"的证据**（B4037：
 *    「有人跑」≠「会红」——基线设成 999、比较方向反了，闸门每次都 exit 0）；
 *  - `audit_probe_wait_strategy --gate`：**内容级断言必须配"等内容出现"的等待**（B4039：
 *    156 处固定 `waitForTimeout` + 内容级断言 = 冷启动就假红，而假红每次都要人工排查）。
 *
 * 退出码：两条都 0 ⇒ 0；任一非 0 ⇒ 1（并打印是哪一条）。
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const EVID = path.join('tests', 'fixtures', '_audit_b4030');
fs.mkdirSync(EVID, { recursive: true });

const STEPS = [
  {
    /**
     * B4432 — 「**改了判据就必须 bump 引擎缓存版本**」（此前只有一行注释，没有任何机制）。
     * 纯 git 静态检查（毫秒级）：以"最后一次 bump 提交"为基线，列出之后改过判据文件、
     * 却没同时改 `server/fengshui_cache.ts` 的提交；漂移 > 0 即失败。
     * 本轮实锤：`2026-11-08-39` 之后有 **7 批**改了判据都没 bump ⇒ 用户 TTL 内命中旧报告。
     */
    name: '引擎缓存版本 bump（改判据必须 bump）',
    script: 'scripts/audit_cache_version_bump.mjs',
    // B4636：B4634 在 family_members 里加了 familyScorePenalty（默认全 0、无人调用 ⇒ 结果不变），
    // 属「改了判据文件但结果确实不变」，按脚本口径用 --allow 豁免，而不是白升一版缓存。
    //
    // B4854：`water_method.ts` 的 `detectSchoolConflicts` 只改了 **recommendation 字符串**（文案与 verdict
    // 反了），判据/评分/返回值结构**一字未动**；且该函数**零引用**（不在任何评分链上）
    // ⇒ 结果确实不变，同样用 --allow 豁免（与 B4636 同口径）。
    // B4858/B4859 已**正式 bump** 到 2026-11-22-95（形状变更），故原先为它们加的 allow 一并撤掉。
    args: ['--gate', '--allow', 'd6994d6db'],
    env: {},
  },
  {
    /**
     * B5121 —— **手工维护的清单 ↔ 代码真源**（一个闸门管一类）。
     *
     * 同一天连撞两次：后台 `API_CATALOG` 把有鉴权的端点标成 `'-'`（B5119）；
     * `RATE_LIMIT_DESC` 少 `roundtable` 桶（B5120）。
     * 这类清单靠人手同步，错了**不会报错**，只会让人做出错误判断（尤其是安全/计费相关）。
     * 判据在 `scripts/lib/catalog_sync.mjs`（纯函数，锁里可喂“改坏的文本”做反证）。
     */
    name: '手工清单 ↔ 代码真源（端点守卫 / 限流快照 / 模块目录）',
    script: 'scripts/audit_catalog_sync.mjs',
    args: ['--gate'],
    env: {},
  },
  {
    /**
     * B5118 —— **前端调用的 `/api/…` 与服务端注册的路由对账**（B3521 写的脚本，一直没进闸门）。
     *
     * 为什么现在才能进：它原来把**注释里**的 `/api/health.ephemerisCache` / `.caches` /
     * `.satelliteIndex`（那是 health **响应字段路径**，不是 HTTP 路由）当成未注册端点 ⇒ 永远 `ok:false`，
     * 于是没人敢把它接进自动执行器（“天天红的闸门等于没有闸门”）。
     * 修法是先 `stripCommentLines` 再抽路径；现在 61 个客户端路径全部命中 129 条服务端路由。
     * 耗时 0.6s、纯静态 ⇒ 适合每批跑。
     */
    name: '前端 API 路径 ↔ 服务端路由（0 处未注册）',
    script: 'scripts/audit_client_api_routes.mjs',
    args: [],
    env: {},
  },
  {
    /**
     * B4574 —— 导出/报告里**列表截断必须可见**（B4571–B4573 清了三片，本闸门防回潮）。
     * 判据：`.slice(0, N)`（列表类）必须用 `takeWithNote` 或带 `trunc-ok: 理由`。当前 0 处未标注。
     */
    name: '截断可见性（导出/报告的 slice 提示）',
    script: 'scripts/audit_truncation_visibility.mjs',
    args: ['--gate'],
    env: {},
  },
  {
    /**
     * B4792 —— **面板侧**截断可见性（导出侧是上面那条，已 0 处）。
     * 面板侧历史欠账 143 处（B4791 剔除字符串裁剪后），一次清零不现实 ⇒ **棘轮基线只许降**。
     * 不加这条的话，新写的「只列前 N 条」面板会继续静默增长（B4030：有入口没人跑 = 没有闸门）。
     */
    name: '截断可见性·面板（硬门禁 0）',
    script: 'scripts/audit_panel_truncation.mjs',
    args: ['--gate'],
    env: { PANEL_TRUNC_BASELINE: '0' },
  },
  {
    /**
     * B4814 —— **每个探针要么会红、要么注明"只出报告"**。
     *
     * 纠错：B4813 台账写"48 个探针没有失败路径"是**判据写错**（只找 `process.exit(1)`，
     * 漏掉了三元 `process.exit(out.ok ? 0 : 1)` 与 `lib/probe_assert` 的 `finish()`）。
     * 按三条口径重算：110 个里 106 有失败路径、4 个报告型（登记理由）、未判定 0。
     * 闸门同时防"白名单腐化"：登记了报告型但其实有失败路径 ⇒ 也红（该删登记）。
     */
    name: '探针判定（会红或已注明报告型）',
    script: 'scripts/audit_probe_verdict.mjs',
    args: ['--gate'],
    env: {},
  },
  {
    /**
     * B4813 —— **探针的导航点击不许被吞**（B4811/B4812 的类级闸门）。
     *
     * click({ force: true }).catch(() => {}) 会绕过可操作性检查、打在遮挡层上（onClick 不执行），
     * 再被吞掉 ⇒ 点击等于没发生，而脚本继续断言"当前页面"（假绿）。
     * 判据：变量名像导航（nav/tab/menu/sidebar 前缀）的 .click( 不许同时带 force 与 catch。
     */
    name: '探针点击（导航不许被吞）',
    script: 'scripts/audit_probe_nav_click.mjs',
    args: ['--gate'],
    env: {},
  },
  {
    /**
     * B4804 —— **"不判定"时写进证据的必须是"它自己知道算不算数"**。
     *
     * B4803 修了触发率审计「10/12 降级那次把可判定基线覆盖成一片 0%」；复查同类时发现
     * `audit_water_vs_imagery` 早就做对了（写 `discriminative:false + noPowerReason` 再 exit 3）。
     * 判据：会写 docs/evidence 且能 exit(3) 的脚本，必须出现
     * `verdict / isBaseline / degradedPlots / noVerdictReason / discriminative / noPowerReason` 之一。
     *
     * 合并进本步（不新增 preflight 步骤）：纯静态、毫秒级，当前 49 个脚本 / 违规 0。
     */
    name: '证据自我标注（不判定不许写成基线）',
    script: 'scripts/audit_evidence_verdict.mjs',
    args: ['--gate'],
    env: {},
  },
  {
    name: 'require() 使用（ESM 下不可用的调用）',
    script: 'scripts/audit_require_usage.mjs',
    args: ['--gate'],
    env: { REQUIRE_AUDIT_OUT: path.join(EVID, 'require.json') },
  },
  {
    name: '零引用导出棘轮',
    script: 'scripts/audit_unused_exports.mjs',
    args: ['--gate'],
    env: { UNUSED_EXPORT_EVIDENCE: path.join(EVID, 'unused.json') },
  },
  {
    /**
     * B4076 — 「A 缺失时用 B 顶替」闸门（B4075 的同型普查）。
     * 既有兜底闸门扫 `X[k] || '默认字面量'`；**"同对象两个不同字段互相顶替"不在其判据里**
     * （`input.door || input.facing` 就是这种），而它同样会"缺数据给结论"。
     * 只扫输入对象（`input/yangInput/yinInput/cfg/params/opts`），基线 4（棘轮只许降）。
     */
    name: '输入字段顶替（A 缺失用 B 顶替必须留痕）',
    script: 'scripts/audit_field_substitution.mjs',
    args: ['--gate'],
    env: { FIELD_SUB_EVIDENCE: path.join(EVID, 'field_sub.json') },
  },
  {
    /**
     * B4091 — **`try/catch` 里给输出字段赋值 ⇒ catch 时整块功能静默消失**（B4090 的普查）。
     * 判据：try 块内给"会进对象字面量的变量"赋值，且 catch 里只有 warn/注释。
     * 只扫 `src/engine/fengshui`，基线 16（棘轮只许降）。
     */
    name: 'catch 吞掉输出字段（整块静默消失）',
    script: 'scripts/audit_catch_swallowed_output.mjs',
    args: ['--gate'],
    env: { CATCH_SWALLOW_EVIDENCE: path.join(EVID, 'catch_swallow.json') },
  },
  {
    /**
     * B4098 — **反证的长效性**：反证不要依赖"基线 > 0"（基线归零后永远绿）。
     * 判据：测试里 spawn 闸门并把 BASELINE 设成 0，且没有同时注入坏样例 / 没改用负数基线。
     */
    name: '闸门反证长效性（不依赖非零基线）',
    script: 'scripts/audit_gate_evidence_durability.mjs',
    args: ['--gate'],
    env: { GATE_DURABILITY_EVIDENCE: path.join(EVID, 'gate_durability.json') },
  },
  {
    /**
     * B4174 — **模块级 env 常量**（本月两次假红的形态）。
     * `const X = Number(process.env.X ?? d)` 在模块加载时冻结 ⇒ 改 env 测不到。
     * 判据：**无 `*ForTest` 钩子的模块级 env 常量 = 0**（B4174 修完实测）。
     */
    name: '模块级 env 常量（无测试钩子者为 0）',
    script: 'scripts/audit_module_env_consts.mjs',
    args: ['--gate'],
    env: { MODULE_ENV_CONST_BASELINE: '0' },
  },
  {
    /**
     * B5648 —— 阴宅「要素 × 四视图」覆盖矩阵（B5633 新增脚本，此前是孤儿：
     * `audit_orphan` 报"只能靠记得路径手跑"，`audit_gate_coverage` 也看不见它）。
     * 纯静态扫消费面（30 要素 × 5 视图），<1s。
     */
    name: '阴宅要素 × 四视图覆盖（幽灵字段/空视图）',
    script: 'node_modules/tsx/dist/cli.mjs',
    args: ['scripts/audit_yin_fourview_coverage.mjs', '--gate'],
  },
  {
    /**
     * B5647 —— 紫微/八字**表与推导恒等式**外部锚（B5636/B5637 引入，一直没接自动执行器 ⇒
     * `audit_gate_coverage --gate` 把"有入口没人跑"报成未覆盖）。
     * 两个脚本都是纯查表 + 恒等式，无网络/无夹具，跑完 <2s。
     */
    name: '紫微表不变量（安星/四化/宫位锚点）',
    // 这两个脚本 import `src/engine/**` 的 `.ts` ⇒ 必须用 tsx 跑。
    // 首跑踩坑：standalone `npx tsx` 绿、preflight 里裸 node 跑 `ERR_MODULE_NOT_FOUND` 全红。
    script: 'node_modules/tsx/dist/cli.mjs',
    args: ['scripts/audit_ziwei_invariants.mjs', '--gate'],
  },
  {
    name: '八字确定性（同输入双跑 + 分项和=总分 + 八维一致）',
    script: 'node_modules/tsx/dist/cli.mjs',
    args: ['scripts/audit_bazi_determinism.mjs', '--gate'],
  },
  {
    name: '闸门覆盖率（有入口就必须被自动跑，或写明人工理由）',
    script: 'scripts/audit_gate_coverage.mjs',
    args: ['--gate'],
    env: { GATE_COVERAGE_OUT: path.join(EVID, 'gate_coverage.json') },
  },
  {
    name: '闸门反证（每个判定型闸门都要"会红"的证据）',
    script: 'scripts/audit_gate_evidence.mjs',
    args: ['--gate'],
    env: { GATE_EVIDENCE_OUT: path.join(EVID, 'gate_evidence.json') },
  },
  {
    /**
     * B4353 —— **前端调用 × 服务端路由**：客户端调一个不存在的端点时**不会报错**（404 被 catch 吃掉），
     * 只是数据永远是兜底值（B3749：`/api/geo/reverse` 恒 404 ⇒ 地名永远为空）。
     * 实测本仓缺口 0；基线 0（只许降，新增调用不存在的端点立刻红）。
     */
    name: '前端调用 × 服务端路由契约（缺口必须 0）',
    script: 'scripts/audit_client_api_contract.mjs',
    args: ['--gate'],
    env: { API_CONTRACT_EVIDENCE: path.join(EVID, 'client_api.json') },
  },
  {
    /**
     * B4355 —— **路由表精度**：`app.all('/api/*')` 这类 catch-all 一旦被当成"路由证据"，
     * 整张表就失去鉴别力（B4354 现场：外部扫描的 `/api/config` 被报成"本应用路由 4xx"）。
     * 判据：未知路径 0 命中 ｜ 抽样真实路由 0 漏命中 ｜ 表规模 ≥100 ｜ **`:id` 参数路由必须能匹配实例**。
     */
    name: '路由表精度（未知路径不许命中、参数路由必须命中）',
    script: 'scripts/audit_route_table_precision.mjs',
    args: ['--gate'],
    env: { ROUTE_PRECISION_EVIDENCE: path.join(EVID, 'route_precision.json') },
  },
  {
    /**
     * B4878 —— **落点开关一律走 `resolveOutPath`**（绝对路径可用）。
     * B4877b 实测：`path.join(ROOT, process.env.X_OUT || 'docs/…')` 在 Windows 下把绝对路径拼成
     * `D:
epo\C:\…` ⇒ `ENOENT`，于是"测试把证据指到 tmp"（B3897 证据隔离）只能传相对路径。
     * B4877 修 6 个、B4878 补 2 个 ⇒ 加闸门防第 9 个。
     * 判据：违规形 = `path.join(ROOT, process.env.X || '…')`；**安全形** = `process.env.X || path.join(ROOT, '…')`（env 优先）。
     */
    name: '落点开关（一律走 resolveOutPath，绝对路径可用）',
    script: 'scripts/audit_out_path_usage.mjs',
    args: ['--gate'],
    env: { OUT_PATH_EVIDENCE: path.join(EVID, 'out_path.json') },
  },
  {
    /**
     * B4880 —— **剥注释要单一真源**（`scripts/lib/comment_strip.mjs`）。
     * 仓里曾有 **7 处、3 种写法**，逐行版都漏掉行尾注释（`code(); // 说明`）。
     * 口径：`stripComments`（状态机，改长度）/ `stripCommentLines`（逐行置空，**行号不变**）按需选。
     * 豁免：实现文件 + 判据文件本身（B4880b：闸门抓到自己）。
     */
    name: '剥注释单一真源（不许内联 startsWith 判断）',
    script: 'scripts/audit_comment_strip_usage.mjs',
    args: ['--gate'],
    env: { COMMENT_STRIP_EVIDENCE: path.join(EVID, 'comment_strip.json') },
  },
  {
    /**
     * B4375 —— **图层构建的"两条链"必须等价**。
     * B4372/B4374 连续两批栽在同一处：构建函数只进构造链、`updateTerrain` 重建链漏掉 ⇒
     * "图层注册了、开关能点、真机恒空"。判据：每个 `buildXxx` 从 `updateTerrain` 出发必须**传递可达**，
     * 否则要在白名单里写明"为什么不重建"（现只放 `buildSkyDome`：纯静态几何）。
     */
    name: '图层构建一致性（构造链 vs updateTerrain 重建链）',
    script: 'scripts/audit_layer_build_parity.mjs',
    args: ['--gate'],
    env: {},
  },
  {
    /**
     * B4368 —— **运维开关必须在 `.env.example` 出现**。
     * 否则"能调什么"只存在于 commit 历史里（本批实测：B4173/B4325/B4350/B4356/B4358/B4359
     * 加的 8 个开关一个都没写；闸门第一跑还额外揪出 14 个更早的）。
     * 只扫运维开关族前缀（OVERPASS_/NDWI_/ELEVATION_/TERRARIUM_/DEM_/GEO_/TILE_），不把内部常量拖进来。
     */
    name: '运维开关文档（.env.example 必须覆盖）',
    script: 'scripts/audit_env_docs.mjs',
    args: ['--gate'],
    env: {},
  },
  {
    /**
     * B4388 —— **自报了但格式不对 = 没自报**，而且两处判据曾经不一致。
     *
     * 实测：`smoke_prod` 传的 `PROBE_NAME: 'smoke-prod-sweep'` 不含 `probe-` 前缀 ⇒ 当天 1,585 条 400 没被标探针；
     * 更严重的是 `server/request_context.ts` 用 `/^[A-Za-z0-9._-]{2,40}$/`（**任意名字**）⇒ `server_errors` 的
     * `req.probe` 可被任意请求头伪造 ⇒ `verify:prod` 第⑥条会忽略真错误。
     */
    name: '探针自报名约定（脚本自报 + 服务端两处一致）',
    script: 'scripts/audit_probe_name_convention.mjs',
    args: ['--gate'],
    env: { PROBE_NAME_EVIDENCE: path.join(EVID, 'probe_names.json') },
  },
  {
    name: '探针等待策略（内容级断言必须"等内容出现"）',
    script: 'scripts/audit_probe_wait_strategy.mjs',
    args: ['--gate'],
    env: { PROBE_WAIT_OUT: path.join(EVID, 'probe_wait.json') },
  },
  {
    /**
     * B4912 —— **探针 `deviceId` 必须以 `probe-` 开头**。
     *
     * `server/routes/history.ts` 的历史库保护里，实际常常只靠 `HISTORY_IGNORE_DEVICE_PREFIXES`（默认 `probe-`）
     * 起作用（令牌里的 userId 是 `u_…` 形态）。某个探针写成 `b3588-ui` 就会**真的写生产历史库**，且无报错。
     * 例外："就是要测落库"的探针必须自带临时隔离（`HISTORY_DATA_FILE`/`mkdtempSync` 等 ≥2 项）。
     */
    name: '探针设备 id 前缀（`probe-`，例外须临时隔离）',
    script: 'scripts/audit_probe_device_ids.mjs',
    args: ['--gate'],
  },
  {
    /**
     * B4972 —— **`tests/` 下每个目录都必须登记**（"全量回归"的真源）。
     * 由来：B4958–B4961 连续宣称"四片全量"，**漏了 `tests/batch_ming`**（第 2 次，B4883 记过）。
     * 根因是命名 —— "四片"让人以为"跑四片 = 跑全仓"，而实际有 5 个含测试的目录。
     */
    name: '测试目录清单（`tests/` 每目录要么跑要么豁免）',
    script: 'scripts/audit_test_dir_coverage.mjs',
    args: ['--gate'],
  },
  {
    /**
     * B4995 —— **history 行字段：要么被机器读，要么写明"只给人看"**。
     * 起因：B4993 加了 `medianClean` 结果判据没用它（B4994 才补）；
     * 同文件的 `degradedNames` 至今只给人看 —— 合理，但必须**写明**，否则下个会话会误判死/硬接。
     */
    name: 'history 字段登记（新字段必须写清"谁读它"）',
    script: 'scripts/audit_history_field_usage.mjs',
    args: ['--gate'],
  },
  {
    /**
     * B5080 —— **`npm run lint` 从不进 preflight**（0 errors 的闸门不存在）。
     *
     * 现场（2026-11-25）：`npm run lint` = **3,578 warnings / 0 errors**
     * （`any` 1,129、`unused-vars` 973、`no-restricted-syntax` 1,337……），而 17 步 preflight 里**没有 lint** ——
     * 靠 `tsc` 兜类型，但 `no-undef`/`no-unreachable`/`no-constant-condition` 与类型无关。
     * 口径：**errors>0 即红**；warnings 只拦失控（基线 4,000，留 12% 余量）——
     * 逼着改历史遗留会让闸门天天红，然后被关掉（B3860 白名单腐化同族）。
     */
    name: 'lint（errors 0 ｜ warnings 基线 4000）',
    script: 'scripts/audit_lint_errors.mjs',
    args: ['--gate'],
  },
  {
    /**
     * B5011 —— **被测试 import 的 shebang `.mjs` 必须是 LF**。
     * 现场：python 默认换行翻译把 `scripts/lib/surface_coverage.mjs` 改成 CRLF ⇒
     * 6 个 import 它的测试全部 "0 test / SyntaxError: Invalid or unexpected token"，
     * 而 `node --check` 一切正常 ⇒ **静默炸测试**（本批花了半小时定位）。
     */
    name: 'shebang .mjs 换行（CRLF 会让 vitest 报 SyntaxError）',
    script: 'scripts/audit_shebang_import_encoding.mjs',
    args: ['--gate'],
  },
  {
    /**
     * B5131 —— **子项目 `批命/` 的类型检查不在任何闸门里**。
     *
     * `grep 批命 scripts/preflight*.mjs` 为空；而 `批命` 是**独立部署**的 vite 工程
     * （`batch_ming` 有 262 个用例，但测的是源码行为，不保证它还能编译）。
     * ⇒ 它坏掉时只有"有人手动 `cd 批命 && npm run build`"才会发现（与 B5080 同族）。
     * 这里只跑 `tsc --noEmit`（**不产 dist**，约 5s）；完整 vite build 仍留给发布时。
     */
    name: '批命/ 类型检查（tsc --noEmit，不产 dist）',
    script: 'scripts/audit_batch_ming_typecheck.mjs',
    args: [],
  },
  {
    /**
     * **B5162 —— `批命/` 的 vite build 也不在任何闸门里。**
     *
     * B5131 只加了 `tsc --noEmit`，而 tsc 抓不到构建期问题：vite 配置写坏、
     * 入口/别名解析失败、资源缺失、插件报错。`批命` 是独立部署的子应用，
     * 坏了不会在主应用的门禁里显形。
     * 这里用系统临时目录做 outDir（不碰 `批命/dist`），实测约 15s。
     */
    name: '批命/ 构建（vite build → 临时目录，不碰 批命/dist）',
    script: 'scripts/audit_batch_ming_build.mjs',
    args: [],
  },
  {
    /**
     * B5546 —— **紫微几何恒等式**（B5544）：64 样例盘验证
     * 天梁恒在天相下一宫 / 武曲与天相宫距为偶数 / 红鸾天喜对宫。
     * 0.5s，进 preflight；反证由 tests/server/b5544 覆盖。
     */
    name: '紫微几何恒等式（64 盘）',
    script: 'scripts/oracle/check_ziwei_geometry.mjs',
    args: ['--gate', '--json'],
    env: { ZIWEI_GEOMETRY_EVIDENCE: path.join(EVID, 'ziwei_geometry.json') },
  },
  {
    /**
     * B5611 —— **八字基础表外部锚**：十干长生（起点/阳顺阴逆）+ 60 甲子纳音（60 键/30 名各 2 次/8 锚）。
     * 单盘自洽、整表抄错不报错，故必须外部锚。
     */
    name: '八字基础表外部锚（十干长生 / 60 甲子纳音）',
    script: 'node_modules/tsx/dist/cli.mjs',
    args: ['scripts/audit_bazi_table_invariants.mjs', '--gate'],
  },
  {
    /**
     * B5612 —— **风水/择日基础表外部锚**：二十四山三山成卦、山→卦、山五行 6 锚、
     * 黄道十二神顺序 + 6 黄神、建除十二神顺序（只判顺序不判档位）。
     */
    name: '风水/择日基础表外部锚（二十四山 / 黄道 / 建除）',
    script: 'node_modules/tsx/dist/cli.mjs',
    args: ['scripts/audit_zelri_table_invariants.mjs', '--gate'],
  },
  {
    /**
     * B5613 —— **七政 28 宿宿度外部锚**：28 宿顺序（角…轸）、各体系总跨
     * （360/360/360/359.50/365.25）、连续无重叠、宿主 ∈ 七政；零宽宿必须显式登记（J2000 觜宿）。
     */
    name: '七政 28 宿宿度外部锚（顺序 / 总跨 / 连续 / 宿主）',
    script: 'node_modules/tsx/dist/cli.mjs',
    args: ['scripts/audit_mansion_table_invariants.mjs', '--gate'],
  },
  {
    /**
     * B5619 —— **「山名→卦名」静默兜底闸门**（B3859/B5615–B5618 同族）。
     * 字面量兜底（`MOUNTAIN_TO_GUA[x] || '坎'`）必须：同行留痕（traceMountainFallback）
     * 或上方 3 行内写 `B5619 guarded` 说明；留痕调用点设下限防静默回退。纯静态 ~0.3s。
     */
    name: '山名→卦名兜底留痕（未登记即红）',
    script: 'scripts/audit_fengshui_gua_fallback.mjs',
    args: ['--gate'],
  },
  {
    /**
     * B5614 —— **六爻基础表外部锚**：八卦爻码/五行/卦符、8×8 全表、64 经典卦名↔上下卦、
     * 纳甲天干/内外卦纳支、六神顺序/日干起神、五行生克环（克 = 生∘生）。
     * 纯静态（~0.5s），反证由 tests/engine/b5614 覆盖。
     */
    name: '六爻基础表外部锚（八卦 / 64 卦 / 纳甲 / 六神）',
    script: 'node_modules/tsx/dist/cli.mjs',
    args: ['scripts/audit_liuyao_table_invariants.mjs', '--gate'],
  },
  {
    /**
     * B5527 —— **阴宅导出字段覆盖**（B5521 闸门）：真实报告 61 键 vs 导出源码；
     * 未登记的「不导出」键红。纯静态（~0.3s），进 preflight，与阳宅覆盖对称。
     */
    name: '阴宅导出字段覆盖（真实报告 61 键）',
    script: 'scripts/audit_yin_export_key_coverage.mjs',
    args: ['--gate', '--json'],
    env: { YIN_COVERAGE_EVIDENCE: path.join(EVID, 'yin_export_key_coverage.json') },
  },
  {
    /**
     * B5526 —— **阳宅导出覆盖**（B5524 闸门）：真跑 SSR（23 派 / 12 章），
     * 缺派 / 有 details 却落空 / `：true|false` / NaN 任一红。
     * 用真实报告 fixture；纯静态 + tsImport（~1s），进 preflight。
     */
    name: '阳宅导出覆盖（真实报告 SSR，23 派）',
    script: 'scripts/audit_yang_export_coverage.mjs',
    args: ['--gate', '--json'],
    env: { YANG_COVERAGE_EVIDENCE: path.join(EVID, 'yang_export_coverage.json') },
  },
  {
    /**
     * B5517 —— **显示层 NaN 风险**（B5515 清单 + B5516 豁免闸）。
     * 只允许 `SAFE_ALLOWLIST` 里的已分诊条目；新增 `?? 0` / `!= null` 拼单位即红。
     * 纯静态（114 文件，~0.3s），进 preflight；--gate 反证由 tests/server/b5516 覆盖。
     */
    name: '显示层 NaN 风险（仅允许已分诊豁免）',
    script: 'scripts/audit_display_nan_risks.mjs',
    args: ['--gate', '--json'],
    env: { DISPLAY_NAN_EVIDENCE: path.join(EVID, 'display_nan_risks.json') },
  },
  {
    /**
     * **B5274 —— 端点可达性**：前端零引用的端点必须逐条登记"为什么前端不调"
     * （旧版单体系 / 运维 / 程序化 / **已登记缺口**）。实测 34 端点里 15 个零引用，全部已分类。
     * 纯静态（~0.2s），进 preflight。
     */
    name: '端点可达性（前端零引用必须分类）',
    script: 'scripts/audit_api_client_orphans.mjs',
    args: ['--gate'],
  },
  {
    /**
     * **B5256 —— 探针可达性**：每个 `probe_*.mjs` 必须有入口（npm script / probe:panels / 文档），
     * 或在 `HISTORICAL` 白名单里写明"为什么可以不跑"。实测 121 个 probe 孤儿 0。
     * 纯静态（~0.1s），所以进 preflight。
     */
    name: '探针可达性（孤儿 0）',
    script: 'scripts/audit_probe_reachability.mjs',
    args: ['--gate'],
  },
  {
    /**
     * **B5265 —— UI 文本里的批次号**（引擎侧 B5264 已清零，组件侧另有 9 处）。
     * 纯静态扫 src/components 下的 .tsx（219 个文件，~0.2s），只认 JSX 文本节点与展示型 props，
     * 注释里的批次号不算。基线 0，出现即红。
     */
    name: 'UI 文本批次号泄漏（0 处）',
    script: 'scripts/audit_ui_batch_id_leak.mjs',
    args: ['--gate'],
  },
  {
    /**
     * **B5238 —— `--json` 出口的结构没有闸门（106 个脚本里只有 24 个被验过）。**
     *
     * 现场：`audit_json_outlet_coverage` 报 uncovered 74 / no-test 8；查下去发现 no-test **8 个全是
     * Playwright 浏览器探针**（人工跑，CI 不起浏览器）⇒ 混在一起会让"8 个没测"读起来像缺陷。
     * 现：`probe_*` 归 `manual-ok`，其余按 **棘轮 62 只许降**（新加 `--json` 请同时加 `JSON.parse` 断言）。
     */
    name: '--json 出口覆盖棘轮（probe_* 归人工）',
    script: 'scripts/audit_json_outlet_coverage.mjs',
    args: ['--gate'],
  },
  {
    /**
     * **B5235 —— 查询参数"读了却没用"**  {
    /**
     * **B5235 —— 查询参数"读了却没用"**（B5004 `radiusKm` / B5234 `omit` 同族：参数被接受但没被满足）。
     * 负结论：当前 **0 处**（75 个 server 侧 .ts）—— 上锁防回潮。
     */
    name: '查询参数读了就要用（0 处死参数）',
    script: 'scripts/audit_query_params_used.mjs',
    args: ['--gate'],
  },
  {
    /**
     * **B5233 —— 巡检的 `na` 必须"可翻"或"写明为什么永远翻不了"。**
     *
     * 现场：summary 读 `na 9` 像"9 项坏掉"，而 `audit:warm-engine-cache` + `audit:warm-yin-cache`
     * 两条命令就把 na 9 变 5 —— **"还没轮到"和"不可能轮到"混在一个计数里**。
     * 闸门盲区（本批自己踩到）：部分 na code 来自 `scripts/lib/*.mjs`（`level:'na', code:'…'`），
     * 只扫巡检会漏 5 个却照样 ✅。
     */
    name: '巡检 na 注册表（每个 na 都能回答"怎么翻"或"为什么永远翻不了"）',
    script: 'scripts/audit_patrol_na_registry.mjs',
    args: ['--gate'],
  },
  {
    /**
     * **B5197 —— `docs/外部依赖与待办_20261127.md` 的数字必须与实测同步。**
     *
     * 现场（B5185）：一页纸 ⑦ 写 112MB/21 文件，第二天实测 87MB/19；⑤ 写"可清理 32.1MB"，
     * 而工具口径实测"可淘汰 0 个 0MB"。**静态文档挡不住漂移** ⇒ 让闸门每天比一次（~0.1s，纯本地）。
     */
    name: '外部待办页数字同步（历史库/日志/assets）',
    script: 'scripts/audit_external_todo_sync.mjs',
    args: [],
  },
  {
    /**
     * B5132 —— **热路径性能预算的唯一判据没有任何自动入口**。
     *
     * `tests/engine/yin_performance_benchmark.test.ts`（`evaluateXuePoint ≤25ms` / `ringMean ≤2ms` /
     * `computePointFacing ≤12ms` …）被主跑排除（B718：全量并发下阈值中位数超额）；
     * `vitest.perf.config.ts`（B1412）为它开了专项通道，但**全仓无人引用** ⇒ 七天不跑也没人知道。
     * 这里独占跑专项通道（实测 ~5s，不写产物）；它**不能**与全量并发（那正是被排除的原因）。
     */
    name: '热路径性能预算（专项通道 vitest.perf.config.ts）',
    script: 'scripts/audit_perf_budget.mjs',
    args: [],
  },
  {
    /**
     * B5576 —— **闸门脚本不许把证据写进仓库**。
     *
     * 实测：`b5292` / `b3842` / `b3843` / `b4346` 四支闸门被 `npm test` 真执行，
     * 却把墙钟时间写进 `docs/evidence/` 下**已跟踪**的文件 ⇒ 每跑一次测试 `git status` 就脏，
     * "工作区保持干净"这条验收被静默破坏。判据：写 `docs/` 必须有 env 覆盖（`evidenceDir()`），
     * 或进白名单并给理由；白名单失效（不再写 docs）也报红。静态扫描 331 支脚本，~0.4s。
     */
    name: '证据写入范围（闸门不许写仓库）',
    script: 'scripts/audit_evidence_write_scope.mjs',
    args: ['--gate'],
  },
  {
    /**
     * B5578/B5579 —— **三类报告导出正文的显示泄漏**（SSR，需 tsx，实测 ~37s：命理真编译 + 两套真实夹具）。
     *
     * 命理 23 章的导出 HTML 只有浏览器探针看屏幕文本，导出正文没有判据；
     * 阳宅/阴宅各有覆盖闸，命理这一侧是空的（B5325 的 5 个 `[object Object]` 只在导出里可见）。
     * 判据：`[object Object]` / `NaN` / `Infinity` / `undefined` / `\uFFFD` 一律红；非占位章 <40 字也算空壳。
     */
    name: '风水两链一致性（导出 vs 打印/PDF）',
    script: 'node_modules/tsx/dist/cli.mjs',
    args: ['scripts/audit_export_parity.mjs', '--gate'],
  },
  {
    name: '命理导出字段覆盖（105 键：有出口或已登记）',
    script: 'scripts/audit_mingli_export_key_coverage.mjs',
    args: ['--gate'],
  },
  {
    name: '枚举映射覆盖（7 对闭合 union ↔ 中文映射）',
    script: 'scripts/audit_enum_label_coverage.mjs',
    args: ['--gate'],
  },
  {
    name: '导出正文（三类 46 章无泄漏/无空壳）',
    script: 'node_modules/tsx/dist/cli.mjs',
    args: ['scripts/audit_export_text_leaks.mjs', '--gate'],
  },
];

let failed = 0;
for (const s of STEPS) {
  try {
    const out = execFileSync(process.execPath, [s.script, ...s.args], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      // B5576：**预检是跑闸门，不是更新证据** —— 所有子步骤的证据一律进 `tests/fixtures/_audit_b4030`，
      // 否则每跑一次 preflight 都改写仓库内已跟踪的 `docs/evidence/_tmp_b*.json`（墙钟变了），
      // "工作区干净"就永远做不到。（人工更新证据时去掉这个变量单跑脚本。）
      env: { ...process.env, XMSY_EVIDENCE_DIR: EVID, ...(s.env ?? {}) },
    });
    const first = String(out).split('\n').map((l) => l.trim()).find((l) => l.length > 0) ?? '';
    console.log(`  ✓ ${s.name}：${first.slice(0, 110)}`);
  } catch (e) {
    failed += 1;
    const out = String(e?.stdout ?? '') + String(e?.stderr ?? '');
    console.error(`  ✗ ${s.name} 未通过：`);
    for (const l of out.split('\n').filter(Boolean).slice(0, 10)) console.error(`     ${l}`);
  }
}

if (failed > 0) {
  console.error(`代码卫生：${failed}/${STEPS.length} 条未通过`);
  process.exit(1);
}
console.log(`代码卫生：${STEPS.length}/${STEPS.length} 条通过`);
