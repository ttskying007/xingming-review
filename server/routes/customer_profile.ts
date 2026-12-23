/**
 * 手机号客户资料查询路由（需求⑤：本地 TXT 资料库通道）
 *
 * 资料文件：server/data/customer_profiles/{手机号}.txt
 * 文件格式：每行「键: 值」（中英文冒号均可），# 开头为注释行，空行忽略。
 *   约定键：姓名 / 性别 / 属相 / 出生年月 / 六亲（父/母/配偶/兄/弟/姐/妹/子/女）/
 *          兄弟 / 子女 / 家庭地址 / 备注（可自行扩展）
 * 安全：
 *   - 手机号严格校验（11 位、1 开头），文件名由校验结果拼接，杜绝路径穿越；
 *   - PII 鉴权（仿 adminRouter）：PROFILE_QUERY_TOKEN 未配置时——
 *     · 生产（NODE_ENV=production）整条路由 404（默认关闭，需显式配强随机值）；
 *     · 开发默认 dev-profile-token（与批命 dev 端内置令牌一致，零感知）。
 *     已配置时要求 X-Profile-Token 头或 Authorization: Bearer 匹配。
 * 供：批命 App（LifeKline）查询载入六亲/属相/地址等作为关键事件参考；
 *     主 App src/services/customer_profile.ts 预留同端点消费。
 */

import { Router, type Request, type Response, type NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { loadConfig } from '../config_store.ts';
import { REPO_ROOT } from '../esm_paths.ts';   // B5642

// 以模块自身定位数据目录，避免 process.cwd() 随启动目录漂移导致整条路由静默失效。
// 双环境兼容：tsx dev（ESM）用 import.meta.url；esbuild CJS 产物（dist/server.cjs）下
// import.meta.url 为空（new URL 会抛 Invalid URL），回退 __dirname，且 __dirname 指向
// dist/，需上溯到 server/ 才与 dev 落点一致（R4 验证发现：原 ../data 落点漂移）
const PROFILES_DIR =
  true
    ? path.join(REPO_ROOT, 'server', 'data', 'customer_profiles')   // B5642：ESM 安全
    : fileURLToPath(new URL('../data/customer_profiles', import.meta.url));
const PHONE_RE = /^1\d{10}$/;

if (!fs.existsSync(PROFILES_DIR)) {
  console.warn(`[customer_profile] 资料目录不存在：${PROFILES_DIR}（所有查询将返回未找到）`);
}

export const customerProfileRouter = Router();

/** 开发模式免配置：生产必须显式配置 PROFILE_QUERY_TOKEN，否则整条路由 404 */
function devTokenOrEmpty(): string {
  return process.env.NODE_ENV === 'production' ? '' : 'dev-profile-token';
}

/** PROFILE_QUERY_TOKEN 未配置（读 config.json）→ 整条路由 404；令牌不符 → 401（导出供 R4 知识库路由复用） */
export function profileGuard(req: Request, res: Response, next: NextFunction): void {
  const token = loadConfig().profile?.queryToken || devTokenOrEmpty();
  if (!token) {
    res.status(404).json({ error: 'Not Found' });
    return;
  }
  const auth = req.headers.authorization ?? '';
  const provided = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  const viaHeader = req.headers['x-profile-token'];
  if (provided !== token && viaHeader !== token) {
    res.status(401).json({ error: '资料查询令牌无效' });
    return;
  }
  next();
}

customerProfileRouter.use('/api/customer-profile', profileGuard);

/** 解析「键: 值」行（支持中英文冒号，跳过 # 注释与空行） */
function parseProfileLine(line: string): [string, string] | null {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('#')) return null;
  const idxEn = trimmed.indexOf(':');
  const idxCn = trimmed.indexOf('：');
  const sep = idxCn >= 0 && (idxEn < 0 || idxCn < idxEn) ? idxCn : idxEn;
  if (sep <= 0) return null;
  return [trimmed.slice(0, sep).trim(), trimmed.slice(sep + 1).trim()];
}

/** GET /api/customer-profile?phone=13800138000 → { ok, found, phone, profile? } */
customerProfileRouter.get('/api/customer-profile', (req: Request, res: Response) => {
  const phone = String(req.query.phone ?? '').trim();
  if (!PHONE_RE.test(phone)) {
    res.status(400).json({ ok: false, error: '手机号格式不正确（应为 11 位数字）' });
    return;
  }
  const file = path.join(PROFILES_DIR, `${phone}.txt`);
  if (!fs.existsSync(file)) {
    res.json({ ok: true, found: false, phone });
    return;
  }
  let content: string;
  try {
    content = fs.readFileSync(file, 'utf8');
  } catch {
    // 存在但不可读（权限/目录同名等）：返回约定 JSON 而非 express 默认 HTML 500
    res.status(500).json({ ok: false, found: false, phone, error: '资料读取失败' });
    return;
  }
  const profile: Record<string, string> = {};
  for (const line of content.split(/\r?\n/)) {
    const kv = parseProfileLine(line);
    if (kv && kv[1]) profile[kv[0]] = kv[1];
  }
  res.json({ ok: true, found: true, phone, profile });
});
