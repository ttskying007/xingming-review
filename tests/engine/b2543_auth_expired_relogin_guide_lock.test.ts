/**
 * B2543 登录过期标记与重登引导锁（日志扫描十产物）
 *
 * 背景证据（10-07 user_activity）：21:58-22:11 共 26 条 POST /api/calculate 401，
 * 同期 client_errors-2026-10-07 含「授权已过期或未登录」14 条。根因链：
 *   登录态兑换 → 授权入 data.userGrants[userId]（data_store.applyRedemption L248 table=userGrants）
 *   → JWT 7 天 TTL 过期 → licenseStore R8 真·过期分支清 user+token
 *   → /api/auth/session 设备会话换发（auth.ts L103 仅 getActiveGrants(deviceId)，不读 userGrants）
 *   → 命理模块授权丢失 → calculate 401 反复受挫。
 *
 * 修复（最小侵入，不破坏安全——session 换发仍不白嫖 userGrants）：
 *   ①R8 真·过期分支写 sessionStorage['xmsy_auth_expired']='1'
 *   ②login/register 成功清除该标记
 *   ③LoginGate 读标记显示「上次登录已过期，重登可恢复已购授权」黄条
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p: string) => readFileSync(join(root, p), 'utf-8');

describe('B2543 登录过期标记链', () => {
  it('锁1 licenseStore R8 真·过期分支写入 xmsy_auth_expired + login/register 成功清除', () => {
    const src = read('src/stores/licenseStore.ts');
    // ①R8 过期分支（payloadHasUser 为 true 的 else 路径）
    expect(src).toContain("sessionStorage.setItem('xmsy_auth_expired', '1')");
    // ②login 成功清除
    const loginIdx = src.indexOf("sessionStorage.removeItem('xmsy_auth_expired')");
    expect(loginIdx, 'login 分支清除标记').toBeGreaterThan(0);
    // register 分支也清除（共两处 removeItem：login + register）
    expect(src.split("sessionStorage.removeItem('xmsy_auth_expired')").length - 1).toBe(2);
  });

  it('锁2 LoginGate 过期黄条：读取标记并渲染重登引导文案', () => {
    const src = read('src/components/panels/LoginGate.tsx');
    expect(src).toContain("sessionStorage.getItem('xmsy_auth_expired')");
    expect(src).toContain('上次登录已过期');
    expect(src).toContain('自动恢复');
  });

  it('锁3 安全不变量：session 设备换发端点不得静默合并 userGrants（防伪造 userId 白嫖）', () => {
    const auth = read('server/routes/auth.ts');
    const sessIdx = auth.indexOf("authRouter.post('/api/auth/session'");
    const redeemIdx = auth.indexOf("authRouter.post('/api/auth/redeem'");
    const sessionBlock = auth.slice(sessIdx, redeemIdx);
    // session 端点只用 deviceId 取授权（不出现 userId / mergedGrants）
    expect(sessionBlock).toContain('getActiveGrants(store, deviceId)');
    expect(sessionBlock).not.toContain('mergedGrants');
    expect(sessionBlock).not.toContain('getActiveUserGrants');
    // 对照：redeem 端点登录态合并（授权正确入口）
    const redeemBlock = auth.slice(redeemIdx, redeemIdx + 1200);
    expect(redeemBlock).toContain('mergedGrants');
  });
});
