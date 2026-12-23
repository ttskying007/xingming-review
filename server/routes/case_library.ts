/**
 * 命例库路由 — 双轨同步（服务端 + 本地）C1
 *
 * 鉴权：与 auth.ts claim-device 同款用户登录校验（Authorization Bearer + verifyToken），
 * 「仅登录用户可读写」。server.ts 的全局 userEnforce 守卫开启时本路由同受约束
 * （/api/cases 不在白名单），此处自校验兜底 userEnforce 关闭场景。
 *
 * 同步语义（updatedAt 后者胜）：
 *   - 客户端上传本地全量 { cases, clientUpdatedAt }；
 *   - 同 id 双方都有 → 比较 updatedAt，大者胜（服务端胜时行随 deleted 标记下发，客户端删）；
 *   - 服务端独有且 updatedAt > clientUpdatedAt → 下发（服务端新增/他在别处更新）；
 *   - 客户端独有 → 写入服务端；
 *   - 冲突 = 服务端与客户端在同一基线（clientUpdatedAt）之后都改过 → 服务端胜并列入 conflicts。
 */

import { Router } from 'express';
import { verifyToken } from '../license_core.ts';
import { jwtSecret } from '../middleware/authGuard.ts';
import {
  loadCaseFile, saveCaseFile, touchCaseFile,
  type ServerCaseRow,
} from '../case_store.ts';

export const caseLibraryRouter = Router();

/** 从 Authorization 头解析登录态（无/非法/匿名令牌返回 null） */
function loggedInUserId(authHeader: string | undefined): string | null {
  if (!authHeader?.startsWith('Bearer ')) return null;
  const payload = verifyToken(authHeader.slice(7), jwtSecret());
  return payload?.userId ?? null;
}

function requireLogin(req: { headers: { authorization?: string } }): string | null {
  return loggedInUserId(req.headers.authorization);
}

/** 校验命例行入参（对齐 importCases 基本验证），非法返回 null */
function sanitizeCaseInput(body: unknown): Omit<ServerCaseRow, 'id' | 'createdAt' | 'updatedAt'> | null {
  if (!body || typeof body !== 'object') return null;
  const r = body as Record<string, unknown>;
  if (
    typeof r.name !== 'string' || !r.name.trim() ||
    typeof r.birthYear !== 'number' ||
    typeof r.birthMonth !== 'number' ||
    typeof r.birthDay !== 'number' ||
    typeof r.birthHour !== 'number'
  ) {
    return null;
  }
  return {
    name: r.name.trim().slice(0, 64),
    gender: r.gender === 'female' ? 'female' : 'male',
    birthYear: r.birthYear,
    birthMonth: r.birthMonth,
    birthDay: r.birthDay,
    birthHour: r.birthHour,
    birthMinute: typeof r.birthMinute === 'number' ? r.birthMinute : undefined,
    longitude: typeof r.longitude === 'number' ? r.longitude : undefined,
    latitude: typeof r.latitude === 'number' ? r.latitude : undefined,
    locationName: typeof r.locationName === 'string' ? r.locationName : undefined,
    notes: typeof r.notes === 'string' ? r.notes : undefined,
    notesHtml: typeof r.notesHtml === 'string' ? r.notesHtml : undefined,
    tags: Array.isArray(r.tags)
      ? r.tags.filter((t): t is string => typeof t === 'string').slice(0, 20)
      : undefined,
    starCode: typeof r.starCode === 'string' ? r.starCode : undefined,
    source: r.source === 'book' ? 'book' : 'user',
    // P2 来源属性：显式值优先；book 来源未标注回填 'constructed'（历史 seed 行如实标为构造示范）
    provenance: r.provenance === 'original' ? 'original'
      : r.provenance === 'constructed' ? 'constructed'
      : r.source === 'book' ? 'constructed'
      : undefined,
  };
}

// GET /api/cases — 未软删列表（可选 ?query= / ?tag= 过滤）
caseLibraryRouter.get('/api/cases', (req, res) => {
  const userId = requireLogin(req);
  if (!userId) return res.status(401).json({ error: '请先登录', userLoginRequired: true });
  const file = loadCaseFile();
  let rows = file.cases.filter((c) => !c.deleted);
  const q = typeof req.query.query === 'string' ? req.query.query.trim().toLowerCase() : '';
  const tag = typeof req.query.tag === 'string' ? req.query.tag.trim().toLowerCase() : '';
  if (q) {
    rows = rows.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.tags ?? []).some((t) => t.toLowerCase().includes(q)) ||
        (c.notes ?? '').toLowerCase().includes(q) ||
        (c.locationName ?? '').toLowerCase().includes(q)
    );
  }
  if (tag) rows = rows.filter((c) => (c.tags ?? []).some((t) => t.toLowerCase() === tag));
  return res.json({ cases: rows, updatedAt: file.updatedAt });
});

// POST /api/cases — 新增
caseLibraryRouter.post('/api/cases', (req, res) => {
  const userId = requireLogin(req);
  if (!userId) return res.status(401).json({ error: '请先登录', userLoginRequired: true });
  const input = sanitizeCaseInput(req.body);
  if (!input) return res.status(400).json({ error: '缺少必填字段（name/birthYear/birthMonth/birthDay/birthHour）或类型非法' });
  const now = Date.now();
  const id = typeof req.body?.id === 'string' && req.body.id ? req.body.id : `${now.toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  const row: ServerCaseRow = {
    ...input,
    id,
    createdAt: now,
    updatedAt: now,
    // fix5c 归属：book 来源行（seed 回传）不打归属保持公共；用户新行归属当前登录用户
    ...(input.source === 'book' ? {} : { userId }),
  };
  const file = loadCaseFile();
  // 幂等：同 id 已存在则 409（客户端同步走 /sync，避免误覆盖）
  if (file.cases.some((c) => c.id === id)) {
    return res.status(409).json({ error: `命例 ${id} 已存在` });
  }
  file.cases.push(row);
  touchCaseFile(file, now);
  saveCaseFile(file);
  return res.status(201).json({ case: row });
});

// PUT /api/cases/:id — 更新（仅未软删行可更新）
caseLibraryRouter.put('/api/cases/:id', (req, res) => {
  const userId = requireLogin(req);
  if (!userId) return res.status(401).json({ error: '请先登录', userLoginRequired: true });
  const file = loadCaseFile();
  const idx = file.cases.findIndex((c) => c.id === req.params.id);
  if (idx === -1 || file.cases[idx].deleted) {
    return res.status(404).json({ error: `命例 ${req.params.id} 不存在` });
  }
  // fix5c 归属隔离：有归属且非本人 → 403（公共行无 userId 维持旧行为）
  if (file.cases[idx].userId && file.cases[idx].userId !== userId) {
    return res.status(403).json({ error: '无权修改他人命例', forbidden: true });
  }
  const input = sanitizeCaseInput(req.body);
  if (!input) return res.status(400).json({ error: '缺少必填字段或类型非法' });
  const now = Date.now();
  const merged: ServerCaseRow = { ...file.cases[idx], ...input, updatedAt: now };
  file.cases[idx] = merged;
  touchCaseFile(file, now);
  saveCaseFile(file);
  return res.json({ case: merged });
});

// DELETE /api/cases/:id — 软删标记（保留行供同步追溯，列表/sync 均过滤）
caseLibraryRouter.delete('/api/cases/:id', (req, res) => {
  const userId = requireLogin(req);
  if (!userId) return res.status(401).json({ error: '请先登录', userLoginRequired: true });
  const file = loadCaseFile();
  const idx = file.cases.findIndex((c) => c.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: `命例 ${req.params.id} 不存在` });
  // fix5c 归属隔离：有归属且非本人 → 403
  if (file.cases[idx].userId && file.cases[idx].userId !== userId) {
    return res.status(403).json({ error: '无权删除他人命例', forbidden: true });
  }
  if (file.cases[idx].deleted) return res.json({ ok: true, alreadyDeleted: true });
  const now = Date.now();
  file.cases[idx] = { ...file.cases[idx], deleted: true, updatedAt: now };
  touchCaseFile(file, now);
  saveCaseFile(file);
  return res.json({ ok: true });
});

// POST /api/cases/sync — 双轨同步（body: { cases: 本地全量, clientUpdatedAt: 本地库级 updatedAt }）
// 返回 { server: 需客户端合并的服务端权威行, deletedIds, conflicts, serverUpdatedAt }
caseLibraryRouter.post('/api/cases/sync', (req, res) => {
  const userId = requireLogin(req);
  if (!userId) return res.status(401).json({ error: '请先登录', userLoginRequired: true });
  const rawCases = req.body?.cases;
  if (!Array.isArray(rawCases)) {
    return res.status(400).json({ error: '缺少 cases 数组' });
  }
  const clientUpdatedAt = typeof req.body?.clientUpdatedAt === 'number' ? req.body.clientUpdatedAt : 0;
  const file = loadCaseFile();
  const serverRows = new Map(file.cases.map((c) => [c.id, c]));
  const clientRows = new Map<string, ServerCaseRow>();
  for (const raw of rawCases) {
    const input = sanitizeCaseInput(raw);
    if (!input) continue;
    const r = raw as Record<string, unknown>;
    const id = typeof r.id === 'string' && r.id ? r.id : '';
    if (!id) continue;
    clientRows.set(id, {
      ...input,
      id,
      createdAt: typeof r.createdAt === 'number' ? r.createdAt : Date.now(),
      updatedAt: typeof r.updatedAt === 'number' ? r.updatedAt : Date.now(),
    });
  }

  const now = Date.now();
  const serverPush: ServerCaseRow[] = [];
  const deletedIds: string[] = [];
  const conflicts: Array<{ id: string; serverUpdatedAt: number; clientUpdatedAt: number }> = [];

  // 1) 客户端有该 id 的行
  for (const [id, clientRow] of clientRows) {
    const serverRow = serverRows.get(id);
    if (!serverRow) {
      // 客户端独有 → 写入服务端；fix5c 归属：新行归属当前用户，book 来源（seed 回传）不打归属
      serverRows.set(id, {
        ...clientRow,
        source: clientRow.source ?? 'user',
        ...(clientRow.source === 'book' ? {} : { userId }),
      });
      continue;
    }
    if (clientRow.updatedAt >= serverRow.updatedAt) {
      // fix5c 归属冲突：他人行（有归属且非本人）客户端胜也不能覆写 → 服务端胜 + 列冲突
      if (serverRow.userId && serverRow.userId !== userId) {
        if (serverRow.deleted) {
          deletedIds.push(id);
        } else {
          serverPush.push(serverRow);
        }
        if (clientRow.updatedAt > clientUpdatedAt) {
          conflicts.push({ id, serverUpdatedAt: serverRow.updatedAt, clientUpdatedAt: clientRow.updatedAt });
        }
        continue;
      }
      // 客户端胜 → 覆写服务端（复活被软删行：同步上传视为用户仍持有）
      // 归属保持：公共行（无 userId）不被夺取维持公共语义；本人行保留原 userId（不信任客户端上报）
      serverRows.set(id, { ...clientRow, deleted: false, userId: serverRow.userId });
    } else {
      // 服务端胜
      if (serverRow.deleted) {
        deletedIds.push(id);
      } else {
        serverPush.push(serverRow);
      }
      // 客户端在同一基线之后也改过 → 冲突（服务端胜）
      if (clientRow.updatedAt > clientUpdatedAt) {
        conflicts.push({ id, serverUpdatedAt: serverRow.updatedAt, clientUpdatedAt: clientRow.updatedAt });
      }
    }
  }

  // 2) 服务端独有（客户端无此 id）
  for (const row of file.cases) {
    if (clientRows.has(row.id)) continue;
    if (row.deleted) {
      deletedIds.push(row.id);
    } else if (row.updatedAt > clientUpdatedAt) {
      serverPush.push(row);
    }
    // 服务端旧行（updatedAt ≤ clientUpdatedAt）且客户端无 → 客户端物理删除，尊重不复活
  }

  // 3) 写盘（仅当有客户端行写入时才落盘，避免只读 sync 也刷新文件）
  let changed = false;
  for (const [, row] of serverRows) {
    const old = file.cases.find((c) => c.id === row.id);
    if (!old || JSON.stringify(old) !== JSON.stringify(row)) { changed = true; break; }
  }
  if (changed) {
    file.cases = Array.from(serverRows.values());
    touchCaseFile(file, now);
    saveCaseFile(file);
  }

  return res.json({
    server: serverPush,
    deletedIds,
    conflicts,
    serverUpdatedAt: file.updatedAt,
  });
});

