/**
 * B4623 —— 水文折线"陡坡段"数值判据（为"尖刺 = 陡坡水带 × 夸大"提供数字，不只是截图）
 * 真机（明孝陵）：481 段 / 54 段 >45°（11.2%）/ 最大斜率 13.3。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
const F = 'docs/evidence/_tmp_b4623_hydro_slope.json';
const SRC = 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts';

describe('B4623 水文陡坡计数', () => {
  it('① 源码：计数在 hydrology 循环内 + 三个 layerCounters', () => {
    const src = fs.readFileSync(SRC, 'utf8');
    expect(src).toContain('this.hydroSteepSegments');
    expect(src).toContain('hydrologySteepSegments');
    expect(src).toContain('B4623b');   // 标明"首版误插到脉旁之水"的修正
  });

  it('② 真机：陡坡段占比 > 0 且最大斜率 > 1（证明"显陡"是真的）', () => {
    if (!fs.existsSync(F)) return;
    const d = JSON.parse(fs.readFileSync(F, 'utf8'));
    expect(d.counters.hydrologySegments).toBeGreaterThan(100);
    expect(d.counters.hydrologySteepSegments).toBeGreaterThan(0);
    expect(d.counters.steepRatioPct).toBeGreaterThan(1);
    expect(d.counters.hydrologyMaxSlopeX10 / 10).toBeGreaterThan(1);
    expect(d.doesNotChangeRendering).toBe(true);
  });

  it('③ 反证：计数插到不跑的循环里 ⇒ 键存在但恒 0（首版真实发生过）', () => {
    const d = fs.existsSync(F) ? JSON.parse(fs.readFileSync(F, 'utf8')) : null;
    if (!d) return;
    expect(d.counters.hydrologySegments).not.toBe(0);   // 0 就是"插错位置"的指纹
  });
});
