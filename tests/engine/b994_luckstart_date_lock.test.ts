/**
 * B994 永久测试：交运日期（月精度）落字段 + 上屏（消解 B993 登记的 ≤1 年口径观感差异）
 *
 * 背景（B993 P2 登记）：大运年份轴为 `startYear = 出生年 + round(luckStartAge)`（整数年龄轴），
 *   与「真实交运时刻所在年」（出生时刻 + luckStartAge 年）在约 19% 的盘上**相差 1 年**
 *   （抽样 72 例中 14 例）。本批**不改既有约定**，而在 `luckStartDetails` 增 `luckStartDate`
 *   （**月精度** `YYYY-MM`，按 365.2425 天/年推算）并在八字面板「起运详情」块上屏，
 *   使两种口径**同时可见**、观感差异可解释。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

describe('B994 交运日期字段', () => {
  it('luckStartDetails 含 luckStartDate（YYYY-MM 形态）', () => {
    const b = calculateBazi('1984-12-10 12:00', 116.4, 39.9, 'Asia/Shanghai', '男', true);
    const d = b.luckStartDetails?.luckStartDate;
    expect(d, '应产出交运日期').toBeTruthy();
    expect(d!).toMatch(/^\d{4}-\d{2}$/);
  });

  it('交运日期与年龄轴可对应也可不同（两种口径并存，非错误）', () => {
    // 抽样：交运日期年份应落在「整数轴年 −1 ~ +1」区间内（口径差异 ≤1 年）
    let checked = 0;
    for (let y = 1980; y <= 2000; y += 4) {
      for (let m = 1; m <= 12; m += 3) {
        const dt = `${y}-${String(m).padStart(2, '0')}-10 12:00`;
        const b = calculateBazi(dt, 116.4, 39.9, 'Asia/Shanghai', '男', true);
        const axisYear = b.majorLucks[0].startYear;
        const dateYear = Number(b.luckStartDetails!.luckStartDate!.slice(0, 4));
        expect(Math.abs(dateYear - axisYear), `${dt} 两口径年差`).toBeLessThanOrEqual(1);
        checked++;
      }
    }
    expect(checked).toBe(6 * 4);
  });

  it('与起运岁自洽：交运日期 ≈ 出生时刻 + luckStartAge 年（月精度容差 ±2 月）', () => {
    const b = calculateBazi('1990-05-15 08:30', 116.4, 39.9, 'Asia/Shanghai', '男', true);
    const age = b.luckStartDetails!.luckStartAge;
    const birth = new Date('1990-05-15T00:30:00+08:00'); // 08:30 北京时 = 00:30Z
    const expectMs = birth.getTime() + age * 365.2425 * 86400000;
    const got = new Date(`${b.luckStartDetails!.luckStartDate}-15T00:00:00Z`).getTime();
    expect(Math.abs(got - expectMs) / 86400000, '月精度容差').toBeLessThan(70);
  });

  it('UI 上屏（八字面板起运详情块含交运日期）', () => {
    const src = read('src/components/panels/BaziPanel.tsx');
    expect(src).toContain('luckStartDetails.luckStartDate');
    expect(src).toContain('交运日期');
    expect(src).toContain('月精度');
  });
});
