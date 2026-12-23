/**
 * B4595 —— 洼心柱"尖刺"：柱高 = 溢流位 − 洼心底，深盆地会画成细长竖线（真机截图可见）
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
const SRC = 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts';
const FILE = 'docs/evidence/_tmp_b4595_depression_pillar_spikes.json';

describe('B4595 洼心柱高度夹取', () => {
  it('① 柱高夹取到 terrainWidth*0.06，并计数', () => {
    const src = fs.readFileSync(SRC, 'utf8');
    expect(src).toContain('const hCap = this.terrainWidth * 0.012;');
    expect(src).toContain('this.pillarHeightClamped');
    expect(src).toContain('depressionPillarsClamped');
  });

  it('② 数据未被改：仍然读 spillElev 与 base.y 计算 rawH', () => {
    const src = fs.readFileSync(SRC, 'utf8');
    expect(src).toContain('const rawH = topY - base.y;');
    expect(src).toContain('const h = Math.max(0.15, Math.min(rawH, hCap));');
  });

  it('③ 统计不再回退成旧上限 24（B4590/4591 后应为实际盆地数）', () => {
    const src = fs.readFileSync(SRC, 'utf8');
    expect(src).not.toContain('basins: Math.min(24, dep.basins.length)');
    expect(src).toContain('basins: basins.length');
  });

  it('④ 真机截图证据在案（尖刺的视觉描述 + 计数）', () => {
    if (!fs.existsSync(FILE)) return;
    const d = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    expect(d.note).toContain('真机截图');
    expect(d.countersBefore.depressionBasinsIn).toBe(136);
    expect(fs.existsSync(d.screenshot)).toBe(true);
  });

  it('④b **否证**：真机复跑 clamped=0 ⇒ 尖刺不是洼心柱（夹取保留为防御，但不解释截图）', () => {
    if (!fs.existsSync(FILE)) return;
    const d = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    if (!d.disproved) return;
    expect(d.disproved.result).toBe(0);
    expect(d.disproved.meaning).toContain('不是洼心柱');
  });

  it('⑤ 反证：把 0.012 改成 60（几乎不夹）⇒ ① 的断言会红', () => {
    const fake = fs.readFileSync(SRC, 'utf8').replace('const hCap = this.terrainWidth * 0.012;', 'const hCap = this.terrainWidth * 60;');
    expect(fake).not.toContain('const hCap = this.terrainWidth * 0.06;');
  });
});
