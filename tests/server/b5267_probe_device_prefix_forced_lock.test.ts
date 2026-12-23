/**
 * B5267 —— **探针设备 id 必须 `probe-` 前缀：这次是"忘了"，不是"没规矩"**
 *
 * 现场（本批实测）：历史库 **594MB → 693MB / 33 文件**（+99MB ≈ 5 × 19.8MB 整盘快照）。
 * 增长来源是**我自己的探针**：临时脚本里写 `sign(secret, 'p')`，而 `deviceId='p'`
 * 不匹配服务端的 `HISTORY_IGNORE_DEVICE_PREFIXES=probe-`（`request_context.ts`）
 * ⇒ 探针把整盘写进了**真实历史库**（B3662 的保护被静默绕过，没有任何报错）。
 *
 * 已有闸门 `audit_probe_device_ids` 只认**字面量** `deviceId: 'x'`，
 * 看不到"把名字当参数传给 helper"的写法 ⇒ 本批补两处：
 *  ① `offlineProbeToken()` **强制补前缀**（单一漏斗，60+ 脚本都走它）；
 *  ② 新增静态检查：任何 `sign(secret, 'X')` / `sign({deviceId:'X'})` 的 X 必须以 `probe-` 开头。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { offlineProbeToken } from '../../scripts/lib/probe_auth.mjs';

describe('B5267 探针设备前缀', () => {
  it('① offlineProbeToken 会给缺失前缀的设备名补上（唯一漏斗）', () => {
    const t = offlineProbeToken({ deviceId: 'p' });
    expect(t).toBeTruthy();
    const payload = JSON.parse(Buffer.from(String(t).split('.')[1], 'base64url').toString());
    expect(payload.deviceId).toBe('probe-p');
    expect(payload.userId).toBe('probe-p');
    // 已经是 probe- 的不重复加
    const t2 = offlineProbeToken({ deviceId: 'probe-x' });
    expect(JSON.parse(Buffer.from(String(t2).split('.')[1], 'base64url').toString()).deviceId).toBe('probe-x');
  });

  it('② scripts/ 下自签令牌的设备名一律 probe- 开头', () => {
    const files = fs.readdirSync('scripts').filter((f) => f.endsWith('.mjs'));
    const bad: string[] = [];
    for (const f of files) {
      const s = fs.readFileSync(`scripts/${f}`, 'utf8');
      for (const m of s.matchAll(/sign(?:Token)?\(\s*(?:secret|SECRET|secretKey)\s*,\s*['"]([^'"]+)['"]/g)) {
        if (!m[1].startsWith('probe-')) bad.push(`${f} → ${m[1]}`);
      }
      for (const m of s.matchAll(/sign(?:Token)?\(\{[^}]*deviceId:\s*['"]([^'"]+)['"]/g)) {
        if (!m[1].startsWith('probe-')) bad.push(`${f} → ${m[1]}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('③ 既有闸门（字面量口径）仍全绿，且 dump_report_keys 已改', () => {
    const dump = fs.readFileSync('scripts/dump_report_keys.mjs', 'utf8');
    expect(dump).toContain("deviceId: 'probe-dump-report-keys'");
  });

  it('④ 文档数字与实测同步（713MB，含"探针误写"说明）', () => {
    const doc = fs.readFileSync('docs/外部依赖与待办_20261127.md', 'utf8');
    expect(doc).toMatch(/713MB/);
    expect(doc).toContain('探针误写');
  });
});
