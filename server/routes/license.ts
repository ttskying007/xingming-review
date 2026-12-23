/**
 * W5 商业化 — 许可内容路由（防破解第一阶段：条文分片鉴权下发）
 *
 * GET /api/license/passages/generated — generated 条文分片（fengshui 模块授权）
 *     复用阶段2懒加载接缝：前端拿到后 injectPassages() 注入 passage_provider，
 *     引擎立即消费注入源。enforce 关闭时同样可取（dev 零感知）；
 *     从客户端 bundle 物理移除静态分片属第二阶段（评分算法 API 化时一并处理）。
 *
 * 官方支付通道预留（企业资质就绪后接入，蓝图步骤22）：
 * POST /api/license/pay/wechat | /api/license/pay/alipay → 501 占位。
 */

import { internalError } from '../api_error.ts';
import { Router } from 'express';
import { createAuthGuard } from '../middleware/authGuard.ts';
import { loadStore, createPayOrder, listPayOrders, saveStore, MAX_PENDING_PAY_ORDERS } from '../data_store.ts';
import { createRateLimiter } from '../middleware/rateLimit.ts';
import { paymentConfig } from '../config_store.ts';
import { LICENSE_MODULES, type LicenseModuleId } from '../license_core.ts';
import { normalizeDeviceId, loggedInUserId } from './auth.ts';

export const licenseRouter = Router();

// P3 收款单提交限流：每 IP 60s ≤30 次（防刷单致 loadStore+saveStore 全库同步写盘洪峰；从宽起步，日志观察后收紧）
const payOrderLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 30,
  message: '收款单提交过于频繁（30 次/分钟），请稍后再试',
});

// generated 条文分片（惰性动态 import，避免 server 启动即载入 5500+ 条）
// R8 模块细分：任一风水子模块授权即可取（持 fengshui 大包经家族展开命中）
licenseRouter.get(
  '/api/license/passages/generated',
  createAuthGuard(['fs_yang', 'fs_yin', 'fs_tools']),
  async (_req, res) => {
    try {
      const { allGeneratedPassages } = await import('../../src/engine/fengshui/passages/generated/index.ts');
      return res.json({ passages: allGeneratedPassages, count: allGeneratedPassages.length });
    } catch (err: any) {
      console.error('[license] generated 条文分片下发失败:', err);
      return internalError(res, '条文分片加载', err);
    }
  },
);

// 官方微信/支付宝当面付预留接口（企业商户资质就绪后实现）
licenseRouter.post('/api/license/pay/wechat', (_req, res) => {
  return res.status(501).json({ error: '微信官方支付通道尚未开通，请使用兑换码或个人收款码渠道' });
});
licenseRouter.post('/api/license/pay/alipay', (_req, res) => {
  return res.status(501).json({ error: '支付宝官方支付通道尚未开通，请使用兑换码或个人收款码渠道' });
});

// P3 个人收款码：pay/info 脱敏下发（不暴露 confirmMode/defaultDays/defaultQuota 等后台参数）
licenseRouter.get('/api/license/pay/info', (_req, res) => {
  const cfg = paymentConfig();
  const enabled = !!(cfg.personalQrImage || cfg.personalQrText || cfg.link);
  return res.json({
    enabled,
    ...(cfg.personalQrImage ? { personalQrImage: cfg.personalQrImage } : {}),
    ...(cfg.personalQrText ? { personalQrText: cfg.personalQrText } : {}),
    ...(cfg.link ? { link: cfg.link } : {}),
  });
});

// P3 提交收款凭证（个人收款码模式）：校验 → 创建 pending 订单（限流 + pending 上限防刷单）
licenseRouter.post('/api/license/pay/orders', payOrderLimiter, (req, res) => {
  const deviceId = normalizeDeviceId(req.body?.deviceId);
  const module = typeof req.body?.module === 'string' ? req.body.module.trim() : '';
  const note = typeof req.body?.note === 'string' ? req.body.note.trim() : '';
  const amount = req.body?.amount;
  if (!deviceId) return res.status(400).json({ error: '缺少或非法 deviceId' });
  if (!LICENSE_MODULES.includes(module as LicenseModuleId)) {
    return res.status(400).json({ error: '未知模块: ' + module });
  }
  if (!note) return res.status(400).json({ error: '缺少交易单号(note)' });
  if (note.length > 64) return res.status(400).json({ error: '交易单号过长（≤64 字符）' });
  if (amount !== undefined && (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0 || amount > 100000)) {
    return res.status(400).json({ error: '金额非法（可选，正数且 ≤100000）' });
  }
  const userId = loggedInUserId(req.headers.authorization);
  const store = loadStore();
  const order = createPayOrder(store, deviceId, {
    module,
    note,
    ...(amount !== undefined ? { amount } : {}),
    ...(userId ? { userId } : {}),
  });
  if (!order) {
    return res.status(429).json({ error: `待确认单已达上限（${MAX_PENDING_PAY_ORDERS} 笔），请等待管理员确认后再提交` });
  }
  saveStore(store);
  return res.status(201).json({ order });
});

// P3 查询订单（归属校验）：登录态仅返回本人（userId）订单；匿名仅返回未绑定账号的订单（按 deviceId），
// 绑定账号的订单不可被匿名枚举、匿名订单不可被登录态枚举——双向防凭证泄露
licenseRouter.get('/api/license/pay/orders', (req, res) => {
  const userId = loggedInUserId(req.headers.authorization);
  if (userId) {
    const deviceId = normalizeDeviceId(req.query?.deviceId);
    const orders = listPayOrders(loadStore())
      .filter(o => o.userId === userId && (!deviceId || o.deviceId === deviceId));
    return res.json({ orders });
  }
  const deviceId = normalizeDeviceId(req.query?.deviceId);
  if (!deviceId) return res.status(400).json({ error: '缺少或非法 deviceId' });
  const orders = listPayOrders(loadStore()).filter(o => o.deviceId === deviceId && !o.userId);
  return res.json({ orders });
});
