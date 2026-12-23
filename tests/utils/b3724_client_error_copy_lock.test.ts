/**
 * B3724 锁：**前端失败也要"说人话 + 给编号"**（与后端 B3717/B3719 同口径）
 *
 * 由来：`useAnalysis` 曾把引擎异常原文拼给用户：
 *   "星盘推算失败: Cannot read properties of undefined (reading 'birthDateTime')"
 *   "星盘推算失败: Invalid time value"
 * 用户看不懂，我们也无法定位是哪一次。现在：界面一句能行动的话 + 6 位错误码，原文只进日志/上报。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fingerprintError, describeClientFailure } from '../../src/utils/error_fingerprint.ts';

const HOOK = () => fs.readFileSync(path.join(process.cwd(), 'src', 'hooks', 'useAnalysis.ts'), 'utf8');

describe('B3724 客户端失败文案', () => {
  it('锁1：界面文案**不含异常原文**，且带可复述的错误码', () => {
    const err = new TypeError("Cannot read properties of undefined (reading 'birthDateTime')");
    const copy = describeClientFailure('星盘推算', err);
    expect(copy.status).toBe('星盘推算失败：过程出现异常（已记录）');
    expect(copy.status).not.toContain('Cannot read');
    expect(copy.detail).not.toContain('birthDateTime');
    expect(copy.detail).toContain(copy.code);
    expect(copy.code).toMatch(/^[0-9A-Z]{6}$/);
  });

  it('锁2：指纹稳定且能区分不同错误（同一错误两次同码）', () => {
    const a = new Error('boom');
    expect(fingerprintError(a)).toBe(fingerprintError(new Error('boom')));
    expect(fingerprintError(new Error('boom'))).not.toBe(fingerprintError(new Error('bang')));
    expect(fingerprintError(undefined)).toMatch(/^[0-9A-Z]{6}$/);
    expect(fingerprintError('plain string')).toMatch(/^[0-9A-Z]{6}$/);
  });

  it('锁3：hook 不再把 err.message 拼进 errorStatus，且日志带错误码', () => {
    const s = HOOK();
    expect(s).not.toContain('setErrorStatus("星盘推算失败: " + msg)');
    expect(s).toContain('describeClientFailure("星盘推算", err)');
    expect(s).toContain('`[${copy.code}] analysis failed`');
  });

  it('锁4：提示语可行动（含"重新排盘"这类下一步）', () => {
    const copy = describeClientFailure('阴宅分析', new Error('x'), '请稍后重试或换一个点位');
    expect(copy.detail).toContain('请稍后重试或换一个点位');
  });
});
