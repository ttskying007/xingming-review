/**
 * B3418：日志窗诊断列（Referer 摘要）
 *
 * 由来：10-21 日志窗实测 85 次 `GET /api/dem/elevation` → 405，来自**真实 Android 用户**
 * （Dalvik UA，两 IP 切换），且与 86 次 `POST /api/dem/elevation` 200 **1:1 交错**在同一
 * 20 分钟窗口内——说明客户端某条路径先发 GET 再发 POST，POST 成功因此功能未坏，
 * 但「谁在发 GET」只凭 UA/IP 无法定位（可能是旧 chunk / 外部壳）。本批给请求日志补
 * referer 路径列，下次出现即可锁定来源页面。
 *
 * 隐私红线：只留同源**路径**，去域名与 query（query 可能含坐标等业务参数），截断 120。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { summarizeReferer } from '../../server/middleware/activityLog';

const ROOT = join(__dirname, '../..');

describe('B3418 请求日志 Referer 诊断列', () => {
  it('锁1：只留路径（去域名/query），空白剥离，非法值不记', () => {
    expect(summarizeReferer('https://example.com/fengshui/yin?lat=34.3&lng=109.2')).toBe('/fengshui/yin');
    expect(summarizeReferer('http://localhost:3000/?a=1#hash')).toBe('/');
    expect(summarizeReferer('/relative/path')).toBeUndefined();
    expect(summarizeReferer('')).toBeUndefined();
    expect(summarizeReferer(undefined)).toBeUndefined();
    expect(summarizeReferer(42)).toBeUndefined();
  });

  it('锁2：超长路径截断 120（防日志膨胀）', () => {
    const long = 'https://example.com/' + 'a'.repeat(300);
    const out = summarizeReferer(long);
    expect(out).toBeTruthy();
    expect(out!.length).toBeLessThanOrEqual(120);
  });

  it('锁3：中间件与记录结构已接线（referer 列落盘）', () => {
    const mw = readFileSync(join(ROOT, 'server/middleware/activityLog.ts'), 'utf-8');
    expect(mw).toContain('referer: summarizeReferer(req.headers[\'referer\'])');
    const store = readFileSync(join(ROOT, 'server/data_store.ts'), 'utf-8');
    expect(store).toMatch(/referer\?: string;/);
  });
});
