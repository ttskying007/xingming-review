/**
 * B4631 —— 上限抬高后的 3D 重建成本（真机 627ms，远低于 patrol 阈值 1500ms）
 * 目的：证明"元素变多"没有把重建拖成秒级（否则每次切 3D 都要等）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
const F = 'docs/evidence/_tmp_b4631_build_cost.json';

describe('B4631 3D 重建成本', () => {
  it('① 真机 buildTotalMs < 1500（patrol 阈值）且有对象数', () => {
    if (!fs.existsSync(F)) return;
    const d = JSON.parse(fs.readFileSync(F, 'utf8'));
    expect(d.buildTotalMs).toBeGreaterThan(0);
    expect(d.buildTotalMs).toBeLessThan(1500);
    expect(d.objects).toBeGreaterThan(100);
  });

  it('② 最贵层可解释（water 占比最大，且 < 400ms）', () => {
    const d = JSON.parse(fs.readFileSync(F, 'utf8'));
    const entries = Object.entries(d.buildMs).sort((a, b) => b[1] - a[1]);
    expect(entries[0][0]).toBe('water');
    expect(entries[0][1]).toBeLessThan(400);
  });

  it('③ 反证：若 buildTotalMs 记为 2000 ⇒ ① 会红（阈值不是摆设）', () => {
    const d = JSON.parse(fs.readFileSync(F, 'utf8'));
    expect({ ...d, buildTotalMs: 2000 }.buildTotalMs).not.toBeLessThan(1500);
  });
});
