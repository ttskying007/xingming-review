/**
 * W5 商业化 — 模块级鉴权中间件
 *
 * 开关语义（沿用 server.ts 无 Key 优雅降级惯例）：
 *   R12 起从 config.json 读取（loadConfig().license），env 不再承载业务配置；
 *   LICENSE_ENFORCE 未开启 → 全放行（本地开发零感知）；
 *   开启后 → 要求 Authorization: Bearer <JWT> 且含对应模块未过期授权。
 *
 * R14 用户鉴权模式（license.userEnforce，与 enforce 独立双开关）：
 *   开启后任何业务请求须持含 userId 的登录态令牌（匿名设备会话一律 401），
 *   非注册用户被服务端硬性拦截，与前端 App 级门控（LoginGate）双保险。
 *
 * 决策判定抽为纯函数 evaluateAuthDecision，供 vitest 双开关冒烟直测
 * （无 supertest 依赖，Express 壳只做 req/res 翻译）。
 * env 参数仅测试注入用；业务路径一律读配置文件。
 */

import type { Request, Response, NextFunction, RequestHandler } from 'express';
import { verifyToken, hasModuleGrant, type LicenseModuleId } from '../license_core.ts';
import { loadStore, type ModuleFlagRow } from '../data_store.ts';
import { loadConfig } from '../config_store.ts';

/** 鉴权开关（每次请求现读，便于测试与运行时切换；env 仅测试注入） */
export function isEnforceEnabled(env?: NodeJS.ProcessEnv): boolean {
  if (env?.LICENSE_ENFORCE !== undefined) {
    const v = env.LICENSE_ENFORCE;
    return v === '1' || v === 'true';
  }
  return !!loadConfig().license?.enforce;
}

/** R14 用户鉴权模式开关：开启后非注册用户禁止使用任何功能（env 仅测试注入） */
export function isUserEnforceEnabled(env?: NodeJS.ProcessEnv): boolean {
  if (env?.LICENSE_USER_ENFORCE !== undefined) {
    const v = env.LICENSE_USER_ENFORCE;
    return v === '1' || v === 'true';
  }
  return !!loadConfig().license?.userEnforce;
}

/** JWT 密钥（config.json 的 license.jwtSecret；未配置时使用开发缺省值） */
export function jwtSecret(env?: NodeJS.ProcessEnv): string {
  if (env?.LICENSE_JWT_SECRET) return env.LICENSE_JWT_SECRET;
  return loadConfig().license?.jwtSecret || 'xmsy-dev-secret-unsafe';
}

export interface AuthDecision {
  ok: boolean;
  status?: 401 | 403;
  error?: string;
}

/** R10 模块启停：数组任一模块可用即放行（与授权"任一命中"语义一致） */
function anyModuleEnabled(modules: string[], flags: Record<string, ModuleFlagRow>): boolean {
  return modules.some(m => flags[m]?.enabled !== false);
}

/** 纯函数鉴权判定：先判用户鉴权模式登录态，再判 enforce 模块授权（传数组=任一命中放行） */
export function evaluateAuthDecision(
  module: LicenseModuleId | LicenseModuleId[],
  authHeader: string | undefined,
  env: NodeJS.ProcessEnv = process.env,
  moduleFlags?: Record<string, ModuleFlagRow>,
): AuthDecision {
  const modules = Array.isArray(module) ? module : [module];
  // R14 用户鉴权模式：先于 enforce 判定——开启时须持含 userId 的登录态令牌
  // （与 enforce 独立：userEnforce 开而 enforce 关 = 仅要求登录，不查模块授权）
  if (isUserEnforceEnabled(env)) {
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return { ok: false, status: 401, error: '请先登录（用户鉴权模式已开启）' };
    }
    const payload = verifyToken(authHeader.slice(7), jwtSecret(env));
    if (!payload) {
      return { ok: false, status: 401, error: '登录态无效或已过期，请重新登录' };
    }
    if (!payload.userId) {
      return { ok: false, status: 401, error: '当前为匿名设备会话，请先登录账号' };
    }
  }
  if (!isEnforceEnabled(env)) return { ok: true };
  // R10 模块启停：全部模块均已下线 → 维护中拦截（具体端点挂单模块守卫，下线即刻生效）
  if (moduleFlags && !anyModuleEnabled(modules, moduleFlags)) {
    return { ok: false, status: 403, error: '模块维护中，请稍后再试' };
  }
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return { ok: false, status: 401, error: '缺少授权令牌（Authorization: Bearer <token>）' };
  }
  const payload = verifyToken(authHeader.slice(7), jwtSecret(env));
  if (!payload) {
    return { ok: false, status: 401, error: '授权令牌无效或已过期，请重新获取会话' };
  }
  if (!modules.some(m => hasModuleGrant(payload, m))) {
    return { ok: false, status: 403, error: `未持有「${modules.join('/')}」模块授权，请兑换激活` };
  }
  return { ok: true };
}

/** Express 中间件工厂：app.use('/api/fengshui/yang', createAuthGuard('fs_yang'))；传数组=任一命中 */
export function createAuthGuard(module: LicenseModuleId | LicenseModuleId[]): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    // R10 模块启停：仅 enforce 开启时现读 store（与每次现读 env 惯例一致；enforce 关不读文件零开销）
    const flags = isEnforceEnabled() ? (loadStore().moduleFlags ?? {}) : undefined;
    const decision = evaluateAuthDecision(module, req.headers.authorization, undefined, flags);
    if (decision.ok) return next();
    return res.status(decision.status!).json({ error: decision.error, module, licenseRequired: true });
  };
}
