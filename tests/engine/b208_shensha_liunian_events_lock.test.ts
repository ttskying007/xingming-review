/**
 * B208 锁：邵子神煞流年（B1216 通道）→ 事件窗接线
 * B211 修订：条文数=气数+卦数为**正典域 1111-12888**（书例诗文 5/5 对拍实锤），
 * engineClauseId 经 REAL_CLAUSE_IDS 稀疏表换算；B208 初版的「裸域直查+固定+1110」为域错位误设。
 *
 * 书例锚点（B1216）：Case A 男 1984-12-10 10:00（甲子 丙子 戊寅 丁巳），阳男排岁 9×9=81 行。
 */
import { describe, it, expect } from 'vitest';
import { calculateShaozi } from '../../src/engine/shaozi/shaozi_engine.ts';
import { shaoziShenshaLiunianToEventWindows } from '../../src/engine/shaozi/shaozi_yearly_events.ts';
import { lookupClauseEvents } from '../../src/engine/cross_system/clause_event_lookup.ts';
import { mapRealIdToEngineId } from '../../src/engine/shaozi/shaozi_real_id_map.ts';
import { getClauseById } from '../../src/engine/shaozi/shaozi_clause_index.ts';

const sz = calculateShaozi({
  yearGan: '甲', yearZhi: '子', monthGan: '丙', monthZhi: '子',
  dayGan: '戊', dayZhi: '寅', hourGan: '丁', hourZhi: '巳',
  birthHour: 10, birthMinute: 0, birthYear: 1984, gender: 'male',
  lunarMonth: 10, lunarDay: 18, isLeapMonth: true,
}) as any;

describe('B208/B211 神煞流年事件窗接线与正典域换算', () => {
  it('B1216 书例回归：排岁总年数与行结构不回归', () => {
    const ss = sz.shenshaLiunianResult;
    expect(ss).toBeDefined();
    expect(ss.rows.length).toBe(81); // 阳男排岁 9×9
    for (const r of ss.rows) expect('engineClauseId' in r).toBe(true);
  });

  it('B211 正典域：条文数 4371（红鸾吉庆）→ 引擎域 2823，条文取正典文本', () => {
    const row = sz.shenshaLiunianResult.rows.find((r: any) => r.tiaowenNo === 4371);
    expect(row).toBeDefined();
    expect(row.engineClauseId).toBe(mapRealIdToEngineId(4371));
    expect(row.engineClauseId).toBe(2823);
    expect(String(row.clause)).toContain('紅鷥');
  });

  it('B211 正典域：五位数条文数（8371/11371）取到流年应事条文与正确标签', () => {
    const r8 = sz.shenshaLiunianResult.rows.find((r: any) => r.tiaowenNo === 8371);
    expect(r8.engineClauseId).toBe(4871);
    expect(String(r8.clause)).toContain('解神');
    expect(lookupClauseEvents('shaozi', 4871)).toContain('WEALTH_LOSS');
    const r11 = sz.shenshaLiunianResult.rows.find((r: any) => r.tiaowenNo === 11371);
    expect(r11.engineClauseId).toBe(6407);
    expect(String(r11.clause)).toContain('皇命星辰');
    expect(lookupClauseEvents('shaozi', 6407)).toContain('CAREER_RISE');
  });

  it('B211 书例语义锚：正典 12381（六害）条文含疾病义，标签 HEALTH_EVENT（《陈抟神数秘旨》「疾病臨身多險顛」）', () => {
    const eng = mapRealIdToEngineId(12381);
    expect(eng).toBe(6927);
    expect(String(getClauseById(eng!)?.clause)).toContain('疾病');
    expect(lookupClauseEvents('shaozi', eng!)).toContain('HEALTH_EVENT');
  });

  it('事件窗：年 = birthYear + 虚岁 - 1，来源与层级标注正确', () => {
    const wins = shaoziShenshaLiunianToEventWindows(sz, 1984);
    expect(wins.length).toBeGreaterThan(0);
    for (const w of wins) {
      expect(w.sourceSystems).toContain('shaozi');
      expect(w.year).toBe(1984 + (w.age ?? 0) - 1);
      expect(w.tier).toBe('manifestation');
    }
    const years = wins.map(w => w.year);
    expect(Math.min(...years)).toBeGreaterThanOrEqual(1984);
    expect(Math.max(...years)).toBeLessThanOrEqual(2064);
  });

  it('无 shenshaLiunianResult 时诚实空数组（回退由聚合器负责）', () => {
    expect(shaoziShenshaLiunianToEventWindows({} as any, 1984)).toEqual([]);
  });
});
