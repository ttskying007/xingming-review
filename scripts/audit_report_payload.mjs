/**
 * B3834 — **完整报告载荷审计**：19MB 到底是哪些字段撑起来的？
 *
 * 由来：B3828–B3831 把"命中路径"压到 23ms / 1.9MB（gzip），但**首屏/首次分析仍要传 ~19MB 并解析 ~19MB**。
 * 要再往下压，必须先知道"钱花在哪些键上"——本项目已多次证明：不看清单就优化 = 猜。
 *
 * 做法：真实调一次 `/api/calculate`（同生辰可命中服务端缓存，秒回），把响应 JSON 按**顶层键**分别
 * `JSON.stringify` 量字节，并在几个已知的大对象上再钻两层（`astrometricData.*`、`baziChart.*`、
 * `ziweiChart.*`、`tiebanResult.*` 等），输出 JSON + Markdown 表。
 *
 * 用法：
 *   node scripts/audit_report_payload.mjs                 # 默认本机 3000
 *   node scripts/audit_report_payload.mjs --md docs/完整报告载荷审计_20261027.md
 *   node scripts/audit_report_payload.mjs --birth 1990-05-12T08:30:00
 *
 * 注意：**只读**（一次 analyze 调用会命中服务端缓存；不会写历史——不带前端保存逻辑）。
 */
import fs from 'node:fs';
import path from 'node:path';
import { probeHeaders } from './lib/probe_headers.mjs';   // B5169：探针自报身份

const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf(n); return i >= 0 && argv[i + 1] ? argv[i + 1] : d; };
const BASE = opt('--url', process.env.PROBE_BASE || 'http://127.0.0.1:3000');
const BIRTH = opt('--birth', '1990-05-12T08:30:00');
// B3836：`--omit periodReading,lifecycleReport` 量"按需裁剪后"的体积（默认不裁）
const OMIT = opt('--omit', '');
const mdOut = opt('--md', null);

const bytes = (v) => {
  try {
    const s = JSON.stringify(v);
    return typeof s === 'string' ? Buffer.byteLength(s) : 0;
  } catch { return 0; }
};
const mb = (n) => +(n / 1048576).toFixed(2);

/**
 * B4469 —— **测试会 spawn 这个脚本，所以它不能依赖"探针账号还有授权"**。
 *
 * 现场（2026-11-16 全量 `tests/server` 串行跑）：`b3836` 锁4 红，报 `Unexpected end of JSON input`，
 * 而真正的线索在它的输出里：`✗ /api/calculate HTTP 403` —— 探针账号的模块授权过期了。
 * 一个**测试**因为"外部账号状态"变红，是最容易误判成"功能回归"的那类假红（同族：B4458/B4462/B4467）。
 * ⇒ 与面板探针同一套做法：`resolveProbeToken()` **离线现签优先**、登录兜底。
 */
const { resolveProbeToken } = await import('./lib/probe_auth.mjs');
const cred = await resolveProbeToken({ base: BASE, deviceId: 'probe-payload', modules: ['mingli', 'fengshui'] });

const t0 = Date.now();
const url = `${BASE}/api/calculate${OMIT ? `?omit=${encodeURIComponent(OMIT)}` : ''}`;
const resp = await fetch(url, {
  method: 'POST',
  headers: { ...probeHeaders('b5169-audit_report_payload'), 'Content-Type': 'application/json', Authorization: `Bearer ${cred.token }`, 'Accept-Encoding': 'gzip' },
  body: JSON.stringify({ birthDateTime: BIRTH, gender: '男', longitude: 116.4, latitude: 39.9 }),
  ...(OMIT ? {} : {}),
});
if (!resp.ok) {
  console.error(`✗ /api/calculate HTTP ${resp.status}`);
  process.exit(1);
}
const wireBytes = Number(resp.headers.get('content-length') ?? 0);
const variantHeader = resp.headers.get('x-report-variant');
const report = await resp.json();
const ms = Date.now() - t0;
const totalBytes = bytes(report);

// 顶层键
const top = Object.entries(report)
  .map(([k, v]) => ({ key: k, bytes: bytes(v), type: Array.isArray(v) ? 'array' : typeof v }))
  .sort((a, b) => b.bytes - a.bytes);

// 已知大对象再钻两层（只钻"看起来大"的，避免把整个树都 stringify 一遍）
const DRILL = ['astrometricData', 'baziChart', 'ziweiChart', 'tiebanResult', 'shaoziResult', 'huangjiResult', 'dadingResult', 'qimenChart'];
const drill = {};
for (const k of DRILL) {
  const v = report[k];
  if (!v || typeof v !== 'object') continue;
  drill[k] = Object.entries(v)
    .map(([k2, v2]) => ({ key: `${k}.${k2}`, bytes: bytes(v2) }))
    .sort((a, b) => b.bytes - a.bytes)
    .slice(0, 6);
}

const summary = {
  at: new Date().toISOString(),
  url: BASE,
  birth: BIRTH,
  ms,
  variant: variantHeader,
  omit: OMIT || null,
  totalMb: mb(totalBytes),
  wireMb: mb(wireBytes),
  topKeys: top.slice(0, 15).map((t) => ({ ...t, mb: mb(t.bytes) })),
  drill,
  // 门槛：前 3 个键占比（"少数键撑起大部分体积"的可读指标）
  top3Share: totalBytes > 0 ? +((top.slice(0, 3).reduce((a, b) => a + b.bytes, 0) / totalBytes) * 100).toFixed(1) : 0,
};

if (mdOut) {
  const LF = String.fromCharCode(10);
  const lines = [
    '# 完整报告载荷审计（B3834）',
    '',
    `> \`POST /api/calculate\`｜生辰 ${BIRTH}${OMIT ? `｜omit=${OMIT}` : ''}｜总 **${summary.totalMb}MB**（wire ${summary.wireMb}MB gzip）｜${ms}ms`,
    `> 前 3 个顶层键占 **${summary.top3Share}%**。`,
    '',
    '| 顶层键 | 体积(MB) | 类型 |',
    '|---|---|---|',
    ...top.slice(0, 20).map((t) => `| \`${t.key}\` | **${mb(t.bytes)}** | ${t.type} |`),
    '',
    '## 深钻（每个大对象内部 Top6）',
  ];
  for (const [k, rows] of Object.entries(drill)) {
    lines.push('', `### ${k}`, '', '| 字段 | 体积(MB) |', '|---|---|', ...rows.map((r) => `| \`${r.key}\` | ${mb(r.bytes)} |`));
  }
  fs.mkdirSync(path.dirname(path.resolve(mdOut)), { recursive: true });
  fs.writeFileSync(mdOut, lines.join(LF) + LF, 'utf8');
  console.log(`✓ 已写出 ${mdOut}`);
}

// B3837b：omit 运行写**独立证据**，避免把"默认全量"的证据覆盖掉（b3834 锁读的是默认那份）
const evName = OMIT ? '_tmp_b3834_payload_omit.json' : '_tmp_b3834_payload.json';
// B3896：证据目录可覆盖 —— 测试/drill 写到自己的目录，**不许弄脏 tracking 里的证据**
// （旧行为：每跑一次相关锁，三份证据的耗时字段都变 ⇒ 工作区永远有 3 个 M，且与并行测试互相覆盖）
const EVIDENCE_DIR = process.env.PAYLOAD_EVIDENCE_DIR || 'docs/evidence';
fs.mkdirSync(EVIDENCE_DIR, { recursive: true });
fs.writeFileSync(`${EVIDENCE_DIR}/${evName}`, JSON.stringify(summary, null, 1));
if (argv.includes('--json')) {
  // B3836：`--json` 给脚本/锁用（人类表格会干扰解析）
  process.stdout.write(JSON.stringify(summary, null, 1) + String.fromCharCode(10));
} else {
  console.log(`总 ${summary.totalMb}MB（wire ${summary.wireMb}MB）｜${ms}ms｜前3键占 ${summary.top3Share}%｜variant=${variantHeader ?? '-'}`);
  for (const t of summary.topKeys.slice(0, 8)) console.log(`  ${t.key.padEnd(22)} ${String(t.mb).padStart(7)}MB  ${t.type}`);
}
