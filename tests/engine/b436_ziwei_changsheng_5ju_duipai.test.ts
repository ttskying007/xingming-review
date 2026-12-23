/**
 * B436 长生十二神起宫 5 局全锚（《全书》卷一安长生诀直证）
 *
 * 语料锚：《全书》卷一 L718：「火局命寅起长生。木局命亥起长生。水局命申起
 * 长生。金局命巳起长生。土局命申起长生。」+ 卷二「男命顺数、女命逆数」。
 * 引擎：CHANGSHENG_START_BY_JU = {2:申, 3:亥, 4:巳, 5:申, 6:寅}
 * 【体系独立注】土五局起申为斗数口径（八字土长生在寅），勿混淆（红线4）。
 * 批次64 已测火六局，本批补齐其余 4 局男女双向锚。
 */
import { describe, it, expect } from 'vitest';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';

const DZ = '子丑寅卯辰巳午未申酉戌亥';
// (局数, 长生宫)——L718 原文直译
const JU_START: Array<[number, number]> = [
  [2, 8],  // 水二局申
  [3, 11], // 木三局亥
  [4, 5],  // 金四局巳
  [5, 8],  // 土五局申
  [6, 2],  // 火六局寅
];

function pickPalace(chart: ReturnType<typeof calculateZiweiChart>, star: string): number {
  for (const p of chart.palaces) {
    if (p.miscStars.includes(star)) return p.index;
  }
  return -1;
}

describe('B436 长生起宫 5 局全锚（《全书》L718）', () => {
  it('5 局 × 男女：长生宫与诀全合（正月十五日卯时锚盘）', () => {
    for (const [ju, start] of JU_START) {
      // 扫描月/日找到该五行局的盘（五行局由命宫纳音定，扫月即可覆盖 5 局）
      let found = false;
      for (let month = 1; month <= 12 && !found; month++) {
        for (const hour of [0, 3]) {
          const chart = calculateZiweiChart({
            lunarYear: 1984, lunarMonth: month, lunarDay: 15, hour,
            yearGan: '甲', yearZhi: '子', gender: 'male',
          } as any);
          if (chart.wuxingJu !== ju) continue;
          found = true;
          // 男顺：长生在起宫；女逆：长生同宫（起宫不依赖性别，方向影响后续阶段）
          expect(pickPalace(chart, '长生'), `${ju}局长生(男)`).toBe(start);
          const fchart = calculateZiweiChart({
            lunarYear: 1984, lunarMonth: month, lunarDay: 15, hour,
            yearGan: '甲', yearZhi: '子', gender: 'female',
          } as any);
          expect(fchart.wuxingJu).toBe(ju);
          expect(pickPalace(fchart, '长生'), `${ju}局长生(女)`).toBe(start);
          break;
        }
      }
      expect(found, `应能构造 ${ju} 局锚盘`).toBe(true);
    }
  });

  it('方向锚：火六局男顺（沐浴卯）/女逆（沐浴丑）——批次64 回归复验', () => {
    const m = calculateZiweiChart({
      lunarYear: 1990, lunarMonth: 6, lunarDay: 15, hour: 6,
      yearGan: '庚', yearZhi: '午', gender: 'male',
    } as any);
    expect(m.wuxingJu).toBe(6);
    expect(pickPalace(m, '长生')).toBe(2);
    expect(pickPalace(m, '沐浴')).toBe(3); // 男顺
    const f = calculateZiweiChart({
      lunarYear: 1990, lunarMonth: 6, lunarDay: 15, hour: 6,
      yearGan: '庚', yearZhi: '午', gender: 'female',
    } as any);
    expect(pickPalace(f, '沐浴')).toBe(1); // 女逆（寅-1=丑? 寅=2，逆→丑=1）
    expect(pickPalace(f, '长生')).toBe(2);
  });
});
