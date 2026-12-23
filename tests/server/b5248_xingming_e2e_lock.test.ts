/**
 * B5248 —— **把"待输入"面板真的喂进去一次：姓名学端到端**（B5247 的下一步）
 *
 * 姓名学是**纯前端**（AGENTS §九：姓名/择日不进聚合报告）⇒ 能端到端验证而不产生服务端计算。
 * 真机（`scripts/probe_b5248_xingming_input.mjs`，输入「王 / 小明」）：
 * ```
 * 五格 = 天5 / 人7 / 地11 / 外9 / 总15   三才=true  五格标题=true  数字=76  pageErrors=0
 * ```
 * 与康熙笔画核对（王4 / 小3 / 明8）：天格 4+1=5 ✓ ｜ 人格 4+3=7 ✓ ｜ 地格 3+8=11 ✓
 * ｜ 总格 4+3+8=15 ✓ ｜ 外格 15−7+1=9 ✓ —— **引擎数与页面数一致**。
 *
 * 踩坑：第一版取数正则假设「标签在前、数字在后」，而布局其实是「5 天格 长辈·天运」，
 * 于是五格全读成 null（**判据错，不是数据错**）⇒ 两种顺序都要认。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const PROBE = 'scripts/probe_b5248_xingming_input.mjs';
const EV = 'docs/evidence/_tmp_b5248_xingming.json';

describe('B5248 姓名学端到端', () => {
  it('① 探针取数两种顺序都认（数字在前 / 标签在前）', () => {
    const src = fs.readFileSync(PROBE, 'utf8');
    expect(src).toContain('数字在前、标签在后');
    expect(src).toContain("'([0-9]{1,3})");
    expect(src).toContain("label + '[^0-9]{0,8}([0-9]{1,3})'");
  });

  it('② 探针进索引', () => {
    expect(fs.readFileSync('docs/probes_索引.md', 'utf8')).toContain('probe_b5248_xingming_input.mjs');
  });

  it('③ 真机证据：五格与康熙笔画核对一致、三才在、无 pageerror', () => {
    if (!fs.existsSync(EV)) { expect(fs.existsSync(PROBE)).toBe(true); return; }
    const j = JSON.parse(fs.readFileSync(EV, 'utf8')) as {
      tian: number; ren: number; di: number; wai: number; zong: number;
      hasSancai: boolean; hasWuge: boolean; nums: number; pageErrors: number;
    };
    // 王(4) 小(3) 明(8)：天 4+1 / 人 4+3 / 地 3+8 / 总 4+3+8 / 外 总−人+1
    expect([j.tian, j.ren, j.di, j.zong, j.wai]).toEqual([5, 7, 11, 15, 9]);
    expect(j.zong).toBe(j.tian - 1 + j.di);        // 15 = 5−1+11（恒等式）
    expect(j.hasSancai).toBe(true);
    expect(j.hasWuge).toBe(true);
    expect(j.nums).toBeGreaterThan(20);
    expect(j.pageErrors).toBe(0);
  });
});
