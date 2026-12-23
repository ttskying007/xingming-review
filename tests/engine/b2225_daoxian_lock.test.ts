/**
 * B2225 锁：星学大成太阴倒限（L1722）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessTaiyinDaoxian } from '../../src/engine/qizheng/qizheng_fandian_shangsu';

describe('B2225 太阴倒限', () => {
  it('r1 危月度立命+限至卯 → 倒限警示', () => {
    const ns = assessTaiyinDaoxian({ mingDuName: '危', limitPalace: '卯' });
    expect(ns.some((n) => n.rule === '月度立命行限至卯倒限警示')).toBe(true);
  });
  it('r2 星日度立命+限至酉 → 倒限警示', () => {
    const ns = assessTaiyinDaoxian({ mingDuName: '星', limitPalace: '酉' });
    expect(ns.some((n) => n.rule === '日度立命行限至酉倒限警示')).toBe(true);
  });
  it('r3 危月度+限至酉 → 空', () => {
    expect(assessTaiyinDaoxian({ mingDuName: '危', limitPalace: '酉' })).toHaveLength(0);
  });
  it('r4 木宿立命+限至卯 → 空', () => {
    expect(assessTaiyinDaoxian({ mingDuName: '尾', limitPalace: '卯' })).toHaveLength(0);
  });
  it('r5 昴日度+限至申 → 空', () => {
    expect(assessTaiyinDaoxian({ mingDuName: '昴', limitPalace: '申' })).toHaveLength(0);
  });
  it('r6 心月度+限至卯 → 警示', () => {
    expect(assessTaiyinDaoxian({ mingDuName: '心', limitPalace: '卯' })).toHaveLength(1);
  });
  it('r7 引语逐字（含异体「隂」）', () => {
    const d = readFileSync('src/engine/qizheng/qizheng_fandian_shangsu.ts', 'utf-8');
    expect(d).toContain('至卯日出之所正入刚阳之地是谓有他无我兼以太阳恶弱倒限无疑');
    expect(d).toContain('酉为月出之地亦有他无我兼太隂恶弱倒限无疑');
  });
  it('r8 流年引擎接线存续', () => {
    const p = readFileSync('src/engine/qizheng/qizheng_liunian_engine.ts', 'utf-8');
    expect(p).toContain('assessTaiyinDaoxian');
    expect(p).toContain('daoxianNotes');
  });
  it('r9 verdict 诚实声明', () => {
    const d = readFileSync('src/engine/qizheng/qizheng_fandian_shangsu.ts', 'utf-8');
    expect(d).toContain('生死判定诚实不装');
  });
  it('r10 前批出垣存续', () => {
    expect(readFileSync('src/engine/qizheng/qizheng_fandian_shangsu.ts', 'utf-8')).toContain('罗计界出太阴');
  });
  it('r11 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2223_chuyuan_lock.test.ts', 'utf-8')).toContain('B2223');
    expect(readFileSync('tests/engine/b2224_yin3d_live_recheck164_lock.test.ts', 'utf-8')).toContain('B2224');
  });
  it('r12 台账 B2225（七百八十）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2225（七百八十');
  });
});
