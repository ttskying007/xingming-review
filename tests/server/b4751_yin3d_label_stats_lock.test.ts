/**
 * B4751 —— 3D 标签重叠也要有测量（与 2D B4750 同口径：只测不改）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const P = 'scripts/probe_yin3d_layer_stats.mjs';

describe('B4751 3D 标签统计', () => {
  it('① 探针统计 sprites/visible/nearPairs，阈值与引擎 0.09 一致', () => {
    const s = fs.readFileSync(P, 'utf8');
    expect(s).toContain('const labelStats = await page.evaluate(');
    expect(s).toContain('nearPairs');
    expect(s).toContain('< 0.09');
    expect(s).toContain('labelStats };');
  });

  it('② 阈值来源对拍：引擎 updateLabelLOD 也是 0.09（防口径漂移）', () => {
    const e = fs.readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf8');
    // B5631（12-10）给该行加了块花括号，旧锁一直没同步（B5648 修）：断言阈值仍是 0.09
    // 且隐藏动作仍是 `sprite.visible = false`，不锁整行字面量。
    expect(e).toContain('< 0.09)');
    expect(e).toContain('candidates[j].sprite.visible = false;');
    // 反证：阈值不能被悄悄改掉
    expect(e).not.toContain('< 0.12) candidates');
  });

  it('③ stdout 也要带（只写文件会看不见）', () => {
    const s = fs.readFileSync(P, 'utf8');
    const i = s.indexOf('console.log(JSON.stringify({');
    expect(s.slice(i, i + 700)).toContain('labelStats');
  });
});
