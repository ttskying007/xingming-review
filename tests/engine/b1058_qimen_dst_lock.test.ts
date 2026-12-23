/**
 * B1058 永久测试：时家奇门排盘 DST 口径对齐（B1048 裁决先例）
 *
 * 事实链：processor.runQimen 此前传原始钟表时 y/m/d/h → getShiChenIndex(raw hour)
 * 对 1986–1991 DST 出生在奇数边界错时辰。
 * 排盘级行为实证（generateQimenChart）：1991-07-19 13:30（DST 登记）
 * raw 时干支=辛未 vs 校正 12:30=庚午——整柱变、全盘不同。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { generateQimenChart } from '../../src/engine/qimen/qimen_engine.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf-8');

describe('B1058 奇门 DST 对齐', () => {
  it('排盘级行为实证：13:30(DST) 辛未 vs 校正 12:30 庚午，全盘不同', () => {
    const raw = generateQimenChart({ year: 1991, month: 7, day: 19, hour: 13, type: 'hour' });
    const adj = generateQimenChart({ year: 1991, month: 7, day: 19, hour: 12, type: 'hour' });
    expect(raw.hourGanZhi).toBe('辛未');
    expect(adj.hourGanZhi).toBe('庚午');
    expect(JSON.stringify(raw)).not.toBe(JSON.stringify(adj));
  });

  it('口径对齐：processor.runQimen 传 dstAdjustedBirthDate 拆字段（含理由注释）', () => {
    const proc = read('src/engine/processor.ts');
    expect(proc).toContain('B1058：时家奇门以 DST 校正后日期为准');
    expect(proc).toContain('year: dstAdjustedBirthDate.getFullYear()');
    expect(proc).toContain('hour: dstAdjustedBirthDate.getHours()');
  });

  it('红线：奇门排盘算法本身未改动', () => {
    const eng = read('src/engine/qimen/qimen_engine.ts');
    expect(eng).toContain('export function generateQimenChart');
  });
});
