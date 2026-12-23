
/**
 * B2520 测试锁：输入草稿服务端请求用户态令牌前置校验（运行日志扫描七驱动修复）
 *
 * 日志证据（server/data/user_activity-20261008.jsonl）：
 * GET /api/input-draft → 401 ×13（全部 userId=anonymous）。根因=前端 draft effect
 * 守卫只查 user/token 存在性——设备令牌（payload 无 userId）通过守卫发出请求，
 * 服务端 loggedInUserId 返回 null → 401 噪音（与 B2516 竞态修复后的设备令牌回落态吻合）。
 *
 * 修复：App.tsx 两个 draft effect 增加 decodeTokenPayload(token)?.userId 校验；
 * licenseStore 导出 decodeTokenPayload 供调用方使用。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { decodeTokenPayload } from '../../src/stores/licenseStore';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p: string) => readFileSync(join(root, p), 'utf-8');

describe('B2520 草稿请求用户态令牌校验', () => {
  it('decodeTokenPayload 导出：用户令牌解析出 userId，设备令牌无', () => {
    const b64u = (b: string) => Buffer.from(b).toString('base64url');
    const userTok = `h.${b64u(JSON.stringify({ userId: 'u1', exp: 9999999999 }))}.s`;
    const devTok = `h.${b64u(JSON.stringify({ deviceId: 'd1', exp: 9999999999 }))}.s`;
    expect(decodeTokenPayload(userTok)?.userId).toBe('u1');
    expect(decodeTokenPayload(devTok)?.userId).toBeUndefined();
    expect(decodeTokenPayload('garbage')).toBeNull();
  });

  it('App.tsx 两个 draft effect 均含用户态校验（decodeTokenPayload+userId）', () => {
    const app = read('src/App.tsx');
    // 保存 effect 与恢复 effect 的守卫
    expect(app).toContain("if (!token || !decodeTokenPayload(token)?.userId) return;");
    expect(app).toContain("import { useLicenseStore, decodeTokenPayload } from './stores/licenseStore.ts';");
  });
});
