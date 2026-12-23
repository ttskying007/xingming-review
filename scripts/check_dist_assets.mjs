/**
 * B3676 — **发布物自洽**：`dist/index.html` 引用的每个本地资源都必须真的在 `dist/` 里。
 *
 * 为什么需要这一步：B3608/B3634 把发布改成「先拷非指针文件 → 最后原子替换指针 → 再清理旧文件」。
 * 这套顺序本身是对的，但它意味着**index.html 可能先于某个 chunk 生效**（或清理阶段误删），
 * 而后果是**白屏**：浏览器拿到 index.html，却 404 掉它引用的 `assets/*.js`。
 * 现有闸门只检查「index.html 存在且 >200B」，**没有任何一步检查"它引用的东西在不在"**。
 *
 * 判据（只读、快）：
 *   ① `index.html` 里所有 `src=`/`href=` 的**根相对路径**（`/assets/…`、`/cesium/…`、`/favicon.ico`…）都要存在；
 *   ② 跳过外链（http(s)://、//、data:、blob:、mailto:、tel:）；
 *   ③ 允许配置忽略前缀（默认忽略 `/api/`——那是运行时接口不是静态文件）。
 *
 * 用法：node scripts/check_dist_assets.mjs [--json]
 * 退出码：0 = 自洽；1 = 有缺失（会打印缺失清单与所在目录）。
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const DIST = process.env.DIST_DIR ? path.resolve(ROOT, process.env.DIST_DIR) : path.join(ROOT, 'dist');
const IGNORE_PREFIXES = (process.env.DIST_ASSET_IGNORE ?? '/api/').split(',').map((s) => s.trim()).filter(Boolean);
const asJson = process.argv.includes('--json');

const isExternal = (u) =>
  /^(?:[a-z]+:)?\/\//i.test(u) || /^(?:data|blob|mailto|tel|javascript):/i.test(u) || u.startsWith('#');

const normalize = (u) => {
  const clean = u.split('?')[0].split('#')[0];
  return clean.startsWith('/') ? clean.slice(1) : clean.replace(/^\.\//, '');
};

function run() {
  const indexPath = path.join(DIST, 'index.html');
  if (!existsSync(indexPath)) {
    return { ok: false, distDir: DIST, reason: 'dist/index.html 不存在（未构建？）', missing: [], checked: 0 };
  }
  const html = readFileSync(indexPath, 'utf8');
  const refs = [...html.matchAll(/(?:src|href)\s*=\s*"([^"]+)"/g)].map((m) => m[1]);
  const local = refs
    .filter((u) => !isExternal(u))
    .filter((u) => !IGNORE_PREFIXES.some((p) => u.startsWith(p)))
    .filter((u) => u.startsWith('/') || u.startsWith('./'));
  const missing = [];
  for (const u of new Set(local)) {
    const rel = normalize(u);
    if (!rel) continue;
    if (!existsSync(path.join(DIST, rel))) missing.push(u);
  }
  // 额外自检：assets 目录里必须真有 chunk（防止"index 只引 1 个壳"这类异常构建）
  const assetsDir = path.join(DIST, 'assets');
  const assetsCount = existsSync(assetsDir) ? readdirSync(assetsDir).length : 0;
  /**
   * B4329 —— **全仓引用闭包**（不只查 index.html）。
   *
   * 现场（2026-11-11，P0）：线上阴宅面板整块"加载失败"，浏览器 404 `index-DPxtvwNJ.js` ——
   * `index.html` 引用的文件都在，但**面板 chunk 自己**（保留策略搬回来的旧文件）引用了一个已被淘汰的旧 index。
   * 原检查只覆盖 index.html ⇒ 完全看不到。现在扫描 assets 里每个 js/css 的资源引用：
   * 只认 `name-hash.(js|css|map|wasm|png|jpe?g|webp|svg|woff2?)` 形式（避免把 CSS 类名/SVG path 当文件）。
   */
  const dangling = [];
  if (existsSync(assetsDir)) {
    const known = new Set(readdirSync(assetsDir));
    const re = /(?:^|["\'\s,(])(?:assets\/|\.\/)?([A-Za-z0-9][A-Za-z0-9._-]*-[A-Za-z0-9_-]{8}\.(?:js|css|png|jpe?g|webp|svg|woff2?))/g;
    for (const f of known) {
      if (!/\.(js|css)$/.test(f)) continue;
      let text = '';
      try { text = readFileSync(path.join(assetsDir, f), 'utf8'); } catch { continue; }
      const seen = new Set();
      let m;
      while ((m = re.exec(text)) !== null) seen.add(m[1]);
      for (const n of seen) if (!known.has(n)) dangling.push(`${f} -> ${n}`);
    }
  }
  return {
    ok: missing.length === 0 && assetsCount > 0 && dangling.length === 0,
    distDir: DIST,
    reason: missing.length ? `${missing.length} 个被引用的资源不存在`
      : assetsCount === 0 ? 'dist/assets 为空'
      : dangling.length ? `${dangling.length} 处 chunk 引用指向不存在的文件（B4329）` : '',
    checked: new Set(local).size,
    assetsCount,
    missing,
    dangling: dangling.slice(0, 20),
    danglingCount: dangling.length,
  };
}

const r = run();
if (asJson) console.log(JSON.stringify(r, null, 1));
else if (r.ok) console.log(`✅ 发布物自洽：index.html 引用 ${r.checked} 个本地资源全部存在（assets ${r.assetsCount} 个文件）`);
else {
  console.error(`❌ 发布物不自洽：${r.reason}`);
  for (const m of r.missing.slice(0, 20)) console.error(`   · 缺失：${m}`);
  console.error('   ↑ 这会让浏览器拿到 index.html 却 404 掉它引用的 chunk（白屏）。请重新 npm run build。');
}
process.exit(r.ok ? 0 : 1);
