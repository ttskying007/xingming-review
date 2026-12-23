/**
 * B5104 —— 批命独立部署：**配置缺失被报成业务失败**
 *
 * `批命/` 靠构建期 `VITE_API_BASE` / `VITE_PROFILE_TOKEN` 打通主应用的资料库通道。
 * 本仓库 `批命/` 下**没有 `.env`** ⇒ 生产构建时 `PROFILE_TOKEN === ''` ⇒
 * 请求照样发出去，主应用那边 `PROFILE_QUERY_TOKEN` 配了是 401、没配是 404 ⇒
 * 用户看到「查询失败（HTTP 404）」，会被读成 **“查不到这个人”**，
 * 而真实原因是 **“这个部署没配资料库通道”**。
 *
 * 处置：未配置时**本地就拒绝**（不发请求），并说清缺的是哪个构建变量。
 * 与主应用 B5065「失败点 ≠ 责任点」同一条口径。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import {
  profileChannelEnabled, profileDisabledResult, PROFILE_DISABLED_MESSAGE,
} from '../../批命/utils/profile_channel.ts';

const APP = fs.readFileSync('批命/App.tsx', 'utf8');

describe('B5104 批命资料库通道未配置时的行为', () => {
  it('① `profileChannelEnabled`：空/空白/undefined/null 都算未启用', () => {
    for (const v of ['', '   ', undefined, null]) {
      expect(profileChannelEnabled(v as string), String(v)).toBe(false);
    }
    for (const v of ['abc', 'dev-profile-token', ' x ']) {
      expect(profileChannelEnabled(v), v).toBe(true);
    }
  });

  it('② 未启用结果保持 `ProfileQueryResult` 同形，且文案点明变量名与“≠查不到”', () => {
    const r = profileDisabledResult('13800000000');
    expect(r).toEqual({ ok: false, found: false, phone: '13800000000', error: PROFILE_DISABLED_MESSAGE });
    expect(PROFILE_DISABLED_MESSAGE).toContain('VITE_PROFILE_TOKEN');
    expect(PROFILE_DISABLED_MESSAGE).toContain('不等于');
    // 反证：不许出现会被读成业务结论的“未找到/查询失败”
    expect(PROFILE_DISABLED_MESSAGE).not.toContain('未找到');
    expect(PROFILE_DISABLED_MESSAGE).not.toContain('查询失败');
  });

  it('③ 接线：两条入口（手机号直查 / 关键字识别）都先判通道，且**早于**发请求', () => {
    // 手机号直查
    const iQuery = APP.indexOf('const handleQueryProfile');
    const iGuardA = APP.indexOf('profileChannelEnabled(PROFILE_TOKEN)', iQuery);
    const iFetch = APP.indexOf('/api/customer-profile?phone=', iQuery);
    expect(iGuardA).toBeGreaterThan(iQuery);
    expect(iFetch).toBeGreaterThan(iGuardA); // 守卫在 fetch 之前

    // 关键字识别
    const iIdentify = APP.indexOf('const handleIdentifyProfile');
    const iGuardB = APP.indexOf('profileChannelEnabled(PROFILE_TOKEN)', iIdentify);
    const iCall = APP.indexOf('identifyKnowledge(text, PROFILE_TOKEN', iIdentify);
    expect(iGuardB).toBeGreaterThan(iIdentify);
    expect(iCall).toBeGreaterThan(iGuardB);
  });

  it('④ 反证·已配置时行为不变（守卫只在空 token 时生效，不吞正常请求）', () => {
    // 两条入口的守卫都用 `!profileChannelEnabled(...)` ⇒ 非空 token 直接放行
    expect(APP).toContain('if (!profileChannelEnabled(PROFILE_TOKEN))');
    // 请求头仍按原样带 token
    expect(APP).toContain("headers: PROFILE_TOKEN ? { 'X-Profile-Token': PROFILE_TOKEN } : {}");
  });
});
