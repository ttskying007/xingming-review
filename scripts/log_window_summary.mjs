/**
 * B3570 — 日志窗一行命令出「真实用户 vs 我自己的探针」报告（AGENTS §〇.7 的常规职责）
 *
 * 由来：每次做日志驱动迭代，我都要现写一段 python 才能回答三个问题：
 *   ① 这些 4xx/5xx 是**真实用户**还是**我自己的探针**（`ip=127.0.0.1` / `ua=node`）？
 *   ② 错误是否**集中在某个时间窗**（区分"整体故障"与"单通道故障"——B3564 就是靠这个定案的）？
 *   ③ 最慢的请求是谁？
 * 这些规则以前每次重写、口径还可能不一致（B3563 差点把探针 500 当成线上故障）。抽成脚本固定口径。
 *
 * 用法：
 *   node scripts/log_window_summary.mjs                 # 默认今天
 *   node scripts/log_window_summary.mjs 20261021 20261023
 *   node scripts/log_window_summary.mjs --json          # 机读
 * 数据：server/data/user_activity-YYYYMMDD.jsonl（缺失的日期跳过；支持 .gz 归档）
 */
import { createReadStream, existsSync, readdirSync, readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { createGunzip } from 'node:zlib';
import { join, resolve } from 'node:path';
import { isUpstreamLlmRow, rowText } from './lib/prod_check_rules.mjs'; // B4806：上游 LLM 故障要能与本仓错误分开

/**
 * B3947：**未知参数必须显式报错**。
 * 由来：B3946 我按直觉传了 `--hours 12`，被 `filter(a => !a.startsWith('--'))` 静默吞掉，
 * 脚本只打印标题、没有任何数据 —— **看起来像"今天没有日志"**。
 * 静默忽略未知参数 = 把"我用错了"伪装成"没有数据"。
 */
const KNOWN_FLAGS = new Set(['--json', '--help', '--profile']);
const unknownFlags = process.argv.slice(2).filter((a) => a.startsWith('--') && !KNOWN_FLAGS.has(a));
if (unknownFlags.length > 0) {
  console.error(`✗ 未知参数：${unknownFlags.join(' ')}`);
  console.error('用法：node scripts/log_window_summary.mjs [YYYYMMDD] [YYYYMMDD] [--json] [--profile]');
  console.error('  --profile  只输出**真实用户画像**（按 type=request + 排除探针/扫描器），供下游脚本直接用');
  console.error('  · 参数是**位置日期**，不是 --hours（按日聚合，不做滑动窗口）');
  process.exit(2);
}
const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const asJson = process.argv.includes('--json');
/**
 * B4189 — `--profile`：**把"真实用户画像"做进工具**。
 *
 * 由来：B4185 我漏了 `type === 'request'`、B4188 我又漏了 `isScanner` ——
 * **连续两批"自己从零写统计"**，于是连续两次得到虚高的"真实用户数"，
 * 而正确的过滤逻辑**本来就写在本文件里**（`isScanner` / `isProbe` / `type === 'request'`）。
 *
 * 这个开关输出的就是"真实用户"那一份：状态码分布、路径 Top、UA Top、慢请求 Top、405/401 的 UA×日期分布
 * —— 以后要画像直接 `node scripts/log_window_summary.mjs --profile`，**不要另写脚本**。
 */
const profileOnly = process.argv.includes('--profile');
const DATA_DIR = process.env.ACTIVITY_LOG_DIR ?? resolve(process.cwd(), 'server', 'data');

/**
 * B4974 —— **日志窗必须能看到已归档的日期**。
 *
 * 现场（B4973 收口时）：`b4307` / `b4348` 等 6 个"日志窗"锁在 `tests/server` 整片里红，
 * 而它们读的是**固定历史日期**（`20261111`）；那个文件已被 `npm run logs:retention`
 * 压到 `server/data/log-archive/user_activity-20261111.jsonl.gz`，
 * 而本脚本只查 `DATA_DIR`（`server/data/`）⇒ `existsSync` 全 false ⇒ **0 请求** ⇒ 断言全红。
 *
 * 处置：按「明文 → 同目录 `.gz` → `log-archive/` 明文 → `log-archive/`.gz」顺序找，
 * 返回**真实路径**（带 `.gz` 也照原样返回，由 `readJsonl` 解压）。
 */
const ARCHIVE_DIR = join(DATA_DIR, 'log-archive');
function resolveLogFile(name) {
  const candidates = [join(DATA_DIR, name), join(DATA_DIR, `${name}.gz`), join(ARCHIVE_DIR, name), join(ARCHIVE_DIR, `${name}.gz`)];
  return candidates.find((p) => existsSync(p)) ?? null;
}

const today = new Date();
const fmt = (d) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;

/**
 * B4461 —— **日期参数写错会静默返回"没有数据"**（B3947 同族，第二次）。
 *
 * 实测（2026-11-16）：`node scripts/log_window_summary.mjs 2026-11-16 2026-11-17` 只打印标题、
 * 一行数据都没有 —— 因为文件名是 `user_activity-20261116.jsonl`，而 `from` 里带着连字符，
 * `dateRange()` 用 `slice(0,4)` 拼出 `2026-` 之类的无效日期，循环直接空转。
 * 后果比"报错"危险得多：**看起来像"今天没有真实用户"**。
 *
 * 现规则：接受 `YYYYMMDD` / `YYYY-MM-DD` / `YYYY/MM/DD`（去掉非数字后必须 8 位且是真实日历日），
 * 否则 **exit 2 + 用法**；区间内**一个日志文件都没有**时打印显式警告（含目录与文件样例），
 * 不让人把"路径/日期写错"读成"没有数据"。
 */
const normalizeDay = (raw) => {
  const digits = String(raw ?? '').replace(/[^0-9]/g, '');
  if (digits.length !== 8) return null;
  const y = Number(digits.slice(0, 4));
  const m = Number(digits.slice(4, 6));
  const d = Number(digits.slice(6, 8));
  if (!(y >= 2000 && y <= 2100) || !(m >= 1 && m <= 12) || !(d >= 1 && d <= 31)) return null;
  const probe = new Date(Date.UTC(y, m - 1, d));
  // 回读校验：4 月 31 日这类"范围合法但不存在"的日期必须拒绝（B4394 同口径）
  if (probe.getUTCFullYear() !== y || probe.getUTCMonth() !== m - 1 || probe.getUTCDate() !== d) return null;
  return digits;
};
const from = normalizeDay(args[0] ?? fmt(today));
const to = normalizeDay(args[1] ?? args[0] ?? fmt(today));
if (!from || !to) {
  console.error(`✗ 日期参数无法识别：${args.slice(0, 2).join(' ') || '(空)'}`);
  console.error('用法：node scripts/log_window_summary.mjs [YYYYMMDD] [YYYYMMDD] [--json] [--profile]');
  console.error('  接受的写法：20261116 / 2026-11-16 / 2026/11/16（必须真实存在的日历日）');
  process.exit(2);
}
if (from > to) {
  console.error(`✗ 起始日期晚于结束日期：${from} > ${to}`);
  process.exit(2);
}

/** 逐行读 JSONL（自动识别 .gz） */
async function* readJsonl(file) {
  /**
   * B4974 —— **显式 `.gz` 后缀也要能读**（`logs:retention` 把 >7 天的日志压进 `log-archive/`，
   * 那里的文件名就带 `.gz`；旧实现只认"明文或 `file.gz`"两种，传进来带 `.gz` 时
   * `existsSync('x.gz')` 为真走明文分支 ⇒ 把 gz 当成文本读 ⇒ 0 行）。
   */
  const stream = file.endsWith('.gz')
    ? (existsSync(file) ? createReadStream(file).pipe(createGunzip()) : createReadStream(`${file}.gz`).pipe(createGunzip()))
    : existsSync(file)
      ? createReadStream(file)
      : createReadStream(`${file}.gz`).pipe(createGunzip());
  const rl = createInterface({ input: stream, crlfDelay: Infinity });
  for await (const line of rl) {
    const t = line.trim();
    if (!t.startsWith('{')) continue;
    try { yield JSON.parse(t); } catch { /* 坏行跳过 */ }
  }
}

/**
 * B3688 — **探针识别不能按 IP 判断**（本部署下真实用户也是 127.0.0.1）
 *
 * 由来：2026-10-25 用旧规则跑出「真实用户 0」，而翻原始行发现
 * `userId = u_13738318316`（手机号派生 = 真人账号）在 10-22/23/24 都有请求，
 * 只是它们从**本机反代/隧道**进来 → `ip=127.0.0.1` → 被当成“我自己的探针”而隐形。
 * 后果：日报会说“没有真实用户”，而事实上是**分类器把用户藏了**（比漏报更危险）。
 *
 * 新口径（按“谁在发请求”而不是“从哪个地址来”）：
 *   - 脚本：ua 为 node/curl/python-requests/undici/axios/Go-http-client…（无浏览器指纹）
 *   - 无头浏览器：ua 含 `HeadlessChrome`（Playwright 探针）
 *   - 探针账号：userId 命中 `LOG_PROBE_USER_IDS`（默认「探针账号 u_mv1yg78j_ip1kp9tu」）
 *   - 其余含 `Mozilla/5.0` 的 → **真实用户**（哪怕是 127.0.0.1）
 * 可用 `LOG_PROBE_USER_IDS`（逗号分隔）覆盖探针账号列表。
 */
const PROBE_USER_IDS = new Set(
  String(process.env.LOG_PROBE_USER_IDS ?? 'u_mv1yg78j_ip1kp9tu')
    .split(',').map((s) => s.trim()).filter(Boolean),
);
/**
 * B4347 —— **我们自己的服务端 UA 也是"探针"**。
 *
 * 现场（2026-11-11 日志窗）：`502 POST /api/geo/overpass-proxy ×110` 被统计成**真实用户错误**，
 * 而这 110 条的 UA 是 `xingming-analysis/1.0 (osm proxy)` —— 那是 `dem_client` 在 **Node 侧**出站时
 * 自己打的 UA（服务端内部调用），`userId` 往往是引擎线程所用的探针账号，**不是外部用户**。
 * 原判据只认 node/curl/python 等通用脚本 UA ⇒ 把我们自己的 UA 放进了"真实用户"桶，
 * 于是"真实用户 502 很多"这个结论是**假的**（同一时段外部浏览器 UA 的 overpass 502 只有 19 条）。
 */
/**
 * **B5236 —— `probe-` 前缀的 UA 也是"我自己的探针"。**
 *
 * B5169 起全部审计脚本都自报 `user-agent: probe-xxx`（`scripts/lib/probe_headers.mjs`），
 * 但本文件只认 `node|curl|undici…` ⇒ **我自己的探测被算进"真实用户 400/401"**
 * （B5168 同族：我们自己的审计把真实用户 401 从 1 喂到 7；本轮实测 5 条里 2 条是 `probe-b5234`）。
 */
const SCRIPT_UA = /^(node|curl\/|wget\/|python-requests|python-urllib|axios|undici|Go-http-client|java\/|okhttp|libwww|xingming-analysis\/|probe-|probe\/)/i;

/** 是否为“我自己的探针”（脚本 / 无头浏览器 / 探针账号）——**不看 IP** */
const isProbe = (r) => {
  const ua = String(r?.ua ?? '').trim();
  const uid = String(r?.userId ?? '');
  if (!ua || SCRIPT_UA.test(ua)) return true;          // 空 UA 也是脚本（浏览器一定带 UA）
  if (/HeadlessChrome/i.test(ua)) return true;
  if (PROBE_USER_IDS.has(uid)) return true;
  // B4348：自解释的探针路径（`probe_b3709` 的 `PROBE_SELFTEST` 用）——
  // 不该被当成“真实路由 404”或“扫描器”。
  if (/^\/api\/__selftest/i.test(String(r?.path ?? '').split(' ').pop() ?? '')) return true;
  return false;
};

/**
 * B3570：**第三类流量 = 互联网扫描器**。
 * 由来：脚本第一版把"非探针"都算真实用户，结果 10-22 的 `/api/session/reset_password` 401 ×10、
 * `/api/session/properties` 401 ×9 被当成用户行为。查 UA 才发现是
 * `metabase-cve-2026-72898-detect/1.0 (benign detection probes only)`，
 * 来自 212.231.226.20 / 14.232.208.138 / IPv6 等公网地址 —— **这些路由我们根本没有**（401/404 只是兜底）。
 * 不分出来，"真实用户错误率"会被彻底污染。
 */
/**
 * B4621 —— 补两类自报扫描器：
 * ① `WebSiphon/next-0.1`：自报扫描器，实测同 UA 的 13 条被归扫描器、2 条（打 `/api/license/pay/orders`）却被算成"真实 400"；
 * ② 模板占位探测 `$%7B…%7D`（如 `/api/history$%7Bn%7D`）：本应用没有这种路由。
 */
const SCANNER_UA = /(detect|scanner|scan|nmap|masscan|zgrab|sqlmap|nikto|nuclei|java\/|libwww|metabase-cve|websiphon)/i;
/**
 * B3806：**路径证据**要覆盖"别的产品的 API"——2026-10-27 实测有 11 条"真实请求"其实是扫描器：
 * `/api/v1/repos/search`（Gitea）、`/api/_content`（Payload CMS）、`/api/trpc`（tRPC）、
 * `/api/schema`、`/api/auth/callback`（NextAuth）——它们带浏览器 UA 且都拿 401/404，
 * 被算成"真实用户"会让"今天有没有人用"这个数失真。
 * 判据仍是**路径**（B3692 优先级：路径证据 > 自报扫描器 UA > 脚本 UA > 浏览器 UA）。
 */
/**
 * B4069 — **扫描器路径要覆盖"别的产品"的 API**。
 *
 * 实测（2026-11-08）：12 条真实用户判定里，`/api/actuator/env`×2、`/api/config`×2、`/api/env`×2、
 * `/api/v1/config`×2、`/api/v2/config`×2、`/api/`×2 —— 全是**Spring Boot 漏洞探测**，
 * 但 UA 是浏览器（`Mozilla/5.0 (Windows NT 10.0…)`）、IP 各异（34.38.x / 167.99.x …）⇒ 被判成"真实用户"。
 *
 * 根因：原正则的 `actuator` 只匹配**路径开头**（`/actuator/…`），而扫描器打的是 `/api/actuator/…`。
 * 现补：`api/actuator`、`api/(v\d/)?(config|env)`、`api/$`（探 `/api/` 本身）。
 * **口径**：这些路径在本仓都没有对应路由（`/api/config`/`/api/env` 不存在）⇒ 计扫描器不会误伤真实用户。
 * **实测修正效果**：扫描器 1 → **13**、真实 28 → **16**（IP 7 → 4），真实用户当日**零错误**。
 *
 * B4099 续：11-09 又冒出 10 条 401 扫描器（`/api/download`、`/api/swagger.json`、`/api/docker/config`、
 * `/api/v1/openapi.json`、`/api/redis`、`/api/v1/namespaces/kube-system/…`、`/api/v1/models`、`/api/gql`）
 * ⇒ 再补一批。**"补一版漏一版"不是办法** ⇒ 同批加了「未登记路径 Top」提示（见 summary 输出），
 *    下次新探测一出现就能看见，不必靠人翻日志。
 * **实测（11-09）**：扫描器 5→**17**、真实 23→**13**（IP 6→5）、真实错误 401×10 → **0**。
 */
export const SCANNER_PATH = /^\/(\.env|\.git|wp-|phpmyadmin|actuator|vendor\/phpunit|graphql|api\/session\/|api\/auth\.json|api\/\.env|api\/v1\/auto_login|api\/v1\/repos|api\/v2\/cmdb|api\/sonicos|api\/gql|api\/trpc|api\/_content|api\/schema|api\/auth\/callback|api\/auth$|api\/graphql|api\/actuator|api\/(v\d\/)?(config|env)|api\/$|api\/(v\d\/)?(download|docker|swagger|openapi|redis|models|gql|mongo)|api\/swagger-ui|api\/v\d\/namespaces|api\/action$|api\/revalidate$|api\/login$|api\/user$|api\/usage\/stats$|api\/v1\/monitor\/messages$|api\/system\/|api\/v1\/system\/|api\/(v\d\/)?(settings|keys)(\/|$)|api\/account(\/|$)|api\/\d+\/(config|settings)(\/|$))/i;
export const SCANNER_DOTFILE = /^\/api\/\.[A-Za-z0-9_.-]+/;

/**
 * B4820 —— **本地敏感文件探测**（`/api/local_claude.py`、`/api/non_writer.py`、`/api/credentials.json` …）。
 *
 * 现场（2026-11-21 真实用户窗 6 条里有 3 条）：这三个路径都是 `401`，UA 伪装成 `Mozilla/5.0 (Windows NT 10.0…)`
 * ⇒ **UA 判据无效**，只能靠结构。
 *
 * 结构特征：`/api/<单段>.<敏感扩展>`。本应用带扩展名的 `/api` 路由**只有多段瓦片**
 * （`/api/tiles/osm/:z/:x/:y.png` 等 4 条）⇒ "单段 + 敏感扩展" 不可能是真实路由。
 * 写成**窄形状**（不含 `png`/`ts`/`js`，且 `[^/]+` 只匹配单段），避免把瓦片或前端资源误判。
 */
export const SCANNER_SENSITIVE_FILE = /^\/api\/[^/]+\.(?:py|json|env|ya?ml|ini|conf|cfg|bak|old|sql|log|txt|pem|key|crt|csr|sh|bat|ps1|php|rb|pl)$/i;

/**
 * B4362 —— **点文件探测**（`/api/.flaskenv`、`/api/.git/config` …）单独一条判据。
 *
 * 现场（2026-11-13 03:10–04:44 修复后窗口）：非探针请求 129 条、错误只有 1 条 ——
 * `401 GET /api/.flaskenv`（Flask 漏洞扫描）。清单式 `SCANNER_PATH` 每版都漏一两个（B4099 已补 3 版），
 * 而“点文件”是**结构特征**不是名词：本应用没有任何以 `.` 开头的 `/api` 路由。
 */
/**
 * B5090 —— **版本化 API 探测**（`/api/v1/check-version`、`/api/v2/about` …）单独一条**结构**判据。
 *
 * 现场（2026-11-25 真实用户窗 110 条）：两条被列进「清单外路径」——
 * `401 GET /api/v2/about`、`401 GET /api/v1/check-version`，UA 伪装 `Mozilla/5.0 (Macintosh; Intel Mac OS X 12_2)`、
 * 无 referer；同一对路径在 curl UA 下也出现（那两条已按 UA 归探针）。
 *
 * 结构特征：**本应用没有任何 `/api/v<N>/` 路由**（`grep "'/api/v[0-9]"` 在 `server/`+`src/` 为空）⇒
 * 任何 `/api/v<数字>/…` 都不可能是我们的接口。
 * 清单式清单已补过 4 批（B4239/B4301/B4621/本条），仍每次漏一两个 —— **结构判据一次就够**。
 *
 * 与 `SCANNER_PATH` 里那些**具名** `api/v1/xxx` 条目不冲突：那些仍需要（万一将来真的有了 `/api/v1/`，
 * 具名条目还能继续拦住同前缀的扫描）。本规则是**兜底**，不是替代。
 */
export const SCANNER_VERSIONED = /^\/api\/v\d+\//i;

const isScanner = (r) => {
  const ua = String(r?.ua ?? '');
  const path = String(r?.path ?? '').split(' ').pop() ?? '';
  // B4621：模板占位探测（`%7B` / `${`）—— 本应用没有这种路由；用字符串判断，避开正则转义
  const templateProbe = path.indexOf('%7B') >= 0 || path.indexOf('${') >= 0;
  return SCANNER_UA.test(ua) || SCANNER_PATH.test(path) || SCANNER_DOTFILE.test(path)
    || SCANNER_SENSITIVE_FILE.test(path) || SCANNER_VERSIONED.test(path) || templateProbe;
};
/**
 * B4307 — 从**源码**读出本应用声明过的 `/api/...` 路由，编译成匹配器。
 *
 * 只读 `server.ts` 与 `server/routes/*.ts`（路由的唯二装配点）；匹配 `app|router.<method>('/api/...')`。
 * 形如 `/api/history/:id` 的参数段转成 `[^/]+`；`*` 转成 `[^/]*`。
 * **读不到就返回空数组**（调用方会打印提示，口径退回 B4099 的旧行为，不静默改变结论）。
 * `LWS_ROOT` 可覆盖仓库根（**只给反证演练用**：指向空目录 ⇒ 路由表为空）。
 */
/**
 * B4355 —— 实现已抽到 `scripts/lib/app_routes.mjs`（无副作用，可被工具/测试直接 import）。
 * 这里保留同名导出，避免既有调用方与锁失效；**不要再复制一份正则**（B4348/B4354 两次 bug 都源于复制）。
 */
import { buildAppRouteMatchers as buildAppRouteMatchersImpl } from './lib/app_routes.mjs';
import { aggregateByBuild, aggregateByEndpointBuild, detectBuildDrift, formatBuildDrift } from './lib/build_drift.mjs';   // B4894-B4896：构建漂移单一真源
export const buildAppRouteMatchers = buildAppRouteMatchersImpl;
const dateRange = () => {
  const out = [];
  const a = new Date(Number(from.slice(0, 4)), Number(from.slice(4, 6)) - 1, Number(from.slice(6, 8)));
  const b = new Date(Number(to.slice(0, 4)), Number(to.slice(4, 6)) - 1, Number(to.slice(6, 8)));
  for (let d = a; d <= b; d = new Date(d.getTime() + 86400000)) out.push(fmt(d));
  return out;
};

/**
 * B3571：同样汇总 `server_errors-YYYY-MM-DD.jsonl`（B3498 起 console.error 落盘）。
 * 这类日志与 user_activity 互补：前者是"服务端自己喊疼"（含栈），后者是"请求事实"。
 * 特别标出 `uncaughtException` / `unhandledRejection`（进程级事件，必须人工看）。
 */
async function summarizeServerErrors(day) {
  const base = resolveLogFile(`server_errors-${day.slice(0, 4)}-${day.slice(4, 6)}-${day.slice(6, 8)}.jsonl`);
  if (!base) return null;
  /**
   * B4806 —— **上游 LLM 故障（额度/鉴权/限流/上游 5xx）与本仓错误分开列**。
   *
   * 现场：这类行的 `text` 只有 `Verification Error:`，真正的 `LLMError …（HTTP 402）` 在 **`extra`** 里。
   * 于是日志窗把它们和"verify 里我们自己的 TypeError"混成一组 `Verification Error: ×5`，
   * 读者会当成"核验功能坏了"（B4805 同一条：归类必须看整行）。
   */
  const groups = new Map();
  let fatal = [];
  for await (const r of readJsonl(base)) {
    const text = String(r?.text ?? '').trim();
    const full = rowText(r).trim();
    const isUpstream = isUpstreamLlmRow(full);
    const head = text.split('\n')[0].slice(0, 80) || '(empty)';
    const key = (isUpstream ? '[上游LLM] ' : '') + head;
    const g = groups.get(key) ?? { key, n: 0, first: r?.ts ?? 0, last: r?.ts ?? 0, upstream: isUpstream, sample: '' };
    if (isUpstream && !g.sample) g.sample = full.replace(/\s+/g, ' ').slice(0, 120);
    g.n++;
    g.first = Math.min(g.first, r?.ts ?? g.first);
    g.last = Math.max(g.last, r?.ts ?? g.last);
    groups.set(key, g);
    if (/uncaughtException|unhandledRejection/.test(text)) {
      fatal.push({
        at: r?.ts ? new Date(r.ts).toISOString() : null,
        kind: text.replace(/^\[/, '').replace(/\]$/, ''),
        detail: String(r?.extra ?? '').split('\n').slice(0, 2).join(' / ').slice(0, 160),
      });
    }
  }
  return {
    day,
    total: [...groups.values()].reduce((a, g) => a + g.n, 0),
    upstreamTotal: [...groups.values()].filter((g) => g.upstream).reduce((a, g) => a + g.n, 0),
    groups: [...groups.values()].sort((a, b) => b.n - a.n).slice(0, 8).map((g) => ({
      message: g.key, count: g.n, upstream: !!g.upstream, sample: g.sample || '',
      first: g.first ? new Date(g.first).toISOString() : null,
      last: g.last ? new Date(g.last).toISOString() : null,
    })),
    fatal,
  };
}

const days = [];
for (const day of dateRange()) {
  const base = resolveLogFile(`user_activity-${day}.jsonl`);
  const errBase = resolveLogFile(`server_errors-${day.slice(0, 4)}-${day.slice(4, 6)}-${day.slice(6, 8)}.jsonl`);
  // B3571：**只有服务端错误日志、没有行为日志**的日期也要出（否则"服务端自己喊疼"的那天会被整段吞掉）
  const hasActivity = !!base;
  const hasErrors = !!errBase;
  if (!hasActivity && !hasErrors) continue;
  let total = 0;
  const reqs = [];
  if (hasActivity) {
    for await (const r of readJsonl(base)) {
      total++;
      if (r?.type === 'request') reqs.push(r);
    }
  }
  // B3688：**路径证据优先于 UA**。`curl` 本身是脚本（探针），但 `curl` 打 `/.env` 就是扫描器；
  // 若先判探针，这类扫描会从"扫描器"里消失（首版就是这样把 `curl /.env` 算成我的探针）。
  const appRouteMatchers = buildAppRouteMatchers();
  const isAppRoute = (p) => appRouteMatchers.some((x) => x.re.test(p));
  /**
   * B4348 —— **对“写路由”发 GET 的外部探测 = 扫描器**（用我们自己的路由表判方法，不硬编码路径）。
   *
   * 现场（2026-11-12）：外部 IP `174.138.10.15` 用浏览器 UA、无 referer，对
   * `/api/auth/session|redeem|register|login|claim-device|verify/send`、`/api/audit/fallbacks` 发 **GET**，
   * 全部 404（这些路由只接受 POST）⇒ 被算成“真实用户 404”。
   * 真实浏览器不会对写路由发 GET ⇒ 按扫描器计；**反证**：同路径的 POST 仍算真实。
   */
  const methodMismatch = (r) => {
    const raw = String(r?.path ?? '');
    const method = raw.split(' ')[0];
    /**
     * B4354 —— **必须剥 query 再匹配**（否则这条判据对"带 ? 的探测"完全失效）。
     *
     * 现场（2026-11-12 20:50 一轮探测）：`GET /api/calculate?…`、`GET /api/fengshui/yin?…` 全部 401，
     * 却被算进「本应用路由 4xx（看是否未登录/校验失败）」—— 原因是路由正则 `^/api/calculate$`
     * 不含 query，带 `?` 的路径匹配不到 ⇒ `hits.length === 0` ⇒ 提前 `return false`（判据静默失效）。
     */
    const path = (raw.split(' ').pop() ?? '').split('?')[0];
    if (!path?.startsWith('/api/')) return false;
    const hits = appRouteMatchers.filter((x) => x.re.test(path));
    if (hits.length === 0) return false;          // 不在路由表 ⇒ 不归这条判据管
    return !hits.some((x) => x.method === 'ALL' || x.method === method);
  };
  // B4348：方法不匹配的 GET 也归扫描器（见 `methodMismatch` 注释）
  /**
   * B4354c —— **UA 证据优先于"方法不匹配"的启发式**。
   *
   * 现场（`b3570` 锁1）：一条 `ua=node` 的 `GET /api/analyze` 500 被算成**扫描器**，
   * 因为 `/api/analyze` 只注册 POST（B4348 的"对写路由发 GET = 探测"），
   * 而这条本来是我们**自己的脚本**（UA 已明确指向探针）。
   * ⇒ 顺序改为：先认 UA 探针，再谈方法不匹配；路径类扫描器证据（`SCANNER_PATH`）仍在 `isScanner` 里优先。
   */
  const isScannerOrMismatch = (r) => isScanner(r)
    || (!isProbe(r) && methodMismatch(r) && String(r?.path ?? '').split(' ')[0] === 'GET');
  /**
   * B4348d —— **探测簇**：同一**外部** IP 对 ≥3 个不同 `/api/` 路径发 GET、全部无 referer 且全部 4xx。
   *
   * 由来（2026-11-12）：`174.138.10.15` 用浏览器 UA 依次打
   * `/api/auth/session|redeem|register|login|claim-device|verify/send`、`/api/audit/fallbacks`、
   * `/api/license/pay/orders`、`/api/v2/about` —— 单条看都"像是真实 404/400"，
   * 合起来是**同一次探测**（该 IP 的最后一条 `GET /api/license/pay/orders` 方法匹配，`methodMismatch` 抓不到）。
   *
   * 边界：**只对非回环 IP 聚类** —— 本部署真实用户经本机反代/隧道进来，`req.ip` 也是 127.0.0.1（B3688），
   * 把回环也聚类会把真人全扫掉。
   */
  const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1', 'localhost']);
  const probeIpClusters = (() => {
    const byIp = new Map();
    for (const r of reqs) {
      // 收集阶段**不排除**已判扫描器的行：簇的判据是"这个 IP 的整体行为"，
      // 若先按单条判据剔除，`174.138.10.15` 就只剩 1 个路径（pay/orders）⇒ 永不聚类（首版就是这样）。
      const ip = String(r?.ip ?? '');
      if (!ip || LOOPBACK.has(ip)) continue;
      if (isProbe(r)) continue;      // 已是探针（UA 证据）就不用再聚类，别把自家脚本算成外部探测
      const [method, path] = [String(r?.path ?? '').split(' ')[0], String(r?.path ?? '').split(' ').pop()];
      if (method !== 'GET' || !path.startsWith('/api/')) continue;
      if (r?.referer) continue;                                 // 浏览器导航一定带 referer
      if (!(typeof r?.status === 'number' && r.status >= 400 && r.status < 500)) continue;
      const g = byIp.get(ip) ?? { rows: [], paths: new Set() };
      g.rows.push(r); g.paths.add(path);
      byIp.set(ip, g);
    }
    const out = [];
    for (const [ip, g] of byIp) if (g.paths.size >= 3) out.push({ ip, count: g.rows.length, paths: [...g.paths] });
    return out;
  })();
  const clusterIps = new Set(probeIpClusters.map((c) => c.ip));
  const isClusterRow = (r) => clusterIps.has(String(r?.ip ?? ''));
  const scanner = reqs.filter((r) => isScannerOrMismatch(r) || isClusterRow(r));
  const probe = reqs.filter((r) => !isScannerOrMismatch(r) && !isClusterRow(r) && isProbe(r));
  const real = reqs.filter((r) => !isScannerOrMismatch(r) && !isClusterRow(r) && !isProbe(r));
  const status = {};
  for (const r of real) status[r?.status ?? 'unknown'] = (status[r?.status ?? 'unknown'] ?? 0) + 1;
  const errs = real.filter((r) => typeof r?.status === 'number' && r.status >= 400);
  const byKey = {};
  for (const r of errs) {
    const k = `${r.status} ${String(r.path).split('?')[0]}`;
    byKey[k] = (byKey[k] ?? 0) + 1;
  }
  // 5xx 时间聚集：相邻 5xx 间隔 >5 分钟即视为新簇（B3564 的取证口径）
  const fives = real.filter((r) => typeof r?.status === 'number' && r.status >= 500).sort((a, b) => a.ts - b.ts);
  const clusters = [];
  for (const r of fives) {
    const last = clusters[clusters.length - 1];
    if (last && r.ts - last.end <= 5 * 60_000) { last.end = r.ts; last.n++; }
    else clusters.push({ start: r.ts, end: r.ts, n: 1 });
  }
  const slow = [...real].sort((a, b) => (b.durationMs ?? 0) - (a.durationMs ?? 0)).slice(0, 5)
    .map((r) => ({ ms: r.durationMs, status: r.status, path: String(r.path).split('?')[0] }));
  const serverErrors = await summarizeServerErrors(day);
  /**
   * B4099 — **"未登记路径 Top"**：`/api/*` 里**没被 SCANNER_PATH 命中**的 401/404 请求。
   *
   * 动机：扫描器路径清单已经补了 3 版（B4069 → B4099a → B4099b），**每版都是"从日志里发现漏了"**。
   * 这条把发现动作自动化：新探测一出现就出现在 Top 里，不必靠人翻日志。
   * 若某个路径其实是**本应用的真实路由**（不该判扫描器），也在这里暴露 ⇒ 避免误伤。
   */
  /**
   * B4354 —— 4xx 统计**按来源分桶**：真实用户 / 探针与扫描器。
   *
   * 现场（2026-11-12）：外部 IP `195.178.110.18` 对 `/api/input-draft`、`/api/license/passages/generated`
   * 发 GET 得到 401，被列进「本应用路由 4xx（看是否未登录/校验失败）」——而它**不是我们的用户**，
   * 真实用户那条 401 一条都没有。混在一起会让人去查"登录态是不是坏了"。
   */
  const isRealRow = (r) => realSet.has(r);
  const collect4xx = (rows) => rows
    .filter((r) => {
      const p = String(r?.path ?? '').split(' ').pop() ?? '';
      // B4348：方法不匹配的 GET（已归扫描器）**不再进"清单外"提示** —— 否则会诱人去补 SCANNER_PATH
      if (methodMismatch(r)) return false;
      // B4362：**点文件探测已归扫描器** ⇒ 不再进“清单外”提示（之前只判 SCANNER_PATH，口径不一致）
      if (SCANNER_DOTFILE.test(p)) return false;
      // B4820：本地敏感文件探测（`/api/x.py` / `/api/credentials.json`）同样已归扫描器
      if (SCANNER_SENSITIVE_FILE.test(p)) return false;
      // B4621：模板占位探测（`%7B` / `${`）也已归扫描器 ⇒ 同样不进"清单外"提示（与 isScanner 口径一致）
      if (p.indexOf('%7B') >= 0 || p.indexOf('${') >= 0) return false;
      return p.startsWith('/api/') && (r.status === 401 || r.status === 404) && !SCANNER_PATH.test(p);
    })
    .reduce((m, r) => {
      const k = `${r.status} ${String(r.path).split(' ').pop().split('?')[0]}`;
      m[k] = (m[k] ?? 0) + 1; return m;
    }, {});
  const realSet = new Set(real);
  /**
   * B5090b —— **提示里的字与判据必须一致**。
   * 打印文案写的是「未被 `SCANNER_PATH` 命中、也不在本应用路由表」——而旧代码把 `scanner` 行也算进来，
   * 于是**已经命中的**版本探测（`/api/v2/about`）照样被点名「多半该补扫描器清单」，方向被带歪。
   * 现拆两条：
   * - `unregistered`（真实用户）：真·清单外 ⇒ 提示「该补扫描器清单」；
   * - `scannerUnregistered`（扫描器）：已归扫描器但**路径仍是清单外** ⇒ 若出现即「清单该扩了」，
   *   保留 B4099「清单外自动暴露」的保证，但不再混进真实用户的结论。
   */
  const unregistered = collect4xx(real);
  const scannerUnregistered = collect4xx(scanner);
  /**
   * B4307 — 「未登记路径」要**先扣掉本应用自己的路由**，否则它会误报成"该补扫描器清单"。
   *
   * 实测（2026-11-11）：`401 POST /api/fengshui/yin`×2 被这条提示点名，而它**是我们自己的路由**——
   * 两条都是探针（`userId=anonymous`，一条 UA 里带 `probe`，一条伪装成 Chrome/120），
   * 未带令牌所以 401。分不清"清单漏了扫描器"与"自家路由未认证"，提示就会把注意力引到错误方向。
   *
   * 判据：把 `server.ts` + `server/routes/*.ts` 里声明的 `/api/...` 路由编译成匹配器，
   * 命中者进 `appRoute4xx`（"自家路由 4xx，看是否未登录/校验失败"），未命中者才是 `unregistered`（真清单外）。
   * 路由表读不到时**退回旧行为**并打印提示（不静默改变口径）。
   */
  const split4xx = (obj) => {
    const mine = {}, foreign = {};
    for (const [k, v] of Object.entries(obj)) {
      const p = k.split(' ').slice(1).join(' ');
      (isAppRoute(p) ? mine : foreign)[k] = v;
    }
    const top = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 8);
    return { mine: top(mine), foreign: top(foreign) };
  };
  const split = split4xx(unregistered);
  const unregisteredTop = split.foreign;
  const scannerUnregisteredTop = split4xx(scannerUnregistered).foreign;
  /**
   * B4354 —— **"本应用路由 4xx"只统计真实用户**（探针/扫描器另外报数）。
   * 用"来源分别 collect4xx"而不是"再按行反查"，避免行身份比较带来的漏洞。
   */
  const onlyMine = (obj) => Object.entries(obj)
    .filter(([k]) => isAppRoute(k.split(' ').slice(1).join(' ')))
    .sort((a, b) => b[1] - a[1]).slice(0, 8);
  const appRoute4xxTop = onlyMine(collect4xx(real));
  /**
   * B4354b —— **401/404 后面有没有恢复**，比"有多少条 401"更有意义。
   *
   * 现场（2026-11-11）：`401 POST /api/fengshui/yin`×2 之后 **同 IP 立刻 `POST /api/auth/login` 200
   * + `POST /api/fengshui/yin` 200** —— 属于"令牌过期 → 换发 → 重试成功"，不是事故。
   * 把它们和"一直 401 到结束"混在一起，会让读者去查"登录是不是坏了"。
   */
  const sortedReqs = [...reqs].sort((a, b) => (a.ts ?? 0) - (b.ts ?? 0));
  const recoveredKeys = new Set();
  for (const r of real) {
    if (r.status !== 401 && r.status !== 404) continue;
    const path = String(r.path).split(' ').pop().split('?')[0];
    if (!isAppRoute(path)) continue;
    const ok = sortedReqs.some((o) => o.ts > r.ts && o.ts - r.ts <= 60_000
      && o.ip === r.ip && typeof o.status === 'number' && o.status >= 200 && o.status < 300);
    if (ok) recoveredKeys.add(`${r.status} ${path}`);
  }
  const appRoute4xxRecovered = appRoute4xxTop.filter(([k]) => recoveredKeys.has(k))
    .map(([k, v]) => [`${k}（随后 60s 内同 IP 有 2xx）`, v]);
  const appRoute4xxUnrecovered = appRoute4xxTop.filter(([k]) => !recoveredKeys.has(k));
  appRoute4xxTop.length = 0;
  appRoute4xxTop.push(...appRoute4xxUnrecovered);
  const appRoute4xxNoise = onlyMine(collect4xx([...scanner, ...probe]));
  days.push({
    unregisteredTop,
    scannerUnregisteredTop,
    /** B4307：本应用路由的 401/404（不是"该补扫描器清单"，而是未经认证/校验失败） */
    appRoute4xxTop,
    appRoute4xxRecovered,   // B4354b：401/404 但随后 60s 内同 IP 恢复（不是事故）
    appRoute4xxNoise,       // B4354：探针/扫描器触发的份（只报数）
    appRouteTableSize: appRouteMatchers.length,
    day, serverErrors, total, requests: reqs.length,
    probeRequests: probe.length, scannerRequests: scanner.length, realRequests: real.length,
    /** B4189：`--profile` 用的原始行（与 realRequests 同一份） */
    realRows: real,
    scannerTop: Object.entries(scanner.reduce((m, r) => {
      const k = String(r?.ua ?? '').slice(0, 40) || '(no ua)';
      m[k] = (m[k] ?? 0) + 1; return m;
    }, {})).sort((a, b) => b[1] - a[1]).slice(0, 3),
    realIps: new Set(real.map((r) => r.ip)).size,
    /**
     * B4892 —— **真实请求按构建分布**（B4890 的痛点：`overpass-proxy p50=25s` 是旧构建，
     * 混在一起会被读成"当前回归"）。旧行没有 `buildId`（B4891 之前）⇒ 记 `unknown`。
     */
    /**
     * B4894 —— 按构建聚合（**单一真源** `scripts/lib/build_drift.mjs` 的 `aggregateByBuild`）：
     * 原来只给计数，无法与 `audit:failing-endpoints --by-build` 共用"漂移"判据。
     * 现在同日**也给出 p50**，并直接用 `detectBuildDrift` 算漂移（阈值两边一致）。
     */
    /** B4894：**当天**真实请求按构建聚合（含 p50）+ 漂移（单一真源） */
    ...(() => {
      const byBuild = aggregateByBuild(real);
      /**
       * B4895 —— **漂移必须按 (端点, 构建) 分组**。
       * B4894 用 `endpoint: 'REAL'` 占位 ⇒ 输出里所有项都叫 "REAL"，**看不出是哪个端点变慢**。
       */
      const byEpBuild = aggregateByEndpointBuild(real);
      return {
        buildDistribution: byBuild.map((b) => [b.buildId, b.n]),
        buildP50: byBuild,
        buildDrift: detectBuildDrift(byEpBuild),
      };
    })(),
    /** B4348d：探测簇（外部 IP × ≥3 个不同 `/api/` 路径 × GET × 无 referer × 全 4xx） */
    scannerIpClusters: probeIpClusters.map((c) => ({ ip: c.ip, count: c.count, paths: c.paths.slice(0, 8) })),
    status, errorTop: Object.entries(byKey).sort((a, b) => b[1] - a[1]).slice(0, 6),
    fiveClusters: clusters.map((c) => ({
      from: new Date(c.start).toISOString(), to: new Date(c.end).toISOString(), n: c.n,
      minutes: Math.round((c.end - c.start) / 60000),
    })),
    slowest: slow,
  });
}

if (profileOnly) {
  /**
   * B4189 — **真实用户画像**（一次算全，替代"临时写脚本"）。
   *
   * 输出：总量 / 状态码 / 路径 Top / UA Top / UA×日期（405、401 分开）/ 慢请求 Top。
   * 过滤与主报表**完全同一套**（`type==='request'` + `!isScanner` + `!isProbe`）。
   */
  const real = days.flatMap((d) => d.realRows ?? []);
  const status = {};
  const pathTop = {};
  const uaTop = {};
  const uaByDay = {};
  for (const r of real) {
    status[r?.status ?? 'unknown'] = (status[r?.status ?? 'unknown'] ?? 0) + 1;
    const p = String(r?.path ?? '').split('?')[0];
    pathTop[p] = (pathTop[p] ?? 0) + 1;
    const ua = String(r?.ua ?? '').slice(0, 22);
    uaTop[ua] = (uaTop[ua] ?? 0) + 1;
    if (r?.status === 405 || r?.status === 401) {
      const key = `${r.status}`;
      const day = new Date(Number(r.ts)).toISOString().slice(5, 10);
      (uaByDay[key] ??= {});
      const kk = `${ua} @ ${day}`;
      uaByDay[key][kk] = (uaByDay[key][kk] ?? 0) + 1;
    }
  }
  const top = (obj, n = 8) => Object.entries(obj).sort((a, b) => b[1] - a[1]).slice(0, n);
  const slow = [...real].filter((r) => typeof r?.durationMs === 'number')
    .sort((a, b) => b.durationMs - a.durationMs).slice(0, 8)
    .map((r) => ({ ms: r.durationMs, status: r.status, path: String(r.path).split('?')[0], ua: String(r.ua ?? '').slice(0, 18) }));
  console.log(`== 真实用户画像（${from}–${to}） 请求 ${real.length} 条`);
  console.log('   状态码：' + Object.entries(status).sort().map(([k, v]) => `${k}×${v}`).join('  '));
  console.log('   路径 Top：' + top(pathTop).map(([k, v]) => `${v}× ${k}`).join(' ｜ '));
  console.log('   UA Top：' + top(uaTop, 5).map(([k, v]) => `${v}× ${k || '(空)'}`).join(' ｜ '));
  for (const [code, m] of Object.entries(uaByDay)) {
    console.log(`   ${code} 的 UA×日期：` + Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `${v}× ${k}`).join(' ｜ '));
  }
  console.log('   最慢 Top：' + (slow.length ? slow.map((s) => `${s.ms}ms ${s.status} ${s.path}`).join(' ｜ ') : '(无)'));
  console.log('   说明：过滤口径与主报表完全一致（type=request + 非扫描器 + 非探针）—— **不要另写临时脚本**（B4185/B4188 两次漏过滤的教训）。');
} else if (asJson) {
  console.log(JSON.stringify({ dataDir: DATA_DIR, from, to, days }, null, 2));
} else {
  console.log(`日志目录：${DATA_DIR}   区间：${from}–${to}`);
  /**
   * B4461：**"一个文件都没有"必须说出来**。否则唯一可见的线索是"什么都没打印"，
   * 而它既可能是"没有流量"，也可能是"日期/目录写错"（本批就是后者）。
   */
  if (days.length === 0) {
    const names = dateRange();
    console.log(`   ⚠ 区间内没有任何日志文件（检查 ${DATA_DIR} 下是否存在 `
      + `user_activity-${names[0]}.jsonl(.gz) … user_activity-${names[names.length - 1]}.jsonl(.gz)）`);
  }
  for (const d of days) {
    console.log(`
== ${d.day}  总行 ${d.total}  请求 ${d.requests} ｜ 探针 ${d.probeRequests} ｜ 扫描器 ${d.scannerRequests} ｜ 真实 ${d.realRequests}（IP ${d.realIps}）`);
    if (d.scannerTop.length) console.log('   扫描器 Top：' + d.scannerTop.map(([k, v]) => `${k}×${v}`).join(' ｜ '));
    // B4348d：探测簇要说出来（判据是行为，不该只留一个数字）
    for (const c of d.scannerIpClusters ?? []) {
      console.log(`   探测簇：${c.ip} ${c.count} 条 / ${c.paths.length}+ 路径（GET·无 referer·全 4xx）→ 归扫描器`);
    }
    console.log('   真实状态码：' + Object.entries(d.status).sort((a, b) => String(a[0]).localeCompare(String(b[0]))).map(([k, v]) => `${k}×${v}`).join('  '));
    if (d.errorTop.length) console.log('   错误 Top：' + d.errorTop.map(([k, v]) => `${k}×${v}`).join(' ｜ '));
    /**
     * B4892/B4897 —— 构建分布：**只要有真实请求就打印**（不是只在 >1 个构建时）。
     *
     * 首版条件 `length > 1 || [0][0] !== 'unknown'` ⇒ **单构建 unknown 时静默**
     * （11-21 的 112 条全是 `unknown`，人看不到"日志还没升级到 B4891+"这件事）。
     * 现在：**全 unknown 时明确标注原因**，其余照常列。
     */
    if (d.buildDistribution.length > 0) {
      const dist = d.buildDistribution.map(([k, v]) => `${k}×${v}`).join(' ｜ ');
      const allUnknown = d.buildDistribution.length === 1 && d.buildDistribution[0][0] === 'unknown';
      console.log('   构建分布：' + dist + (allUnknown ? '（全 unknown：该日日志未含 buildId，B4891 之前的行）' : ''));
      /**
       * B4896 —— **`buildDrift` 也要打印**（B3813：加了字段没人读 = 0 消费者）。
       * 它之前在 JSON 里，人类读的路径上看不到 —— 而这是"哪个端点在哪个构建上变慢"的唯一答案。
       */
      const driftLine = formatBuildDrift(d.buildDrift);
      if (driftLine) console.log('   ⚠ 构建漂移（同端点跨构建）：' + driftLine);
    }
    if (d.unregisteredTop?.length) {
      console.log('   ⚠ 清单外路径（**真实用户**的 401/404、未被扫描器判据命中、也不在本应用路由表 —— 多半该补扫描器清单）：'
        + d.unregisteredTop.map(([k, v]) => `${k}×${v}`).join(' ｜ '));
    }
    // B5090b：已归扫描器、但**路径仍在清单外** ⇒ 清单该扩了（B4099 的"自动暴露"保留在这里）
    if (d.scannerUnregisteredTop?.length) {
      console.log('   · 扫描器已识别但路径在清单外（该扩清单；只报数不改结论）：'
        + d.scannerUnregisteredTop.map(([k, v]) => `${k}×${v}`).join(' ｜ '));
    }
    if (d.appRoute4xxNoise?.length) {
      console.log('   · 同上但来自**探针/扫描器**（不是登录坏了，只报数）：'
        + d.appRoute4xxNoise.map(([k, v]) => `${k}×${v}`).join(' ｜ '));
    }
    if (d.appRoute4xxTop?.length) {
      console.log('   · 本应用路由 4xx（不是清单问题：看是否未登录/校验失败/资源不存在）：'
        + d.appRoute4xxTop.map(([k, v]) => `${k}×${v}`).join(' ｜ '));
    }
    if (d.appRoute4xxRecovered?.length) {
      console.log('   ✓ 本应用路由 4xx 但**已恢复**（随后 60s 内同 IP 有 2xx，不是事故）：'
        + d.appRoute4xxRecovered.map(([k, v]) => `${k}×${v}`).join(' ｜ '));
    }
    if (d.appRoute4xxNoise?.length) {
      console.log('   · 本应用路由 4xx（来自**探针/扫描器**，只报数；不代表登录坏了）：'
        + d.appRoute4xxNoise.map(([k, v]) => `${k}×${v}`).join(' ｜ '));
    }
    if (!d.appRouteTableSize) {
      console.log('   （提示：未能读到本应用路由表 ⇒ 上面的"清单外路径"未做自家路由扣除）');
    }
    for (const c of d.fiveClusters) console.log(`   5xx 聚集：${c.from} → ${c.to}（${c.n} 次 / ${c.minutes} 分钟）`);
    if (d.slowest.length) console.log('   最慢：' + d.slowest.map((s) => `${s.ms}ms ${s.status} ${s.path}`).join(' ｜ '));
    if (d.serverErrors) {
      console.log(`   服务端错误日志：${d.serverErrors.total} 条`
        + (d.serverErrors.upstreamTotal > 0
          ? `（其中 **上游 LLM 故障 ${d.serverErrors.upstreamTotal} 条** —— 额度/鉴权/限流，非本仓代码）`
          : ''));
      for (const g of d.serverErrors.groups) {
        console.log(`      ${String(g.count).padStart(3)}× ${g.message}`
          + (g.sample ? `\n            例：${g.sample}` : ''));
      }
      for (const f of d.serverErrors.fatal) console.log(`      ⚠ ${f.kind} @ ${f.at} ｜ ${f.detail}`);
    }
  }
  console.log('\n提醒：`探针` = 脚本 UA（node/curl/…）、无头浏览器（HeadlessChrome）或探针账号；');
  console.log('      **不看 IP** —— 本部署真实用户经本机反代/隧道进来，ip 同样是 127.0.0.1（B3688）。');
}
