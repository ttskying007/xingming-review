/** B5548 —— 外部〈定富局〉结构断言：6 格 / 其中 2 格安星无解（ziwei-doushu MIT） */
import { describe, it, expect } from 'vitest';
import { ZIWEI_PATTERNS, detectPatterns } from '../../src/engine/ziwei/ziwei_patterns';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';
import { solarToLunar, yearGanZhi } from '../../src/engine/date_selection_engine';

const DINGFU = ZIWEI_PATTERNS.filter((p) => String(p.source ?? '').includes('定富局'));
const EXTERNAL_NAMES = ['财荫夹印', '日月夹财', '财禄夹马', '荫印拱身', '日月照璧', '金灿光辉'];
const UNREACHABLE = ['财荫夹印', '荫印拱身'];

describe('B5548 定富局结构', () => {
  it('① 六格名与外部一致', () => {
    expect(DINGFU.length).toBe(6);
    expect(DINGFU.map((p) => p.name).sort()).toEqual([...EXTERNAL_NAMES].sort());
  });
  it('② 两格无解：64 盘扫描从未触发', () => {
    const hits: string[] = [];
    for (let y = 1990; y <= 1993; y++) for (const m of [1, 4, 7, 10]) for (const d of [5, 20]) for (const h of [0, 6]) {
      const sl = solarToLunar(new Date(y, m - 1, d));
      const gz = yearGanZhi(sl.year);
      const c = calculateZiweiChart({ lunarYear: sl.year, lunarMonth: sl.month, lunarDay: sl.day, hour: h, yearGan: gz[0], yearZhi: gz[1], gender: 'male' });
      for (const p of detectPatterns(c)) if (UNREACHABLE.includes(p.name)) hits.push(`${y}-${m}-${d}-${h}:${p.name}`);
    }
    expect(hits).toEqual([]);
  });
});
