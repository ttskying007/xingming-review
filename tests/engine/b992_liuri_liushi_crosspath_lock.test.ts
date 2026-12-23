/**
 * B992 永久测试：流日/流时 干支 **跨路径一致性锁**（B640 精神；此前未审计区）
 *
 * 背景：日干支在仓内由两条独立路径产出 ——
 *   · **八字**：`calculateBazi(...)` → `day.gan/zhi`（本命主链）；
 *   · **紫微/流运**：`ziwei_transit.getDayGanzhi(date)`（流日；B555 修复后锚 1949-10-01=甲子，
 *     并经三源互洽：开国大典 / 《命理探原》1864-07-18=甲申 / 2000-01-01=戊午）；
 *   · **时辰**：`getHourGanzhi(dayGan, hourIndex)`（五鼠遁，流时用）应等于八字 `hour.gan/zhi`。
 * 本测试把两路做**逐日逐时对拍**，防止未来单侧改动造成静默分叉（B640）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { getDayGanzhi, getHourGanzhi } from '../../src/engine/ziwei/ziwei_transit.ts';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const DIZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

describe('B992 流日干支 跨路径一致性', () => {
  it('三源锚：1949-10-01=甲子 / 2000-01-01=戊午 / 1864-07-18=甲申（两路一致）', () => {
    const anchors: Array<[number, number, number, string]> = [
      [1949, 10, 1, '甲子'], [2000, 1, 1, '戊午'], [1864, 7, 18, '甲申'],
    ];
    for (const [y, m, d, want] of anchors) {
      const ziwei = getDayGanzhi(new Date(y, m - 1, d, 12, 0));
      expect(`${ziwei.gan}${ziwei.zhi}`, `紫微路 ${y}-${m}-${d}`).toBe(want);
      const bazi = calculateBazi(
        `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')} 12:00`,
        116.4, 39.9, 'Asia/Shanghai', '男', false,
      );
      expect(`${bazi.day.gan}${bazi.day.zhi}`, `八字路 ${y}-${m}-${d}`).toBe(want);
    }
  });

  it('连续 60 日逐日对拍（两路日干支全等）', () => {
    let checked = 0;
    for (let i = 0; i < 60; i++) {
      const dt = new Date(2024, 0, 1 + i, 12, 0);
      const ziwei = getDayGanzhi(dt);
      const bazi = calculateBazi(
        `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')} 12:00`,
        116.4, 39.9, 'Asia/Shanghai', '男', false,
      );
      expect(`${ziwei.gan}${ziwei.zhi}`, `第 ${i + 1} 日`).toBe(`${bazi.day.gan}${bazi.day.zhi}`);
      checked++;
    }
    expect(checked).toBe(60);
  });

  it('12 时辰逐时对拍：五鼠遁（流时路径）⇔ 八字时柱', () => {
    const dayGan = '丙'; // 丙日子时起戊（五鼠遁）
    for (let h = 0; h < 12; h++) {
      const hour = getHourGanzhi(dayGan, h);
      // 八字：以该日干 + 对应时辰排盘（取 24h 制 0/2/4/…/22 时）
      const hourStr = `${String(h * 2 === 0 ? 0 : h * 2).padStart(2, '0')}:00`;
      const bazi = calculateBazi(`2024-06-01 ${hourStr}`, 116.4, 39.9, 'Asia/Shanghai', '男', false);
      expect(bazi.day.gan, `日干应保持 ${dayGan}`).toBe(dayGan);
      expect(`${hour.gan}${hour.zhi}`, `时辰 ${h}（${bazi.hour.zhi}时）`)
        .toBe(`${bazi.hour.gan}${bazi.hour.zhi}`);
      expect(hour.zhi).toBe(DIZHI[h]);
    }
  });

  it('单一来源：fortune_engine 的流日干支复用 getDayGanzhi（非另建）', () => {
    const fe = read('src/engine/fortune_engine.ts');
    expect(fe).toContain('getDayGanzhi');
    expect(fe).toContain('ziwei_transit');
  });
});
