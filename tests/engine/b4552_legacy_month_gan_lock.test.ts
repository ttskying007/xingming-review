/**
 * B4552 —— 遗留链 `monthGanZhi` 的**月干偏一位**（用五虎遁口诀可证；已登记未改）
 *
 * 现式 `(yearGanIdx*2 + month) % 10`：甲年正月 ⇒ 乙（错）；口诀「甲己之年丙作首」⇒ 丙。
 * 正确式 `(yearGanIdx*2 + month + 1) % 10` 可复现五虎遁全部五组。
 *
 * 本锁**不改分**，只：①用口诀把"正确式"钉住（防止有人按错误式改别处）；
 * ②断言源码里保留显式告警注释与 ⚠ 标记；③反证：现式 ≠ 正确式（甲年正月）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('src/engine/date_selection_engine.ts', 'utf8');
const GAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

describe('B4552 遗留链月干偏一位（登记）', () => {
  it('① 五虎遁正确式：甲己丙、乙庚戊、丙辛庚、丁壬壬、戊癸甲', () => {
    const correct = (yearGan: string) => {
      const yg = GAN.indexOf(yearGan);
      return GAN[(yg * 2 + 1 + 1) % 10];   // month=1（正月）时正确式 = (yg*2+2)%10
    };
    expect(correct('甲')).toBe('丙');
    expect(correct('己')).toBe('丙');
    expect(correct('乙')).toBe('戊');
    expect(correct('庚')).toBe('戊');
    expect(correct('丙')).toBe('庚');
    expect(correct('辛')).toBe('庚');
    expect(correct('丁')).toBe('壬');
    expect(correct('壬')).toBe('壬');
    expect(correct('戊')).toBe('甲');
    expect(correct('癸')).toBe('甲');
  });

  it('② 源码显式告警（⚠ + 五虎遁 + 未改理由）', () => {
    expect(SRC).toContain('B4552');
    expect(SRC).toContain('五虎遁');
    expect(SRC).toContain('偏一位');
    expect(SRC).toContain('遗留链');
  });

  it('③ 反证：现式在甲年正月给出乙（≠正解丙），说明差异真实存在', () => {
    const current = (yearGan: string, month: number) => GAN[(GAN.indexOf(yearGan) * 2 + month) % 10];
    expect(current('甲', 1)).toBe('乙');
    expect(current('甲', 1)).not.toBe('丙');
  });

  it('④ 月支口径未变（正月=寅）——避免有人把它当 bug 顺手改坏', () => {
    expect(SRC).toContain('const monthZhiIdx = (month + 1) % 12');
    expect(ZHI[(1 + 1) % 12]).toBe('寅');
  });
});
