/**
 * 分析历史路由（R：服务端全量缓存/跨设备历史）
 *
 * 鉴权：与 case_library.ts 同款用户登录校验（Authorization Bearer + verifyToken），
 * 「仅登录用户可读写」。server.ts 全局 userEnforce 守卫开启时本路由同受约束。
 *
 * 端点：
 *   GET    /api/history?type=  → 历史列表（仅摘要，不含 resultFull，控制下发体积）
 *   GET    /api/history/:id    → 单条完整（含 resultFull，跨设备恢复免重算）
 *   PUT    /api/history        → 保存/更新一条（body: { id?, type, title, birthData, config, resultFull, summary }）
 *   DELETE /api/history/:id    → 删除一条（归属隔离）
 */

import { Router } from 'express';
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { verifyToken } from '../license_core.ts';
import { jwtSecret } from '../middleware/authGuard.ts';
import { slimReportForResponseWith } from '../report_slim.ts';
import {
  loadHistoryFile, saveHistoryFileAsync, userHistory, findOwnHistory, historyFilePath,
  rowHasFull, rowFullBytes, writeRowFullAsync, readRowFull, deleteRowFullAsync,
  type HistoryRow,
} from '../history_store.ts';

export const historyRouter = Router();

/** 从 Authorization 头解析登录态（无/非法/匿名令牌返回 null） */
function loggedInUserId(authHeader: string | undefined): string | null {
  if (!authHeader?.startsWith('Bearer ')) return null;
  const payload = verifyToken(authHeader.slice(7), jwtSecret());
  return payload?.userId ?? null;
}

function requireLogin(req: { headers: { authorization?: string } }): string | null {
  return loggedInUserId(req.headers.authorization);
}

/** 安全取字符串字段 */
function str(v: unknown, max = 200): string | undefined {
  return typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined;
}

/** 安全取对象字段 */
function obj(v: unknown): Record<string, unknown> | undefined {
  return v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : undefined;
}

/** 列表脱敏：仅摘要字段（不含 resultFull） */
function toListItem(h: HistoryRow) {
  return {
    id: h.id, type: h.type, title: h.title, createdAt: h.createdAt, updatedAt: h.updatedAt,
    summary: h.summary ?? {},
    hasFull: rowHasFull(h),   // B3586：完整报告可能外置（resultFullRef），不能只看内联字段
  };
}

// GET /api/history — 当前用户历史列表（可选 ?type= 过滤；按时间倒序）
historyRouter.get('/api/history', (req, res) => {
  const userId = requireLogin(req);
  if (!userId) return res.status(401).json({ error: '请先登录', userLoginRequired: true });
  const type = typeof req.query.type === 'string' ? req.query.type : '';
  const file = loadHistoryFile();
  let rows = userHistory(file, userId);
  if (type) rows = rows.filter((h) => h.type === type);
  return res.json({ history: rows.map(toListItem), updatedAt: file.updatedAt });
});

// GET /api/history/archived — 我自己的**被裁剪归档**行（B3557）
// 动机：B3554 起裁剪是「归档而非销毁」，但归档对用户**不可见**——列表里少了几条，用户只会觉得"数据丢了"。
// 只返回摘要（不含 resultFull，体积可控），且**必须在 `/api/history/:id` 之前注册**。
historyRouter.get('/api/history/archived', (req, res) => {
  const userId = requireLogin(req);
  if (!userId) return res.status(401).json({ error: '请先登录', userLoginRequired: true });
  const file = loadHistoryFile();
  const inStore = new Set(file.history.map((h) => h.id));
  const mine = [...latestArchivedById(readArchive()).values()]
    .filter((e) => e.row.userId === userId && !inStore.has(e.row.id))
    .sort((a, b) => (b.archivedAt ?? 0) - (a.archivedAt ?? 0))
    .map((e) => ({
      id: e.row.id,
      type: e.row.type,
      title: e.row.title,
      createdAt: e.row.createdAt,
      archivedAt: e.archivedAt,
      reason: e.reason,
      hasFull: rowHasFull(e.row),
    }));
  return res.json({ archived: mine, count: mine.length });
});

// POST /api/history/archived/:id/restore — 把归档行**放回**热库（归属隔离，幂等）
historyRouter.post('/api/history/archived/:id/restore', async (req, res) => {
  const userId = requireLogin(req);
  if (!userId) return res.status(401).json({ error: '请先登录', userLoginRequired: true });
  const id = String(req.params.id);
  const entry = latestArchivedById(readArchive()).get(id);
  if (!entry || entry.row.userId !== userId) return res.status(404).json({ error: '归档记录不存在' });
  const file = loadHistoryFile();
  if (file.history.some((h) => h.id === id)) {
    return res.json({ ok: true, alreadyInStore: true, id });     // 幂等
  }
  file.history.push(entry.row);
  file.updatedAt = Math.max(file.updatedAt, Date.now());
  await saveHistoryFileAsync(file);
  console.warn(`[history] 用户 ${userId} 从归档恢复 ${id}（原裁剪原因 ${entry.reason}）`);
  return res.json({ ok: true, alreadyInStore: false, id });
});

// GET /api/history/:id — 单条完整（含 resultFull，跨设备恢复）
historyRouter.get('/api/history/:id', (req, res) => {
  const userId = requireLogin(req);
  if (!userId) return res.status(401).json({ error: '请先登录', userLoginRequired: true });
  const file = loadHistoryFile();
  const row = findOwnHistory(file, String(req.params.id), userId);
  if (!row) return res.status(404).json({ error: '历史记录不存在' });
  // B3588：`?meta=1` 只取元数据（出生信息/标题/有无全文），**不下发 resultFull**。
  // 动机（实测）：前端「云端历史 → 找回」只用 birthData 回填排盘输入，却把 31MB 的完整报告整个拉下来
  // （线上实测 2,021ms）。加这个开关后该路径 31MB → ~1KB。
  // 默认行为保持不变（老客户端/外部调用仍拿全文）。
  const metaOnly = req.query.meta === '1' || req.query.meta === 'true';
  const hasFull = rowHasFull(row);
  if (metaOnly) {
    return res.json({
      id: row.id, type: row.type, title: row.title, createdAt: row.createdAt, updatedAt: row.updatedAt,
      birthData: row.birthData ?? {}, config: row.config ?? {}, summary: row.summary ?? {},
      hasFull, resultFull: null, resultFullOmitted: true,
    });
  }
  // B3586：完整报告可能内联（老行）或外置到 history_full/<id>.json（新行）
  const ref = (row as { resultFullRef?: string }).resultFullRef;
  const rawFull = row.resultFull != null ? row.resultFull : (typeof ref === 'string' ? readRowFull(ref) : null);
  // B3593：历史取全文也要遵守**与 `/api/calculate` 相同的瘦身契约**（B3582/B3586）——
  // 老行的 blob 里仍带着 `baziChart.ancientReadings`（8.2MB/份，前端零消费），
  // 若原样下发，就会"接口瘦身了、历史没瘦"，任何将来做「打开历史报告」的路径又变成 31MB。
  // 需要断语显式 `?include=readings`（与 calculate 的开关同名同义）。
  const includeReadings = req.query.include === 'readings';
  let full = rawFull;
  if (rawFull && typeof rawFull === 'object') {
    try { full = slimReportForResponseWith(rawFull, { keepBaziReadings: includeReadings }); } catch { full = rawFull; }
  }
  return res.json({
    id: row.id, type: row.type, title: row.title, createdAt: row.createdAt, updatedAt: row.updatedAt,
    birthData: row.birthData ?? {}, config: row.config ?? {}, resultFull: full,
    summary: row.summary ?? {}, hasFull,
  });
});

// PUT /api/history — 保存/更新（同 id 覆盖；缺 id 生成新行；单用户上限 100 条自动裁剪最旧）
/**
 * B3662 — **探针账号不写历史库**（数据卫生）
 *
 * 由来（B3661 的连带发现）：我的 UI 探针是**登录态**（`13800002700`），跑一次面板复检就会
 * `PUT /api/history` 落一行；行的体积不小（单行可达数十 MB 外置 blob），会挤占单用户 30MB 总量、
 * 触发**体积裁剪**把真实用户更早的行推进归档（可找回，但白白折腾）。
 *
 * 规则：`HISTORY_IGNORE_USERS`（逗号分隔 userId/手机号）里的用户，PUT 一律**不落库**，
 * 直接回 200 + `skipped:true`（探针只关心"链路通不通"，不关心"存没存"）。
 * 默认值包含探针账号；**真实用户不受影响**（配置为空即完全关闭该规则）。
 */
const HISTORY_IGNORE_USERS = new Set(
  (process.env.HISTORY_IGNORE_USERS ?? '13800002700,u_mv1yg78j_ip1kp9tu').split(',').map((x) => x.trim()).filter(Boolean),
);
/**
 * 探针设备前缀（默认 `probe-`）：我的所有 UI 探针都用 `deviceId: 'probe-…'` 登录。
 * **实测教训**：只按"手机号"匹配不够——令牌里的 `userId` 是 `u_mv1yg78j_ip1kp9tu` 这种 id，
 * 手机号根本不出现在载荷里（首版实测 PUT 仍返回 `{ok:true,id}`，库虽没涨但接口没跳过）。
 * 所以按 **userId ∪ 设备前缀**双条件判定，任一命中即跳过。
 */
/**
 * B4174 — **改成函数读取**（与 `server/request_context.ts:83` 对齐）。
 *
 * 由来：同一个环境变量在两处的读法不一致 —— `request_context.ts` 是在函数里现读，
 * 这里却是模块级常量。于是"改 `process.env` 再跑"只影响归因、不影响落库跳过，
 * 而两者行为**本应一致**（都是"探针账号不写历史"）。审计脚本实测：全仓 17 处模块级
 * env 常量里，只有这一处**没有任何 `*ForTest` 注入点**。
 */
const historyIgnoreDevicePrefixes = (): string[] =>
  (process.env.HISTORY_IGNORE_DEVICE_PREFIXES ?? 'probe-')
    .split(',').map((x) => x.trim()).filter(Boolean);

historyRouter.put('/api/history', async (req, res) => {
  const userId = requireLogin(req);
  if (!userId) return res.status(401).json({ error: '请先登录', userLoginRequired: true });
  // B3662：探针账号直接跳过写库（不落盘、不触发裁剪），但要**如实告知**链路是通的
  const deviceId = (() => {
    const auth = req.headers.authorization;
    if (!auth?.startsWith('Bearer ')) return '';
    const payload = verifyToken(auth.slice(7), jwtSecret());
    return typeof payload?.deviceId === 'string' ? payload.deviceId : '';
  })();
  if (HISTORY_IGNORE_USERS.has(userId) || historyIgnoreDevicePrefixes().some((p) => deviceId.startsWith(p))) {
    return res.json({ ok: true, skipped: true, reason: 'probe_account_not_persisted', userId, deviceId });
  }
  const type = str(req.body?.type, 32);
  const title = str(req.body?.title, 120);
  if (!type || !title) {
    return res.status(400).json({ error: '缺少必填字段（type/title）或类型非法' });
  }
  // id 长度校验（防超长 key 撑爆文件/索引）
  const rawId = typeof req.body?.id === 'string' ? req.body.id.trim() : '';
  if (rawId && rawId.length > 64) {
    return res.status(400).json({ error: 'id 过长（上限 64 字符）' });
  }
  const birthData = obj(req.body?.birthData) ?? {};
  const config = obj(req.body?.config) ?? {};
  let resultFull = obj(req.body?.resultFull) ?? null;
  let summary = obj(req.body?.summary) ?? {};
  const now = Date.now();

  // 服务端防御：resultFull 超单行上限（25MB，与单用户 30MB 总量上限对齐，
  // 避免"通过单行校验后被总量裁剪静默删除"）时降级为仅存参数/摘要
  if (resultFull) {
    try {
      if (JSON.stringify(resultFull).length > 25 * 1024 * 1024) resultFull = null;
    } catch {
      resultFull = null;
    }
  }
  // summary 字段序列化大小上限（256KB）：超限丢弃 summary（不影响 resultFull），
  // 防登录用户塞大对象后在列表接口反复读盘膨胀
  if (Object.keys(summary).length > 0) {
    try {
      if (JSON.stringify(summary).length > 256 * 1024) summary = {};
    } catch {
      summary = {};
    }
  }

  const file = loadHistoryFile();
  const id = rawId
    ? rawId
    : `${now.toString(36)}${Math.random().toString(36).slice(2, 10)}`;

  // B3586：**入库前瘦身**。B3582 已确认 `baziChart.ancientReadings` 在前端零消费（8.2MB/份），
  // 却仍被原样写进历史库——库里 22 行就有 187MB，每次保存都要重写整份。
  // 这里复用响应侧同一个瘦身函数（同一个契约：`?include=readings` 才给全量），历史恢复不需要断语库。
  let storedFull = resultFull;
  if (resultFull) {
    try { storedFull = slimReportForResponseWith(resultFull, {}) as typeof resultFull; } catch { storedFull = resultFull; }
  }
  // B3586：先写外置 blob（失败则回退内联——宁可索引大一点，也不能丢用户报告）
  let fullRef: string | null = null;
  let fullBytes = 0;
  if (storedFull) {
    try {
      fullBytes = await writeRowFullAsync(id, storedFull);
      fullRef = id;
    } catch (e) {
      console.warn(`[history] 外置报告写入失败，回退内联存储（id=${id}）:`, (e as Error)?.message ?? e);
      fullRef = null;
    }
  }

  const existing = findOwnHistory(file, id, userId);
  let row: HistoryRow;
  if (existing) {
    row = { ...existing, type, title, birthData, config, resultFull: fullRef ? undefined : storedFull, summary, updatedAt: now,
      ...(fullRef ? { resultFullRef: fullRef, resultFullBytes: fullBytes } : {}) } as HistoryRow;
    file.history = file.history.map((h) => (h.id === id && h.userId === userId ? row : h));
  } else {
    row = { id, userId, type, title, birthData, config, resultFull: fullRef ? undefined : storedFull, summary, createdAt: now, updatedAt: now,
      ...(fullRef ? { resultFullRef: fullRef, resultFullBytes: fullBytes } : {}) } as HistoryRow;
    file.history.push(row);
  }
  // 单用户上限 100 条：按创建时间裁剪最旧（其余用户不受影响）
  // 注意：不能复用 userHistory（其内部已 slice(100)），需基于全量行计数，
  // 否则 `> 100` 恒为 false，物理裁剪成为死代码。
  const mineAll = file.history.filter((h) => h.userId === userId);
  if (mineAll.length > 100) {
    const mineSorted = [...mineAll].sort((a, b) => b.createdAt - a.createdAt);
    const keepIds = new Set(mineSorted.slice(0, 100).map((h) => h.id));
    // B3554：本次写入的行永不被裁（否则"保存成功"的下一秒就被删）
    keepIds.add(row.id);
    const droppedRows = mineAll.filter((h) => !keepIds.has(h.id));
    if (archiveRows(droppedRows, 'count>100') >= 0) {
      file.history = file.history.filter((h) => h.userId !== userId || keepIds.has(h.id));
      // B3553：裁剪必须留痕（此前是**完全静默**的删除——B3551 我用写探针误删了一条真实历史记录）。
      console.warn(`[history] 用户 ${userId} 超过 100 条上限，已归档最旧 ${droppedRows.length} 条（可在 history_archive.jsonl 找回）`);
    }
  }
  // 单用户总体积上限：按创建时间**归档**最旧直至达标（B3554 起先归档再删，永不真丢）
  const mineAfterAll = file.history.filter((h) => h.userId === userId)
    .sort((a, b) => b.createdAt - a.createdAt);
  const sizes = mineAfterAll.map(approxRowBytes);
  const largest = sizes.length ? Math.max(...sizes) : 0;
  // 单条分析结果本身就有 25–48MB，固定 30MB 上限等于「用户刚存这条就超纲」→ 至少留最新两条
  const VOLUME_CAP_BYTES = Math.max(
    Number(process.env.HISTORY_VOLUME_CAP_MB ?? 30) * 1024 * 1024 || 30 * 1024 * 1024,
    largest * 2,
  );
  let volume = sizes.reduce((a, b) => a + b, 0);
  if (volume > VOLUME_CAP_BYTES) {
    const trimIds = new Set<string>();
    // mineAfterAll 为最新在前；从尾部（最旧）开始归档，且**永不归档本次写入的行**
    for (let i = mineAfterAll.length - 1; i >= 0; i--) {
      if (volume <= VOLUME_CAP_BYTES) break;
      if (mineAfterAll[i].id === row.id) continue;
      volume -= sizes[i];
      trimIds.add(mineAfterAll[i].id);
    }
    const trimRows = mineAfterAll.filter((h) => trimIds.has(h.id));
    const freed = trimRows.reduce((a, h) => a + approxRowBytes(h), 0);
    if (archiveRows(trimRows, 'volume') >= 0) {
      file.history = file.history.filter((h) => h.userId !== userId || !trimIds.has(h.id));
      // B3553/B3554：归档留痕（含 id），出事可精确找回；不再有静默删除。
      console.warn(`[history] 用户 ${userId} 超过 ${Math.round(VOLUME_CAP_BYTES / 1024 / 1024)}MB 上限，`
        + `已归档最旧 ${trimIds.size} 条 / 约 ${Math.round(freed / 1024 / 1024)}MB，已归档 id: ${[...trimIds].join(',')}`);
    }
  }
  file.updatedAt = Math.max(file.updatedAt, now);
  await saveHistoryFileAsync(file);
  return res.json({ ok: true, id: row.id, createdAt: row.createdAt });
});

/**
 * B3554：被裁剪掉的历史**先归档再删除**，永不真丢。
 *
 * 起因（B3553 的后续核查）：恢复完 `mvjpvekogi5aoh77` 之后我发现**这个风险还在**——
 * 库里 5 个账号的现有历史都超过「单用户 30MB」上限，也就是说他们**下一次保存就会再裁一次**，
 * 而我刚恢复的那条（单行 48.8MB）会被"最旧优先"直接删掉。根子在于：单条分析结果本身就有 25–48MB，
 * 拿 30MB 当上限等于「用户刚存的这条就超纲」。
 *
 * 三条修正：
 * 1. **归档而非销毁**：被裁剪的行追加写入 `history_archive.jsonl`（一行一条，含 archivedAt/reason）；
 * 2. **永不裁剪本次写入的那一行**（`keepId`）——否则用户"保存成功"紧接着就被删；
 * 3. 上限改为 `max(30MB, 2 × 最大单行)`，保证总能留下最新两条，超出才归档。
 */
function historyArchivePath(): string {
  // B3556：默认路径**跟随 store 路径**（`<store>.archive.jsonl`），而不是写死 server/data。
  // 否则一旦 `HISTORY_DATA_FILE` 被重定向（测试/多环境），归档仍落进**生产目录**——
  // 实测踩过：`history.test.ts` 的裁剪把 58.7MB 测试垃圾写进了真实 `server/data/history_archive.jsonl`。
  return process.env.HISTORY_ARCHIVE_FILE ?? `${historyFilePath()}.archive.jsonl`;
}

interface ArchivedEntry { archivedAt: number; reason: string; row: HistoryRow }

/** 读归档（一行一条 JSON）；坏行跳过，文件不存在返回空数组 */
function readArchive(): ArchivedEntry[] {
  const file = historyArchivePath();
  if (!existsSync(file)) return [];
  const out: ArchivedEntry[] = [];
  try {
    for (const line of readFileSync(file, 'utf8').split('\n')) {
      const t = line.trim();
      if (!t) continue;
      try {
        const e = JSON.parse(t) as ArchivedEntry;
        if (e?.row?.id) out.push(e);
      } catch { /* 坏行跳过 */ }
    }
  } catch { /* 读失败按空处理 */ }
  return out;
}

/** 同 id 多条归档取最新一条（多次裁剪/多次恢复都会追加） */
function latestArchivedById(entries: ArchivedEntry[]): Map<string, ArchivedEntry> {
  const m = new Map<string, ArchivedEntry>();
  for (const e of entries) {
    const prev = m.get(e.row.id);
    if (!prev || (e.archivedAt ?? 0) >= (prev.archivedAt ?? 0)) m.set(e.row.id, e);
  }
  return m;
}

function archiveRows(rows: HistoryRow[], reason: string): number {
  if (!rows.length) return 0;
  const file = historyArchivePath();
  try {
    mkdirSync(path.dirname(file), { recursive: true });
    const now = Date.now();
    const lines = rows.map((r) => JSON.stringify({ archivedAt: now, reason, row: r })).join('\n');
    appendFileSync(file, `${lines}\n`, 'utf8');
    return rows.length;
  } catch (e) {
    // 归档失败时**宁可保留**这些行（不删），把问题留给日志，而不是静默销毁数据
    console.warn(`[history] 归档失败（本次不裁剪，数据保留）: ${(e as Error)?.message ?? e}`);
    return -1;
  }
}

/**
 * 估算单行体积（JSON 序列化长度，用于总体积裁剪）。
 *
 * B3586：**记忆化**。原实现对每个用户行都 `JSON.stringify` 一遍——一个用户 6 条 × 11–48MB
 * 就是一次保存里额外 150MB 的同步序列化（≈1–2s，且阻塞事件循环）。
 * 现在：写入时把实测字节记到 `row.bytes`，读过/算过的按 `id:updatedAt` 缓存；
 * 只有冷行（老数据、从未算过）才真正 stringify 一次，之后复用。
 */
const rowBytesMemo = new Map<string, number>();
function approxRowBytes(h: HistoryRow): number {
  // B3586：有外置 blob 时，（行 − 全文）+ blob 字节，全部是 O(1) 读取，不再 stringify 整行
  const fullBytes = rowFullBytes(h);
  if (fullBytes > 0) {
    const key0 = `${h.id}:${h.updatedAt ?? h.createdAt}`;
    const base = rowBytesMemo.get(key0);
    if (base !== undefined) return base + fullBytes;
    let baseBytes = 0;
    try {
      const { resultFull: _inline, ...rest } = h as HistoryRow & { resultFull?: unknown };
      baseBytes = JSON.stringify(rest).length;
    } catch { baseBytes = 1024; }
    rowBytesMemo.set(key0, baseBytes);
    return baseBytes + fullBytes;
  }
  const stamped = (h as { bytes?: number }).bytes;
  if (typeof stamped === 'number' && stamped > 0) return stamped;
  const key = `${h.id}:${h.updatedAt ?? h.createdAt}`;
  const hit = rowBytesMemo.get(key);
  if (hit !== undefined) return hit;
  let bytes = 1024;
  try {
    bytes = JSON.stringify(h).length;
  } catch { /* 循环引用等异常：按小行处理 */ }
  rowBytesMemo.set(key, bytes);
  return bytes;
}

// DELETE /api/history/:id — 删除（归属隔离）
historyRouter.delete('/api/history/:id', async (req, res) => {
  const userId = requireLogin(req);
  if (!userId) return res.status(401).json({ error: '请先登录', userLoginRequired: true });
  const file = loadHistoryFile();
  const before = file.history.length;
  const doomed = file.history.filter((h) => h.id === String(req.params.id) && h.userId === userId);
  file.history = file.history.filter((h) => !(h.id === String(req.params.id) && h.userId === userId));
  if (file.history.length === before) return res.status(404).json({ error: '历史记录不存在' });
  // B3586：外置 blob 一并删除（不留孤儿文件）
  for (const d of doomed) {
    const ref = (d as { resultFullRef?: string }).resultFullRef;
    if (typeof ref === 'string') await deleteRowFullAsync(ref);
  }
  file.updatedAt = Date.now();
  await saveHistoryFileAsync(file);
  return res.json({ ok: true });
});
