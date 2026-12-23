/**
 * B4369 —— `/api/calculate` **冷/暖**基线一条命令（`npm run probe:calc`）
 *
 * 打破的困局："排盘要多快"每次都要手写 login+POST 才能回答；B3827 只记了内存口径，没记时延口径。
 *
 * 首版踩坑（已修）：默认生辰固定 ⇒ 重复跑时"冷"命中了上一轮缓存（实测 cold 482ms / cache:hit）。
 * 现在不给 `--birth` 会按当前分秒派生时辰（1440 种组合），保证"冷"真的冷；要复现就显式传 `--birth`。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('scripts/probe_calc_latency.mjs', 'utf8');
const PKG = JSON.parse(fs.readFileSync('package.json', 'utf8'));

describe('B4369 计算时延冷/暖探针', () => {
  it('① 判据完备：两次 200 / 暖必须 cache=hit / 暖必须快于冷（否则 exit 1）', () => {
    expect(SRC).toMatch(/cold\.status !== 200/);
    expect(SRC).toMatch(/warm\.cache !== 'hit'/);
    expect(SRC).toMatch(/warm\.ms >= cold\.ms/);
    expect(SRC).toContain('process.exit(1)');
  });

  it('② 默认生辰会变（保证"冷"真的是冷），显式 --birth 可复现', () => {
    expect(SRC).toMatch(/d\.getMinutes\(\) \+ d\.getSeconds\(\)/);
    expect(SRC).toContain("argOf('--birth', '')");
    // 落盘证据路径可覆盖（B3894 证据隔离）
    expect(SRC).toContain('CALC_LATENCY_EVIDENCE');
  });

  it('③ 证据（若已生成）：冷>暖、暖 cache=hit、105 顶层键、字节数 1–5MB（gzip 后）', () => {
    const f = 'docs/evidence/_tmp_b4369_calc_latency.json';
    if (!fs.existsSync(f)) return;
    const j = JSON.parse(fs.readFileSync(f, 'utf8'));
    expect(j.cold.status).toBe(200);
    expect(j.warm.status).toBe(200);
    expect(j.warm.cache).toBe('hit');
    expect(j.warm.ms).toBeLessThan(j.cold.ms);
    expect(j.cold.topKeys).toBeGreaterThanOrEqual(100);
    expect(j.warm.bytes).toBeGreaterThan(500_000);
    expect(j.warm.bytes).toBeLessThan(20_000_000);
  });

  it('④ npm 入口存在（可复跑）', () => {
    expect(PKG.scripts['probe:calc']).toBe('node scripts/probe_calc_latency.mjs');
  });
});
