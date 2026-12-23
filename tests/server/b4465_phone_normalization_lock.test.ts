/**
 * B4465 —— 「手机号 +86/空格/横线」被判"格式不正确"，注册卡在这一步
 *
 * 取证（2026-11-16 对生产 `/api/auth/register` 的变异扫描；每条都止步于校验层，**不创建账号**）：
 * ```
 * 13800000000      → 400 验证码不正确（= 手机号被接受，走到验码）
 * +8613800000000   → 400 手机号格式不正确   ← 用户常见粘贴写法
 * 138 0000 0000    → 400 手机号格式不正确
 * 138-0000-0000    → 400 手机号格式不正确
 * (138)0000-0000   → 400 手机号格式不正确
 * ```
 * 用户看到的只有"格式不正确"，而他填的确实是自己的手机号 ⇒ 注册方到验证码那步就再也过不去。
 *
 * 处置：**只放宽不改严** —— 服务端 `normalizeIdentifier` 先去空格/横线/括号与 `+86/86` 前缀再按原规则判定；
 * 前端同口径（`register_blockers.normalizePhoneInput`，逐项对拍）并在无法识别时给出明确原因。
 *
 * 判据：
 *  ① 服务端：五种写法都归一为 `13800000000`；非法（10 位/12 位首非 1/空）仍 null；
 *  ② **邮箱分支不被误伤**：`a-b@x.com` / `a+b@x.com` 保持原样（`-`/`+` 是合法字符）；
 *  ③ 前端与服务端**逐项一致**（同一批样例对拍，防两套实现漂移）；
 *  ④ 前端提示：写成 `+86 138-0000-0000` 时**不是**阻塞原因（能归一），写成 `1380000000` 时点名"应为 11 位"；
 *  ⑤ 接线：注册提交的 phone 走归一化（`normalizePhoneInput(regPhone.trim())`）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { normalizeIdentifier, normalizePhoneInput as serverNormalizePhone } from '../../server/password_core';
import {
  normalizePhoneInput as clientNormalizePhone, isNormalizablePhone, describeRegisterBlockers,
} from '../../src/components/panels/register_blockers';

const PANEL = fs.readFileSync('src/components/panels/AccountPanel.tsx', 'utf8');

const VARIANTS = [
  '13800000000',
  '+8613800000000',
  '138 0000 0000',
  '138-0000-0000',
  '(138)0000-0000',
  '+86 138 0000 0000',
  '86 13800000000',
  '  13800000000  ',
];
const INVALID = ['1380000000', '23800000000', '138000000000', '', '1380000000a'];

describe('B4465 手机号写法归一化', () => {
  it('① 服务端：常见写法都归一为 13800000000；非法仍拒绝', () => {
    for (const v of VARIANTS) {
      expect(normalizeIdentifier(v), v).toEqual({ kind: 'phone', value: '13800000000' });
    }
    for (const v of INVALID) {
      expect(normalizeIdentifier(v), v).toBeNull();
    }
  });

  it('② 邮箱分支不受影响（- / + 是合法字符）', () => {
    expect(normalizeIdentifier('A-B@X.COM')).toEqual({ kind: 'email', value: 'a-b@x.com' });
    expect(normalizeIdentifier('a+b@x.com')).toEqual({ kind: 'email', value: 'a+b@x.com' });
  });

  it('③ 前端与服务端逐项一致（防两套实现漂移）', () => {
    for (const v of [...VARIANTS, ...INVALID]) {
      expect(clientNormalizePhone(v), v).toBe(serverNormalizePhone(v));
      expect(isNormalizablePhone(v), v).toBe(serverNormalizePhone(v) !== '' && /^1\d{10}$/.test(serverNormalizePhone(v)));
    }
  });

  it('④ 前端提示：+86 写法不是阻塞；10 位要点名', () => {
    const base = { name: '甲', email: 'a@b.c', password: '12345678', source: '小红书', sourceOther: '' };
    expect(describeRegisterBlockers({ ...base, phone: '+86 138-0000-0000' })).toEqual([]);
    const bad = describeRegisterBlockers({ ...base, phone: '1380000000' });
    expect(bad.length).toBe(1);
    expect(bad[0]).toContain('手机号无法识别');
  });

  /**
   * ⑥ 真机证据（缺文件则 skip）：`probe_b4465_phone_normalize.mjs` 对**生产端点**做变异扫描
   * （全部带错误验证码 ⇒ 止步 400，不创建账号）。归一化生效的判据 = 写法不同也走到"验证码"分支。
   */
  it('⑥ 真机证据：四种写法都走到验码分支，非法值仍被拒', () => {
    const p = 'docs/evidence/_tmp_b4465_phone_normalize.json';
    if (!fs.existsSync(p)) return;
    const e = JSON.parse(fs.readFileSync(p, 'utf8'));
    expect(e.ok).toBe(true);
    const byId = Object.fromEntries(e.rows.map((r: { id: string }) => [r.id, r]));
    for (const id of ['baseline', 'plus86', 'spaces', 'dashes', 'parens', 'plus86-spaces']) {
      expect(byId[id].got, id).toBe('verify');
      expect(byId[id].status, id).toBe(400);
    }
    expect(byId['ten-digits'].got).toBe('phone');
    expect(byId['not-start-1'].got).toBe('phone');
    expect(byId['email-no-tld'].got).toBe('email');
  });

  it('⑤ 接线：提交前归一化', () => {
    expect(PANEL).toContain('normalizePhoneInput(regPhone.trim())');
  });
});
