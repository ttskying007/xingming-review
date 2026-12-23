/**
 * B1615 永久锁：未配置内容键 404 短缓存头
 * 背景：user_activity-20260925.jsonl 实录 GET /api/content/moduleLabels 404×21——
 * B1574 已做内存级会话去重，但浏览器每次刷新仍发一次；本锁锁住 404 响应的
 * Cache-Control: max-age=300（消除重复网络请求，消费端内置回退不变）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('B1615 未配置内容键 404 短缓存锁', () => {
  it('锁1 content.ts 404 分支带 Cache-Control max-age=300', () => {
    const src = readFileSync('server/routes/content.ts', 'utf-8');
    expect(src).toContain("res.set('Cache-Control', 'public, max-age=300')");
    expect(src).toContain('B1615');
  });

  it('锁2 白名单键仍只读（moduleLabels 在 PUBLIC_CONTENT_KEYS）', () => {
    const src = readFileSync('server/routes/content.ts', 'utf-8');
    expect(src).toContain("'moduleLabels'");
    expect(src).toContain('unknown content key');
  });
});
