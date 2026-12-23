/**
 * B475 奇门地盘飞宫 + 日柱基准 + 五虎遁锁定（P1 修复）
 *
 * 修复历史（三处 P1）：
 * 1. 地盘排布：旧用 8 宫转盘序（跳中五）排 9 位奇仪——末位乙回绕覆盖起始宫、
 *    中五宫永远错赋乙。正解=飞宫法：洛书 1→9（阳遁顺）/9→1（阴遁逆）含中五宫。
 * 2. 日柱基准：旧「2000-01-01=甲辰」系误记（实际=戊午），日柱整体偏 14 位，
 *    连带时干支/旬首/定元全错。双锚：1949-10-01=甲子、2009-03-20=甲子。
 * 3. 五虎遁月：旧公式 ganIdx*2+... 给乙年寅月=丙（应戊寅）。
 *    正解：月干=(年干%5)*2+2+月支偏移（甲己丙寅首/乙庚戊寅/丙辛庚寅/丁壬壬寅/戊癸甲寅）。
 * 权威例：2009-03-20 甲子日（上元符头）春分上元→阳遁三局：戊震起顺飞；
 *         1949-10-01 甲子日秋分上元→阴遁七局：戊兑七起逆飞（B480 修正：戊永远落局数宫，
 *         早期版本误写「戊震起」系飞序下标错位，B480 已修并重锁）。
 */
import { describe, it, expect } from 'vitest';
import { generateQimenChart } from '../../src/engine/qimen/qimen_engine';

describe('B475: 地盘飞宫（含中五宫）', () => {
  it('2009-03-20 甲子日春分上元 → 阳遁三局（戊震起顺飞）', () => {
    const chart = generateQimenChart({ year: 2009, month: 3, day: 20, hour: 16 });
    expect(chart.juType).toBe('yang');
    expect(chart.juNumber).toBe(3);
    expect(chart.yuanType).toBe('上元');
    // 阳遁三局：戊3震(2)、己4巽(3)、庚5中(4)、辛6乾(5)、壬7兑(6)、癸8艮(7)、丁9离(8)、丙1坎(0)、乙2坤(1)
    const q = chart.diPan.map(c => c.diPanQi);
    expect(q[2]).toBe('戊'); // 震三宫
    expect(q[3]).toBe('己'); // 巽四宫
    expect(q[4]).toBe('庚'); // 中五宫
    expect(q[5]).toBe('辛'); // 乾六宫
    expect(q[6]).toBe('壬'); // 兑七宫
    expect(q[7]).toBe('癸'); // 艮八宫
    expect(q[8]).toBe('丁'); // 离九宫
    expect(q[0]).toBe('丙'); // 坎一宫
    expect(q[1]).toBe('乙'); // 坤二宫
  });

  it('1949-10-01 甲子日秋分上元 → 阴遁七局（戊兑七起逆飞）', () => {
    const chart = generateQimenChart({ year: 1949, month: 10, day: 1, hour: 12 });
    expect(chart.juType).toBe('yin');
    expect(chart.juNumber).toBe(7);
    expect(chart.yuanType).toBe('上元');
    // 阴遁七局：戊兑7(6)、己乾6(5)、庚中5(4)、辛巽4(3)、壬震3(2)、癸坤2(1)、丁坎1(0)、丙离9(8)、乙艮8(7)
    const q = chart.diPan.map(c => c.diPanQi);
    expect(q[6]).toBe('戊'); // 兑七宫（B480 修正：戊落局数宫）
    expect(q[5]).toBe('己'); // 乾六宫
    expect(q[4]).toBe('庚'); // 中五宫
    expect(q[3]).toBe('辛'); // 巽四宫
    expect(q[2]).toBe('壬'); // 震三宫
    expect(q[1]).toBe('癸'); // 坤二宫
    expect(q[0]).toBe('丁'); // 坎一宫
    expect(q[8]).toBe('丙'); // 离九宫
    expect(q[7]).toBe('乙'); // 艮八宫
  });

  it('9 仪各占一宫无覆盖（修复前末位乙回绕覆盖起始宫）', () => {
    const chart = generateQimenChart({ year: 2009, month: 3, day: 20, hour: 16 });
    const qiList = chart.diPan.map(c => c.diPanQi);
    expect(new Set(qiList).size).toBe(9);
  });

  it('阴遁八局逐宫锚（hubeilong 完整排盘例：戊艮8/己兑7/庚乾6/辛中5/壬巽4/癸震3/丁坤2/丙坎1/乙离9）', () => {
    // 构造阴遁八局：白露下元/秋分中元等；用任一阴遁八局日期——9 仪集合不变量+已知局数由引擎定，
    // 此处锁「戊落局数宫」的普适不变量：扫描 1949 全年若得阴遁八局则戊必在艮八宫。
    let checked = 0;
    for (let m = 1; m <= 12 && checked < 2; m++) {
      for (let d = 1; d <= 28 && checked < 2; d++) {
        const c = generateQimenChart({ year: 1949, month: m, day: d, hour: 12 });
        if (c.juType === 'yin' && c.juNumber === 8) {
          expect(c.diPan[7].diPanQi).toBe('戊');
          expect(c.diPan[6].diPanQi).toBe('己');
          expect(c.diPan[5].diPanQi).toBe('庚');
          expect(c.diPan[4].diPanQi).toBe('辛');
          expect(c.diPan[3].diPanQi).toBe('壬');
          expect(c.diPan[2].diPanQi).toBe('癸');
          expect(c.diPan[1].diPanQi).toBe('丁');
          expect(c.diPan[0].diPanQi).toBe('丙');
          expect(c.diPan[8].diPanQi).toBe('乙');
          checked++;
        }
      }
    }
    expect(checked).toBeGreaterThan(0);
  });
});
