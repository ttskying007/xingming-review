/**
 * B479 值符宫定位锁定（P1 修复）
 *
 * 错误历史：findXunShouForHour 用旬首「支」查 PALACE_DIZHI 定值符宫（甲子旬→子→坎一宫）——
 * 通行口径：值符=旬首遁仪所在「地盘宫」的九星。甲子旬遁戊，戊的地盘宫随局变化
 * （阳遁一局戊在坎一碰巧一致；阳遁二局戊在坤二→值符应为天芮，旧给天蓬，全盘错位）。
 * 例（2009-02-04 12时，庚辰日符头己卯=上元→立春阳遁八局；壬午时∈甲戌旬遁己，
 * 己地盘离九宫→值符=天英、值使=景门）。
 * 附修：旬首仪落中五宫时寄坤二，值使=死门（旧误给休门）。
 */
import { describe, it, expect } from 'vitest';
import { generateQimenChart } from '../../src/engine/qimen/qimen_engine';

describe('B479: 值符=旬首遁仪所在地盘宫', () => {
  it('阳遁八局（2009-02-04 庚辰日立春上元）壬午时：甲戌旬遁己在离九宫 → 值符天英、值使景门', () => {
    const chart = generateQimenChart({ year: 2009, month: 2, day: 4, hour: 12 });
    expect(chart.juType).toBe('yang');
    expect(chart.juNumber).toBe(8);
    expect(chart.yuanType).toBe('上元');
    // 地盘：阳遁八局 戊艮(7)、己离(8)
    expect(chart.diPan[7].diPanQi).toBe('戊');
    expect(chart.diPan[8].diPanQi).toBe('己');
    expect(chart.xunShou).toBe('甲戌己');
    // 旬首遁仪己在地盘离九宫(8) → 值符=天英、值使=景门
    // （修复前按旬支戌查宫→乾六宫→天心/开门，全盘错位）
    expect(chart.zhiFu).toBe('天英');
    expect(chart.zhiShi).toBe('景门');
  });

  it('甲子旬（2009-03-20 阳遁三局）：遁戊地盘震三宫 → 值符天冲（非旧旬支子宫的天蓬）', () => {
    const chart = generateQimenChart({ year: 2009, month: 3, day: 20, hour: 16 });
    expect(chart.xunShou).toContain('甲子');
    expect(chart.diPan[2].diPanQi).toBe('戊'); // 阳遁三局戊在震三宫（b475 已锁）
    expect(chart.zhiFu).toBe('天冲');
  });

  it('值符星在天盘落时干宫（天盘转动不变量）', () => {
    const chart = generateQimenChart({ year: 2009, month: 2, day: 4, hour: 12 });
    // 时干壬所在地盘宫（阳遁八局壬在震三宫=2），值符天英应转至此宫上方
    const renGong = chart.diPan.findIndex(c => c.diPanQi === '壬');
    expect(renGong).toBe(2);
    expect(chart.tianPan[renGong].tianPanStar).toBe('天英');
  });
});
