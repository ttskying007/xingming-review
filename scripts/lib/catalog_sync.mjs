/**
 * B5121 —— 「手工维护的清单 ↔ 代码真源」逐键对拍的**纯函数层**（无副作用，可被脚本与测试共用）
 *
 * 每个 check 只接收**已读好的源码文本**，返回 `{ name, rows, problems }`。
 * 这样锁里可以喂“故意改坏的文本”做反证，而不用去改仓库文件。
 *
 * 由来（同一天连撞两次）：
 * - B5119：后台 `API_CATALOG` 把 `/api/customer-profile` 标成无鉴权（实际有 router 级 `profileGuard`）；
 * - B5120：`RATE_LIMIT_DESC` 少 `roundtable` 桶（11 vs 10）。
 */

// ─────────────────────────── check 1：API_CATALOG.guard ───────────────────────────
function checkApiCatalogGuard(sources) {
  const admin = sources.admin;
  const rows = [...admin.matchAll(/\{ method: '[A-Z]+', path: '([^']+)', guard: '([^']*)'/g)]
    .map((m) => ({ path: m[1], guard: m[2] }));
  const guardedRouters = [
    { file: 'server/routes/customer_profile.ts', prefix: '/api/customer-profile', guard: 'PROFILE_QUERY_TOKEN', allowDash: [] },
    { file: 'server/routes/knowledge_base.ts', prefix: '/api/knowledge', guard: 'PROFILE_QUERY_TOKEN', allowDash: [] },
    { file: 'server/routes/admin.ts', prefix: '/api/admin', guard: 'ADMIN_TOKEN', allowDash: ['/api/admin/login'] },
  ];
  const problems = [];
  for (const g of guardedRouters) {
    const src = sources.routers[g.file];
    const mounted = new RegExp(`\\.use\\(\\s*'${g.prefix}',\\s*\\w+Guard\\s*\\)`).test(src);
    if (!mounted) {
      problems.push(`${g.file} 里找不到 .use('${g.prefix}', …Guard) ⇒ 本 check 的前提变了，请复核`);
      continue;
    }
    for (const r of rows) {
      const covered = r.path === g.prefix || r.path.startsWith(g.prefix + '/');
      if (!covered || g.allowDash.includes(r.path)) continue;
      if (r.guard === '-') problems.push(`${r.path} 被 ${g.guard} 守卫覆盖，却在清单里标成 '-'`);
    }
  }
  return { name: 'api_catalog_guard', rows: rows.length, problems };
}

// ─────────────────────────── check 2：RATE_LIMIT_DESC ───────────────────────────
function checkRateLimitDesc(sources) {
  const src = sources.rateLimit;
  const buckets = [...src.matchAll(/^ {2}(\w+): createRateLimiter\(\{\s*windowMs:\s*([\d_]+),\s*max:\s*(\d+)/gm)]
    .map((m) => ({ k: m[1], w: Number(m[2].replace(/_/g, '')), mx: Number(m[3]) }));
  const descs = new Map([...src.matchAll(/^ {2}(\w+): '(\d+) 次\/分钟/gm)].map((m) => [m[1], Number(m[2])]));
  const problems = [];
  for (const b of buckets) {
    if (!descs.has(b.k)) problems.push(`RATE_LIMIT_DESC 缺桶 ${b.k}`);
    else {
      const want = Math.round((b.mx * 60_000) / b.w);
      if (descs.get(b.k) !== want) problems.push(`${b.k}：快照写 ${descs.get(b.k)} 次/分钟，实际 ${want}`);
    }
  }
  for (const k of descs.keys()) {
    if (!buckets.some((b) => b.k === k)) problems.push(`RATE_LIMIT_DESC 多出桶 ${k}（RATE_LIMITS 里没有）`);
  }
  return { name: 'rate_limit_desc', rows: buckets.length, problems };
}

/** 从源码里解析 `NAME: Record<string, readonly string[]> = { … };` */
function parseFamilyTable(src) {
  const i = src.indexOf('MODULE_FAMILY: Record<string');
  if (i < 0) return null;
  const block = src.slice(i, src.indexOf('};', i));
  const out = {};
  for (const m of block.matchAll(/(\w+):\s*\[([^\]]+)\]/g)) {
    out[m[1]] = m[2].split(',').map((s) => s.trim().replace(/['"]/g, '')).filter(Boolean);
  }
  return out;
}

// ─────────────────────────── check 3：license 模块目录 ───────────────────────────
function checkLicenseModules(sources) {
  const server = sources.licenseCore;
  const client = sources.licenseStore;
  const problems = [];

  const S = parseFamilyTable(server);
  const C = parseFamilyTable(client);
  if (!S || !C) {
    problems.push('未解析到 MODULE_FAMILY（服务端或前端）—— 本 check 的前提变了，请复核');
  } else {
    const ks = Object.keys(S).sort();
    const kc = Object.keys(C).sort();
    if (ks.join(',') !== kc.join(',')) problems.push(`MODULE_FAMILY 大包集合不一致：server=[${ks}] client=[${kc}]`);
    for (const k of ks) {
      if (!kc.includes(k)) continue;
      const a = [...S[k]].sort().join(',');
      const b = [...C[k]].sort().join(',');
      if (a !== b) problems.push(`MODULE_FAMILY.${k} 不一致：server=[${a}] client=[${b}]`);
    }
  }

  const mm = server.match(/export const LICENSE_MODULES = \[([\s\S]*?)\] as const/);
  const mods = mm ? mm[1].split(',').map((s) => s.trim().replace(/['"]/g, '')).filter(Boolean) : [];
  if (mods.length === 0) problems.push('未解析到 LICENSE_MODULES');

  const lb = server.slice(server.indexOf('MODULE_LABELS'));
  const labels = [...lb.slice(0, lb.indexOf('};')).matchAll(/^\s{2}(\w+):/gm)].map((x) => x[1]);
  for (const m of mods) if (!labels.includes(m)) problems.push(`MODULE_LABELS 缺 ${m}`);
  for (const l of labels) if (!mods.includes(l)) problems.push(`MODULE_LABELS 多出 ${l}`);

  // 前端 ModuleGate 写法：`<ModuleGate module="x">` / `<ModuleGatePay module="x">`
  const gateUses = new Set();
  for (const src of sources.gateFiles) {
    for (const m of String(src).matchAll(/<(?:ModuleGate|ModuleGatePay)[^>]*module="([a-z_]+)"/g)) gateUses.add(m[1]);
  }
  for (const g of gateUses) if (!mods.includes(g)) problems.push(`<ModuleGate module="${g}"> 不在 LICENSE_MODULES（该面板将永远解不开）`);

  return { name: 'license_modules', rows: mods.length, problems, detail: { gateUses: [...gateUses].sort() } };
}


export { checkApiCatalogGuard, checkRateLimitDesc, checkLicenseModules, parseFamilyTable };
