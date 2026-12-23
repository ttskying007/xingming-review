
/**
 * B2516 测试锁：licenseStore.init() 登录态跨标签页竞态修复
 *
 * 根因（实机 18 连跑复现+闭环）：页面 A（未登录）init() 设备会话换发响应**晚到**，
 * writeStorage(TOKEN_KEY) 覆盖页面 B 已注入/已登录的用户 token（341B→205B 设备令牌）；
 * 页面 B 重新加载时恢复分支解析 token 无 userId → 走「令牌过期」分支清 user → LoginGate。
 * 用户实感：偶发（~50%）被踢回「请先登录账号」，重新登录后下次又丢。
 *
 * 修复三件套：
 *  A. init() 入口快照 snapUser/snapToken，恢复判定全部以快照为准；
 *  B. 换发写回前 CAS 校验：localStorage token ≠ 发起时快照值 → 放弃写回（晚到响应不覆盖新态）；
 *  C. token 解析无 userId（设备态/失配）时保留 user 仅清 token，不再连 user 一起清（防踢）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const src = () => readFileSync(join(root, 'src/stores/licenseStore.ts'), 'utf-8').split(String.fromCharCode(13) + String.fromCharCode(10)).join(String.fromCharCode(10));

describe('B2516 登录态竞态修复锁', () => {
  it('init() 入口快照 snapUser/snapToken（恢复判定以快照为准）', () => {
    const c = src();
    expect(c).toContain('const snapUser = get().user;');
    expect(c).toContain('const snapToken = get().token;');
    expect(c).toContain('const token = snapToken;');
    expect(c).toContain('const user = snapUser;');
  });

  it('换发写回 CAS 守卫：token 已被改写则放弃写回', () => {
    const c = src();
    expect(c).toContain('const tokenNow = readStorage(TOKEN_KEY);');
    expect(c).toContain('tokenNow !== (snapToken');
  });

  it('入口快照有登录用户 → 不发起设备会话覆盖（!snapUser 守卫）', () => {
    expect(src()).toContain('session.token && !snapUser');
  });

  it('token 无 userId（设备态失配）时保留 user 仅清 token（防踢回登录门）', () => {
    const c = src();
    expect(c).toContain('const payloadHasUser = !!decodeTokenPayload(token)?.userId;');
    expect(c).toContain("if (!payloadHasUser) {");
    expect(c).toContain("set({ token: null });");
  });

  it('真过期（payload.userId 存在且 exp 过）仍清登录态（可重新登录）', () => {
    const c = src();
    expect(c).toContain("set({ user: null, token: null });");
  });
});
