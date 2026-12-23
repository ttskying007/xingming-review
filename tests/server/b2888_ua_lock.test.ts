/**
 * B2888 — activityLog UA 摘要锁（台账七百四十七）
 * 动机：10-11 日志窗 /api/dem/ndwi 400×13 无法归属（无 UA 字段）——自家探针还是
 *   第三方探测不可分辨。补 ua 字段（截断 120 + 压空白）到 request 明细日志。
 * 隐私红线：UA 非身份字段（浏览器标准外发头），截断存摘要不存完整串（防日志膨胀）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { summarizeUa } from '../../server/middleware/activityLog.ts';

describe('B2888 UA 摘要', () => {
  it('锁1：源码锚——ua 字段入 UserActivityRecord + recordActivity 接线', () => {
    const ds = readFileSync(join(__dirname, '../../server/data_store.ts'), 'utf-8');
    expect(ds).toContain('ua?: string;');
    const mw = readFileSync(join(__dirname, '../../server/middleware/activityLog.ts'), 'utf-8');
    expect(mw).toContain('summarizeUa(req.headers[\'user-agent\'])');
  });

  it('锁2：summarizeUa——正常 UA 原样、压空白、截断 120、空值 undefined', () => {
    expect(summarizeUa('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0')).toBe(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0',
    );
    expect(summarizeUa('Playwright/1.0   multi  space')).toBe('Playwright/1.0 multi space');
    const long = 'x'.repeat(300);
    expect(summarizeUa(long)).toHaveLength(120);
    expect(summarizeUa(undefined)).toBeUndefined();
    expect(summarizeUa('')).toBeUndefined();
    expect(summarizeUa(123)).toBeUndefined();
  });
});
