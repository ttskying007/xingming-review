/**
 * B2749/B2750 永久锁：本地 getSeasonalStrength「休/胎」误写修正（B2707 差距②闭环）
 *
 * 背景：B2707 实装时发现 qizheng_liunian_engine.ts 本地时令表把通行五态
 * 「旺相休囚死」的「休」误写为十二长生的「胎」（历史遗留）；processor_natal.ts
 * 主表已于 2026-08-30 三系审计批次21修正，本地表未同步。
 * 修正：春水/夏木/秋土/冬金=「休」（与主表同源）。B2707 消费点仅取旺/死两档，
 * 零行为影响（starPowerFromChart 四档旺相死囚亦不含休/胎），纯数据源一致性。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('B2750 本地时令表休/胎修正', () => {
  it('锁1：本地表四行均为「休」无残留「胎」', () => {
    const s = readFileSync('src/engine/qizheng/qizheng_liunian_engine.ts', 'utf-8');
    const m = s.match(/const matrix[^;]+?;/s);
    expect(m).toBeTruthy();
    const tbl = m![0];
    expect(tbl).toContain('水: "休"');
    expect(tbl).toContain('木: "休"');
    expect(tbl).toContain('土: "休"');
    expect(tbl).toContain('金: "休"');
    expect(tbl).not.toContain(': "胎"');
  });

  it('锁2：与 processor_natal 主表同源锚（春水休）', () => {
    const main = readFileSync('src/engine/processor_natal.ts', 'utf-8');
    expect(main).toContain('"水": "休"');
    const local = readFileSync('src/engine/qizheng/qizheng_liunian_engine.ts', 'utf-8');
    expect(local).toContain('B2750');
  });
});
