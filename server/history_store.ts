/**
 * 分析历史服务端存储 — 独立 JSON 文件（server/data/history_data.json）
 *
 * 背景（需求：分析结果服务端全量缓存/历史）：原结果仅存本地 IndexedDB，跨设备
 * 不共享；本存储按登录用户（userId）持久化每次完整分析（birthData + config +
 * resultFull），支持跨设备恢复与多设备历史列表。
 * 读写模式与 case_store.ts 一致：同步 fs + atomicWriteJson 原子写；行级 schema
 * 校验，损坏行丢弃不整库抛错。
 * 结构预留迁移：history 数组后续可 1:1 映射 SQLite 表。
 */

import { existsSync, readFileSync, statSync } from 'node:fs';
import { promises as fsp } from 'node:fs';
import { atomicWriteJsonAsync, atomicWriteJson, readJsonWithFallback } from './atomic_file.ts';
import fs from 'node:fs';
import path from 'node:path';

/** 分析历史行 */
export interface HistoryRow {
  id: string;
  /** 归属用户（JWT userId；未登录不落盘） */
  userId: string;
  /** 分析类型：bazi/ziwei/qizheng/shenshu/fengshui_yang/fengshui_yin/... */
  type: string;
  /** 展示标题（如：张三 2026-01-01 08:30 男 · 八字） */
  title: string;
  /** 出生/入参数据（可恢复重算） */
  birthData: Record<string, unknown>;
  /** 分析配置 */
  config: Record<string, unknown>;
  /** 完整结果（全量缓存：跨设备恢复免重算） */
  resultFull: Record<string, unknown> | null;
  /** 摘要（列表展示用，不随结果全量下发） */
  summary: Record<string, unknown>;
  createdAt: number;
  updatedAt: number;
}

export interface HistoryFile {
  history: HistoryRow[];
  updatedAt: number;
}

/** 数据文件路径（默认 server/data/history_data.json，可 env 覆盖便于测试隔离） */
export function historyFilePath(): string {
  return process.env.HISTORY_DATA_FILE
    ?? path.resolve(process.cwd(), 'server', 'data', 'history_data.json');
}

// B2746：进程内缓存（mtime+size 感知）——history_data.json 现达 150MB，
// 每请求全量 JSON.parse/stringify 致 PUT /api/history 8-10s（10-10 日志实证）。
// 缓存命中时零解析；写后同进程更新缓存并刷新指纹；外部进程/测试改写文件时
// mtime/size 变化自动失效重读（保持 HISTORY_DATA_FILE 测试隔离语义）。
let historyCache: { fingerprint: string; data: HistoryFile } | null = null;
function historyFingerprint(): string {
  try {
    const st = fs.statSync(historyFilePath());
    return `${st.mtimeMs}:${st.size}`;
  } catch {
    return 'missing';
  }
}

export function loadHistoryFile(): HistoryFile {
  const fp = historyFingerprint();
  if (historyCache && historyCache.fingerprint === fp) return historyCache.data;
  const raw = readJsonWithFallback<Partial<HistoryFile> | null>(
    historyFilePath(), () => null, 'history',
  );
  if (!raw || typeof raw !== 'object') return { history: [], updatedAt: 0 };
  const rows = Array.isArray(raw.history) ? raw.history : [];
  const history = rows.filter(
    (h): h is HistoryRow =>
      !!h && typeof h === 'object'
      && typeof (h as HistoryRow).id === 'string'
      && typeof (h as HistoryRow).userId === 'string'
      && typeof (h as HistoryRow).type === 'string'
      && typeof (h as HistoryRow).title === 'string'
      && typeof (h as HistoryRow).createdAt === 'number',
  );
  const data: HistoryFile = {
    history,
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : 0,
  };
  historyCache = { fingerprint: fp, data };
  return data;
}

export function saveHistoryFile(data: HistoryFile): void {
  // B930：紧凑写入（无缩进）——该文件含 resultFull 大负载（单条可达 25MB 上限，
  // 见 routes/history.ts:103），缩进会再放大约一倍体积（实测 76MB→44MB）。
  atomicWriteJson(historyFilePath(), data, false);
  // B2746：写后即时更新进程内缓存（避免下次读再 parse 150MB）
  historyCache = { fingerprint: historyFingerprint(), data };
}

/**
 * B3586：**异步**保存（路由层用这个；同步版保留给测试与兼容调用）。
 *
 * 实测动机：真实用户 `PUT /api/history` = 9.4s，其中 187MB 的落盘（writeFileSync ≈1.5s）
 * 与 store 序列化（stringify ≈1.2s）**全部阻塞主线程** —— 这一段时间整个站点不响应任何请求。
 * 落盘交给 libuv 线程池后，同样的写入不再冻结事件循环（stringify 仍同步，已在路由层做记忆化）。
 * 写序列：同一进程内用 promise 链**串行化**，避免两次并发保存交错写同一 tmp 造成互相覆盖。
 */
let historyWriteChain: Promise<void> = Promise.resolve();
export function saveHistoryFileAsync(data: HistoryFile): Promise<void> {
  const run = async () => {
    await atomicWriteJsonAsync(historyFilePath(), data, false);
    historyCache = { fingerprint: historyFingerprint(), data };
  };
  // 串行链：前一次失败不阻断后续（错误各自抛给各自调用方）
  const next = historyWriteChain.then(run, run);
  historyWriteChain = next.catch(() => undefined);
  return next;
}

/**
 * B3586：`resultFull` **外置存储**（把 187MB 的历史库拆成"小索引 + 一条一个大文件"）。
 *
 * 起因（真实用户日志 + 实测）：`PUT /api/history` 9.4s，且**这 9 秒里整个站点不响应**——
 * 因为每次保存都要 `JSON.stringify` 整份 187MB 库（≈2.4s，同步）再整份重写（≈1.5s）。
 * 把落盘改成异步只解决了后者；序列化仍在主线程。**根因是"一行 11–48MB 的全文都塞在同一个 JSON 里"**。
 *
 * 设计（可回退，不迁移也不坏）：
 *   - 新写入的 `resultFull` 落到 `history_full/<id>.json`，索引行只保留 `resultFullRef` + `resultFullBytes`；
 *   - 老行仍是内联 `resultFull`（读取侧两条路都支持）；
 *   - 归档/恢复只动索引行，blob 文件按 id 常驻（归档不删、删除才删）。
 * 收益：索引库降到个位数 MB → 保存时 stringify 从"整库"变"几千字节"，体积统计也从
 * "把每行都序列化一遍"变成读一个数字（`resultFullBytes`）。
 */
export function historyFullDir(): string {
  return process.env.HISTORY_FULL_DIR
    ?? path.join(path.dirname(historyFilePath()), 'history_full');
}

/** id 白名单：id 会拼进文件名，必须防路径穿越（客户端可自带 id，长度已在校验层限 64） */
export function isSafeHistoryId(id: string): boolean {
  return /^[A-Za-z0-9_-]{1,64}$/.test(id);
}

export function rowFullPath(id: string): string {
  return path.join(historyFullDir(), `${id}.json`);
}

/** 行里是否"带着"完整报告（内联或外置引用都算） */
export function rowHasFull(row: HistoryRow): boolean {
  if (row.resultFull != null) return true;
  const ref = (row as { resultFullRef?: string }).resultFullRef;
  return typeof ref === 'string' && ref.length > 0 && existsSync(rowFullPath(ref));
}

/** 行的完整报告字节数（优先用写入时记录的数字，避免整行 stringify） */
export function rowFullBytes(row: HistoryRow): number {
  const recorded = (row as { resultFullBytes?: number }).resultFullBytes;
  if (typeof recorded === 'number' && recorded > 0) return recorded;
  if (row.resultFull != null) {
    try { return JSON.stringify(row.resultFull).length; } catch { return 0; }
  }
  const ref = (row as { resultFullRef?: string }).resultFullRef;
  if (typeof ref === 'string') {
    try { return statSync(rowFullPath(ref)).size; } catch { return 0; }
  }
  return 0;
}

/** 异步写一条 report blob；返回字节数（失败抛错，调用方回退为内联存储，绝不丢数据） */
export async function writeRowFullAsync(id: string, full: unknown): Promise<number> {
  if (!isSafeHistoryId(id)) throw new Error('unsafe id');
  await fsp.mkdir(historyFullDir(), { recursive: true });
  const json = JSON.stringify(full);
  const tmp = `${rowFullPath(id)}.tmp`;
  await fsp.writeFile(tmp, json, 'utf8');
  await fsp.rename(tmp, rowFullPath(id));
  return Buffer.byteLength(json);
}

/** 读一条 report blob（返回 null 表示没有/读不出来——调用方按 resultFull:null 处理） */
export function readRowFull(ref: string): unknown | null {
  if (!isSafeHistoryId(ref)) return null;
  try {
    const raw = readFileSync(rowFullPath(ref), 'utf8');
    return JSON.parse(raw);
  } catch (e) {
    console.warn(`[history] 读取外置报告 ${ref} 失败:`, (e as Error)?.message ?? e);
    return null;
  }
}

/** 删除一条 report blob（删历史行时调用；不存在不算错） */
export async function deleteRowFullAsync(ref: string): Promise<void> {
  if (!isSafeHistoryId(ref)) return;
  try { await fsp.unlink(rowFullPath(ref)); } catch { /* 不存在即视为已删 */ }
}

/** 单用户历史（按时间倒序，最多 100 条防膨胀） */
export function userHistory(data: HistoryFile, userId: string): HistoryRow[] {
  return data.history
    .filter((h) => h.userId === userId)
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 100);
}

/** 按 id + userId 查行（归属隔离：非本人不可读/删） */
export function findOwnHistory(data: HistoryFile, id: string, userId: string): HistoryRow | undefined {
  return data.history.find((h) => h.id === id && h.userId === userId);
}
