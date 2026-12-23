/**
 * 命例库服务端存储 — 独立 JSON 文件（与许可数据 license_data.json 隔离，保持数据纯净）
 *
 * 结构 `{ cases: ServerCaseRow[], updatedAt: number }`；文件路径支持 CASE_LIBRARY_FILE
 * 环境变量重定向（仿 data_store.ts storeFilePath() 模式），便于测试隔离。
 * 读写模式与 data_store.ts 一致：同步 fs + 写前整体序列化（量级为千级命例，足够）。
 * 结构预留迁移：cases 数组后续可 1:1 映射到 SQLite 表。
 */

import { atomicWriteJson, readJsonWithFallback } from './atomic_file.ts';
import path from 'node:path';

/** 命例行：与客户端 BirthCase 对齐 + 同步/来源元数据 */
export interface ServerCaseRow {
  id: string;
  name: string;
  gender: 'male' | 'female';
  birthYear: number;
  birthMonth: number;
  birthDay: number;
  /** 时辰 0-11 */
  birthHour: number;
  birthMinute?: number;
  longitude?: number;
  latitude?: number;
  locationName?: string;
  /** 纯文本备注（旧格式，向后兼容） */
  notes?: string;
  /** D2 富文本备注（HTML）；notes 保留纯文本摘要供搜索，两字段独立 */
  notesHtml?: string;
  tags?: string[];
  starCode?: string;
  createdAt: number;
  updatedAt: number;
  /** 来源标识：user（用户录入/同步）| book（seed 内置案例，用户删除后不再复活） */
  source?: 'user' | 'book';
  /** 来源属性：original=原书真实命例 / constructed=构造示范（P2 如实标注） */
  provenance?: 'original' | 'constructed';
  /** 归属用户：有值时仅创建者本人可改/删（fix5c 归属隔离）；缺省=公共行（seed/历史数据，保持旧行为） */
  userId?: string;
  /** 软删标记（DELETE 端点置位，sync 过滤下发，保留审计追溯） */
  deleted?: boolean;
}

export interface CaseLibraryFile {
  cases: ServerCaseRow[];
  updatedAt: number;
}

/** 数据文件路径（默认 server/data/case_library.json，可 env 覆盖便于测试隔离） */
export function caseFilePath(): string {
  return process.env.CASE_LIBRARY_FILE
    ?? path.resolve(process.cwd(), 'server', 'data', 'case_library.json');
}

export function loadCaseFile(): CaseLibraryFile {
  const raw = readJsonWithFallback<Partial<CaseLibraryFile> | null>(
    caseFilePath(), () => null, 'case-library',
  );
  if (!raw || typeof raw !== 'object') return { cases: [], updatedAt: 0 };
  const rows = Array.isArray(raw.cases) ? raw.cases : [];
  // fix5d：行级 schema 校验——仅保留类型合法的行，损坏行丢弃，不整库抛错（防单行脏数据拖垮全库）
  const cases = rows.filter(
    (c): c is ServerCaseRow =>
      !!c && typeof c === 'object'
      && typeof (c as ServerCaseRow).id === 'string'
      && typeof (c as ServerCaseRow).name === 'string'
      && typeof (c as ServerCaseRow).createdAt === 'number'
      && typeof (c as ServerCaseRow).updatedAt === 'number',
  );
  return {
    cases,
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : 0,
  };
}

export function saveCaseFile(data: CaseLibraryFile): void {
  atomicWriteJson(caseFilePath(), data);
}

/** 新增/覆写一行并刷新库级 updatedAt（调用方负责先 mutate data.cases） */
export function touchCaseFile(data: CaseLibraryFile, now = Date.now()): void {
  data.updatedAt = Math.max(data.updatedAt, now);
}

/** 按 id 查未软删行 */
export function findLiveCase(data: CaseLibraryFile, id: string): ServerCaseRow | undefined {
  const row = data.cases.find((c) => c.id === id);
  return row && !row.deleted ? row : undefined;
}
