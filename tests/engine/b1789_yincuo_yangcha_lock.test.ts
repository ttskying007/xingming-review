/**
 * B1789 阴错阳差煞实装锁——库内明文判据：
 * 「阴阳差错煞乃丙子丁丑戊寅辛卯壬辰癸巳丙午丁未戊申辛酉壬戌癸亥十二日也」。
 */
import { describe, it, expect } from 'vitest';
import { assessYinCuoYangCha, YINCUO_YANGCHA_DAYS } from '../../src/engine/bazi/bazi_yincuo_yangcha.ts';
import { readFileSync } from 'fs';

const mk = (d: string, h: string) => [
  { label: 'year' as const, gan: '甲', zhi: '子' },
  { label: 'month' as const, gan: '乙', zhi: '丑' },
  { label: 'day' as const, gan: d[0], zhi: d[1] },
  { label: 'hour' as const, gan: h[0], zhi: h[1] },
];

describe('B1789 阴错阳差煞', () => {
  it('锁1 十二错差日表完整（库内明文 12 柱）', () => {
    expect(YINCUO_YANGCHA_DAYS.size).toBe(12);
    for (const p of ['丙子', '辛卯', '癸巳', '辛酉', '癸亥']) {
      expect(YINCUO_YANGCHA_DAYS.has(p)).toBe(true);
    }
  });

  it('锁2 正例：日柱丙子命中；时柱辛酉相逢 → 加重注记', () => {
    const r = assessYinCuoYangCha(mk('丙子', '辛酉'));
    expect(r.hit).toBe(true);
    expect(r.dayPillar).toBe('丙子');
    expect(r.extraHits).toEqual(['时']);
    expect(r.detail).toContain('相逢加重');
  });

  it('锁3 反例：日柱甲子不判', () => {
    expect(assessYinCuoYangCha(mk('甲子', '甲子')).hit).toBe(false);
  });

  it('锁4 src 级接线锁：comprehensive_report 四柱传入并推入 huaqiNotes', () => {
    const src = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(src).toContain("from './bazi_yincuo_yangcha.ts'");
    expect(src).toContain("assessYinCuoYangCha([");
    expect(src).toContain('if (ycy.detail) huaqiNotes.push(ycy.detail)');
  });
});
