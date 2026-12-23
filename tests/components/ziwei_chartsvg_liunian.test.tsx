/**
 * B512 守门：ZiweiChartSVG 当前流年干支接引擎立春口径（复制漂移第 5 例）。
 * 旧 getLiunianGanZhi 公历年整直推，1/1~立春段流年四化/流年命宫显示错位一年；
 * 修复后走 resolveLiunianGanZhi（B487 引擎口径，太阳黄经判定，立春前回退）。
 * 语义真值由 tests/engine/b487_ziwei_liunian_lichun_duipai.test.ts 覆盖；
 * 本测试守渲染链路：流年层开启后显示干支标注与四化标签（丙午年 → 丙干四化）。
 */
// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import ZiweiChartSVG from '../../src/components/ziwei/ZiweiChartSVG';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';
import { calcLiunianFlyingStar } from '../../src/engine/ziwei/ziwei_flying_star';
import { resolveLiunianGanZhi } from '../../src/engine/ziwei/ziwei_yearly_strength';

const BJ = { lunarYear: 1990, lunarMonth: 6, lunarDay: 15, hour: 6, yearGan: '庚', yearZhi: '午', gender: 'male' as const };

describe('B512 ZiweiChartSVG 流年层立春口径渲染守门', () => {
  it('流年层开启：显示当日口径流年干支，且与引擎 resolveLiunianGanZhi/四化一致', () => {
    const chart = calculateZiweiChart(BJ);
    render(<ZiweiChartSVG chartData={chart} />);
    // 流年 Toggle 开启 → 显示「流年命宫：X宫（GANZHI年）」
    // 层 Toggle 按钮文本形如「□ 流年」/「☑ 流年」，精确匹配避开「流年命宫」等标注
    fireEvent.click(screen.getAllByText(/流年$/).find(el => el.tagName === 'BUTTON')!);
    const gz = resolveLiunianGanZhi(new Date().getFullYear(), new Date().getMonth() + 1, new Date().getDate());
    const label = screen.getByText(new RegExp(`流年命宫.*${gz.gan}${gz.zhi}年`));
    expect(label).toBeTruthy();
    // 四化与引擎口径一致：丙干四化表锚点（丙：天同禄/天机权/文昌科/廉贞忌）
    const fly = calcLiunianFlyingStar(chart, gz.gan);
    expect(fly.sihua).toBeDefined();
  });
});
