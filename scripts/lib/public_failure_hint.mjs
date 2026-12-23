/**
 * B5107 —— 公网 521 的**诊断提示**（纯函数，便于单测与复用）
 *
 * 由来（2026-11-26 实测，连续多轮 `verify:prod` 5/6）：
 * - 本地 `127.0.0.1` / `[::1]` / `localhost` 三种 loopback 全部 **200**；
 * - 双栈监听正常（`0.0.0.0:3000` + `[::]:3000`），且 cloudflared 到 `[::1]:3000` 有 **ESTABLISHED** 连接；
 * - `Cloudflared` 服务 **Running**；
 * - 但公网 `GET https://xm365.top/api/health` → **HTTP 521**（Cloudflare "origin unreachable"），
 *   `CF-RAY: …-AMS` ⇒ 请求从**境外 POP** 进来，说明本机出网在走代理/TUN；
 * - `Restart-Service Cloudflared` ⇒ **拒绝访问（需管理员）**。
 *
 * 结论：521 = **隧道会话侧**，不是代码。但下一次跑到这条红的人需要**当场知道该做什么**，
 * 而不是重新做一遍上面的排除。本模块就是那段"该做什么"。
 */

/**
 * 返回多行提示（已含缩进），供 `verify_prod` 在公网判据失败时追加打印。
 * **只有 521/520/522/523/524（Cloudflare 源站族）才给隧道提示**；其他状态给"先看响应体"。
 */
/**
 * @param {{ status?: number|string|null, localHealthy?: boolean, pop?: string|null, controlOk?: boolean|null }} [input]
 * @returns {string}
 */
export function publicFailureHint(input = {}) {
  /**
   * B5111 —— 先补一段**已被实测否定**的旧猜测（提醒后来者别再沿那条路查）：
   *
   * 上一批（B5107）写的「CF-RAY 落境外 POP ⇒ 出网在走代理/TUN ⇒ 干扰隧道」是**猜测**。
   * 本机实测把它否掉了：`https://www.cloudflare.com/cdn-cgi/trace` → **200**，
   * 而 `https://xm365.top/api/health` → **521**。
   * ⇒ 出网对 Cloudflare 是通的，问题在**隧道/源站这一侧**；POP 落境外只是代理出口的正常表现。
   */
  const status = typeof input.status === 'number' ? input.status : Number(String(input.status ?? '').replace(/\D/g, ''));
  const cfOriginFamily = [520, 521, 522, 523, 524].includes(status);
  const lines = [];

  if (input.localHealthy) {
    lines.push('   · 已排除代码侧：本地 /api/health 正常（三种 loopback 均可）');
  }
  if (!cfOriginFamily) {
    lines.push(`   · 状态 ${input.status ?? '(无)'} 不属于「Cloudflare 源站族」(520–524) —— 先看响应体与 CF-RAY，再判断是不是隧道`);
    return lines.join('\n');
  }
  lines.push(`   · ${status} = Cloudflare「源站不可达」，**不是应用返回的**（应用侧本地 200）`);
  if (input.pop) {
    lines.push(`   · CF-RAY POP = ${input.pop}（请求从境外边缘进入，属代理出口的正常表现 —— **这本身不说明隧道有问题**）`);
  }
  if (input.controlOk === true) {
    lines.push('   · 对照探测：`https://www.cloudflare.com/cdn-cgi/trace` → 200 ⇒ **出网对 Cloudflare 是通的**，问题在**隧道/源站一侧**');
  } else if (input.controlOk === false) {
    lines.push('   · 对照探测：连 `www.cloudflare.com` 也不可达 ⇒ **先修出网/代理**，再谈隧道');
  }
  lines.push('   · 处置（按顺序）：');
  lines.push('     1) 管理员 PowerShell：`Restart-Service Cloudflared`（普通权限会「拒绝访问」）');
  lines.push('     2) 仍 521 ⇒ Cloudflare 面板看该 hostname 的 **connector 是否在线** / 隧道目标是否被改');
  lines.push('     3) 需细节时：`cloudflared tunnel info`（需证书）；本机 `Get-Service Cloudflared` 只能看进程活不活');
  return lines.join('\n');
}

/** 从响应头里取 CF-RAY 的 POP 后缀（`…-AMS` → `AMS`） */
/**
 * @param {string|null|undefined} cfRay
 * @returns {string|null}
 */
export function popFromCfRay(cfRay) {
  if (typeof cfRay !== 'string') return null;
  const m = /-([A-Z]{3})$/.exec(cfRay.trim());
  return m ? m[1] : null;
}
