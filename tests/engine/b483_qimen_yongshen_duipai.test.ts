/**
 * B483 奇门用神落宫对拍（P1 修复）
 *
 * 修复：findGanPalace 旧只查地盘奇仪（静态）→日干/时干落宫除碰巧外全错。
 * 通行口径（双源）：
 * ①haotian8 断卦案例「日干辛落在离九宫，天盘辛+地盘丙」——日干看天盘；
 * ②qimenpai 十干克应「年月日时加庚，即天盘是年月日时干，地盘是庚」——天盘为准。
 * 甲日干看天盘旬首仪（值符随时干同一原理）。
 */
import { describe, it, expect } from 'vitest';
import { generateQimenChart, analyzeYongshen } from '../../src/engine/qimen/qimen_engine';

describe('B483: 日干/时干落宫取天盘（旧取地盘修正）', () => {
  it('haotian8 案例：阳遁三局 日干辛落天盘辛所在宫（离九锚）', () => {
    // 该例排盘：阳遁三局（2024-04 辛日丙时）。用真实引擎生成的阳遁三局盘验证不变量：
    // 日干落宫必须等于天盘上该仪所在宫，而非地盘仪所在宫（当两者不同时必取天盘）。
    let checked = 0;
    for (let d = 1; d <= 28 && checked < 8; d++) {
      for (const hour of [8, 12, 16]) {
        const chart = generateQimenChart({ year: 2024, month: 4, day: d, hour });
        if (chart.juType !== 'yang' || chart.juNumber !== 3) continue;
        const dayGan = chart.dayGanZhi[0];
        if (dayGan === '甲') continue;
        const tianPalace = chart.tianPan.findIndex(c => c.tianPanQi === dayGan);
        const diPalace = chart.diPan.findIndex(c => c.diPanQi === dayGan);
        const r = analyzeYongshen(chart, '事业');
        // 引擎的日干落宫与天盘查找一致
        const expectPalace = tianPalace >= 0 ? tianPalace : diPalace;
        if (expectPalace >= 0) {
          expect(r.dayGanYongshen).toBe(chart.tianPan[expectPalace].palace);
          // 当天盘与地盘位置不同时，必须取天盘（旧实现会取地盘）
          if (tianPalace >= 0 && diPalace >= 0 && tianPalace !== diPalace) {
            expect(r.dayGanYongshen).toBe(chart.tianPan[tianPalace].palace);
          }
          checked++;
        }
      }
    }
    expect(checked).toBeGreaterThan(0);
  });

  it('甲日干看天盘旬首仪落宫', () => {
    let checked = 0;
    for (let d = 1; d <= 28 && checked < 4; d++) {
      for (const hour of [10, 14]) {
        const chart = generateQimenChart({ year: 2024, month: 4, day: d, hour });
        if (chart.dayGanZhi[0] !== '甲') continue;
        const xunQi = chart.xunShou[chart.xunShou.length - 1];
        const tianPalace = chart.tianPan.findIndex(c => c.tianPanQi === xunQi);
        const r = analyzeYongshen(chart, '事业');
        if (tianPalace >= 0) {
          expect(r.dayGanYongshen).toBe(chart.tianPan[tianPalace].palace);
          checked++;
        }
      }
    }
    expect(checked).toBeGreaterThan(0);
  });

  it('时干落宫（事体）取天盘；用神门落宫与问题类型映射不回归', () => {
    const chart = generateQimenChart({ year: 2024, month: 4, day: 15, hour: 12 });
    const hourGan = chart.hourGanZhi[0];
    const tianPalace = hourGan === '甲'
      ? chart.tianPan.findIndex(c => c.tianPanQi === chart.xunShou[chart.xunShou.length - 1])
      : chart.tianPan.findIndex(c => c.tianPanQi === hourGan);
    const r = analyzeYongshen(chart, '财运');
    if (tianPalace >= 0) {
      expect(r.hourGanYongshen).toBe(chart.tianPan[tianPalace].palace);
    }
    // 财运→生门；用神宫=生门所在宫
    const shengPalace = chart.renPan.findIndex(c => c.door === '生门');
    expect(r.yongshenDoor).toBe('生门');
    expect(r.yongshenPalace).toBe(shengPalace);
  });
});
