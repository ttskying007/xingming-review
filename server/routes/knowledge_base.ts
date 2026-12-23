/**
 * R4 知识库关键字识别路由（本地知识库智能化）
 *
 * 功能：GET /api/knowledge/identify?text=… → 输入自由文本（可含姓名/昵称/手机/
 * 身份证号/邮箱/QQ/地址/车牌等一个或多个关键字），跨维度交叉匹配 knowledge_base.json，
 * 返回候选列表（身份：命主/其他人员 + 与命主关系 + 命中字段 + 置信度）。
 *
 * 安全：
 *   - PII 鉴权复用 customer_profile.ts 的 profileGuard（PROFILE_QUERY_TOKEN）：
 *     生产未配置 → 整条路由 404；令牌不符 → 401（X-Profile-Token 或 Bearer）。
 *   - text 长度限制（≤2000 字符），防超长输入拖垮匹配。
 * 兼容：TXT 手机号通道（GET /api/customer-profile）原样保留，本路由为新增入口。
 */

import { Router, type Request, type Response } from 'express';
import { profileGuard } from './customer_profile.ts';
import { identifyText } from '../knowledge_base.ts';

export const knowledgeRouter = Router();

knowledgeRouter.use('/api/knowledge', profileGuard);

const MAX_TEXT_LEN = 2000;

/** GET /api/knowledge/identify?text=张明远 13800138000 → { ok, candidates } */
knowledgeRouter.get('/api/knowledge/identify', (req: Request, res: Response) => {
  const text = String(req.query.text ?? '').trim();
  if (!text) {
    res.status(400).json({ ok: false, error: 'text 不能为空' });
    return;
  }
  if (text.length > MAX_TEXT_LEN) {
    res.status(400).json({ ok: false, error: `text 过长（≤${MAX_TEXT_LEN} 字符）` });
    return;
  }
  const candidates = identifyText(text);
  res.json({ ok: true, candidates });
});
