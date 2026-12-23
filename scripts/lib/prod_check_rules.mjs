/**
 * B3614 — 部署自证用到的**可单测规则**
 * （多数是纯函数；`portListening` 需要真网络，见 B3632）
 */
import net from 'node:net';

/**
 * 已知良性服务端日志行：扫描器打畸形路径时，B3596 起只留一行 `[uri] 400 malformed path`。
 * 那是"别人在扫我"的记录，不是我们的故障 —— 若不排除，检查会永远红。
 */
const BENIGN_PATTERNS = [
  /^\[uri\] 400 malformed path/,
];

/**
 * B4805 —— **上游 LLM 故障 ≠ 我们的 bug**（部署自证要把两者分开，否则红线会被训练成"忽略"）。
 *
 * 现场（2026-11-20 的 `server_errors`）：5 条全是
 * `Verification Error: LLMError: LLM API 请求失败（HTTP 402）：Make a single top-up …`
 * —— 免费模型额度用尽（运维要签到），**不是本仓代码缺陷**。
 * 而 `verify:prod` 第⑥条只排除了"畸形路径 400"（B3596）与探针归因（B3694）：
 * 真实用户在用 AI 阐释/核验时撞上额度耗尽，就会把发布门禁打红（B3764 的同一类误报）。
 *
 * 判据（**必须同时**出现"LLM 报错标记"与"HTTP 状态"才豁免，绝不按裸状态码放行）：
 *   - 上游 401/402/403/429/5xx（含 `LLM API 请求失败（HTTP n）`）⇒ 计入 `upstream`；
 *   - 其它一切（含 `Chat API Error: TypeError…`、含裸 `402` 的业务日志）⇒ 仍算真实错误（从严）。
 */
const UPSTREAM_LLM_PATTERNS = [
  /LLMError[^\n]*HTTP\s*(?:401|402|403|429|5\d\d)/i,
  /LLM API 请求失败（HTTP\s*(?:401|402|403|429|5\d\d)/,
  /LLM\s*(?:API\s*)?(?:上游|upstream)[^\n]*(?:401|402|403|429|5\d\d)/i,
  // B4807：**状态码是 200 也要能认**（上游回了一整页 HTML / 不是 SSE 的流）
  /LLM\s*(?:上游)?\s*返回非\s*(?:JSON|SSE)/i,
];

/** 是否是"上游 LLM 故障"（额度/鉴权/限流/上游 5xx）——**不是**我们的代码缺陷 */
export function isUpstreamLlmRow(text) {
  const t = String(text || '');
  return UPSTREAM_LLM_PATTERNS.some((re) => re.test(t));
}

export function isBenignErrorRow(text) {
  const t = String(text || '');
  return BENIGN_PATTERNS.some((re) => re.test(t));
}

/** 从日志行里挑出"最近 N 毫秒内的真实错误"（良性行单独计数，便于输出说明） */
/**
 * B4805b —— **归类必须看整行，不是只看 `text`**。
 *
 * 现场：`server_errors` 行形如 `{ ts, pid, text: 'Verification Error:', extra: 'LLMError: …（HTTP 402）…' }`
 * —— 上游信息在 **`extra`** 里。只读 `text` 时，2026-11-20 那 5 条 402 **一条都认不出来**
 * （本批锁 ⑤ 用真实日志复算时当场暴露：`all402.length === 0`）。
 */
export function rowText(row) {
  return String(row?.text ?? '') + '\n' + String(row?.extra ?? '');
}

export function splitRecentErrors(rows, cutoffMs) {
  const recentAll = (Array.isArray(rows) ? rows : []).filter((r) => (r?.ts || 0) >= cutoffMs);
  const notProbe = recentAll.filter((r) => !isProbeAttributedRow(r));
  const real = notProbe.filter((r) => !isBenignErrorRow(rowText(r)) && !isUpstreamLlmRow(rowText(r)));
  /** B4805：上游 LLM 故障单独一桶（**只在非探针行里数**，探针触发的上游故障不算进任何桶的"真实"） */
  const upstream = notProbe.filter((r) => !isBenignErrorRow(rowText(r)) && isUpstreamLlmRow(rowText(r)));
  return {
    real,
    upstream,
    benign: recentAll.length - real.length - upstream.length,
    total: recentAll.length,
  };
}

/**
 * B3764 — **"上一代进程崩过" 与 "当前进程还在出错" 是两件事**。
 *
 * 由来（2026-10-26 线上真实中断）：发布时 `EADDRINUSE`（本机代理的一条出站连接恰好占了
 * 本地端口 3000）→ 进程退出 → 站点下线。修好重启后，`verify:prod` 第 ⑥ 条**仍然红**
 * —— 因为窗口里还躺着那次崩溃的记录。于是"修好"和"没修好"在门禁上长得一样，
 * 每次修复后的复验都要白等 10 分钟，久而久之就会有人（我）习惯性忽略这条红线。
 *
 * 判据：日志行带 `pid`（B3764 起落盘）。`pid === 当前进程` → 现役错误，判失败；
 * `pid` 存在且不等于当前 pid → 上一代进程的遗留（已被本次重启终结），**只提示不判失败**。
 * **没有 `pid` 的旧行（历史格式）一律算现役**（默认从严，绝不用这条机制藏问题）。
 */
export function splitRecentErrorsByProcess(rows, cutoffMs, currentPid, options = {}) {
  const strict = options.strictMissingPid !== false; // 缺 pid → 算现役（从严）
  const base = splitRecentErrors(rows, cutoffMs);
  const cur = Number.isFinite(Number(currentPid)) && Number(currentPid) > 0 ? Number(currentPid) : null;
  const current = [];
  const previous = [];
  for (const r of base.real) {
    const pid = Number(r?.pid);
    if (cur !== null && Number.isFinite(pid) && pid > 0 && pid !== cur) previous.push(r);
    else if (cur !== null && !Number.isFinite(pid) && !strict) previous.push(r);
    else current.push(r);
  }
  return { current, previous, benign: base.benign, upstream: base.upstream, total: base.total };
}

/**
 * B3694：**我自己的验收探针不许把自己的发布门禁打红**。
 *
 * 由来（2026-10-25）：用探针账号对生产跑端到端验证（真实 `/api/analyze` 产物 → `/api/interpret`），
 * 故意发两个缺字段请求 → 服务端如实回 500 并落盘 → `verify:prod` 第 ⑥ 条立刻变红。
 * 闸门是对的（那两条确实是 500），但它分不清"我的探针"和"真实用户"。
 *
 * 判据（**只认明确归因**，B3694 起 `server_errors` 行带 `req.userId/deviceId/probe`）：
 *   - `req.probe === true`（落盘时已按探针账号/设备前缀/无头浏览器判定）→ 忽略；
 *   - 或 `req.userId` 命中探针账号、`req.deviceId` 以 `probe-` 开头 → 忽略；
 *   - **没有 `req` 字段（归因不到）→ 一律算真实错误**（默认从严，绝不用这条机制藏问题）。
 */
export function isProbeAttributedRow(row, probeUserIds = ['u_mv1yg78j_ip1kp9tu'], probeDevicePrefixes = ['probe-']) {
  const req = row?.req;
  if (!req || typeof req !== 'object') return false;
  if (req.probe === true) return true;
  if (typeof req.userId === 'string' && probeUserIds.includes(req.userId)) return true;
  if (typeof req.deviceId === 'string' && probeDevicePrefixes.some((p) => p && req.deviceId.startsWith(p))) return true;
  return false;
}

/**
 * B3622：什么算"源码"——**与构建输入同一套口径**（`check_build_freshness.CODE_COMMIT_PATHS`）。
 *
 * 演进史（都是我自己的假警报）：
 *   ① B3614 首版拿普通 HEAD 比 → 发布尾部那条 `chore: 同步构建产物`（只改 dist/index.html/public/sw.js）
 *      让 HEAD 前进 → 每次正常发布都判"跑的是旧代码"；
 *   ② 改成"除 dist/index.html/public/sw.js 之外的一切" → **docs/ 与 AGENTS.md 的提交又让它假红**
 *      （B3621 只改了台账与 AGENTS，构建产物完全没变，却被判陈旧）。
 * 结论：只有**真正进构建的路径**才算源码 —— 直接复用新鲜度闸门那份清单，避免两处漂移。
 */
// B3624：**会进产物的脚本**也算源码输入 —— `scripts/inject_sw_version.ts` 直接决定 `public/sw.js`
// 的 CACHE_NAME（改了它却不重建 = 老客户端继续命中旧缓存）；纯运维脚本（restart/verify/audit…）不算。
export const BUILD_SCRIPTS = ['scripts/inject_sw_version.ts', 'scripts/css_color_mix_fix.mjs'];
export const CODE_COMMIT_PATHS = ['src', 'server', 'server.ts', 'vite.config.ts', 'package.json', 'package-lock.json', ...BUILD_SCRIPTS];
export const SOURCE_HEAD_EXCLUDES = ['.', ':!dist', ':!index.html', ':!public/sw.js'];

/** git log 只认「最后一次代码提交」（docs/产物提交都不算） */
export function sourceHeadArgs() {
  return ['log', '-1', '--format=%h', '--abbrev=8', '--', ...CODE_COMMIT_PATHS];
}

/** 从 buildId 里取出 git hash 段（`75b2e060` / `75b2e060-d-mvlxxx`） */
export function extractBuildHash(buildId) {
  const m = /^([0-9a-f]{7,40})(?:-d-[0-9a-z]+)?$/i.exec(String(buildId || '').trim());
  return m ? m[1].toLowerCase() : '';
}

/**
 * build 是否 **不早于** 最后一次代码提交。
 *
 * B3622 第二版教训：只做"前缀相等"也不够 —— 发布流程是「提交代码 → build（buildId=当时 HEAD）
 * → 重启 → 提交产物/台账」，于是 buildId 往往**比最后一次代码提交新**（后者停在代码那次）。
 * 正确的判定与新鲜度闸门一致：`build hash` 等于或**是 code head 的后代**都算当前代码。
 *
 * 纯函数只判"相等"，祖先后代关系需要 git —— 由调用方用 `git merge-base --is-ancestor` 决定。
 */
export function buildIdMatchesHead(buildId, head) {
  const b = extractBuildHash(buildId);
  const h = String(head || '').trim().toLowerCase();
  if (!b || !h) return false;
  return b === h;
}

/** 需要跑 git 祖先判定时的参数（build hash 是否 code head 的后代） */
export function ancestryArgs(codeHead, buildHash) {
  return ['merge-base', '--is-ancestor', codeHead, buildHash];
}

/**
 * B3632 — 「端口上有没有进程在听」：**连接优先**，bind 兜底。
 *
 * 原实现只做 `bind(port, '0.0.0.0')` 看是否 EADDRINUSE。实测（Windows）：
 *   · 生产 3000 绑 0.0.0.0 → bind 得 EADDRINUSE（能判对）
 *   · 但只绑 IPv6 通配 `::` 的服务，`bind 0.0.0.0` **成功**（判成"没人听"）—— 假阴性
 * 本平台的 `::` 与 `0.0.0.0` 可以并存，所以 bind 单测不足以回答"有没有人在听"。
 * 现在先真连 127.0.0.1 / ::1（600ms 超时，连上即算有进程），再退回 bind 判断
 * （有些环境出站连接被策略拦住时，bind 仍能反映占用）。
 * 语义要求：**宁可判"有人在听"**（拒绝动手，静态安全），也不要在有人在听时判"站点已下线"。
 */
export async function portListening(port, opts = {}) {
  const timeoutMs = opts.timeoutMs ?? 600;
  const tryConnect = (host) => new Promise((resolve) => {
    const sock = net.connect({ port, host });
    let settled = false;
    const done = (v) => {
      if (settled) return;
      settled = true;
      try { sock.destroy(); } catch { /* 忽略 */ }
      resolve(v);
    };
    sock.setTimeout(timeoutMs, () => done(false));
    sock.once('connect', () => done(true));
    sock.once('error', () => done(false));
  });
  if (await tryConnect('127.0.0.1')) return true;
  if (await tryConnect('::1')) return true;
  return await new Promise((resolve) => {
    const srv = net.createServer();
    srv.once('error', (err) => resolve(err?.code === 'EADDRINUSE'));
    srv.once('listening', () => srv.close(() => resolve(false)));
    srv.listen(port, '0.0.0.0');
  });
}
