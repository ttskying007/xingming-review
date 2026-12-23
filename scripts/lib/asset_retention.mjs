/**
 * B3841 — 资源保留策略（纯函数 + 判定理由）
 *
 * 背景：B3508 的"保留 7 天"让已经打开页面的用户仍能按旧 hash 懒加载到 chunk（防 520 白屏）。
 * 但保留期只按**天**算，而本项目一天可能构建多次 ⇒ 实测 `dist/assets` 里 `yin_analysis_worker-*.js`
 * 累积了 **33 份 4MB 副本（132MB）**，`dist` 共 **815MB**，磁盘余量已到 90%。
 *
 * 于是保留策略改成**三条同时生效**（取最严的那条）：
 *   ① 年龄：超过 retainDays 不保留（原 B3508 行为）
 *   ② 同名份数：同一个 chunk（去掉 hash 后同名）最多保留 maxPerBase 份（**最新的那份永远保留**）
 *   ③ 总量：保留集合总字节不超过 maxBytes，按 mtime 从旧到新淘汰
 *
 * **两条硬约束（任何情况下都不许破）**：
 *   ① `protected` 集合里的文件永不淘汰（= 从 index.html/sw.js/资源引用闭包算出来的"当前页面要用的"）；
 *   ② 同名 base 的"最新一份"永不淘汰。
 * 为什么需要 ①：B3841 现场实测发现 **mtime 并不等于"被引用"** —— 构建时 `atomicReplaceFile`
 * 会给拷进 dist 的每个文件刷新 mtime，于是"最新的一份"可能是某个**没被 index.html 指向**的残留，
 * 按 mtime 保护就会把真正被引用的那份删掉（实测真删了 `index-zY5sVTKf.js`，`check_dist_assets` 立刻报缺失）。
 */

/** `foo-BG9iAlx5.js` → `foo.js`；无 hash 段的名字原样返回 */
export function assetBaseName(name) {
  const m = /^(.*)-[A-Za-z0-9_-]{8}(\.[A-Za-z0-9]+)$/.exec(name);
  return m ? `${m[1]}${m[2]}` : name;
}

/** 是否是 vite 产出/保留的 hashed 资源名 */
export function isHashedAsset(name) {
  return /^(.*)-[A-Za-z0-9_-]{8}(\.[A-Za-z0-9]+)$/.test(name);
}

/**
 * @param {{name: string, mtimeMs: number, size: number}[]} entries 候选（只看 assets 目录里的一层文件）
 * @param {{nowMs?: number, retainDays?: number, maxBytes?: number, maxPerBase?: number}} opts
 * @returns {{keep: string[], drop: {name: string, reason: 'age'|'per_base'|'bytes'}[]}}
 */
export function planRetention(entries, opts = {}) {
  const nowMs = opts.nowMs ?? Date.now();
  const retainDays = opts.retainDays ?? 7;
  const maxBytes = opts.maxBytes ?? Infinity;
  const maxPerBase = opts.maxPerBase ?? Infinity;
  const protectedSet = opts.protected instanceof Set ? opts.protected : new Set(opts.protected ?? []);
  const ageLimitMs = retainDays * 86400000;
  /** protected 永不被淘汰（硬约束①） */
  const isProtected = (e) => protectedSet.has(e.name);

  const drop = [];
  const dropped = new Set();
  const pushDrop = (name, reason) => {
    if (dropped.has(name)) return;
    dropped.add(name);
    drop.push({ name, reason });
  };

  // ① 年龄（最新的一份不受年龄限制：它可能就是当前构建产物）
  const byBaseAll = new Map();
  for (const e of entries) {
    const base = assetBaseName(e.name);
    if (!byBaseAll.has(base)) byBaseAll.set(base, []);
    byBaseAll.get(base).push(e);
  }
  for (const list of byBaseAll.values()) {
    list.sort((a, b) => b.mtimeMs - a.mtimeMs || a.name.localeCompare(b.name)); // 新 → 旧
    list.forEach((e) => {
      // 年龄规则**不**豁免"最新一份"：某 base 若这一版没有产出，最新那份也只是残留；
      // 当前构建产物由 `protected` 兜住（构建期传 freshSet、CLI 传引用闭包）。
      if (isProtected(e)) return; // 硬约束①：被当前页面引用的一律不动
      if (nowMs - e.mtimeMs > ageLimitMs) pushDrop(e.name, 'age');
    });
  }

  // ② 同名份数（同样：最新的一份永不淘汰）
  for (const list of byBaseAll.values()) {
    list.forEach((e, idx) => {
      if (idx === 0) return;
      if (isProtected(e)) return; // 硬约束①
      if (idx >= maxPerBase) pushDrop(e.name, 'per_base');
    });
  }

  // ③ 总量：把"仍保留的旧份"按旧 → 新淘汰，直到字节数达标
  let keptBytes = entries.filter((e) => !dropped.has(e.name)).reduce((s, e) => s + e.size, 0);
  if (keptBytes > maxBytes) {
    const oldFirst = entries
      .filter((e) => !dropped.has(e.name) && assetBaseName(e.name) !== e.name) // 只淘汰带 hash 的（可重建）
      .sort((a, b) => a.mtimeMs - b.mtimeMs);
    for (const e of oldFirst) {
      if (keptBytes <= maxBytes) break;
      // 最新一份仍不许删
      const list = byBaseAll.get(assetBaseName(e.name)) ?? [];
      if (list[0]?.name === e.name) continue;
      if (isProtected(e)) continue; // 硬约束①
      pushDrop(e.name, 'bytes');
      keptBytes -= e.size;
    }
  }

  return {
    keep: entries.filter((e) => !dropped.has(e.name)).map((e) => e.name).sort(),
    drop,
  };
}

export const DEFAULT_RETENTION_CHECK_MAX_MB = 50;

/**
 * B5065 —— `--check` 的判据：**只判"策略被违反"，不判"该构建了"**。
 *
 * 现场（2026-11-25 09:5x，**没有任何代码改动**）：
 *   `npm run preflight -- --skip-build` 直接红：
 *   `[assets-prune] ✗ 仍有 8 个可淘汰资源（1.6MB）`，`byReason {age: 8}`。
 *   而 preflight 里那行注释写的是「有可淘汰项说明有人在 build_all 之外重建过」——**这个理由是错的**：
 *   这 8 个文件是 11-18 02:07 一次**正常**构建的产物，被 11-24 23:50 的构建按「保留 7 天」留下
 *   （当时 6.3 天），到现在自然过期。
 *   ⇒ **任何人只要 7 天不构建，preflight 必红**，而且失败文案长得像"构建产物坏了"（读数八条 #4：未测/该维护 ≠ 门禁失败）。
 *
 * 口径（三条，缺一不可）：
 *   ① **策略被违反**（同名份数超 `maxPerBase` / 超 `maxBytes` / 级联淘汰）⇒ `fail`；
 *      这三类正是 B3841 立项时要防的（33 份 worker × 4MB、dist 815MB）。
 *   ② **只有年龄原因**（`age`，且总字节在检查预算内）⇒ `warn`：过期残留不危险，**构建期会自动清**，
 *      也可以 `--apply` 立即清；把它当门禁失败等于把"该维护了"报成"代码坏了"。
 *   ③ **兜底**：即使只有 `age`，但可淘汰字节 ≥ `checkMaxMb`（默认 50MB ≈ 字节上限 250MB 的 1/5）⇒ 仍 `fail`。
 *      防"大量互不相同的旧 chunk 各一份、总量很大但没超 250MB 上限"这种慢堆积。
 *
 * @param {{drop?: {name:string,reason:string}[]}|null|undefined} plan planRetention 的返回值
 * @param {number} dropBytes 可淘汰字节数（取不到按 0）
 * @param {{checkMaxMb?: number}} [opts]
 * @returns {{level:'ok'|'warn'|'fail', dropMb:number, byReason:Record<string,number>, violations:string[], message:string}}
 */
export function classifyRetentionCheck(plan, dropBytes, opts = {}) {
  const drops = Array.isArray(plan?.drop) ? plan.drop : [];
  const bytes = Number.isFinite(dropBytes) && dropBytes > 0 ? dropBytes : 0;
  const checkMaxMb =
    Number.isFinite(opts?.checkMaxMb) && opts.checkMaxMb > 0 ? opts.checkMaxMb : DEFAULT_RETENTION_CHECK_MAX_MB;
  const dropMb = +(bytes / 1048576).toFixed(1);
  const byReason = {};
  for (const d of drops) byReason[d.reason] = (byReason[d.reason] ?? 0) + 1;
  /** 只有 `age` 是"该维护了"；其余（per_base / bytes / cascade）都是策略被违反 */
  const violations = Object.keys(byReason).filter((r) => r !== 'age');

  if (drops.length === 0) {
    return {
      level: 'ok',
      dropMb,
      byReason,
      violations: [],
      message: '保留策略无需淘汰（dist 体积在预算内）',
    };
  }
  if (violations.length > 0) {
    return {
      level: 'fail',
      dropMb,
      byReason,
      violations,
      message:
        `保留策略被违反：${violations.map((r) => `${r}×${byReason[r]}`).join(' / ')}` +
        `（共 ${drops.length} 个 ${dropMb}MB）—— 有人在 build_all 之外重建过，或构建期淘汰没跑`,
    };
  }
  /** 用**原始字节**比较：`dropMb` 保留 1 位小数，几字节的文件会被舍成 0.0（首版就踩到这个假绿） */
  if (bytes / 1048576 >= checkMaxMb) {
    return {
      level: 'fail',
      dropMb,
      byReason,
      violations: [],
      message: `过期残留 ${drops.length} 个 ${dropMb}MB ≥ 检查上限 ${checkMaxMb}MB —— 累积已不可忽略`,
    };
  }
  return {
    level: 'warn',
    dropMb,
    byReason,
    violations: [],
    message:
      `过期残留 ${drops.length} 个 ${dropMb}MB（< ${checkMaxMb}MB）—— 不影响门禁；` +
      '下次构建会自动清理，也可 `node scripts/prune_retained_assets.mjs --apply` 立即清理',
  };
}

/**
 * 从一段文本里找出 `assets/<name>` 形式的引用（只保留 `known` 里存在的名字）。
 * 单独抽成纯函数，是为了让"引用闭包"这一层能被测：它必须认得出
 * index.html、JS chunk 里的 `import("./x-hash.js")`、CSS 里的 `url(./y.woff2)`。
 */
export function collectAssetRefs(text, known) {
  const out = [];
  const seen = new Set();
  const push = (n) => {
    if (known.has(n) && !seen.has(n)) {
      seen.add(n);
      out.push(n);
    }
  };
  // ① hashed 名字（任意引号/相对路径写法都能覆盖：`assets/x-hash.js`、`./x-hash.js`、`new URL("x-hash.js", …)`）
  const reHash = /([A-Za-z0-9._-]+-[A-Za-z0-9_-]{8}\.[A-Za-z0-9]+)/g;
  let m;
  while ((m = reHash.exec(text)) !== null) push(m[1]);
  // ② assets/ 或 ./ 前缀的非 hashed 名字（如 `cesiumWorker.js`）
  const rePlain = /(?:assets\/|\.\/)([A-Za-z0-9._-]+\.[A-Za-z0-9]+)/g;
  while ((m = rePlain.exec(text)) !== null) push(m[1]);
  return out;
}

/**
 * B4337d —— **级联淘汰**：删除某文件时，**引用它的文件必须一起删**（否则必然留下悬空引用）。
 *
 * 现场：B4333 为了修 P0 把"所有非新产物"都加进 protected ⇒ 淘汰 0 ⇒ 保留目录滚到 530 个文件；
 * 收紧成"只保护 freshSet 闭包"后，`prune --check` 通过，但 `check_dist_assets` 立刻报 **185 处悬空**
 * （旧面板仍引用被删的旧 index）。根因是**逐个文件淘汰**破坏了引用树。
 *
 * 处置：在既有淘汰集合上做一次不动点扩张 —— 只要某文件的引用落在淘汰集合里，它也必须被淘汰。
 * `protected`（新产物闭包）优先级最高：受保护文件**永不**进入淘汰集合，其引用也不会被淘汰。
 *
 * @param {string[]} names 当前目录里的全部文件名
 * @param {Set<string>} drop 初选淘汰集合（会被就地扩张）
 * @param {(name: string) => Set<string>|string[]} refsOf 读取某文件的引用集合
 * @param {Set<string>} protectedSet 受保护文件（永不淘汰）
 * @returns {string[]} 被级联追加（原本不在 drop 里）的文件名
 */
export function cascadeDrop(names, drop, refsOf, protectedSet) {
  const cascaded = [];
  let changed = true;
  const present = new Set(names);
  while (changed) {
    changed = false;
    for (const n of present) {
      if (drop.has(n) || protectedSet.has(n)) continue;
      const refs = refsOf(n) || [];
      for (const r of refs) {
        if (drop.has(r) && !protectedSet.has(r)) {
          drop.add(n);
          cascaded.push(n);
          changed = true;
          break;
        }
      }
    }
  }
  return cascaded;
}
