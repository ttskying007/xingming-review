/**
 * B4474 —— 紫微「大限」在盘对象层只有三个字段（`{startAge,endAge,palace}`）
 *
 * 现场：`ziweiChart.daxian[]` 只有年龄区间 + 宫索引；要看"这一步大限落在哪个宫、宫里有什么星/什么亮度"，
 * 每个消费方都得自己 `palaces[palace]` 再查一遍（面板查一半、导出查一半，各写一遍）。
 * 而真正的大限详批（四化/评分/逐年）在 `ziwei_dayun_report`（19 字段）里 —— **两层职责不同**。
 *
 * 处置：盘对象层补**纯查表**得到的 `palaceName/dizhi/mainStars/auxStars/shaStars/brightness`；
 * **不**在这一层放大限四化/评分（那会变成"同一结论两套算法"，B3922/B4428 的教训）。
 *
 * 判据：①12 项、七类字段齐全；②逐项与 `chart.palaces[palace]` **逐字段相等**（不是"看着像"）；
 * ③**反证**：不得出现 `daxianSihua`/`daxianScore` 这类详批字段（防两层职责混淆）；
 * ④`getDaxianDescription()` 仍可用且含宫名；⑤端到端：真实报告里 `daxian[0].palaceName` 非空。
 */
import { describe, it, expect } from 'vitest';
import { calculateZiweiChart, getDaxianDescription } from '../../src/engine/ziwei/ziwei_engine';
import { compileFullReport } from '../../src/engine/processor';

const chart = calculateZiweiChart({
  lunarYear: 1990, lunarMonth: 4, lunarDay: 8, hour: 10, gender: 'male', isLeapMonth: false,
} as never);

describe('B4474 紫微大限对象补字段', () => {
  it('① 12 项、字段齐全（年龄区间与宫索引不变）', () => {
    expect(chart.daxian.length).toBe(12);
    for (const [i, d] of chart.daxian.entries()) {
      expect(d.startAge).toBe(chart.wuxingJu + i * 10);
      expect(d.endAge).toBe(chart.wuxingJu + (i + 1) * 10 - 1);
      expect(d.palace).toBeGreaterThanOrEqual(0);
      expect(d.palace).toBeLessThan(12);
      expect(typeof d.palaceName).toBe('string');
      expect(typeof d.dizhi).toBe('string');
      expect(Array.isArray(d.mainStars)).toBe(true);
      expect(Array.isArray(d.auxStars)).toBe(true);
      expect(Array.isArray(d.shaStars)).toBe(true);
      expect(typeof d.brightness).toBe('string');
    }
  });

  it('② 逐项与 palaces[palace] 逐字段相等（纯查表，不重算）', () => {
    for (const d of chart.daxian) {
      const p = chart.palaces[d.palace];
      expect(d.palaceName).toBe(p.name);
      expect(d.dizhi).toBe(p.dizhi);
      expect(d.mainStars).toEqual(p.mainStars);
      expect(d.auxStars).toEqual(p.auxStars);
      expect(d.shaStars).toEqual(p.shaStars);
      expect(d.brightness).toBe(p.brightness);
      // 必须是副本：改 daxian 里的数组不许污染 palaces
      d.mainStars.push('__probe__');
      expect(p.mainStars).not.toContain('__probe__');
      d.mainStars.pop();
    }
  });

  it('③ 反证：盘对象层不许出现详批字段（四化/评分只在 dayun_report）', () => {
    for (const d of chart.daxian) {
      const keys = Object.keys(d);
      expect(keys).not.toContain('daxianSihua');
      expect(keys).not.toContain('daxianScore');
      expect(keys).not.toContain('liunianScores');
    }
  });

  it('④ getDaxianDescription 仍可用（含宫名与星曜）', () => {
    const lines = getDaxianDescription(chart);
    expect(lines.length).toBe(12);
    expect(lines[0]).toContain('岁');
    expect(lines[0]).toContain(chart.palaces[chart.daxian[0].palace].name);
  });

  it('⑤ 端到端：真实报告的大限带宫名/星曜（老客户端只读三字段不受影响）', () => {
    const rep = compileFullReport('1990-05-12T10:30:00', 116.4, 39.9, {}, '+08:00', 'male') as unknown as {
      ziweiChart?: { daxian?: Array<Record<string, unknown>> };
    };
    const d0 = rep.ziweiChart?.daxian?.[0];
    expect(d0).toBeTruthy();
    expect(typeof d0!.palaceName).toBe('string');
    expect(String(d0!.palaceName).length).toBeGreaterThan(0);
    expect(Array.isArray(d0!.mainStars)).toBe(true);
    // 三字段契约保持不变
    expect(typeof d0!.startAge).toBe('number');
    expect(typeof d0!.endAge).toBe('number');
    expect(typeof d0!.palace).toBe('number');
  }, 120000);
});
