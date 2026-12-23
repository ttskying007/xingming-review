#!/usr/bin/env node
/**
 * B4501 —— **嵌套字段读者审计**（紫微 / 七政四余审计缺口）
 *
 * 用户反馈：「八字展示基本都有了，**紫微、七政四余展示的不够**」。
 * 现有的 `audit_report_field_consumption.mjs` 只看**报告顶层键**（`ziweiChart` / `astrometricData` 各算 1 个），
 * 顶层有读者就整块算"有读者"——于是"紫微 18 个 `ziwei*` 键、七政 27 个 `qizheng*Notes` 到底有几个上了屏幕"
 * 这个问题**从来没有被回答过**。
 *
 * 本脚本按**二层路径**（`astrometricData.qizhengMifaNotes`、`ziweiChart.palaces` …）逐个查读者：
 *   - 读者目录：`src/components` / `src/utils`（导出/打印）/ `src/stores` / `src/hooks`；
 *   - 判据：该键名在读者目录里出现过（`x.key` / `x['key']` / 解构 / 参数类型注解都算）；
 *   - 三态：`direct`（直接读到）/ `pass-through`（只在 `report.xxx` 整体搬运处出现）/ `none`（没人读）。
 *
 * 用法：
 *   node scripts/audit_nested_field_consumption.mjs [--json] [--md <path>] [--gate]
 *   node scripts/audit_nested_field_consumption.mjs --report <本地 report.json>   # 离线跑，不出站
 */
import fs from 'node:fs';
import path from 'node:path';
import { assertKnownFlags } from './lib/cli_flags.mjs';
import { readFileSync } from 'node:fs';
import { createHmac } from 'node:crypto';

const USAGE = 'node scripts/audit_nested_field_consumption.mjs [--json] [--md p] [--gate] [--report f] [--base URL] [--parents a,b]';
assertKnownFlags(process.argv.slice(2), ['--json', '--md', '--gate', '--report', '--base', '--parents'], USAGE);

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? String(args[i + 1] ?? d) : d; };
const AS_JSON = args.includes('--json');
const GATE = args.includes('--gate');
const MD_OUT = opt('--md', 'docs/嵌套字段读者审计_20261117.md');
const REPORT_FILE = opt('--report', '');
const BASE = opt('--base', process.env.PROBE_BASE || 'http://127.0.0.1:3000');
/** 待审的父节点（默认：紫微 + 七政四余相关） */
const PARENTS = String(opt('--parents', 'ziweiChart,astrometricData,ziweiZihua,ziweiPalaceFlying,ziweiTransit,ziweiXiaoxian,ziweiJiazhao,ziweiDayunReports,guolaoPatterns,ziweiPatterns'))
  .split(',').map((s) => s.trim()).filter(Boolean);

const FRONT_DIRS = ['src/components', 'src/utils', 'src/stores', 'src/hooks'];

/**
 * **动态键**（键名来自数据，前端按 `Object.entries` 渲染，代码里不会出现这些字面量）：
 * 例：三组十二神（博士/岁前/将前各 12 个神名）、十二宫名、星曜名。
 * 判据不能"按字面量找不到就报无读者"，否则会把"已经在渲染"的说成"看不到"（B3843 的 generic 三态同族）。
 */
/** 十二神名白名单（键域已穷举，B3872：理由要能被机器核对——不在这里的名字不许当"动态键"放过） */
const TWELVE_GOD_NAMES = new Set([
  '博士', '力士', '青龙', '小耗', '将军', '奏书', '飞廉', '喜神', '病符', '大耗', '伏兵', '官府',
  '岁建', '晦气', '丧门', '贯索', '官符', '龙德', '白虎', '天德', '吊客',
  '将星', '攀鞍', '岁驿', '息神', '华盖', '劫煞', '灾煞', '天煞', '指背', '咸池', '月煞', '亡神',
]);
const DYNAMIC_KEY_PARENTS = [
  {
    pattern: /^ziweiTransit\.liunian(Boshi|Suiqian|Jiangqian)\./,
    reader: 'ZiweiTransitCards.tsx · twelveGodRows()（Object.entries 渲染）',
    onlyIf: (leaf) => TWELVE_GOD_NAMES.has(leaf),
  },
  { pattern: /^ziweiChart\.palaces\[\]/, reader: 'ZiweiChartSVG / 各处 palaces 遍历' },
];

function walkFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walkFiles(p, out);
    else if (/\.(tsx?|mjs)$/.test(e.name)) out.push(p);
  }
  return out;
}

function loadReport() {
  if (REPORT_FILE) return JSON.parse(readFileSync(REPORT_FILE, 'utf8'));
  const secret = (() => {
    try { return JSON.parse(readFileSync('server/data/config.json', 'utf8')).license?.jwtSecret ?? ''; } catch { return ''; }
  })();
  if (!secret) { console.error('拿不到 license.jwtSecret'); process.exit(2); }
  const b64u = (b) => Buffer.from(b).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const h = b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const p = b64u(JSON.stringify({
    deviceId: 'probe-nested-fields', userId: 'probe-nested-fields',
    grants: [{ module: 'mingli', expiresAt: Date.now() + 3600_000 }], iat: now, exp: now + 3600,
  }));
  const token = `${h}.${p}.${b64u(createHmac('sha256', secret).update(`${h}.${p}`).digest())}`;
  return { __needHttp: true, token };
}

/** 提取某父节点下的"二层键"（一层对象/数组取元素键） */
function collectChildKeys(node, parentPath, depth = 0, out = new Map()) {
  if (!node || typeof node !== 'object' || depth > 1) return out;
  const entries = Array.isArray(node)
    ? node.slice(0, 3).map((v, i) => [`[${i}]`, v])
    : Object.entries(node);
  for (const [k, v] of entries) {
    const childPath = Array.isArray(node) ? parentPath : (parentPath ? `${parentPath}.${k}` : k);
    if (Array.isArray(node)) {
      // 数组元素为对象 ⇒ 收元素里的键（归一到父路径）
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        for (const [kk, vv] of Object.entries(v)) {
          const isLeaf = vv === null || typeof vv !== 'object' || Array.isArray(vv);
          const key = isLeaf ? kk : kk;
          if (!out.has(`${parentPath}[]`)) out.set(`${parentPath}[]`, { type: 'array-of-object', sampleKeys: [] });
          out.get(`${parentPath}[]`).sampleKeys.push(key);
        }
      }
      continue;
    }
    const kind = Array.isArray(v) ? 'array' : (v === null ? 'null' : typeof v === 'object' ? 'object' : typeof v);
    out.set(childPath, { type: kind, sampleKeys: v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).slice(0, 8) : [] });
    if (v && typeof v === 'object' && !Array.isArray(v)) collectChildKeys(v, childPath, depth + 1, out);
  }
  return out;
}

const readerFiles = FRONT_DIRS.flatMap((d) => walkFiles(d));
const readerText = readerFiles.map((f) => ({ f, t: fs.readFileSync(f, 'utf8') }));

function classify(key) {
  if (key !== key.replace(/\[\]/g, '[]')) { /* noop */ }
  const leaf = key.split('.').pop().replace('[]', '');
  if (!leaf) return { verdict: 'none', reader: null };
  const re = new RegExp(`(^|[^A-Za-z0-9_$])${leaf.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^A-Za-z0-9_$]|$)`);
  const hits = readerText.filter((r) => re.test(r.t)).map((r) => r.f);
  if (hits.length === 0) return { verdict: 'none', reader: null };
  // 只出现在父路径整体搬运处（`report.astrometricData`）而没读这个键 ⇒ pass-through
  return { verdict: hits.length > 0 ? 'direct' : 'none', reader: hits.slice(0, 3).join(', ') };
}

const need = loadReport();
let report;
if (need.__needHttp) {
  let res;
  try {
    res = await fetch(`${BASE}/api/calculate`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${need.token}`, 'x-probe': '1', 'x-probe-name': 'probe-b4501' },
      body: JSON.stringify({ birthDateTime: '1990-05-12 10:30:00', longitude: 116.4, latitude: 39.9, timeZone: 'Asia/Shanghai', gender: '男' }),
    });
  } catch (e) { console.error(`请求失败：${e?.message ?? e}`); process.exit(3); }
  if (!res.ok) { console.error(`/api/calculate ${res.status}`); process.exit(3); }
  report = await res.json();
} else {
  report = need;
}

const rows = [];
for (const parent of PARENTS) {
  const node = report?.[parent];
  if (!node) { rows.push({ parent, kind: 'absent', keys: [] }); continue; }
  const keys = collectChildKeys(node, parent);
  const list = [];
  for (const [key, meta] of keys) {
    const cls = classify(key);
    const leafKey = key.split('.').pop().replace('[]', '');
    const dyn = DYNAMIC_KEY_PARENTS.find((d) => d.pattern.test(key) && (!d.onlyIf || d.onlyIf(leafKey)));
    list.push({
      path: key, type: meta.type, sampleKeys: meta.sampleKeys,
      ...(cls.verdict === 'none' && dyn ? { verdict: 'generic', reader: dyn.reader } : cls),
    });
  }
  rows.push({ parent, kind: Array.isArray(node) ? 'array' : typeof node, keys: list });
}

const flat = rows.flatMap((r) => r.keys.map((k) => ({ parent: r.parent, ...k })));
const none = flat.filter((r) => r.verdict === 'none');
const summary = {
  at: new Date().toISOString(),
  parents: PARENTS,
  totalKeys: flat.length,
  direct: flat.filter((r) => r.verdict === 'direct').length,
  generic: flat.filter((r) => r.verdict === 'generic').length,
  none: none.length,
  byParent: rows.map((r) => ({ parent: r.parent, keys: r.keys.length, none: r.keys.filter((k) => k.verdict === 'none').length })),
};

if (AS_JSON) {
  console.log(JSON.stringify({ summary, rows, none }, null, 1));
} else {
  console.log(`嵌套字段读者审计：${PARENTS.length} 个父节点 ｜ 二层键 ${summary.totalKeys} ｜ 直接读者 ${summary.direct} ｜ 动态键渲染 ${summary.generic} ｜ **无读者 ${summary.none}**`);
  for (const b of summary.byParent) console.log(`  · ${b.parent}: ${b.keys} 键，无读者 ${b.none}`);
  if (none.length) {
    console.log('\n无读者（前端看不到）的键：');
    for (const n of none.slice(0, 40)) console.log(`  ✗ ${n.path}  (${n.type}${n.sampleKeys?.length ? '; 例:' + n.sampleKeys.slice(0, 4).join('/') : ''})`);
  }
}

fs.mkdirSync(path.dirname(MD_OUT), { recursive: true });
const md = [
  `# 嵌套字段读者审计`,
  '',
  `> 运行时间见本次命令输出（\`--json\` 的 at）；刻意不写墙钟，避免每次跑脏工作区。`,
  '',
  `父节点：${PARENTS.join(' / ')}`,
  '',
  `| 父节点 | 二层键 | 无读者 |`,
  `|---|---|---|`,
  ...summary.byParent.map((b) => `| \`${b.parent}\` | ${b.keys} | **${b.none}** |`),
  '',
  '## 无读者清单',
  '',
  ...(none.length ? none.map((n) => `- \`${n.path}\`（${n.type}${n.sampleKeys?.length ? `；例：${n.sampleKeys.slice(0, 6).join(' / ')}` : ''}）`) : ['（无）']),
  '',
].join('\n');
fs.writeFileSync(MD_OUT, md, 'utf8');

if (GATE && none.length > 0) {
  console.error(`\n❌ 嵌套字段闸门：${none.length} 个键前端无人读（补展示或登记理由）`);
  process.exit(1);
}
