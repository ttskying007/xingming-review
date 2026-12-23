/**
 * 前端错误上报的**上下文**（B4299）
 *
 * 现场：`server/data/client_errors-2026-11-09.jsonl` 只有一行，且行内只有
 * `{message, module, time}` —— **没有 URL、没有状态码、没有构建号、没有 UA**。
 * 那条记录是「分析失败: 请稍后约 30 秒后重试」，意思是"某次请求挂了"，
 * 但**哪个端点、什么状态码、哪个构建**全都无从判断 ⇒ 这条日志等于没写。
 *
 * 本模块只做**上下文采集与裁剪**（纯函数，便于测试），由 `logger.reportToServer` 附带：
 *   - `path`：`location.pathname`（**只保留路径，绝不含 query** —— query 里可能有 token/邀请码）
 *   - `hash`：`location.hash`（本应用是 hash 路由，`#/yin` 这类能直接定位面板；同样去掉 `?` 之后部分）
 *   - `buildId`：`<meta name="build-id">`（构建期注入，B3504 起有）
 *   - `ua`：UA 前 120 字符（判断"是不是那个浏览器/内核"）
 *   - `online`：`navigator.onLine`（离线误报很常见）
 *   - `viewport`：`innerWidth×innerHeight`（布局类报错常与尺寸有关）
 *
 * 诚实边界：这里**不采集**用户身份、表单内容、cookie/localStorage —— 只放"定位问题必需"的元信息。
 */

export interface ClientErrorContext {
  path: string;
  hash: string;
  buildId: string;
  ua: string;
  online: boolean | null;
  viewport: string;
}

const UA_MAX = 120;
const HASH_MAX = 120;

/** 去掉 query（`?a=b`），保留路径/哈希主体 */
function stripQuery(s: string): string {
  const q = s.indexOf('?');
  return q >= 0 ? s.slice(0, q) : s;
}

/** 从 DOM 读 build-id（缺失给空串，不猜） */
function readBuildId(doc: Document | undefined): string {
  try {
    const el = doc?.querySelector?.('meta[name="build-id"]') as HTMLMetaElement | null;
    return (el?.content || '').trim().slice(0, 64);
  } catch {
    return '';
  }
}

/** 采集上下文（任何异常都退化为空串/空值，**绝不抛**） */
export function collectClientErrorContext(
  win: (Window & typeof globalThis) | undefined = typeof window !== 'undefined' ? window : undefined,
): ClientErrorContext {
  const ctx: ClientErrorContext = { path: '', hash: '', buildId: '', ua: '', online: null, viewport: '' };
  try {
    if (win?.location) {
      ctx.path = stripQuery(String(win.location.pathname || '')).slice(0, 200);
      ctx.hash = stripQuery(String(win.location.hash || '')).slice(0, HASH_MAX);
    }
    ctx.buildId = readBuildId(win?.document);
    ctx.ua = String(win?.navigator?.userAgent || '').slice(0, UA_MAX);
    const on = win?.navigator?.onLine;
    ctx.online = typeof on === 'boolean' ? on : null;
    const w = Number(win?.innerWidth), h = Number(win?.innerHeight);
    if (Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0) ctx.viewport = `${Math.round(w)}x${Math.round(h)}`;
  } catch {
    /* 采集失败保持默认值 */
  }
  return ctx;
}
