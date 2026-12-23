/**
 * B433（登记号顺延 B432b）安命宫/安身宫诀直证守门
 *
 * 语料锚：《紫微斗数全书》（维基文库本）卷一安命身宫诀 L649：
 *   「大抵人命俱从寅上起正月，顺数至本生月止，又自人生月起子时
 *    逆至本生时安命，顺至本生时安身。」
 * 引擎实现：ziwei_engine.ts 步骤1/2
 *   monthPos = 2+(month-1)；mingGong = monthPos - hourIdx；shenGong = monthPos + hourIdx
 * 全表 12月×12时=144 组合公式级验证 + 端到端盘交叉。
 */
import { describe, it, expect } from 'vitest';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';

function expectedGongs(month: number, hour: number): { mingGong: number; shenGong: number } {
  const monthPos = (2 + month - 1) % 12;      // 寅起正月顺数至生月
  return {
    mingGong: ((monthPos - hour) % 12 + 12) % 12,  // 月宫起子逆数生时
    shenGong: (monthPos + hour) % 12,              // 月宫起子顺数生时
  };
}

describe('B433 安命身宫诀（全书卷一「寅上起正月…逆安命顺安身」）', () => {
  it('端到端：12 月 × 12 时（1990 庚午）命宫/身宫与诀式全合（144 组合）', () => {
    for (let month = 1; month <= 12; month++) {
      for (let hour = 0; hour < 12; hour++) {
        const birth = {
          lunarYear: 1990, lunarMonth: month, lunarDay: 15,
          hour, yearGan: '庚', yearZhi: '午', gender: 'male',
        };
        const chart = calculateZiweiChart(birth as any);
        const exp = expectedGongs(month, hour);
        expect(chart.mingGong, `月${month}时${hour} 命宫`).toBe(exp.mingGong);
        expect(chart.shenGong, `月${month}时${hour} 身宫`).toBe(exp.shenGong);
      }
    }
  });

  it('诀锚特例：正月子时命身同宫于寅；正月午时命宫申身宫午？核诀式', () => {
    // 正月子时：寅宫起正月=寅(2)；子时(0)：命=寅、身=寅（同宫）
    const chart1 = calculateZiweiChart({
      lunarYear: 1990, lunarMonth: 1, lunarDay: 1, hour: 0,
      yearGan: '庚', yearZhi: '午', gender: 'male',
    } as any);
    expect(chart1.mingGong).toBe(2);  // 寅
    expect(chart1.shenGong).toBe(2);  // 寅（命身同宫）
    // 正月午时：命=寅-6=申(8)、身=寅+6=申(8)（午时命身亦同宫——对冲点）
    const chart2 = calculateZiweiChart({
      lunarYear: 1990, lunarMonth: 1, lunarDay: 1, hour: 6,
      yearGan: '庚', yearZhi: '午', gender: 'male',
    } as any);
    expect(chart2.mingGong).toBe(8);  // 申
    expect(chart2.shenGong).toBe(8);  // 申
    // 三月卯时：月宫=辰(4)，命=4-3=丑(1)、身=4+3=未(7)（命身对照）
    const chart3 = calculateZiweiChart({
      lunarYear: 1990, lunarMonth: 3, lunarDay: 1, hour: 3,
      yearGan: '庚', yearZhi: '午', gender: 'male',
    } as any);
    expect(chart3.mingGong).toBe(1);  // 丑
    expect(chart3.shenGong).toBe(7);  // 未
  });

  it('结构不变量：身宫-命宫 ≡ 2×时辰（mod 12），与月无关（诀式代数性质）', () => {
    for (let month of [1, 4, 8, 12]) {
      for (let hour = 0; hour < 12; hour++) {
        const birth = {
          lunarYear: 1988, lunarMonth: month, lunarDay: 20,
          hour, yearGan: '戊', yearZhi: '辰', gender: 'female',
        };
        const chart = calculateZiweiChart(birth as any);
        expect(((chart.shenGong - chart.mingGong) % 12 + 12) % 12).toBe((2 * hour) % 12);
      }
    }
  });
});
