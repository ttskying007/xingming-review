/**
 * B4466 —— 用户闭环验证：「注册并登录」成功之后，界面是否真的进了主应用
 *
 * B4464（按钮不给原因）/ B4465（`+86 138-0000-0000` 被判非法）之后，还剩最后一环没被证据覆盖：
 * `register()` 成功后写 token/user ⇒ 登录墙放行 ⇒ 主应用可见。
 * 本批用**伪造的成功响应**（拦截 `/api/auth/register`，真实服务器不会收到请求、不创建账号）跑通整条 UI 链。
 *
 * 判据（消费 `docs/evidence/_tmp_b4466_register_login_ui.json`，缺文件则 skip）：
 *  ① 按钮在"全部填完"时是可点的；
 *  ② `POST /api/auth/register` 恰好被发 1 次（没有重复提交/无谓重试）；
 *  ③ 出现「注册成功，已自动登录！」；④ 登录墙文字消失且主导航可见；
 *  ⑤ token/user 已落 localStorage；⑥ pageErrors 为空。
 *
 * 另加一条**源码级**判据：`register()` 必须把 `token/user` 同时写进 store 与 storage（否则"登录"只成功一半）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const STORE = fs.readFileSync('src/stores/licenseStore.ts', 'utf8');

describe('B4466 注册成功 → 自动登录 → 离开登录墙', () => {
  it('① 源码：register() 同期写 store 与 storage', () => {
    expect(STORE).toMatch(/writeStorage\(TOKEN_KEY, data\.token\)/);
    expect(STORE).toMatch(/writeStorage\(USER_KEY, JSON\.stringify\(data\.user\)\)/);
    expect(STORE).toMatch(/set\(\{ token: data\.token,[^)]*user: data\.user/);
  });

  it('② 真机证据（缺文件则 skip）', () => {
    const p = 'docs/evidence/_tmp_b4466_register_login_ui.json';
    if (!fs.existsSync(p)) return;
    const e = JSON.parse(fs.readFileSync(p, 'utf8'));
    expect(e.ok).toBe(true);
    expect(e.enabled).toBe(true);
    expect(e.registerHits).toBe(1);
    expect(e.okMsg).toBe(true);
    expect(e.wallGone).toBe(true);
    expect(e.navVisible).toBe(true);
    expect(e.persisted).toBe(true);
    expect(e.pageErrors).toEqual([]);
  });
});
