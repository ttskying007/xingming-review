/**
 * 输入草稿路由（C2：输入全量服务端缓存跟账号走）
 *
 * 鉴权：与 history.ts 同款用户登录校验（Authorization Bearer + verifyToken），
 * 「仅登录用户可读写」。server.ts 全局 userEnforce 守卫开启时本路由同受约束。
 *
 * 端点：
 *   GET /api/input-draft       → 当前用户草稿（{ found, draft }；无草稿 found=false）
 *   PUT /api/input-draft       → 保存/覆盖草稿（body: { draft }，draft 为输入对象）
 *
 * 用途：换设备登录同一账号 → App 挂载时拉取草稿提示恢复；分析成功后自动保存。
 */

import { Router } from 'express';
import { verifyToken } from '../license_core.ts';
import { jwtSecret } from '../middleware/authGuard.ts';
import {
  loadInputDraftFile, saveInputDraftFile, findUserDraft, upsertUserDraft,
} from '../input_draft_store.ts';

export const inputDraftRouter = Router();

/** 从 Authorization 头解析登录态（无/非法/匿名令牌返回 null） */
function loggedInUserId(authHeader: string | undefined): string | null {
  if (!authHeader?.startsWith('Bearer ')) return null;
  try {
    const payload = verifyToken(authHeader.slice(7), jwtSecret());
    return typeof payload?.userId === 'string' ? payload.userId : null;
  } catch {
    return null;
  }
}

// GET /api/input-draft — 当前用户草稿
inputDraftRouter.get('/api/input-draft', (req, res) => {
  const userId = loggedInUserId(req.headers.authorization);
  if (!userId) return res.status(401).json({ error: '请先登录', userLoginRequired: true });
  const file = loadInputDraftFile();
  const row = findUserDraft(file, userId);
  if (!row) return res.json({ found: false, draft: null });
  return res.json({ found: true, draft: row.draft, updatedAt: row.updatedAt });
});

// PUT /api/input-draft — 保存/覆盖草稿
// 草稿大小收敛：≤64KB（输入字段有限；超限拒绝防滥用）
inputDraftRouter.put('/api/input-draft', (req, res) => {
  const userId = loggedInUserId(req.headers.authorization);
  if (!userId) return res.status(401).json({ error: '请先登录', userLoginRequired: true });
  const draft = req.body?.draft;
  if (!draft || typeof draft !== 'object' || Array.isArray(draft)) {
    return res.status(400).json({ error: 'draft 必须为对象' });
  }
  try {
    const size = JSON.stringify(draft).length;
    if (size > 64 * 1024) {
      return res.status(413).json({ error: '草稿过大（上限 64KB）' });
    }
  } catch {
    return res.status(400).json({ error: 'draft 序列化失败' });
  }
  const file = loadInputDraftFile();
  const next = upsertUserDraft(file, userId, draft as Record<string, unknown>);
  saveInputDraftFile(next);
  return res.json({ ok: true, updatedAt: next.updatedAt });
});
