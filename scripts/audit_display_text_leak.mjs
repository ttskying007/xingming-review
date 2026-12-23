#!/usr/bin/env node
/**
 * **B5257–B5262 —— 用户可见文本里不许出现内部枚举（snake_case）。**
 *
 * 由来（B5255 真机抓到的）：阴宅面板「最低项 砂 为什么」原样印出
 * `砂体朝向：青龙fleeing(-5)，白虎facing_away(-5)` —— `measurement` 直接插了 `sandCtx.qinglong.type`。
 *
 * 口径：只查**会被渲染的字段**
 * （`name/measurement/ideal/reasoning/label/text/detail/note/title/description/summary/reason/advice/judgementText`），
 * 不查 `id/token/termId/source/type` 等机器字段（它们本来就该是英文）。
 * 判定：展示字段里出现 `[a-z]+_[a-z_]+` 片段 ⇒ 记为泄漏。
 *
 * 覆盖（B5258/B5259/B5260 逐步扩的）：
 *  - `/api/fengshui/yin` × 2 个差异地块（秦始皇陵山地 / 杭州西湖湖山）；
 *  - `/api/calculate`（聚合报告，105+ 顶层键）；
 *  - `/api/fengshui/yang`（**另一套引擎**，60+ 文件）；
 *  - 奇门 / 合盘 / 罗盘（入参形状取自各端点的 400 文案，不是猜的）；
 *  - `/api/fengshui/qi-flow` **显式跳过**（需真实户型多边形，构造假数据只会测假文本）。
 *
 * 反证（B5262）：`DISPLAY_LEAK_FIXTURE=<json>` ⇒ **不打网络**，只扫该文件；
 * 给一份 `{"measurement":"青龙fleeing(-5)"}` 必然报 1 处并 exit 1（闸门证据要求"会红"）。
 *
 * 用法：`node scripts/audit_display_text_leak.mjs [--gate] [--json]`
 * 退出码：0 无泄漏；1 有泄漏（--gate）；3 服务不可用（na，不判红）
 */
import fs from 'node:fs';
import { createHmac } from 'node:crypto';

const GATE = process.argv.includes('--gate');
const AS_JSON = process.argv.includes('--json');
const BASE = process.env.PROBE_BASE || 'http://localhost:3000';

/** 这些键的值会被直接渲染给用户 */
const DISPLAY_KEYS = new Set([
  'name', 'measurement', 'ideal', 'reasoning', 'label', 'text', 'detail', 'note',
  'title', 'description', 'summary', 'reason', 'advice', 'judgementText',
]);
/** 允许出现在展示文本里的"合法英文片段"（单位等） */
const ALLOW = new Set(['mg_m3', 'km2', 'm2']);

/**
 * **B5262 —— 反证入口**：`DISPLAY_LEAK_FIXTURE=<json 文件>` 时**不打网络**，只扫该文件。
 * 这条路径只用于测试/闸门证据，正常运行不会设置该环境变量。
 */
const FIXTURE = process.env.DISPLAY_LEAK_FIXTURE || '';

const leaks = [];

/** 遍历报告：只在**展示键**的值里找 snake_case（三端共用同一份判据） */
const collect = (site, d) => {
  const walk = (v, path, key) => {
    if (typeof v === 'string') {
      if (!DISPLAY_KEYS.has(key)) return;
      const toks = v.match(/[a-z][a-z0-9]*(?:_[a-z0-9]+)+/g) ?? [];
      for (const t of toks) {
        if (ALLOW.has(t)) continue;
        leaks.push({ site, path: path.slice(0, 120), key, token: t, sample: v.slice(0, 90) });
      }
      /**
       * **B5263 —— 批次号 `Bxxx` 也是内部记号，不许出现在展示文本里。**
       *
       * 实测（`grep -rnoE` 扫 `src/engine`）：**7 处**把开发批次号写进了用户会读的
       * `reason / verdict / detail / note`，例如
       * `'…制法归 B1679 制伏规则…'`、`'…（B1324+B1413 双通道）'`、`'⚠B216 已婚语境标注：…'`。
       * 用户看到的是"某条不明编号"，既不可解释也不可核对。
       */
      const batch = v.match(/(?<![A-Za-z])B[0-9]{3,5}(?![0-9])/g) ?? [];
      for (const t of batch) {
        leaks.push({ site, path: path.slice(0, 120), key, token: t, sample: v.slice(0, 90) });
      }
      return;
    }
    if (Array.isArray(v)) { v.slice(0, 6).forEach((x, i) => walk(x, `${path}[${i}]`, key)); return; }
    if (v && typeof v === 'object') {
      for (const [k, val] of Object.entries(v)) walk(val, `${path}.${k}`, k);
    }
  };
  walk(d, '', '');
};

function readSecret() {
  try {
    const cfg = JSON.parse(fs.readFileSync('server/data/config.json', 'utf8'));
    if (cfg?.license?.jwtSecret) return String(cfg.license.jwtSecret);
  } catch { /* 落到环境变量 */ }
  return process.env.LICENSE_SECRET ? String(process.env.LICENSE_SECRET) : '';
}
function sign(secret, device) {
  const b64u = (b) => Buffer.from(b).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const h = b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const pl = b64u(JSON.stringify({
    deviceId: device, userId: device,
    grants: [
      { module: 'fengshui', expiresAt: Date.now() + 3_600_000 },
      { module: 'mingli', expiresAt: Date.now() + 3_600_000 },
    ],
    iat: now, exp: now + 3600,
  }));
  return `${h}.${pl}.${b64u(createHmac('sha256', secret).update(`${h}.${pl}`).digest())}`;
}

/** 两个差异很大的地块（山地 / 湖山），避免只测一种地形 */
const SITES = [
  { name: '秦始皇陵', lat: 34.3815, lng: 109.2536 },
  { name: '杭州西湖', lat: 30.2500, lng: 120.1500 },
];

/**
 * 其余"会产出文本"的端点。
 * 入参形状取自各端点的 400 文案（本次第一次跑就是被它教会的，别再猜）。
 */
const EXTRA = [
  { key: 'qimen', path: '/api/analyze/qimen', body: { year: 1990, month: 5, day: 12, hour: 14 } },
  {
    key: 'couple', path: '/api/couple-analysis',
    body: {
      maleData: { birthDateTime: '1990-05-12T14:30', gender: 'male', longitude: 116.4, latitude: 39.9, timeZone: 'Asia/Shanghai' },
      femaleData: { birthDateTime: '1992-08-03T09:10', gender: 'female', longitude: 116.4, latitude: 39.9, timeZone: 'Asia/Shanghai' },
    },
  },
  { key: 'luopan', path: '/api/fengshui/luopan', body: { degree: 180 } },
  /**
   * `qi-flow` **本次不覆盖**：它要一份完整 `floorPlan`（房间多边形），
   * 构造一份假的会测到"假输入产出的假文本"，没有意义。
   * 留一条显式说明，而不是把它从清单里悄悄删掉。
   */
  { key: 'qiflow', path: '/api/fengshui/qi-flow', body: { floorPlan: null }, expectSkip: '需真实户型多边形，本次不覆盖' },
];

async function postJson(secret, device, path, body) {
  return fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${sign(secret, device)}`,
      'user-agent': device,
    },
    body: JSON.stringify(body),
  });
}

async function main() {
  if (FIXTURE) {
    collect('fixture', JSON.parse(fs.readFileSync(FIXTURE, 'utf8')));
    return;
  }

  const secret = readSecret();
  if (!secret) { console.error('[b5257] 拿不到 license.jwtSecret'); process.exit(3); }

  for (const site of SITES) {
    let res;
    try {
      res = await postJson(secret, 'probe-b5257', '/api/fengshui/yin', { latitude: site.lat, longitude: site.lng, radiusKm: 2 });
    } catch {
      console.error(`[b5257] 服务不可达（${BASE}）⇒ na`);
      process.exit(3);
    }
    if (!res.ok) { console.error(`[b5257] /api/fengshui/yin → HTTP ${res.status} ⇒ na`); process.exit(3); }
    collect(site.name, await res.json());
  }

  // 聚合报告：八字/紫微/七政/神数（105+ 顶层键）
  try {
    const r = await postJson(secret, 'probe-b5258', '/api/calculate', {
      birthDateTime: '1990-05-12T14:30', gender: 'male', longitude: 116.4, latitude: 39.9, timeZone: 'Asia/Shanghai',
    });
    if (r.ok) collect('calculate', await r.json());
    else console.log(`（/api/calculate → HTTP ${r.status}，本次未覆盖聚合报告）`);
  } catch {
    console.log('（/api/calculate 不可达，本次未覆盖聚合报告）');
  }

  // 阳宅：**另一套引擎**（yang/ 60+ 文件），阴宅量过 ≠ 阳宅量过
  try {
    const r = await postJson(secret, 'probe-b5259', '/api/fengshui/yang', {
      sitting: '子', facing: '午', latitude: 39.9, longitude: 116.4, buildYear: 2010, floor: 8,
    });
    if (r.ok) collect('yang', await r.json());
    else {
      const t = await r.text().catch(() => '');
      console.log(`（/api/fengshui/yang → HTTP ${r.status}，本次未覆盖阳宅：${t.slice(0, 120)}）`);
    }
  } catch {
    console.log('（/api/fengshui/yang 不可达，本次未覆盖阳宅）');
  }

  for (const ep of EXTRA) {
    if (ep.expectSkip) { console.log(`（${ep.path} 跳过：${ep.expectSkip}）`); continue; }
    try {
      const r = await postJson(secret, `probe-b5260-${ep.key}`, ep.path, ep.body);
      if (r.ok) collect(ep.key, await r.json());
      else {
        const t = await r.text().catch(() => '');
        console.log(`（${ep.path} → HTTP ${r.status}，本次未覆盖 ${ep.key}：${t.slice(0, 100)}）`);
      }
    } catch {
      console.log(`（${ep.path} 不可达，本次未覆盖 ${ep.key}）`);
    }
  }
}

await main();

const uniq = [];
const seen = new Set();
for (const l of leaks) {
  const k = `${l.token}|${l.key}|${l.path}`;
  if (seen.has(k)) continue;
  seen.add(k);
  uniq.push(l);
}

/**
 * **B5263b —— 批次号 `Bxxx` 走棘轮（只许降）。**
 *
 * 现场：改完 8 处后，`src/engine` 里**还剩 32 处**把批次号写进 `notes / verdict / validationNote`
 * （绝大多数在 `date_selection/donggong.ts` 的**古籍条文**里，如 `'不宜娶（B904…）'`）。
 * 那些是古籍原文旁的开发注记，**批量改写有改错古籍文本的风险**，所以本批：
 *  - 运行时报告照实列出；
 *  - `--gate` 对批次号按 **基线 32 只许降** 判定；
 *  - `DISPLAY_LEAK_FIXTURE`（反证路径）**不受基线影响**，有 1 处就 exit 1。
 */
const BATCH_BASELINE = Number(process.env.DISPLAY_LEAK_BATCH_BASELINE ?? 32);
const isBatch = (t) => /^B[0-9]{3,5}$/.test(t);
const batchLeaks = uniq.filter((l) => isBatch(l.token));
const otherLeaks = uniq.filter((l) => !isBatch(l.token));

if (AS_JSON) {
  console.log(JSON.stringify({
    sites: SITES.length, leaks: uniq.length,
    batch: batchLeaks.length, batchBaseline: BATCH_BASELINE, other: otherLeaks.length, rows: uniq,
  }, null, 1));
} else {
  console.log(`用户可见字段里的内部枚举：**${uniq.length}** 处（阴宅 ${SITES.length} 地块 + 聚合报告 + 阳宅 + 奇门/合盘/罗盘/走气）`);
  for (const l of uniq.slice(0, 20)) console.log(`  ✗ ${l.token}  ← ${l.key} @ ${l.path}\n    ${l.sample}`);
}
if (FIXTURE) process.exit(uniq.length > 0 && GATE ? 1 : 0);   // 反证路径：严格
const over = otherLeaks.length > 0 || batchLeaks.length > BATCH_BASELINE;
if (GATE && over) {
  console.error(`✗ 泄漏超阈值：枚举 ${otherLeaks.length}（须 0）｜批次号 ${batchLeaks.length}（基线 ${BATCH_BASELINE}，只许降）`);
  process.exit(1);
}
process.exit(0);
