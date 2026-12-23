/**
 * 数据文件原子写 + 损坏回退 — 服务端 JSON 落盘统一模式（fix5 P1-1 落地）
 *
 * 背景（docs/user_data_save_audit.md 1.1）：直写 writeFileSync 在崩溃/断电时可能留下半截文件，
 * 而 load 侧按空库静默处理会「静默全量丢失」。config_store.saveConfig 已用 tmp+rename 原子替换，
 * 本工具将其推广到其余数据文件，并附加 .bak 轮换：
 *   - atomicWriteJson：先写 `<file>.tmp` 再 renameSync 原子替换主文件；写入前把上一版主文件
 *     复制为 `<file>.bak`（保留 1 份历史，供 load 侧损坏回退与人工恢复）。
 *   - readJsonWithFallback：主文件 JSON 解析失败时自动回退 `.bak`，双失败才返回 empty（不抛）。
 */
import { readFileSync, writeFileSync, renameSync, copyFileSync, existsSync, mkdirSync, statSync } from 'node:fs';
import { promises as fsp } from 'node:fs';

/**
 * rename 带重试：Windows 下目标文件可能被短暂锁定（Defender 实时扫描刚写入的 tmp、
 * 并行测试进程竞态），rename 覆盖已存在目标会偶发 EPERM/EBUSY；重试可避开锁窗口。
 */
function renameWithRetry(tmp: string, file: string, attempts = 4): void {
  for (let i = 0; ; i++) {
    try {
      renameSync(tmp, file);
      return;
    } catch (err) {
      const code = (err as NodeJS.ErrnoException)?.code;
      if (i >= attempts - 1 || (code !== 'EPERM' && code !== 'EBUSY' && code !== 'EACCES')) throw err;
      // 同步短暂阻塞（25ms × 递增），随后重试
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 25 * (i + 1));
    }
  }
}

/**
 * B3534：`.bak` 轮换的体积阈值（默认 64MB）。
 *
 * 实测问题：`server/data/history_data.json` 已达 **197MB**，而 `atomicWriteJson` 每次写入前都会
 * `copyFileSync(file, file.bak)` —— 也就是说**每保存一条历史就要额外复制 197MB**（写盘 ~400MB/次），
 * 磁盘使用率已 92%。而 `.bak` 的本意只是「主文件损坏时能回退」，对超大文件而言代价远超收益。
 *
 * 口径：主文件超过 `JSON_BAK_MAX_MB`（默认 64，0 表示禁用轮换）时**跳过 .bak 复制**并只提示一次；
 * 小文件行为完全不变（既有测试依赖 .bak 的场景不受影响）。
 */
// B3556：阈值改为**每次调用现读**（原来是模块级常量）——这样测试可以用 `JSON_BAK_MAX_MB` 调小，
// 不必真的造 65MB 文件（5 个 fork × 数个 65MB 字符串会把内存打爆，实测导致 tests/server 成片 "0 test"）。
function jsonBakMaxMb(): number {
  const n = Number(process.env.JSON_BAK_MAX_MB ?? 64);
  return Number.isFinite(n) && n >= 0 ? n : 64;
}
/**
 * B3552：大文件不再"永不轮换 .bak"，而是**按时间间隔轮换**（默认 6 小时）。
 *
 * 起因（B3551 的真实代价）：B3534 为了省掉「每次写入复制 197MB」直接关掉了大文件的 `.bak`，
 * 结果我一次写探针之后**没有任何写入前快照可比对**，无法证明「有没有删掉用户旧行」——
 * 省了 IO，却把唯一的后悔药弄没了。折中：大文件也在**固定间隔**保留一份快照，
 * 最坏丢 6 小时内的变更，但不再每次写都复制上百 MB。
 */
function jsonBakMinIntervalMs(): number {
  const n = Number(process.env.JSON_BAK_MIN_INTERVAL_MS ?? 6 * 3600 * 1000);
  return Number.isFinite(n) && n >= 0 ? n : 6 * 3600 * 1000;
}
let bakSkipLogged = new Set<string>();

export function atomicWriteJson(file: string, data: unknown, pretty: boolean = true): void {
  mkdirSync(dirnameOf(file), { recursive: true });
  const tmp = `${file}.tmp`;
  // B930：大体积数据文件（如 history_data.json，含 resultFull 分析负载）用紧凑格式写入
  // （pretty=false），避免 2 空格缩进导致体积翻倍与服务端每次读入变慢；小文件保持可读缩进。
  writeFileSync(tmp, pretty ? JSON.stringify(data, null, 2) : JSON.stringify(data), 'utf8');
  try {
    // 上一版主文件轮换为 .bak（保留 1 份历史副本）——超大文件跳过（B3534，见上）
    if (existsSync(file)) {
      let sizeMb = 0;
      try { sizeMb = statSync(file).size / (1024 * 1024); } catch { /* 取不到大小按小文件处理 */ }
      const capMb = jsonBakMaxMb();
      const isLarge = capMb > 0 && sizeMb > capMb;
      if (isLarge) {
        // 大文件：按间隔轮换（默认 6h）；`.bak` 不存在或已过期才复制
        let ageMs = Number.POSITIVE_INFINITY;
        try { ageMs = Date.now() - statSync(`${file}.bak`).mtimeMs; } catch { /* 无 .bak → 视为过期 */ }
        if (ageMs >= jsonBakMinIntervalMs()) {
          copyFileSync(file, `${file}.bak`);
        } else if (!bakSkipLogged.has(file)) {
          bakSkipLogged.add(file);
          console.log(`[atomic_file] ${file} 已达 ${sizeMb.toFixed(0)}MB，`.concat(
            `.bak 未过期（${Math.round(ageMs / 60000)} 分钟内已轮换过），本次跳过（间隔 ${Math.round(jsonBakMinIntervalMs() / 60000)} 分钟）`));
        }
      } else {
        copyFileSync(file, `${file}.bak`);
      }
    }
  } catch {
    // .bak 轮换失败不阻断主写入（历史副本是附加保险，非必需）
  }
  renameWithRetry(tmp, file);
}

/** 读 JSON；主文件损坏自动回退 .bak；双失败/不存在返回 empty()（不抛，不静默丢数据语义） */
export function readJsonWithFallback<T>(file: string, empty: () => T, label = 'data'): T {
  for (const candidate of [file, `${file}.bak`]) {
    if (!existsSync(candidate)) continue;
    try {
      return JSON.parse(readFileSync(candidate, 'utf8')) as T;
    } catch (err) {
      console.warn(`[${label}] 读取 ${candidate} 失败，尝试回退旧副本:`, err);
    }
  }
  return empty();
}

function dirnameOf(file: string): string {
  const i = file.lastIndexOf('/');
  const j = file.lastIndexOf('\\');
  const k = Math.max(i, j);
  return k === -1 ? '.' : file.slice(0, k);
}

/**
 * B3586：**异步**原子写（同语义，但把 187MB 的落盘从事件循环里挪出去）。
 *
 * 起因（真实用户日志）：`PUT /api/history` 实测 **9.4s**，其中 `writeFileSync(187MB)` 约 1.5s、
 * `stringify(187MB)` 约 1.2s 全部发生在主线程——**这 9 秒里整个站点不响应任何请求**（连 /api/health 都不响应）。
 * 大文件写盘完全可以交给 libuv 线程池：`fsp.writeFile` + `fsp.rename`。
 * `JSON.stringify` 仍是同步的（V8 无异步序列化），这是该设计下的剩余成本，已单独记账（见 history.ts approxRowBytes 记忆化）。
 *
 * 语义与同步版严格一致：先写 `.tmp` → `.bak` 轮换（同样遵守 JSON_BAK_MAX_MB / JSON_BAK_MIN_INTERVAL_MS）→ rename 原子替换。
 */
export async function atomicWriteJsonAsync(file: string, data: unknown, pretty: boolean = true): Promise<void> {
  await fsp.mkdir(dirnameOf(file), { recursive: true });
  const tmp = `${file}.tmp`;
  // stringify 仍是同步的：这里显式先算，失败（循环引用）时不会留下半截 tmp
  const json = pretty ? JSON.stringify(data, null, 2) : JSON.stringify(data);
  await fsp.writeFile(tmp, json, 'utf8');
  try {
    if (existsSync(file)) {
      let sizeMb = 0;
      try { sizeMb = statSync(file).size / (1024 * 1024); } catch { /* 取不到按小文件 */ }
      const capMb = jsonBakMaxMb();
      const isLarge = capMb > 0 && sizeMb > capMb;
      if (isLarge) {
        let ageMs = Number.POSITIVE_INFINITY;
        try { ageMs = Date.now() - statSync(`${file}.bak`).mtimeMs; } catch { /* 无 .bak → 过期 */ }
        if (ageMs >= jsonBakMinIntervalMs()) await fsp.copyFile(file, `${file}.bak`);
        else if (!bakSkipLogged.has(file)) {
          bakSkipLogged.add(file);
          console.log(`[atomic_file] ${file} 已达 ${sizeMb.toFixed(0)}MB，`.concat(
            `.bak 未过期（${Math.round(ageMs / 60000)} 分钟内已轮换过），本次跳过（间隔 ${Math.round(jsonBakMinIntervalMs() / 60000)} 分钟）`));
        }
      } else {
        await fsp.copyFile(file, `${file}.bak`);
      }
    }
  } catch {
    // .bak 失败不阻断主写入（同同步版）
  }
  // Windows 下 rename 覆盖可能瞬时 EPERM/EBUSY：复用同步重试策略的异步版
  for (let i = 0; ; i++) {
    try { await fsp.rename(tmp, file); return; } catch (err) {
      const code = (err as NodeJS.ErrnoException)?.code;
      if (i >= 3 || (code !== 'EPERM' && code !== 'EBUSY' && code !== 'EACCES')) throw err;
      await new Promise((r) => setTimeout(r, 25 * (i + 1)));
    }
  }
}
