/**
 * B4014 — `dist/assets` 同名多份 chunk 的**统一取样助手**。
 *
 * 背景（B4013b 实证）：B3841 的资源保留策略会在 `dist/assets` 保留旧构建的同名 chunk
 *（实测 `report-components-*.js` 同时 3 份）。多处“产物图”锁用
 * `readdirSync(assets).find(f => f.startsWith(prefix))` —— 取到的是**目录顺序第一份**，
 * 很可能是旧版本 ⇒ **锁的结果取决于文件系统的偶然顺序**（b3005 因此假红）。
 *
 * 判据：同一前缀取 **mtime 最新**的一份。旧 chunk 只是“给已打开页面兜底懒加载”的遗留，
 * 不该参与当前依赖图分析。
 *
 * 用法：
 * ```ts
 * import { latestChunk, readChunkHead, chunkFiles } from '../fixtures/dist_chunk.ts';
 * const js = latestChunk('report-components-');           // 最新一份
 * const head = readChunkHead(js, 6000);                    // 静态 import 必在头部
 * const all = chunkFiles();                                // 全量（含旧），用于 includes 判断
 * ```
 */
import { readdirSync, statSync, readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

export const DIST = resolve(process.cwd(), 'dist');
export const ASSETS = resolve(DIST, 'assets');

/** `dist/assets` 下所有 .js chunk（**含历史副本**，仅用于 `includes` 判断） */
export function chunkFiles(): string[] {
  if (!existsSync(ASSETS)) return [];
  return readdirSync(ASSETS).filter((f) => f.endsWith('.js') && !f.endsWith('.map.js'));
}

/** 同一前缀里 **mtime 最新** 的一份（找不到返回 undefined） */
export function latestChunk(prefix: string): string | undefined {
  if (!existsSync(ASSETS)) return undefined;
  return chunkFiles()
    .filter((f) => f.startsWith(prefix))
    .map((f) => ({ f, t: statSync(resolve(ASSETS, f)).mtimeMs }))
    .sort((a, b) => b.t - a.t)[0]?.f;
}

/** 同 `latestChunk`，但找不到即抛错（锁里更愿意“响亮地失败”） */
export function requireLatestChunk(prefix: string): string {
  const f = latestChunk(prefix);
  if (!f) throw new Error(`dist/assets/${prefix}*.js 不存在（先 npm run build）`);
  return f;
}

/** 读 chunk 源码；headBytes > 0 时只读头部（静态 import 必在文件头） */
export function readChunkHead(file: string, headBytes = 0): string {
  const s = readFileSync(resolve(ASSETS, file), 'utf8');
  return headBytes > 0 ? s.slice(0, headBytes) : s;
}

/** 本代构建的产物（mtime 不早于 index.html - 120s），用于“只看本次构建”的分析 */
export function currentGenerationChunks(): string[] {
  const idx = resolve(DIST, 'index.html');
  if (!existsSync(idx)) return [];
  const indexMtime = statSync(idx).mtimeMs;
  return chunkFiles().filter((f) => statSync(resolve(ASSETS, f)).mtimeMs >= indexMtime - 120_000);
}
