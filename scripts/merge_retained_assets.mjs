/**
 * B3508 — 构建后把「上一版仍有、这一版已消失」的 hashed 资源合并回去（保留 7 天）
 *
 * 为什么：`vite build` 清空 dist/assets → 旧 chunk 的 hash 立即 404/520，
 * 已打开页面按旧 hash 懒加载就会 `Failed to fetch dynamically imported module`（线上实测）。
 *
 * 边界：只合并**上一版快照**里存在、而新产物里没有的文件；超过 RETAIN_DAYS（默认 7）的不合并；
 * 合并完删除快照。失败一律不阻断构建（资源保留是加固，不是构建必需品）。
 */
import { copyFileSync, existsSync, readdirSync, readFileSync, rmSync, statSync, utimesSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { planRetention } from './lib/asset_retention.mjs'; // B3841

// B3608：构建暂存目录可配（默认 dist），构建期间不再直接写线上目录
const DIST = process.env.DIST_DIR || 'dist';
const CUR = `${DIST}/assets`;
// 与 snapshot 同路径（仓库根，dist 之外）
/** B4330：快照目录可覆盖（默认 `.asset-retain/prev`）——给行为锁一个隔离目录，避免动仓库状态 */
const SNAP = process.env.RETAIN_SNAP_DIR || '.asset-retain/prev';
const RETAIN_DAYS = Number(process.env.ASSET_RETAIN_DAYS || 7);
/**
 * B3841：**保留期不能只有"天"**。实测 `dist/assets` 里 `yin_analysis_worker-*.js` 累积 33 份 4MB
 * 副本（132MB）、`dist` 共 815MB、磁盘余量 90% —— 因为保留期按天算，而本项目一天构建多次。
 * 现在三条同时生效（年龄 / 同名份数 / 总量），最新的那一份永远保留（见 lib/asset_retention.mjs）。
 */
const RETAIN_MAX_PER_BASE = Number(process.env.ASSET_RETAIN_MAX_PER_BASE || 3);
const RETAIN_MAX_MB = Number(process.env.ASSET_RETAIN_MAX_MB || 250);
/** 当前构建产物集合（合并进旧资源之前抓）——保留策略的硬约束：这批永远不删 */
let freshSet = new Set();

try {
  if (existsSync(SNAP) && existsSync(CUR)) {
    const cur = new Set(readdirSync(CUR));
    freshSet = new Set(cur); // B3841：当前构建产物 → 永不被保留策略淘汰
    /**
     * B4329 —— **合并前必须校验「文件级引用闭包」**（否则会造出"面板 chunk 指向已删 index"的破产物）。
     *
     * 现场（2026-11-11，P0）：线上阴宅面板整块 `加载失败`，浏览器 404 `index-DPxtvwNJ.js`。
     * 排查：`dist/index.html` → `index-BBOMBY7o.js`（存在），但**面板 chunk 的 mapDeps 里仍写着旧 index**，
     * 而旧 index 已被保留策略淘汰 ⇒ 面板懒加载时 `Failed to fetch dynamically imported module`。
     * 根因不是"删错了一个文件"，而是**合并与淘汰各自只看自己那一半**：
     *   - 合并只问"快照里有、新产物没有、未超期"；
     *   - 淘汰只保护 `freshSet`（新产物），不知道"刚合并进来的旧文件"还依赖别的旧文件。
     *
     * 处置：合并前先算「新产物 ∪ 快照」里的**可满足闭包**：一个文件只有在它的全部 hashed 引用
     * 都能被满足（在新产物里，或在快照里同样被选中的文件里）时才允许合并；不满足的一律跳过并计数。
     * 只认**真正的资源引用**（`assets/x-hash.js` / `./x-hash.js` / `"x-hash.js"` 且以 .js/.css 结尾），
     * 避免把 CSS 类名 / SVG path（如 `2-2v-5c0-1.1`）当成文件。
     */
    const refsOf = (dir, name) => {
      try {
        const text = readFileSync(join(dir, name), 'utf8');
        const out = new Set();
        const re = /(?:^|["\'\s,(])(?:assets\/|\.\/)?([A-Za-z0-9][A-Za-z0-9._-]*-[A-Za-z0-9_-]{8}\.(?:js|css|png|jpe?g|webp|svg|woff2?))/g;
        let m;
        while ((m = re.exec(text)) !== null) out.add(m[1]);
        return out;
      } catch { return new Set(); }
    };
    const snapFiles = new Set(readdirSync(SNAP));
    const candidate = new Set();
    for (const f of snapFiles) if (!cur.has(f)) candidate.add(f);
    // 迭代到不动点：只有引用都能落到 (新产物 ∪ 已入选候选) 的文件才入选
    let changed = true;
    while (changed) {
      changed = false;
      for (const f of [...candidate]) {
        const refs = refsOf(SNAP, f);
        const ok = [...refs].every((r) => cur.has(r) || candidate.has(r));
        if (!ok) { candidate.delete(f); changed = true; }
      }
    }
    const droppedDangling = [...snapFiles].filter((f) => !cur.has(f) && !candidate.has(f)).length;

    let kept = 0, skipped = 0;
    for (const f of readdirSync(SNAP)) {
      if (cur.has(f)) continue;
      if (!candidate.has(f)) continue;   // B4329：引用闭包不完整的旧文件不许合并
      const src = join(SNAP, f);
      try {
        const st = statSync(src);
        const ageDays = (Date.now() - st.mtimeMs) / 86400000;
        if (ageDays > RETAIN_DAYS) { skipped += 1; continue; }
        copyFileSync(src, join(CUR, f));
        // 保留原 mtime，便于下一次按年龄清理
        utimesSync(join(CUR, f), st.atime, st.mtime);
        kept += 1;
      } catch { skipped += 1; }
    }
    console.log(`[assets-retain] 合并上一版资源 ${kept} 个（超期跳过 ${skipped} 个，保留 ${RETAIN_DAYS} 天）` +
      (droppedDangling > 0 ? `｜B4329：因引用闭包不全跳过 ${droppedDangling} 个（避免造出指向已删文件的破产物）` : ''));
  }
  rmSync(SNAP, { recursive: true, force: true });

  // B3841：合并完再按"份数 / 总量"收一遍（年龄在上面的循环里已过滤）
  if (existsSync(CUR)) {
    const entries = [];
    for (const f of readdirSync(CUR)) {
      try {
        const st = statSync(join(CUR, f));
        if (st.isFile()) entries.push({ name: f, mtimeMs: st.mtimeMs, size: st.size });
      } catch { /* 读不到就跳过 */ }
    }
    /**
     * B4333 —— **淘汰阶段的 protected 必须扩成"引用闭包"**，不能只有 `freshSet`。
     *
     * 现场（2026-11-11，B4329 之后再次被门禁抓到）：新构建 `check_dist_assets` 报 **13–37 处悬空**，
     * 其中 `index-BBOMBY7o.js -> index-DPxtvwNJ.js`、`geotiff-* -> vite-browser-external-*` ——
     * 都是**被合并进来的旧文件相互引用**，而 `planRetention` 只保护 `freshSet`（本次新产物）
     * ⇒ 按"同名份数/字节上限"把被引用的旧文件删掉。
     * 修：先算 `closure(freshSet ∪ 已合并文件)`，把它整体作为 protected 传给保留策略。
     */
    const curNow = new Set(existsSync(CUR) ? readdirSync(CUR) : []);
    /** 本作用域用的引用读取（与上面合并阶段的 refsOf 同口径；那边是块级作用域，不能跨块复用） */
    const refsOfHere = (name) => {
      try {
        const text = readFileSync(join(CUR, name), 'utf8');
        const out = new Set();
        const re = /(?:assets\/|\.\/)?([A-Za-z0-9][A-Za-z0-9._-]*-[A-Za-z0-9_-]{8}\.(?:js|css|png|jpe?g|webp|svg|woff2?))/g;
        let m;
        while ((m = re.exec(text)) !== null) out.add(m[1]);
        return out;
      } catch { return new Set(); }
    };
    /**
     * B4337c：**只保护"从本次新产物可达"的文件**（闭包），不要把**所有**旧文件都纳入。
     *
     * 首版（B4333）为修 P0 把 `curNow` 里所有非新产物文件都加进 protected ⇒ 淘汰 0 ⇒
     * 保留目录滚到 **530 个文件**（`prune --check` 报 203 个可淘汰），门禁把这条抓了出来。
     * 正确语义：起点是 `freshSet`，沿引用展开 ⇒ 被新产物（或其依赖）引用的旧文件受保护，
     * 其余旧文件按"份数/年龄/字节"正常淘汰。
     */
    const protectedClosure = new Set([...freshSet].filter((f) => curNow.has(f)));
    {
      let changed = true;
      while (changed) {
        changed = false;
        for (const f of [...protectedClosure]) {
          if (!curNow.has(f)) { protectedClosure.delete(f); continue; }
          for (const r of refsOfHere(f)) {
            if (curNow.has(r) && !protectedClosure.has(r)) { protectedClosure.add(r); changed = true; }
          }
        }
      }
    }
    /**
     * B4337d：**级联淘汰**（删一个文件必须连带删掉引用它的文件，否则必留悬空）。
     * 见 `lib/asset_retention.mjs` 的 `cascadeDrop` 注释（本批实测：不级联 = 185 处悬空；过度保护 = 530 个文件）。
     */
    const plan0 = planRetention(entries, {
      retainDays: RETAIN_DAYS,
      maxBytes: RETAIN_MAX_MB * 1024 * 1024,
      maxPerBase: RETAIN_MAX_PER_BASE,
      protected: protectedClosure,
    });
    {
      const { cascadeDrop } = await import('./lib/asset_retention.mjs');
      const dropSet = new Set(plan0.drop.map((d) => d.name));
      const cascaded = cascadeDrop([...curNow], dropSet, refsOfHere, protectedClosure);
      if (cascaded.length > 0) {
        for (const n of cascaded) plan0.drop.push({ name: n, reason: 'cascade' });
        console.log(`[assets-retain] 级联淘汰 ${cascaded.length} 个（引用被淘汰文件的下游资源）`);
      }
    }
    const plan = plan0;
    if (false) planRetention(entries, {
      retainDays: RETAIN_DAYS,
      maxBytes: RETAIN_MAX_MB * 1024 * 1024,
      maxPerBase: RETAIN_MAX_PER_BASE,
      protected: protectedClosure,
    });
    let freed = 0;
    for (const d of plan.drop) {
      try {
        const p = join(CUR, d.name);
        const sz = statSync(p).size;
        unlinkSync(p);
        freed += sz;
      } catch { /* 占用则留到下次 */ }
    }
    const byReason = plan.drop.reduce((m, d) => ({ ...m, [d.reason]: (m[d.reason] ?? 0) + 1 }), {});
    console.log(
      `[assets-retain] 保留策略：keep ${plan.keep.length} / drop ${plan.drop.length}` +
        `（${JSON.stringify(byReason)}），释放 ${(freed / 1048576).toFixed(1)}MB` +
        `（上限 ${RETAIN_MAX_MB}MB、同名单 ${RETAIN_MAX_PER_BASE} 份、${RETAIN_DAYS} 天）`,
    );
  }
} catch (e) {
  console.warn('[assets-retain] 合并失败（不阻断构建）：', e instanceof Error ? e.message : e);
}
