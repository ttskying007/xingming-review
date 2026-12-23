/**
 * B5064 —— 构建前的**磁盘余量闸**（纯判据，可单测）
 *
 * 现场（2026-11-24 夜）：
 *   · 卷 369GB 已用 **99.8%**，剩余从 6,067MB 掉到 **449MB** 只用了 1 小时；
 *   · `git gc --prune=now` 在 450MB 余量下 `write error. Out of diskspace`，残留 **471MB** 临时包，
 *     余量一度掉到 **1MB**（详见台账 B5063e）。
 *   · 构建需要往 `dist_next/` 写约 **190MB**（vite 产物）+ 40MB 级 sourcemap，而线上 `dist/` 同时存在
 *     ⇒ **余量 <300MB 时 ENOSPC 只是时间问题**，而报错会出现在 vite/esbuild 深处，看起来像"代码坏了"。
 *
 * 口径：
 *   · `free < minMb`（默认 400）⇒ **阻断**并给出可动作提示（`ALLOW_LOW_DISK_BUILD=1` 可显式放行）；
 *   · `free < warnMb`（默认 1200）⇒ 只警告（够构建，但离危险不远）；
 *   · 取不到磁盘信息 ⇒ 不阻断（构建不该因"测不到"而失败，与 `/api/health.disk` 同一条）。
 */

export const DEFAULT_BUILD_MIN_FREE_MB = 400;
export const DEFAULT_BUILD_WARN_FREE_MB = 1200;

/** 给运维看的可动作提示（构建阻断时原样打印） */
export const HEADROOM_HINT = [
  '先量：`node scripts/audit_disk_usage.mjs`（仓库分桶 vs 卷已用）',
  '可安全回收：`node scripts/prune_tmp_artifacts.mjs --apply` / 删 `node_modules/.vite` / `server/data/{dem_cache,tile_cache}`（可再生）',
  '卷上大户需人工决定（例：`D:\\\\backup\\\\Exported_VM-disk1.vmdk` 108.7GB、`D:\\\\baiduyundownload` 47.3GB）',
].join('；');

/**
 * @param {{freeMb:number|null|undefined, minMb?:number, warnMb?:number}} input
 * @returns {{level:'block'|'warn'|'ok'|'unknown', freeMb:number|null, minMb:number, warnMb:number, message:string}}
 */
export function classifyDiskHeadroom(input) {
  const minMb = Number.isFinite(input?.minMb) && input.minMb > 0 ? input.minMb : DEFAULT_BUILD_MIN_FREE_MB;
  const warnMbRaw = Number.isFinite(input?.warnMb) && input.warnMb > 0 ? input.warnMb : DEFAULT_BUILD_WARN_FREE_MB;
  const warnMb = Math.max(warnMbRaw, minMb);
  const freeMb = Number.isFinite(input?.freeMb) ? input.freeMb : null;
  if (freeMb === null) {
    return { level: 'unknown', freeMb: null, minMb, warnMb, message: '磁盘余量取不到（不阻断构建；可用 `node scripts/audit_disk_usage.mjs` 人工确认）' };
  }
  if (freeMb < minMb) {
    return {
      level: 'block',
      freeMb,
      minMb,
      warnMb,
      message: `磁盘余量 ${freeMb}MB < 构建下限 ${minMb}MB —— 构建会写 dist_next≈190MB，ENOSPC 会伪装成"代码报错"。${HEADROOM_HINT}`,
    };
  }
  if (freeMb < warnMb) {
    return {
      level: 'warn',
      freeMb,
      minMb,
      warnMb,
      message: `磁盘余量偏紧：${freeMb}MB（建议 ≥${warnMb}MB）—— 本次构建可以继续。${HEADROOM_HINT}`,
    };
  }
  return { level: 'ok', freeMb, minMb, warnMb, message: `磁盘余量 ${freeMb}MB（≥${warnMb}MB）` };
}
