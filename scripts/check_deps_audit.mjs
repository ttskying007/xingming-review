/**
 * B3687 — 依赖安全门禁（把 "npm audit = 0" 从"今天做到了"变成"每天都会被告知"）
 *
 * 由来：2026-10-25 一天之内把 `npm audit` 从 8 项（high 4）压到 **0**（B3685/B3686），
 * 但**没有任何机制阻止它悄悄涨回去** —— 一次 `npm i` 拉进新传递依赖就够了。
 * 口径（AGENTS 已写）：**门禁要按命令跑，不靠记性**。
 *
 * 判据：
 *   critical > 0 → 失败
 *   high     > 0 → 失败
 *   moderate > 0 → **只提示**（传递依赖，可能一时没有可用修复版；提示足矣）
 *   低危（info/low）→ 只提示
 *
 * 离线容忍：`npm audit` 需要访问 registry。网络不可用时**不判失败**（打印"跳过"），
 * 否则离线/受限网络下每个批次都会被一条与自己无关的网络问题卡住。
 * 需要严格模式时：`AUDIT_STRICT_NETWORK=1` 让网络失败也算失败。
 * 需要临时跳过：`PREFLIGHT_SKIP_AUDIT=1`。
 *
 * 可测性：`AUDIT_JSON_FILE=<path>` 直接读一份 audit JSON（锁用假 JSON 跑真逻辑，不联网）。
 *
 * 用法：
 *   node scripts/check_deps_audit.mjs           # 人类可读
 *   node scripts/check_deps_audit.mjs --json    # 机器可读（给 preflight 用）
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { spawnOptionsFor, describeSpawnFailure } from './lib/spawn_rules.mjs';
import { classifyVulnerabilities, todayIso } from './lib/deps_audit_allow.mjs';   // B4584：带期限豁免

const argv = process.argv.slice(2);
const asJson = argv.includes('--json');
const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';

/** 从 audit JSON 里抽出计数（npm 7+/8+/9+/10+ 都在 metadata.vulnerabilities） */
export function countsFromAudit(audit) {
  const v = audit?.metadata?.vulnerabilities ?? audit?.vulnerabilities?.metadata?.vulnerabilities ?? null;
  if (!v) return null;
  const info = Number(v.info ?? 0);
  const low = Number(v.low ?? 0);
  const moderate = Number(v.moderate ?? 0);
  const high = Number(v.high ?? 0);
  const critical = Number(v.critical ?? 0);
  // total 缺失时**自己求和**（不要默认 0：那会把"有漏洞"读成"0 项"——B3687 首版就这么错过）
  const total = Number.isFinite(Number(v.total)) && v.total != null
    ? Number(v.total)
    : info + low + moderate + high + critical;
  return { info, low, moderate, high, critical, total };
}

/**
 * B4296 —— **"audit 没跑成" ≠ "audit 跑成了且有漏洞"**
 *
 * 现场（2026-11-11）：preflight 第 ⑦ 步 26.4s 后判红，提示「audit 输出里没有 metadata.vulnerabilities」。
 * 复核：`npm audit --json` 在**registry 不可达**时仍会输出一段 JSON（`{"error":{...}}`）并以非 0 退出，
 * 于是 `runAudit()` 认为"拿到了 JSON ⇒ 在线"，而 `countsFromAudit()` 拿不到计数 ⇒ 走了"阻断"分支，
 * **与文档规则「离线不阻断（AUDIT_STRICT_NETWORK=1 才严格）」相反** —— 一次网络抖动就能拦住发布。
 *
 * 判据：**有 metadata.vulnerabilities ⇒ 真跑成了**；否则看 `error` 是否是网络/认证类
 * （ENOTFOUND/ETIMEDOUT/ECONNREFUSED/EAI_AGAIN/ECONNRESET/403/401/network…）⇒ 视为"不可用"。
 * 都不像 ⇒ 仍按原样阻断（防止 npm 版本行为变化被静默忽略）。
 */
export function isAuditUnavailable(audit) {
  const v = audit?.metadata?.vulnerabilities ?? audit?.vulnerabilities?.metadata?.vulnerabilities ?? null;
  if (v) return false; // 有计数 ⇒ 真跑成了
  /**
   * npm 在 registry 502/超时时输出的**不是** `{error:…}`，而是
   * `{message:"502 Bad Gateway - POST https://…", method:"POST", uri:"…", headers:{…}}`
   * （实测 2026-11-11：把 registry 指向死端口，stdout 就是这种裸错误体）。
   * 没有 metadata、又有 message+uri ⇒ 这就是"没跑成"。
   */
  if (typeof audit?.message === 'string' && !audit?.metadata) {
    const t = `${audit.message} ${audit.uri ?? ''}`.toLowerCase();
    if (/bad gateway|5\d\d|econn|enotfound|etimedout|eai_again|network|fetch|unauthorized|forbidden|401|403/.test(t)) return true;
  }
  const errObj = audit?.error ?? audit?.errors?.[0] ?? null;
  const text = [
    typeof errObj === 'string' ? errObj : (errObj?.message ?? errObj?.detail ?? ''),
    errObj?.code ?? '',
    errObj?.summary ?? '',
  ].join(' ').toLowerCase();
  if (!text.trim()) return false; // 没有 error 又没计数 ⇒ 不猜（仍阻断）
  return /enotfound|etimedout|econnrefused|eai_again|econnreset|network|fetch failed|403|401|e401|forbidden|unauthorized/.test(text);
}

/** 判定：返回 { ok, reason } —— critical/high 任一 >0 即不通过 */
export function verdict(counts) {
  if (!counts) return { ok: false, reason: 'audit 输出里没有 metadata.vulnerabilities（npm 版本行为变化？）' };
  if (counts.critical > 0) return { ok: false, reason: `critical ${counts.critical} 项` };
  if (counts.high > 0) return { ok: false, reason: `high ${counts.high} 项` };
  // （B4584 的豁免分流在 main 里做：见 classifyVulnerabilities）
  return { ok: true, reason: counts.total === 0 ? '0 项漏洞' : `仅 moderate/low ${counts.total} 项（提示，不阻断）` };
}

function runAudit() {
  const explicit = process.env.AUDIT_JSON_FILE;
  if (explicit) {
    return { raw: readFileSync(explicit, 'utf8'), offline: false, source: `AUDIT_JSON_FILE=${explicit}` };
  }
  try {
    // npm audit 有漏洞时退出码非 0，但 stdout 仍是完整 JSON → 用 try 接住
    const out = execFileSync(npmCmd, ['audit', '--json'], spawnOptionsFor(npmCmd, {
      encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 180_000,
    }));
    return { raw: String(out), offline: false, source: 'npm audit --json' };
  } catch (e) {
    const out = `${e?.stdout ?? ''}`.trim();
    if (out.startsWith('{')) return { raw: out, offline: false, source: 'npm audit --json' };
    const err = `${e?.stdout ?? ''}\n${e?.stderr ?? ''}`.trim() || describeSpawnFailure(e, npmCmd);
    return { raw: '', offline: true, source: 'npm audit --json', error: err.split('\n').slice(-4).join(' ') };
  }
}

function main() {
  if (process.env.PREFLIGHT_SKIP_AUDIT === '1') {
    const msg = '跳过（PREFLIGHT_SKIP_AUDIT=1）';
    if (asJson) process.stdout.write(JSON.stringify({ ok: true, skipped: true, reason: msg }) + '\n');
    else process.stdout.write(`⏭ 依赖安全：${msg}\n`);
    return 0;
  }

  const { raw, offline, source, error } = runAudit();
  if (offline) {
    const strict = process.env.AUDIT_STRICT_NETWORK === '1';
    const msg = `无法获取 audit 结果（离线/受限网络）：${error ?? '未知原因'}`;
    if (asJson) process.stdout.write(JSON.stringify({ ok: !strict, skipped: !strict, reason: msg }) + '\n');
    else process.stdout.write(`${strict ? '✗' : '⏭'} 依赖安全：${msg}${strict ? '' : '（不阻断）'}\n`);
    return strict ? 1 : 0;
  }

  let audit;
  try {
    audit = JSON.parse(raw);
  } catch {
    const msg = 'audit 输出不是合法 JSON';
    if (asJson) process.stdout.write(JSON.stringify({ ok: false, reason: msg }) + '\n');
    else process.stdout.write(`✗ 依赖安全：${msg}\n`);
    return 1;
  }

  // B4296：先判"audit 是否真的跑成"——网络/认证类失败按"不可用"处理（默认不阻断）
  if (isAuditUnavailable(audit)) {
    const strict = process.env.AUDIT_STRICT_NETWORK === '1';
    const why = (audit?.message || JSON.stringify(audit?.error ?? audit?.errors?.[0] ?? {})).slice(0, 200);
    const msg = `无法获取 audit 结果（registry 不可达/鉴权失败）：${why}`;
    const NL = String.fromCharCode(10);
    if (asJson) process.stdout.write(JSON.stringify({ ok: !strict, skipped: !strict, unavailable: true, reason: msg }) + NL);
    else process.stdout.write(`${strict ? '✗' : '⏭'} 依赖安全：${msg}${strict ? '' : '（不阻断）'}${NL}`);
    return strict ? 1 : 0;
  }

  const counts = countsFromAudit(audit);
  /**
   * B4584 —— high/critical 先过**带期限豁免表**（`scripts/lib/deps_audit_allow.mjs`）：
   * 未登记 ⇒ 阻断（判据不变）；已登记且未过期 ⇒ 只提示；**过期 ⇒ 重新阻断**。
   */
  if (counts && (counts.high > 0 || counts.critical > 0)) {
    // 静态 import（见文件头）：纯函数模块，无副作用
    const cls = classifyVulnerabilities(audit?.vulnerabilities, undefined, todayIso());
    // 逐包明细缺失时**不许放行**：看不到包名就无法核对豁免（B3687 的锁正是这种"只有计数"的输入）
    const pkgCount = Object.keys(audit?.vulnerabilities ?? {}).length;
    if (pkgCount === 0 && cls.allowed.length === 0) {
      const msg = `计数显示 high ${counts.high} / critical ${counts.critical}，但缺少逐包明细（无法核对豁免，按阻断处理）`;
      if (asJson) process.stdout.write(JSON.stringify({ ok: false, reason: msg, counts }) + "\n");
      else process.stdout.write("✗ 依赖安全：" + msg);
      return 1;
    }
    if (cls.blocking.length > 0 || cls.expired.length > 0) {
      const msg = [
        cls.blocking.length ? `未登记 high/critical：${cls.blocking.join('、')}` : '',
        cls.expired.length ? `豁免已过期（需复审）：${cls.expired.join('、')}` : '',
      ].filter(Boolean).join('；');
      if (asJson) process.stdout.write(JSON.stringify({ ok: false, reason: msg, counts, blocking: cls.blocking, expired: cls.expired }) + '\n')
      else process.stdout.write(`✗ 依赖安全：${msg}
`);
      return 1;
    }
    const okMsg = `high ${counts.high} 项全部在已登记豁免内（下次复审最早 ${cls.allowed.map((a) => a.recheckBy).sort()[0] ?? '—'}）`;
    if (asJson) process.stdout.write(JSON.stringify({ ok: true, reason: okMsg, counts, allowed: cls.allowed }) + '\n')
    else process.stdout.write(`✓ 依赖安全：${okMsg}
`);
    return 0;
  }
  const v = verdict(counts);
  const detail = counts
    ? `critical ${counts.critical} / high ${counts.high} / moderate ${counts.moderate} / low ${counts.low}`
    : '无计数';

  if (asJson) {
    process.stdout.write(JSON.stringify({ ok: v.ok, reason: v.reason, counts, source }) + '\n');
  } else if (v.ok) {
    process.stdout.write(`✅ 依赖安全：${v.reason}（${detail}）\n`);
  } else {
    process.stdout.write(`✗ 依赖安全：${v.reason}（${detail}）\n`);
    process.stdout.write('  处置：npm audit 看明细 → 优先用 overrides 抬到修复版（AGENTS：同一包多条 major 线用 `pkg@^X` 只抬那条）\n');
  }
  return v.ok ? 0 : 1;
}

// 只在**被直接执行**时跑 main —— 被 import（锁里要测纯函数）时不许 process.exit（否则整个测试进程被杀）
const invokedDirectly = !!process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (invokedDirectly) process.exit(main());
