/**
 * B4435 —— 注册「验证码不正确」：**发送与校验是两个不同的标识**
 *
 * 现场：2026-11-13 `POST /api/auth/register` ×9 全 **400**，而日志只有一个状态码（看不出原因）。
 * 读代码 + 桩 Logto 实测（修前）：
 * ```
 * 发送 /api/verification-codes        body.email = "Probe-B4435@Example.COM"   ← 保留大小写
 * 校验 /api/verification-codes/verify body.email = "probe-b4435@example.com"    ← 注册侧归一化小写
 * ```
 * Logto 按**标识串**存码 ⇒ 用户输入大写域名（`@QQ.COM` 很常见，prod.log 实测过）必然"验证码不正确"。
 *
 * 处置：`normalizeVerifyTarget(channel, to)`（邮箱 trim+小写 / 短信去空格横线）在
 * `sendVerifyCode`、`consumeVerifyCode`（Logto 分支与本地码 key）统一使用；
 * 注册被拒逐条 warn（字段 + 掩码邮箱 + 设备，**不记密码/验证码**）。
 *
 * 判据：
 *  ① 归一化函数存在且被 send / verify 两处调用（同一标识）；
 *  ② 桩 Logto 证据（存在时）：两处 email **完全相同且小写**，注册 200；
 *  ③ **反证** 校验分支不归一化 ⇒ 标识不等（源码级断言"必须传 normalizeVerifyTarget"）；
 *  ④ 注册拒绝日志不含密码/验证码明文（只允许掩码邮箱）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { normalizeVerifyTarget } from '../../server/verify_codes.ts';

const VERIFY = fs.readFileSync('server/verify_codes.ts', 'utf8');
const AUTH = fs.readFileSync('server/routes/auth.ts', 'utf8');

describe('B4435 注册验证标识一致性', () => {
  it('① 归一化函数被发送与校验共同使用', () => {
    expect(VERIFY).toContain('export function normalizeVerifyTarget');
    // 发送：Logto 分支必须先归一化
    expect(VERIFY).toContain('await sendEmailVerifyCode(toLogtoCredential(logto), target)');
    // 校验：Logto 分支必须传归一化后的值
    expect(VERIFY).toContain('verifyEmailCode(toLogtoCredential(logto), normalizeVerifyTarget(channel, to), input)');
    // 本地码路径（issue/consume）的 key 也用归一化值
    expect((VERIFY.match(/const key = keyOf\(channel, target\);/g) ?? []).length).toBeGreaterThanOrEqual(2);
  });

  it('② 归一化行为：邮箱 trim+小写；短信去空格横线', () => {
    expect(normalizeVerifyTarget('email', '  Probe-B4435@Example.COM ')).toBe('probe-b4435@example.com');
    expect(normalizeVerifyTarget('sms', '139 0000-7788')).toBe('13900007788');
    expect(normalizeVerifyTarget('email', '')).toBe('');
  });

  it('③ 桩 Logto 证据（存在时）：两处标识完全相同且小写，注册 200', () => {
    const f = 'docs/evidence/_tmp_b4435_register_verify_identity.json';
    if (!fs.existsSync(f)) return;
    const d = JSON.parse(fs.readFileSync(f, 'utf8'));
    expect(d.ok).toBe(true);
    expect(d.sameIdentity).toBe(true);
    expect(d.sendEmailLowercase).toBe(true);
    expect(d.sendEmail).toBe(d.verifyEmail);
    expect(d.regStatus).toBe(200);
    expect(d.paths.join(',')).toContain('/api/verification-codes/verify');
  });

  it('④ 反证 + 留痕：拒绝日志用掩码且不含密码/验证码', () => {
    // 反证：若校验分支退回"传原值"，标识就会不同（本断言钉住写法）
    expect(VERIFY).not.toContain('verifyEmailCode(toLogtoCredential(logto), to, input)');
    expect(AUTH).toContain('function maskEmail');
    expect(AUTH).toContain('[auth] 注册被拒');
    const warnLine = AUTH.split(String.fromCharCode(10)).find((l) => l.includes('[auth] 注册被拒')) ?? '';
    expect(warnLine).toContain('maskEmail');
    expect(warnLine).not.toContain('password');
    expect(warnLine).not.toContain('code}');
  });
});
