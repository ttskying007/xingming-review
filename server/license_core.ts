/**
 * W5 商业化 — 许可核心（纯函数，零外部依赖，node:crypto 实现）
 *
 * 决策记录：不引 jsonwebtoken/bcrypt 等新依赖（现阶段用户量未知，避免供应链面扩大），
 * HS256 JWT 与 HMAC 签名兑换码均用 node 内置 crypto 自实现；
 * 全部纯函数（无 I/O），供 tests/engine/license_core.test.ts 直测双开关冒烟。
 *
 * 兑换码格式：XM-<模块>-<天数>D-<NONCE>-<SIG>
 *   单模块：XM-BAZI-30D-XXXXXXXX-SSSSSSSSSS
 *   组合码：XM-BAZI+ZIWEI-30D-XXXXXXXX-SSSSSSSSSS（模块段 + 连接，一码多模块）
 *   SIG = HMAC_SHA256(secret, "module|days|nonce")（组合码为 modules.join('|')）前 10 位 base32 大写，
 *   单模块时签名原文与旧格式逐字节一致，存量旧码验签零影响；
 *   离线可验真伪；是否已核销由 data_store 台账判定（防重复使用）。
 */

import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

// ═══════════════════════════════════════
// 模块目录
// ═══════════════════════════════════════

/**
 * 可授权模块目录（R8 细分）：
 *  - 家族大包：fengshui=风水全家桶，mingli=命理全家桶（旧码沿用，展开命中全部子模块）
 *  - 命理子模块：bazi=子平八字，ziwei=紫微斗数，qizheng=七政四余，shenshu=三大神数(铁板/邵子/皇极/大定)
 *  - 风水子模块：fs_yang=阳宅(含家居/店铺布局)，fs_yin=阴宅，fs_tools=风水工具(条文库/择日)
 */
export const LICENSE_MODULES = [
  'fengshui', 'mingli',
  'bazi', 'ziwei', 'qizheng', 'shenshu',
  'fs_yang', 'fs_yin', 'fs_tools',
] as const;
export type LicenseModuleId = (typeof LICENSE_MODULES)[number];

/** 家族大包 → 子模块展开表：持大包授权 = 命中其全部子模块（已售旧码零影响） */
export const MODULE_FAMILY: Record<string, readonly string[]> = {
  fengshui: ['fs_yang', 'fs_yin', 'fs_tools'],
  mingli: ['bazi', 'ziwei', 'qizheng', 'shenshu'],
};

/** R10 后台管理：模块中文名目录（与前端 ModuleGate 保持一致，供管理页展示） */
export const MODULE_LABELS: Record<string, string> = {
  fengshui: '风水全家桶',
  mingli: '命理全家桶',
  bazi: '子平八字',
  ziwei: '紫微斗数',
  qizheng: '七政四余',
  shenshu: '三大神数',
  fs_yang: '阳宅风水',
  fs_yin: '阴宅风水',
  fs_tools: '风水工具',
};

/**
 * R10 后台管理：模块 → 服务端挂载路径清单（手工维护，与 server.ts 鉴权链对齐；
 * 家族键聚合子模块路径，仅供管理页展示用）
 */
export const MODULE_MOUNTS: Record<string, readonly string[]> = {
  bazi: ['/api/analyze/bazi'],
  ziwei: ['/api/analyze/ziwei'],
  qizheng: ['/api/analyze/qizheng'],
  shenshu: ['/api/analyze/tieban', '/api/analyze/shaozi', '/api/analyze/huangji'],
  fs_yang: ['/api/fengshui/yang', '/api/fengshui/floorplan', '/api/fengshui/qi-flow'],
  fs_yin: ['/api/fengshui/yin', '/api/fengshui/terrain'],
  fs_tools: ['/api/fengshui/luopan'],
  mingli: ['/api/analyze/bazi', '/api/analyze/ziwei', '/api/analyze/qizheng', '/api/analyze/tieban', '/api/analyze/shaozi', '/api/analyze/huangji'],
  fengshui: ['/api/fengshui/yang', '/api/fengshui/floorplan', '/api/fengshui/qi-flow', '/api/fengshui/yin', '/api/fengshui/terrain', '/api/fengshui/luopan'],
};

export function isLicenseModule(v: string): v is LicenseModuleId {
  return (LICENSE_MODULES as readonly string[]).includes(v);
}

// ═══════════════════════════════════════
// HS256 JWT（自实现）
// ═══════════════════════════════════════

export interface LicenseGrant {
  module: LicenseModuleId;
  /** 授权到期时刻（epoch ms）；次数轨恒为 0（不参与时间判定，有效判定走 quota/used） */
  expiresAt: number;
  /** D2 次数轨：总次数；时间轨无此字段（quota == null 即为时间轨） */
  quota?: number;
  /** D2 次数轨：已用次数 */
  used?: number;
}

export interface LicenseTokenPayload {
  deviceId: string;
  grants: LicenseGrant[];
  /** R8：登录态令牌携带账号 id（匿名设备令牌无此字段） */
  userId?: string;
  /** 签发时刻（epoch 秒，JWT 惯例） */
  iat: number;
  /** 令牌过期时刻（epoch 秒） */
  exp: number;
}

const b64u = (buf: Buffer): string => buf.toString('base64url');
const b64uJson = (obj: unknown): string => b64u(Buffer.from(JSON.stringify(obj), 'utf8'));

function hs256(input: string, secret: string): string {
  return b64u(createHmac('sha256', secret).update(input).digest());
}

/** 签发 HS256 JWT（默认 7 天有效，续期靠 /api/auth/session 重签） */
export function signToken(
  payload: Omit<LicenseTokenPayload, 'iat' | 'exp'>,
  secret: string,
  ttlSeconds = 7 * 24 * 3600,
): string {
  const now = Math.floor(Date.now() / 1000);
  const full: LicenseTokenPayload = { ...payload, iat: now, exp: now + ttlSeconds };
  const header = b64uJson({ alg: 'HS256', typ: 'JWT' });
  const body = b64uJson(full);
  return `${header}.${body}.${hs256(`${header}.${body}`, secret)}`;
}

/** 校验并解析 JWT；签名不符/过期/结构非法一律返回 null */
export function verifyToken(token: string, secret: string): LicenseTokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, body, sig] = parts;
  const expected = hs256(`${header}.${body}`, secret);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as LicenseTokenPayload;
    if (typeof payload.exp !== 'number' || payload.exp * 1000 < Date.now()) return null;
    if (typeof payload.deviceId !== 'string' || !Array.isArray(payload.grants)) return null;
    return payload;
  } catch {
    return null;
  }
}

/** 单条授权是否覆盖指定模块（含家族大包展开：持 fengshui 命中 fs_yang 等） */
export function grantCoversModule(grantModule: string, module: string): boolean {
  if (grantModule === module) return true;
  return MODULE_FAMILY[grantModule]?.includes(module) ?? false;
}

/** D2 双轨有效性：时间轨看到期时刻，次数轨看剩余次数（quota == null 视为时间轨） */
export function isGrantActive(g: LicenseGrant, now = Date.now()): boolean {
  return g.quota == null ? g.expiresAt > now : (g.used ?? 0) < g.quota;
}

/** 判定令牌是否含指定模块的未过期授权（家族大包展开判定） */
export function hasModuleGrant(
  payload: LicenseTokenPayload,
  module: LicenseModuleId,
  now = Date.now(),
): boolean {
  return payload.grants.some(g => grantCoversModule(g.module, module) && isGrantActive(g, now));
}

// ═══════════════════════════════════════
// 兑换码（模块 × 时长 × 签名）
// ═══════════════════════════════════════

/** base32 大写字母表（去易混淆 0/O/1/I），兑换码人工抄录友好 */
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function toCodeChars(buf: Buffer, len: number): string {
  let out = '';
  for (let i = 0; i < len; i++) out += CODE_ALPHABET[buf[i] % CODE_ALPHABET.length];
  return out;
}

function codeSignature(modules: readonly string[], days: number, nonce: string, secret: string): string {
  const digest = createHmac('sha256', secret).update(`${modules.join('|')}|${days}|${nonce}`).digest();
  return toCodeChars(digest, 10);
}

/**
 * 规范化模块列表：小写校验 + 去重 + 家族大包覆盖折叠。
 * 例：['fengshui','fs_yang','fs_yin'] → ['fengshui']（子模块被大包覆盖折叠）；
 *     ['bazi','ziwei'] → ['bazi','ziwei']（平级保留）。
 * 供组合码核销展开与批量授权去重使用。
 */
export function expandModules(modules: readonly string[]): LicenseModuleId[] {
  const seen = new Set<string>();
  const out: LicenseModuleId[] = [];
  for (const raw of modules) {
    const m = raw.toLowerCase();
    if (!isLicenseModule(m) || seen.has(m)) continue;
    seen.add(m);
    out.push(m as LicenseModuleId);
  }
  // 家族大包覆盖折叠：列表已含 fengshui/mingli 时，折叠其全部子模块
  for (const fam of ['fengshui', 'mingli'] as const) {
    if (seen.has(fam)) {
      for (const child of MODULE_FAMILY[fam] ?? []) {
        const idx = out.findIndex((x) => x === child);
        if (idx >= 0) out.splice(idx, 1);
      }
    }
  }
  return out;
}

/**
 * D2 合并两组授权列表（用户轨 + 设备轨）：
 * 时间轨同 module 取较大 expiresAt；次数轨同 module 合并为一条（quota/used 各自累加）。
 * 时间制与次数制同 module 可并存两条轨。auth.ts mergedGrants / quotaGuard 重签共用此口径。
 */
export function mergeGrantLists(userGrants: LicenseGrant[], deviceGrants: LicenseGrant[]): LicenseGrant[] {
  const merged = userGrants.map(g => ({ ...g }));
  for (const dg of deviceGrants) {
    if (dg.quota != null) {
      const existing = merged.find(g => g.module === dg.module && g.quota != null);
      if (existing) {
        existing.quota = (existing.quota ?? 0) + (dg.quota ?? 0);
        existing.used = (existing.used ?? 0) + (dg.used ?? 0);
      } else {
        merged.push({ ...dg });
      }
    } else {
      const existing = merged.find(g => g.module === dg.module && g.quota == null);
      if (existing) existing.expiresAt = Math.max(existing.expiresAt, dg.expiresAt);
      else merged.push({ ...dg });
    }
  }
  return merged;
}

export interface RedeemCodeInfo {
  /** 组合码模块列表（≥1）；单模块码为 [module] */
  modules: LicenseModuleId[];
  /** 兼容旧调用点：modules[0] */
  module: LicenseModuleId;
  days: number;
  /** D2 次数码：总次数；时间码无此字段 */
  quota?: number;
  nonce: string;
}

/** 生成单个兑换码：XM-FENGSHUI-30D-XXXXXXXX-SSSSSSSSSS；组合码：XM-BAZI+ZIWEI-30D-XXXXXXXX-SSSSSSSSSS */
export function generateRedeemCode(modules: readonly LicenseModuleId[], days: number, secret: string): string {
  if (!Number.isInteger(days) || days <= 0 || days > 3650) {
    throw new Error(`非法时长天数: ${days}`);
  }
  if (modules.length === 0) {
    throw new Error('至少需要一个授权模块');
  }
  const nonce = toCodeChars(randomBytes(8), 8);
  const sig = codeSignature(modules, days, nonce, secret);
  return `XM-${modules.map((m) => m.toUpperCase()).join('+')}-${days}D-${nonce}-${sig}`;
}

/** 批量生成（导出至兑换码平台寄售用）；nonce 随机保证互不相同 */
export function batchGenerateRedeemCodes(
  modules: readonly LicenseModuleId[],
  days: number,
  count: number,
  secret: string,
): string[] {
  const n = Math.min(Math.max(1, count), 1000);
  const out = new Set<string>();
  while (out.size < n) out.add(generateRedeemCode(modules, days, secret));
  return [...out];
}

/** D2 生成单个次数码：XM-FS_YANG-100N-XXXXXXXX-SSSSSSSSSS；组合码模块段 + 连接（签名值段为 quota） */
export function generateQuotaCode(modules: readonly LicenseModuleId[], quota: number, secret: string): string {
  if (!Number.isInteger(quota) || quota <= 0 || quota > 100000) {
    throw new Error(`非法次数 quota: ${quota}`);
  }
  if (modules.length === 0) {
    throw new Error('至少需要一个授权模块');
  }
  const nonce = toCodeChars(randomBytes(8), 8);
  const sig = codeSignature(modules, quota, nonce, secret);
  return `XM-${modules.map((m) => m.toUpperCase()).join('+')}-${quota}N-${nonce}-${sig}`;
}

/** D2 批量生成次数码（导出至兑换码平台寄售用）；nonce 随机保证互不相同 */
export function batchGenerateQuotaCodes(
  modules: readonly LicenseModuleId[],
  quota: number,
  count: number,
  secret: string,
): string[] {
  const n = Math.min(Math.max(1, count), 1000);
  const out = new Set<string>();
  while (out.size < n) out.add(generateQuotaCode(modules, quota, secret));
  return [...out];
}

/** 解析并验签兑换码（D 时间码 / N 次数码双轨）；无效返回 null（是否已核销由 data_store 另判） */
export function parseRedeemCode(code: string, secret: string): RedeemCodeInfo | null {
  const input = code.trim().toUpperCase();
  // D2 次数码优先：XM-<MODS>-<N>N-<NONCE8>-<SIG10>（quota 1-100000，\d{1,6} 兼容 100000 六位）
  const quotaMatch = /^XM-([A-Z_+]+)-(\d{1,6})N-([A-Z2-9]{8})-([A-Z2-9]{10})$/.exec(input);
  if (quotaMatch) {
    const modules = quotaMatch[1].toLowerCase().split('+');
    if (modules.length === 0 || modules.some((mod) => !isLicenseModule(mod))) return null;
    const quota = parseInt(quotaMatch[2], 10);
    if (quota <= 0 || quota > 100000) return null;
    const nonce = quotaMatch[3];
    const expected = codeSignature(modules, quota, nonce, secret);
    const a = Buffer.from(quotaMatch[4]);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
    const typed = modules as LicenseModuleId[];
    return { modules: typed, module: typed[0], days: 0, quota, nonce };
  }
  // 时间码旧格式（正则与签名校验逐字节不变，存量旧码零影响）
  const m = /^XM-([A-Z_+]+)-(\d{1,4})D-([A-Z2-9]{8})-([A-Z2-9]{10})$/.exec(input);
  if (!m) return null;
  const modules = m[1].toLowerCase().split('+');
  if (modules.length === 0 || modules.some((mod) => !isLicenseModule(mod))) return null;
  const days = parseInt(m[2], 10);
  const nonce = m[3];
  const expected = codeSignature(modules, days, nonce, secret);
  const a = Buffer.from(m[4]);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  const typed = modules as LicenseModuleId[];
  return { modules: typed, module: typed[0], days, nonce };
}
