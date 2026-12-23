/**
 * D2 按次数授权——服务端权威扣次中间件
 *
 * 与 createAuthGuard 同路径挂载（鉴权之后）：
 *  - 请求进入：verifyToken 失败放行；目标含次数轨且全部耗尽 → 403（quotaExhausted）；
 *  - 响应成功（statusCode < 400）后经 consumeModuleCount 扣 1 次并持久化；
 *  - 仅「次数轨扣减成功」才重签 JWT 写 X-License-Token 头（前端续期本地缓存）；
 *  - 时间轨会话/无次数轨：applyQuotaConsume 返回 false → 不扣不重签。
 *
 * 实现说明：扣次与回写须在响应体发送前完成——res.end 包装内先 setHeader 再 super.end()，
 * 避免 res.on('finish') 后 setHeader 抛 ERR_HTTP_HEADERS_SENT。
 * 判定/扣次抽为纯函数（测试不引 supertest、不落盘，直测纯函数）。
 */

import type { Request, Response, NextFunction, RequestHandler } from 'express';
import { verifyToken, signToken, grantCoversModule, type LicenseModuleId } from '../license_core.ts';
import {
  loadStore, saveStore, getActiveGrants, getActiveUserGrants, consumeModuleCount,
  type LicenseStoreData,
} from '../data_store.ts';
import { jwtSecret } from './authGuard.ts';

export interface QuotaDecision {
  ok: boolean;
  status?: 403;
  error?: string;
  quotaExhausted?: boolean;
}

/**
 * 纯函数判定：令牌无效/无令牌放行；目标含次数轨且全部耗尽 → 403；其余放行。
 * store 为外部注入（测试传内存对象），secret 为 JWT 密钥。
 * 次数轨判定以服务端权威表（store）优先，令牌内 grants 快照回退——
 * 登录态会话令牌不携带设备轨快照，匿名快照过期后 store 仍是最终依据。
 */
export function evaluateQuotaDecision(
  moduleId: LicenseModuleId,
  authHeader: string | undefined,
  store: LicenseStoreData,
  secret: string,
): QuotaDecision {
  if (!authHeader?.startsWith('Bearer ')) return { ok: true };
  const payload = verifyToken(authHeader.slice(7), secret);
  if (!payload) return { ok: true };
  const target = payload.userId ?? payload.deviceId;
  if (!target) return { ok: true };
  const table = payload.userId ? store.userGrants : store.grants;
  const list = table[target] ?? [];
  const quotaTracks = list.filter(g => g.quota != null && grantCoversModule(g.module, moduleId));
  // 服务端表无次数轨时回退令牌快照（匿名会话令牌携带设备轨快照）
  const snapshotTracks = quotaTracks.length === 0
    ? payload.grants.filter(g => g.quota != null && grantCoversModule(g.module, moduleId))
    : [];
  const tracks = quotaTracks.length > 0 ? quotaTracks : snapshotTracks;
  if (tracks.length > 0 && tracks.every(g => (g.used ?? 0) >= g.quota!)) {
    return { ok: false, status: 403, error: '次数已用完，请购买新的次数码', quotaExhausted: true };
  }
  return { ok: true };
}

/** 纯函数扣次：次数轨扣减成功返回 true（需重签令牌）；无次数轨/已耗尽返回 false */
export function applyQuotaConsume(
  store: LicenseStoreData,
  target: string,
  moduleId: LicenseModuleId,
  userId?: string,
): boolean {
  const result = consumeModuleCount(store, target, moduleId, userId);
  return 'total' in result;
}

/** Express 中间件工厂：consumeQuota('bazi') 挂 /api/analyze/bazi（须在 createAuthGuard 之后注册） */
export function consumeQuota(moduleId: LicenseModuleId): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    const decision = evaluateQuotaDecision(moduleId, req.headers.authorization, loadStore(), jwtSecret());
    if (!decision.ok) {
      return res.status(decision.status!).json({
        error: decision.error, quotaExhausted: decision.quotaExhausted, module: moduleId,
      });
    }
    const header = req.headers.authorization;
    const payload = header?.startsWith('Bearer ') ? verifyToken(header.slice(7), jwtSecret()) : null;
    if (!payload) return next();
    const target = payload.userId ?? payload.deviceId ?? '';

    // 响应成功扣次：end 包装内先写头再 super.end（finish 后 setHeader 会抛 ERR_HTTP_HEADERS_SENT）
    const superEnd = res.end.bind(res) as (chunk?: unknown, encoding?: BufferEncoding, cb?: () => void) => Response;
    res.end = ((chunk?: unknown, encoding?: BufferEncoding, cb?: () => void) => {
      try {
        if (res.statusCode < 400) {
          const fresh = loadStore();
          const consumed = applyQuotaConsume(fresh, target, moduleId, payload.userId ?? undefined);
          if (consumed) {
            saveStore(fresh);
            const grants = payload.userId
              ? getActiveUserGrants(fresh, payload.userId)
              : getActiveGrants(fresh, payload.deviceId);
            const token = signToken(
              { deviceId: payload.deviceId, grants, ...(payload.userId ? { userId: payload.userId } : {}) },
              jwtSecret(),
            );
            res.setHeader('X-License-Token', token);
          }
        }
      } catch (err) {
        // 扣次失败不阻断业务响应（下次请求 pre-check 仍按服务端剩余次数拦截）
        console.warn(`[quota] 扣次失败 module=${moduleId} target=${target}`, err);
      }
      return superEnd(chunk, encoding, cb);
    }) as Response['end'];
    return next();
  };
}
