/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 命例库管理引擎 — CRUD、安星码、导入/导出、双轨同步、内置示范案例
 */

import { SEED_CASES } from "../data/seed_cases.ts";
import { logger } from '../utils/logger';   // B5217：控制台输出统一走 logger（src console 棘轮归零）

// ============ 数据模型 ============

export interface BirthCase {
  id: string;
  name: string;
  gender: "male" | "female";
  birthYear: number;
  birthMonth: number;
  birthDay: number;
  birthHour: number;       // 时辰 0-11
  birthMinute?: number;
  longitude?: number;
  latitude?: number;
  locationName?: string;
  /** 纯文本备注（旧格式，向后兼容）；D2 富文本备注见 notesHtml */
  notes?: string;
  /** 富文本备注（HTML，D2）；notes 保留纯文本摘要供搜索，两字段独立 */
  notesHtml?: string;
  tags?: string[];
  starCode?: string;
  /** 来源标识：book（seed 内置案例）/ user（用户录入）；透传服务端 sync */
  source?: "user" | "book";
  /** 来源属性：original=原书真实命例 / constructed=构造示范（P2 如实标注） */
  provenance?: "original" | "constructed";
  createdAt: number;
  updatedAt: number;
}

export interface CaseLibrary {
  cases: BirthCase[];
  version: string;
  /** 库级时间戳（双轨同步基线；旧数据零迁移缺省取各行最大值） */
  updatedAt?: number;
}

// ============ 常量 ============

const STORAGE_KEY = "xmsy_case_library";
const LIB_VERSION = "1.0.0";

/**
 * B5116 —— 安星码的「月」位是 **12 符号编码**，不是月天干。
 *
 * 原名叫 `MONTH_TIANGAN`（月天干），但天干只有 10 个，而安星码要 1 位字符表示 1–12 月
 * ⇒ 用 `子/丑` 补位成 12 个互异字符。**这只能当“编码字母表”用**：
 * 若有人照名字拿它当月干查表（月干本应由年干经五虎遁推），会得到 `子/丑` 这种非天干的值。
 * 原名与内容不符，连注释都写成了「1 位月(天干)」—— 一并改掉。
 */
const MONTH_CODE_ALPHABET = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸", "子", "丑"];
const HOUR_DIZHI = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];

// ============ 工具函数 ============

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

// ============ LocalStorage CRUD ============

export function loadCaseLibrary(): CaseLibrary {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { cases: [], version: LIB_VERSION, updatedAt: 0 };
    const parsed = JSON.parse(raw) as CaseLibrary;
    if (!parsed.cases || !Array.isArray(parsed.cases)) {
      return { cases: [], version: LIB_VERSION, updatedAt: 0 };
    }
    // 旧数据零迁移：库级基线取各行最大 updatedAt（不写回，下次变更自然带上）
    if (typeof parsed.updatedAt !== "number") {
      parsed.updatedAt = parsed.cases.reduce((m, c) => Math.max(m, c.updatedAt ?? 0), 0);
    }
    return parsed;
  } catch {
    return { cases: [], version: LIB_VERSION, updatedAt: 0 };
  }
}

export function saveCaseLibrary(lib: CaseLibrary): void {
  try {
    const serialized = JSON.stringify(lib);
    localStorage.setItem(STORAGE_KEY, serialized);
  } catch (e) {
    if (e instanceof DOMException && e.name === "QuotaExceededError") {
      console.warn("[存储] case_library 保存失败：localStorage 配额已满");
      // 尝试保留最近 10 条命例
      if (lib.cases.length > 10) {
        lib.cases = lib.cases.slice(-10);
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(lib));
          logger.debug('case_library', `[存储清理] case_library 已裁剪至 ${lib.cases.length} 条`);
          return;
        } catch { /* fall through */ }
      }
      console.error("[存储] case_library 清理后仍无法保存，请手动删除旧数据");
      return;
    }
    throw e;
  }
}

export function addCase(
  input: Omit<BirthCase, "id" | "createdAt" | "updatedAt">
): BirthCase {
  const now = Date.now();
  const newCase: BirthCase = {
    ...input,
    id: generateId(),
    createdAt: now,
    updatedAt: now,
    starCode: generateStarCodeFromFields(input),
  };
  const lib = loadCaseLibrary();
  lib.cases.push(newCase);
  lib.updatedAt = Date.now();
  saveCaseLibrary(lib);
  scheduleCasePush();
  return newCase;
}

export function updateCase(id: string, updates: Partial<BirthCase>): BirthCase {
  const lib = loadCaseLibrary();
  const idx = lib.cases.findIndex((c) => c.id === id);
  if (idx === -1) throw new Error(`命例 ${id} 不存在`);
  const merged = { ...lib.cases[idx], ...updates, updatedAt: Date.now() };
  // 如果出生信息变更，重新生成安星码
  if (
    updates.birthYear !== undefined ||
    updates.birthMonth !== undefined ||
    updates.birthDay !== undefined ||
    updates.birthHour !== undefined ||
    updates.gender !== undefined
  ) {
    merged.starCode = generateStarCodeFromFields(merged);
  }
  lib.cases[idx] = merged;
  lib.updatedAt = Date.now();
  saveCaseLibrary(lib);
  scheduleCasePush();
  return merged;
}

export function deleteCase(id: string): void {
  const lib = loadCaseLibrary();
  lib.cases = lib.cases.filter((c) => c.id !== id);
  lib.updatedAt = Date.now();
  saveCaseLibrary(lib);
  scheduleCasePush();
}

/**
 * 按 id 取命例。
 *
 * @unwired 已知未接线（B4847）：命例库的读写由**服务端路由**（`server/routes/case_library.ts`）
 * 直接用 `loadCaseLibrary()` 完成；引擎侧这条便捷查询无读者。
 */
export function getCase(id: string): BirthCase | undefined {
  return loadCaseLibrary().cases.find((c) => c.id === id);
}

export function searchCases(query: string): BirthCase[] {
  const q = query.trim().toLowerCase();
  if (!q) return loadCaseLibrary().cases;
  return loadCaseLibrary().cases.filter(
    (c) =>
      c.name.toLowerCase().includes(q) ||
      (c.tags && c.tags.some((t) => t.toLowerCase().includes(q))) ||
      (c.notes && c.notes.toLowerCase().includes(q)) ||
      (c.starCode && c.starCode.toLowerCase().includes(q)) ||
      (c.locationName && c.locationName.toLowerCase().includes(q))
  );
}

export function getCasesByTag(tag: string): BirthCase[] {
  const t = tag.toLowerCase();
  return loadCaseLibrary().cases.filter(
    (c) => c.tags && c.tags.some((tag) => tag.toLowerCase() === t)
  );
}

// ============ 安星码 ============

function generateStarCodeFromFields(
  input: Pick<BirthCase, "birthYear" | "birthMonth" | "birthDay" | "birthHour" | "gender">
): string {
  const yearPart = String(input.birthYear % 100).padStart(2, "0");
  const monthPart = MONTH_CODE_ALPHABET[input.birthMonth - 1] ?? String(input.birthMonth);
  const dayPart = String(input.birthDay).padStart(2, "0");
  const hourPart = HOUR_DIZHI[input.birthHour] ?? String(input.birthHour);
  const genderPart = input.gender === "male" ? "M" : "F";
  return `${yearPart}${monthPart}${dayPart}${hourPart}${genderPart}`;
}

export function generateStarCode(c: BirthCase): string {
  return generateStarCodeFromFields(c);
}

export function parseStarCode(
  code: string
): Omit<BirthCase, "id" | "createdAt" | "updatedAt" | "name"> {
  const trimmed = code.trim();
  // 格式：2位年 + 1位月(**12 符号编码**，见 MONTH_CODE_ALPHABET) + 2位日 + 1位时(地支) + 1位性别
  // 示例：90甲15午M
  const yearNum = parseInt(trimmed.slice(0, 2), 10);
  if (isNaN(yearNum)) throw new Error("安星码格式错误：年份无效");
  const fullYear = yearNum + (yearNum > 50 ? 1900 : 2000);

  const monthChar = trimmed.slice(2, 3);
  const monthIdx = MONTH_CODE_ALPHABET.indexOf(monthChar);
  if (monthIdx === -1) throw new Error(`安星码格式错误：月份字符 "${monthChar}" 无效`);
  const month = monthIdx + 1;

  const dayNum = parseInt(trimmed.slice(3, 5), 10);
  if (isNaN(dayNum) || dayNum < 1 || dayNum > 31) throw new Error("安星码格式错误：日期无效");

  const hourChar = trimmed.slice(5, 6);
  const hourIdx = HOUR_DIZHI.indexOf(hourChar);
  if (hourIdx === -1) throw new Error(`安星码格式错误：时辰字符 "${hourChar}" 无效`);

  const genderChar = trimmed.slice(6, 7).toUpperCase();
  const gender: "male" | "female" = genderChar === "F" ? "female" : "male";

  return {
    gender,
    birthYear: fullYear,
    birthMonth: month,
    birthDay: dayNum,
    birthHour: hourIdx,
    starCode: trimmed,
  };
}

// ============ 导入 / 导出 ============

export function exportCases(cases: BirthCase[]): string {
  const payload: CaseLibrary = { cases, version: LIB_VERSION };
  return JSON.stringify(payload, null, 2);
}

interface ImportResult {
  cases: BirthCase[];
  skipped: number;
}

export function importCases(jsonString: string): ImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonString);
  } catch {
    throw new Error("JSON 格式无效，无法解析");
  }

  let rawCases: unknown[];
  if (Array.isArray(parsed)) {
    rawCases = parsed;
  } else if (
    parsed &&
    typeof parsed === "object" &&
    "cases" in parsed &&
    Array.isArray((parsed as CaseLibrary).cases)
  ) {
    rawCases = (parsed as CaseLibrary).cases;
  } else {
    throw new Error("数据格式不正确：需为数组或包含 cases 字段的对象");
  }

  const lib = loadCaseLibrary();
  const existingIds = new Set(lib.cases.map((c) => c.id));
  const imported: BirthCase[] = [];
  let skipped = 0;

  for (const raw of rawCases) {
    if (!raw || typeof raw !== "object") { skipped++; continue; }
    const r = raw as Record<string, unknown>;
    // 基本验证
    if (
      typeof r.name !== "string" ||
      typeof r.birthYear !== "number" ||
      typeof r.birthMonth !== "number" ||
      typeof r.birthDay !== "number" ||
      typeof r.birthHour !== "number"
    ) {
      skipped++;
      continue;
    }
    const bc: BirthCase = {
      id: typeof r.id === "string" && !existingIds.has(r.id) ? r.id : generateId(),
      name: r.name,
      gender: r.gender === "female" ? "female" : "male",
      birthYear: r.birthYear,
      birthMonth: r.birthMonth,
      birthDay: r.birthDay,
      birthHour: r.birthHour,
      birthMinute: typeof r.birthMinute === "number" ? r.birthMinute : undefined,
      longitude: typeof r.longitude === "number" ? r.longitude : undefined,
      latitude: typeof r.latitude === "number" ? r.latitude : undefined,
      locationName: typeof r.locationName === "string" ? r.locationName : undefined,
      notes: typeof r.notes === "string" ? r.notes : undefined,
      notesHtml: typeof r.notesHtml === "string" ? r.notesHtml : undefined,
      source: r.source === "book" ? "book" : undefined,
      provenance: r.provenance === "original" || r.provenance === "constructed" ? r.provenance : undefined,
      tags: Array.isArray(r.tags) ? r.tags.filter((t): t is string => typeof t === "string") : undefined,
      starCode: typeof r.starCode === "string" ? r.starCode : undefined,
      createdAt: typeof r.createdAt === "number" ? r.createdAt : Date.now(),
      updatedAt: typeof r.updatedAt === "number" ? r.updatedAt : Date.now(),
    };
    // 若无安星码则生成
    if (!bc.starCode) bc.starCode = generateStarCode(bc);
    existingIds.add(bc.id);
    imported.push(bc);
  }

  lib.cases.push(...imported);
  lib.updatedAt = Date.now();
  saveCaseLibrary(lib);
  scheduleCasePush();
  return { cases: imported, skipped };
}

export function importFromStarCode(code: string, name: string): BirthCase {
  const fields = parseStarCode(code);
  return addCase({ ...fields, name, tags: ["安星码导入"] });
}

export function exportCaseAsText(c: BirthCase): string {
  const lines = [
    `【命例】${c.name}`,
    `安星码：${c.starCode ?? generateStarCode(c)}`,
    `性别：${c.gender === "male" ? "男" : "女"}`,
    `出生：${c.birthYear}年${c.birthMonth}月${c.birthDay}日 ${HOUR_DIZHI[c.birthHour] ?? ""}时`,
  ];
  if (c.locationName) lines.push(`出生地：${c.locationName}`);
  if (c.tags && c.tags.length) lines.push(`标签：${c.tags.join("、")}`);
  if (c.notes) lines.push(`备注：${c.notes}`);
  return lines.join("\n");
}

// ============ 内置示范案例（C3：千里命稿 seed，仅首次初始化） ============

const SEED_FLAG_KEY_V1 = "xmsy_case_seed_v1";
const SEED_FLAG_KEY = "xmsy_case_seed_v2";

/**
 * 首次启动将内置示范案例（《千里命稿》构造示范 41 条 + 现代名人命例 42 条 = 83 条）写入本地命例库。
 * 仅当 v2 标记不存在时执行一次；用户删除后不再复活（标记已存在直接跳过）。
 * 失败静默降级（不打断启动），标记未写入则下次启动重试。
 */
export function ensureSeedCases(): void {
  try {
    if (localStorage.getItem(SEED_FLAG_KEY)) return;
    const lib = loadCaseLibrary();
    // P2 幂等迁移：v1 老库在 v1 时代已插入过全部 seed（v1 标记即证明），
    // 此处仅回填 provenance，绝不补插——用户删除的 seed 不复活（删除后不再复活原则）。
    if (localStorage.getItem(SEED_FLAG_KEY_V1)) {
      const migrated = migrateSeedProvenance(lib);
      if (migrated > 0) {
        lib.updatedAt = Date.now();
        saveCaseLibrary(lib);
        scheduleCasePush();
      }
      localStorage.setItem(SEED_FLAG_KEY, "1");
      return;
    }
    const existingIds = new Set(lib.cases.map((c) => c.id));
    const now = Date.now();
    const toAdd: BirthCase[] = [];
    for (const s of SEED_CASES) {
      if (existingIds.has(s.id)) continue;
      toAdd.push({
        ...s,
        createdAt: now,
        updatedAt: now,
        starCode: generateStarCodeFromFields(s),
      });
      existingIds.add(s.id);
    }
    if (toAdd.length > 0) {
      lib.cases.push(...toAdd);
      lib.updatedAt = Date.now();
      saveCaseLibrary(lib);
      scheduleCasePush();
    }
    localStorage.setItem(SEED_FLAG_KEY, "1");
  } catch (err) {
    // 静默降级：不打断用户启动流程；标记未写入，下次启动重试
    console.warn("[命例库] 内置示范案例初始化失败，已跳过:", err);
  }
}

/**
 * P2 来源标注迁移：v1 老库中已入库的千里命稿 seed 行（book-qianli-*）回填
 * provenance='constructed'。仅补标未标注的行，不删除/不覆盖用户数据，幂等。
 * 返回回填条数；v1 标记不存在（新用户）时由正常 seed 插入流程携带 provenance。
 */
function migrateSeedProvenance(lib: CaseLibrary): number {
  if (!localStorage.getItem(SEED_FLAG_KEY_V1)) return 0;
  let count = 0;
  for (const c of lib.cases) {
    if (c.source === "book" && c.id.startsWith("book-qianli-") && !c.provenance) {
      c.provenance = "constructed";
      count++;
    }
  }
  return count;
}

// ============ 辅助 ============

export function getAllTags(): string[] {
  const tagSet = new Set<string>();
  for (const c of loadCaseLibrary().cases) {
    if (c.tags) c.tags.forEach((t) => tagSet.add(t));
  }
  return Array.from(tagSet).sort();
}

// ============ 双轨同步（C2：服务端 + 本地，失败静默降级纯本地） ============

/** 同步状态：idle 未启动 | syncing 同步中 | synced 已同步 | offline 未登录/离线 | error 失败降级本地 */
export type CaseSyncState = "idle" | "syncing" | "synced" | "offline" | "error";

const SYNC_ENDPOINT = "/api/cases/sync";
const PUSH_DELAY_MS = 800;

let syncState: CaseSyncState = "idle";
let lastSyncAt = 0;
const syncListeners = new Set<(s: CaseSyncState) => void>();
let pushTimer: ReturnType<typeof setTimeout> | null = null;

function setSyncState(s: CaseSyncState): void {
  if (syncState === s) return;
  syncState = s;
  syncListeners.forEach((l) => l(s));
}

export function getCaseSyncState(): CaseSyncState { return syncState; }
export function getLastCaseSyncAt(): number { return lastSyncAt; }
export function subscribeCaseSync(cb: (s: CaseSyncState) => void): () => void {
  syncListeners.add(cb);
  return () => { syncListeners.delete(cb); };
}

/** 取当前登录令牌（与 customPassageInjection 同款懒加载；无登录态返回 null） */
async function getAuthToken(): Promise<string | null> {
  try {
    const { useLicenseStore } = await import("../stores/licenseStore");
    return useLicenseStore.getState().token ?? null;
  } catch {
    return null;
  }
}

/** 服务端行 → 客户端 BirthCase（丢弃 deleted 等同步元数据） */
function toBirthCase(row: Record<string, unknown>): BirthCase {
  const rest = { ...row };
  delete rest.deleted;
  return rest as unknown as BirthCase;
}

/** 将服务端 sync 响应合并进本地库（updatedAt 后者胜），返回是否有变更 */
function applySyncResponse(
  lib: CaseLibrary,
  data: { server?: unknown; deletedIds?: unknown; serverUpdatedAt?: number }
): boolean {
  const byId = new Map(lib.cases.map((c) => [c.id, c]));
  let changed = false;
  const server = Array.isArray(data.server) ? data.server : [];
  for (const raw of server) {
    const row = raw as Record<string, unknown>;
    if (!row || typeof row.id !== "string") continue;
    const existing = byId.get(row.id);
    const updatedAt = typeof row.updatedAt === "number" ? row.updatedAt : 0;
    if (!existing || updatedAt >= (existing.updatedAt ?? 0)) {
      byId.set(row.id, toBirthCase(row));
      changed = true;
    }
  }
  const deletedIds = Array.isArray(data.deletedIds) ? data.deletedIds : [];
  for (const id of deletedIds) {
    if (typeof id === "string" && byId.delete(id)) changed = true;
  }
  if (changed) lib.cases = Array.from(byId.values());
  return changed;
}

/** 执行一次双向同步：上传本地全量 + 拉取服务端差异（启动与本地变更共用入口） */
export async function syncCaseLibrary(): Promise<CaseSyncState> {
  const token = await getAuthToken();
  if (!token) {
    setSyncState("offline");
    return "offline";
  }
  setSyncState("syncing");
  try {
    const lib = loadCaseLibrary();
    const res = await fetch(SYNC_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ cases: lib.cases, clientUpdatedAt: lib.updatedAt ?? 0 }),
    });
    if (res.status === 401) {
      // 令牌失效/未登录：按离线处理，避免反复请求
      setSyncState("offline");
      return "offline";
    }
    if (!res.ok) throw new Error(`同步失败 HTTP ${res.status}`);
    const data = await res.json();
    const base = lib.updatedAt ?? 0;
    const changed = applySyncResponse(lib, data);
    lib.updatedAt = Math.max(base, typeof data.serverUpdatedAt === "number" ? data.serverUpdatedAt : 0);
    if (changed) saveCaseLibrary(lib);
    const conflicts = Array.isArray(data.conflicts) ? data.conflicts : [];
    if (conflicts.length > 0) {
      console.warn(`[同步] ${conflicts.length} 条命例存在多端同时修改，已按服务端版本处理`, conflicts);
    }
    lastSyncAt = Date.now();
    setSyncState("synced");
    return "synced";
  } catch (err) {
    console.warn("[同步] 命例库同步失败，保持本地模式:", err);
    setSyncState("error");
    return "error";
  }
}

/** 本地变更后防抖推送（addCase/updateCase/deleteCase/importCases 内部自动触发） */
export function scheduleCasePush(delay = PUSH_DELAY_MS): void {
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(() => {
    pushTimer = null;
    void syncCaseLibrary();
  }, delay);
}
