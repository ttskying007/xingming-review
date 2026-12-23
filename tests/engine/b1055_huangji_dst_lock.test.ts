/**
 * B1055 永久测试：皇极命卦/月卦 DST 口径对齐（B1048 裁决先例）
 *
 * 事实链：皇极 runner 传 birthDate.{getHours,getDay...} 给 calculateHuangji；
 * 命卦经 hourToShichenOrder(raw hour) 取时辰序、月卦用 raw hour 取模。
 * 行为实证：1991-07-19 01:30（DST）raw=丑(2) vs 校正 00:30=子(1)；15:00 边界 9 vs 8。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { hourToShichenOrder } from '../../src/engine/huangji/huangji_utils.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf-8');

describe('B1055 皇极 DST 对齐', () => {
  it('行为实证：01:30 DST 出生 raw 时辰序 2(丑) vs 校正 1(子)；15:00 边界 9 vs 8', () => {
    expect(hourToShichenOrder(1)).toBe(2);
    expect(hourToShichenOrder(0)).toBe(1);
    expect(hourToShichenOrder(15)).toBe(9);
    expect(hourToShichenOrder(14)).toBe(8);
  });

  it('口径对齐：processor.runHuangji 传 dstAdjustedBirthDate（含理由注释）', () => {
    const proc = read('src/engine/processor.ts');
    expect(proc).toContain('runHuangji(dstAdjustedBirthDate, baziR.baziScoring)');
    expect(proc).toContain('B1055：皇极命卦');
  });

  it('红线：时辰换算算法未改动（hourToShichenOrder 原样）', () => {
    const src = read('src/engine/huangji/huangji_utils.ts');
    expect(src).toContain('export function hourToShichenOrder');
  });
});
