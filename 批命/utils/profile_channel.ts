/**
 * B5104 —— **配置缺失被报成业务失败**（批命独立部署）
 *
 * 批命（life-kline）与主应用可能**不同源部署**，靠构建期环境变量打通两条通道：
 *   `VITE_API_BASE`（主应用 API 地址）与 `VITE_PROFILE_TOKEN`（`X-Profile-Token`）。
 *
 * 现场：本仓库 `批命/` 下**没有 `.env`**，生产构建时 `VITE_PROFILE_TOKEN` 取不到值 ⇒
 * `PROFILE_TOKEN === ''` ⇒ 请求**仍然发出去**，主应用那边 `PROFILE_QUERY_TOKEN` 配了就是 401、没配就是 404，
 * 于是用户看到的是「**查询失败（HTTP 404）**」—— 这会被读成“查不到这个人”，
 * 而实际原因是“**这个部署没配资料库通道**”。
 *
 * 口径（与主应用 B5065“失败点≠责任点”同一条）：
 * **配置缺失要在本地就拦住，并说清缺的是哪个构建变量**，不要把请求打到服务端去换一个 404。
 */

/** `VITE_PROFILE_TOKEN` 是否已配置（DEV 下 App 会传 `dev-profile-token`，此处只判空） */
export function profileChannelEnabled(token?: string | null): boolean {
  return typeof token === 'string' && token.trim().length > 0;
}

/** 通道未启用时给用户看的文案（带上要配的变量名与去哪个文档看） */
export const PROFILE_DISABLED_MESSAGE =
  '资料库查询未启用：本部署构建时未配置 VITE_PROFILE_TOKEN（见 AGENTS「批命独立部署」）；'
  + '这不等于“查不到该号码”';

/** 未启用时统一构造失败结果（保持与 `ProfileQueryResult` 同形，避免调用方分叉） */
export function profileDisabledResult(phone: string): { ok: false; found: false; phone: string; error: string } {
  return { ok: false, found: false, phone, error: PROFILE_DISABLED_MESSAGE };
}
