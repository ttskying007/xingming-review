/**
 * B3460：阴宅 3D 五要素在**生产产物**上的复检锁
 *
 * 背景：B3340/B3315 的 3D 基线（qi 8754 / wind 2588 / exag 2.5）一直只在 dev 上跑；
 * B3458 让探针支持 `PROBE_BASE` 后，本批首次对 dist(:3140) 复检，结果**逐项一致**：
 * `{qi:8754, wind:2588, exag:2.5, water:true, hasDem:true, errors:0}`。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');
const j = JSON.parse(readFileSync(join(ROOT, 'docs/evidence/_tmp_b3460_yin3d_dist.json'), 'utf-8'));

describe('B3460 阴宅3D 生产产物复检', () => {
  it('锁1：五要素与 dev 基线逐项一致（qi 8754 / wind 2588 / exag 2.5 / 水系可见）', () => {
    expect(j.qi).toBe(8754);
    expect(j.wind).toBe(2588);
    expect(j.exag).toBe(2.5);
    expect(j.water).toBe(true);
    expect(j.hasDem).toBe(true);
  });

  it('锁2：0 pageerror，且证据标明跑的是 dist', () => {
    expect(j.errors).toBe(0);   // 探针把 errors 记为计数（0），非数组
    expect(String(j.base)).toContain('3140');
  });
});
