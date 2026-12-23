/**
 * B3462：门店「人气 / 综合」子视图在**生产产物**上的复检锁
 *
 * 实机（dist :3140）：两个子视图各渲染 **2 个 780×480 canvas**，文本长度 1959，
 * 关键词命中（人气/气场/动线/光场/图例/…），`errors=[]`、`pageerrorCount=0`。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');
const j = JSON.parse(readFileSync(join(ROOT, 'docs/evidence/_tmp_b3462_store_subviews_dist.json'), 'utf-8'));
const sv = j.subviews ?? {};

describe('B3462 门店子视图 dist 复检', () => {
  it('锁1：人气与综合两个子视图都存在且各有 2 个 canvas', () => {
    expect(Object.keys(sv).length).toBe(2);
    for (const k of ['renqi', 'zonghe']) {
      expect(sv[k], k).toBeTruthy();
      expect(sv[k].cv.length, k).toBe(2);
      expect(sv[k].cv[0], k).toBe('780x480');
    }
  });

  it('锁2：文本非空 + 0 错误 + 证据标 dist', () => {
    expect(sv.renqi.textLen).toBeGreaterThan(500);
    expect(sv.zonghe.textLen).toBeGreaterThan(500);
    expect(j.errors).toEqual([]);
    expect(j.pageerrorCount).toBe(0);
    expect(String(j.base)).toContain('3140');
  });
});
