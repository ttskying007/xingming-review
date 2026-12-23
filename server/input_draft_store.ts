/**
 * 输入草稿服务端存储 — 独立 JSON 文件（server/data/input_draft.json）
 *
 * 背景（C2 需求：输入全量服务端缓存跟账号走）：原出生输入仅存浏览器状态，
 * 换设备登录同一账号后输入丢失。本存储按登录用户（userId）持久化一份「最近一次
 * 分析输入草稿」，支持跨设备自动恢复；每次分析成功后由前端 PUT 覆盖。
 *
 * 读写模式与 history_store.ts 一致：同步 fs + atomicWriteJson 原子写；行级 schema
 * 校验，损坏行丢弃不整库抛错。每用户仅保留 1 条（最新草稿），天然收敛体积。
 */

import { atomicWriteJson, readJsonWithFallback } from './atomic_file.ts';
import path from 'node:path';

/** 输入草稿行（每用户一条） */
export interface InputDraftRow {
  /** 归属用户（JWT userId） */
  userId: string;
  /** 出生/入参输入（birthDate/birthTime/customLng/customLat/timeZone/gender/maritalStatus 等） */
  draft: Record<string, unknown>;
  createdAt: number;
  updatedAt: number;
}

export interface InputDraftFile {
  drafts: InputDraftRow[];
  updatedAt: number;
}

/** 数据文件路径（默认 server/data/input_draft.json，可 env 覆盖便于测试隔离） */
export function inputDraftFilePath(): string {
  return process.env.INPUT_DRAFT_FILE
    ?? path.resolve(process.cwd(), 'server', 'data', 'input_draft.json');
}

export function loadInputDraftFile(): InputDraftFile {
  const raw = readJsonWithFallback<Partial<InputDraftFile> | null>(
    inputDraftFilePath(), () => null, 'input-draft',
  );
  if (!raw || typeof raw !== 'object') return { drafts: [], updatedAt: 0 };
  const rows = Array.isArray(raw.drafts) ? raw.drafts : [];
  const drafts = rows.filter(
    (d): d is InputDraftRow =>
      !!d && typeof d === 'object'
      && typeof (d as InputDraftRow).userId === 'string'
      && (d as InputDraftRow).draft && typeof (d as InputDraftRow).draft === 'object'
      && typeof (d as InputDraftRow).createdAt === 'number',
  );
  return {
    drafts,
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : 0,
  };
}

export function saveInputDraftFile(data: InputDraftFile): void {
  atomicWriteJson(inputDraftFilePath(), data);
}

/** 按 userId 查草稿（无则 undefined） */
export function findUserDraft(data: InputDraftFile, userId: string): InputDraftRow | undefined {
  return data.drafts.find((d) => d.userId === userId);
}

/** 插入/覆盖某用户草稿（同一用户仅保留最新一条） */
export function upsertUserDraft(data: InputDraftFile, userId: string, draft: Record<string, unknown>): InputDraftFile {
  const now = Date.now();
  const rest = data.drafts.filter((d) => d.userId !== userId);
  const row: InputDraftRow = { userId, draft, createdAt: now, updatedAt: now };
  return { drafts: [...rest, row], updatedAt: now };
}
