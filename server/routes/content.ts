/**
 * B1574 — 公开只读内容端点：GET /api/content/:key
 *
 * 背景（docs/问题发现台账.md 一百三十）：前端多处（AnnouncementModal 公告弹窗、
 * OverviewPanel 公告条、useUiTexts/ui_texts 文案覆盖、admin Codes/Modules/PaymentsTab
 * 模块显示名称）依赖 GET /api/content/:key（SettingsTab L108 注释声称「前台公开读取」），
 * 但服务端从未实装——9 日实录 404×155（moduleLabels×116 + ui_texts×39），页面加载每次失败。
 *
 * 安全约束：
 *   - 白名单 key（公告 4 键 + ui_texts + moduleLabels）：杜绝把 content 区任意键公开；
 *   - 只读：写入仅经 /api/admin/content（ADMIN_TOKEN 守卫）；
 *   - 复用 geo 限流（120/min，页面加载幂等拉取，读 config.json 无重计算）；
 *   - 响应契约 { html: string }（AnnouncementModal / ui_texts 消费端既有解析格式）；
 *     key 不在 config 时 —— **B4023 起改为 200 + `hasOverride:false`**（「未配置」≠「不存在」；
 *     只有 key 不在白名单才 404）。消费端均优雅回退内置默认。
 */

import { Router, type Request, type Response } from 'express';
import { loadConfig } from '../config_store.ts';

/** 公开白名单：公告（body/title/enabled/ver）+ UI 文案覆盖表 + 模块显示名称 */
export const PUBLIC_CONTENT_KEYS: readonly string[] = [
  'announcement',
  'announcement-title',
  'announcement-enabled',
  'announcement-ver',
  'ui_texts',
  'moduleLabels',
];

export const contentRouter = Router();

// B1866：公告四元组合并端点——一次请求替代 4 键并行拉取
// （AnnouncementModal 优先走此端点，失败回退逐键）
contentRouter.get('/api/content/announcement-quad', (_req: Request, res: Response) => {
  const cfg = loadConfig().content ?? {};
  const body = typeof cfg['announcement'] === 'string' ? cfg['announcement'] : '';
  const title = typeof cfg['announcement-title'] === 'string' ? cfg['announcement-title'] : '';
  const enabled = typeof cfg['announcement-enabled'] === 'string' ? cfg['announcement-enabled'] : '';
  const ver = typeof cfg['announcement-ver'] === 'string' ? cfg['announcement-ver'] : '';
  res.set('Cache-Control', 'public, max-age=300');
  res.json({ body, title, enabled, ver });
});

contentRouter.get('/api/content/:key', (req: Request, res: Response) => {
  const { key } = req.params;
  if (!PUBLIC_CONTENT_KEYS.includes(key)) {
    res.status(404).json({ error: 'unknown content key' });
    return;
  }
  const value = loadConfig().content?.[key];
  if (typeof value !== 'string' || value.length === 0) {
    // B4023：**「未配置覆盖」不是「资源不存在」**。
    // 实测（11-07 / 11-08 各一条真实用户请求）：`GET /api/content/ui_texts` → 404，referer `/`。
    // 语义上「端点存在 + key 在白名单内 + 只是没有覆盖」⇒ **200 + hasOverride:false**；
    // 真正该 404 的只有「key 不在白名单」（上面那个分支）。
    // 收益：浏览器网络面板/控制台不再每次刷新出现红字（B1615 只是把它 5 分钟才出现一次）。
    // 消费端兼容：`html` 为 null ⇒ `parseUiTexts(typeof body?.html === 'string' ? … : null)` 走无覆盖分支。
    res.set('Cache-Control', 'public, max-age=300');
    res.json({ key, html: null, hasOverride: false });
    return;
  }
  // B1866：已配置键同样加 5min 缓存（content 只经 admin 写入，
  // 与 B1615 未配置键同款风险论证——5min 内不变，广播刷新由
  // 前端 force 拉取兜底）；1032 req/day 轮询噪音消除。
  res.set('Cache-Control', 'public, max-age=300');
  res.json({ key, html: value, hasOverride: true });
});

