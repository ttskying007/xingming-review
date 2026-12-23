/**
 * B5671（复审 §03）—— 两处"编号/钟点"口径：
 *  · 邵子 `getKeIndex/getMinuteBase`：24:00 / 60 分 / NaN / 小数必须**拒绝**（旧实现静默给 96–103）；
 *  · 铁板流年：`requestedId/resolvedId/distance/method/verified` 分开保存（邻条不得冒充精确命中）。
 */
import { describe, it, expect } from 'vitest';
import {
  getKeIndex, getMinuteBase, assertValidClock, calculateShaozi,
} from '../../src/engine/shaozi/shaozi_engine.ts';
import { calculateTieban } from '../../src/engine/tieban/tieban_engine.ts';

describe('B5671 · 邵子钟点约束', () => {
  it('合法钟点：不抛，索引在 0..95', () => {
    for (const [h, m] of [[0, 0], [23, 59], [12, 0], [14, 30]] as const) {
      expect(() => assertValidClock(h, m)).not.toThrow();
      const k = getKeIndex(h, m);
      expect(k).toBeGreaterThanOrEqual(0);
      expect(k).toBeLessThanOrEqual(95);
    }
  });

  it('非法：24:00 / 分钟 60 / 负数 / NaN / 小数 ⇒ RangeError', () => {
    for (const [h, m] of [[24, 0], [12, 60], [-1, 0], [12, -1], [Number.NaN, 0], [12.5, 0], [12, 30.5]] as const) {
      expect(() => getKeIndex(h, m)).toThrow(RangeError);
      expect(() => getMinuteBase(h, m)).toThrow(RangeError);
    }
  });

  it('某一生辰的流年条文仍正常（校验不误伤合法输入）', () => {
    const r: any = calculateShaozi({
      birthYear: 1984, birthMonth: 12, birthDay: 10, birthHour: 10, birthMinute: 0,
      gender: '女', yearGan: '甲', yearZhi: '子', monthGan: '丙', monthZhi: '子',
      dayGan: '戊', dayZhi: '寅', hourGan: '丁', hourZhi: '巳',
    } as any);
    expect((r.yearlyClauses ?? []).length).toBeGreaterThan(0);
  });
});

describe('B5671 · 铁板编号分列', () => {
  it('每条流年都带 requestedId/resolvedId/distance/method/verified', () => {
    const r: any = calculateTieban({
      birthYear: 1984, birthMonth: 12, birthDay: 10, birthHour: 10, birthMinute: 0,
      gender: '女', yearGan: '甲', yearZhi: '子', monthGan: '丙', monthZhi: '子',
      dayGan: '戊', dayZhi: '寅', hourGan: '丁', hourZhi: '巳',
    } as any);
    const y = (r.yearlyClauses ?? [])[0];
    expect(typeof y.requestedId).toBe('number');
    expect(typeof y.resolvedId).toBe('number');
    expect(y.distance).toBe(y.idDiff);
    expect(['exact', 'nearest']).toContain(y.method);
    expect(y.verified).toBe(y.method === 'exact');
  });

  it('精确命中 ⇒ method=exact；邻条 ⇒ method=nearest（不冒充）', () => {
    const r: any = calculateTieban({
      birthYear: 1984, birthMonth: 12, birthDay: 10, birthHour: 10, birthMinute: 0,
      gender: '女', yearGan: '甲', yearZhi: '子', monthGan: '丙', monthZhi: '子',
      dayGan: '戊', dayZhi: '寅', hourGan: '丁', hourZhi: '巳',
    } as any);
    for (const y of r.yearlyClauses ?? []) {
      if (y.idDiff === 0) expect(y.method).toBe('exact');
      else expect(y.method).toBe('nearest');
    }
  });
});
