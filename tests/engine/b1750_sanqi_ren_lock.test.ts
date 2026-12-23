/**
 * B1750 三奇组合条件论锁测试（《三命通会》卷三 论三奇 L568-569）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { SANQI_SEQUENCES, assessSanqi } from '../../src/engine/bazi/bazi_sanqi_ren.ts';

describe('B1750 三奇组合条件论', () => {
  it('三序列表完备：天上乙丙丁/地下甲戊庚/人中壬癸辛', () => {
    expect(SANQI_SEQUENCES.map(([n, s]) => `${n}:${s.join('')}`)).toEqual([
      '天上三奇:乙丙丁', '地下三奇:甲戊庚', '人中三奇:壬癸辛',
    ]);
  });

  it('原例锚：乙丙丁齐全+带贵人支（酉=丙贵人/子=乙贵人）→ 重逢贵荣华', () => {
    const r = assessSanqi([
      { gan: '乙', zhi: '丑' }, { gan: '丙', zhi: '子' },
      { gan: '丁', zhi: '酉' }, { gan: '己', zhi: '卯' },
    ]);
    expect(r.hit).toBe(true);
    expect(r.withTianyi).toBe(true);
    expect(r.detail).toContain('荣华福寿');
  });

  it('空奇负向：三奇齐全但三奇柱支无贵人 → 空奇无贵地', () => {
    const r = assessSanqi([
      { gan: '甲', zhi: '子' }, { gan: '戊', zhi: '辰' },
      { gan: '庚', zhi: '午' }, { gan: '壬', zhi: '申' },
    ]);
    expect(r.hit).toBe(true);
    // 三奇柱子/辰/午：甲贵丑未、戊贵丑未、庚贵丑未 → 均无
    expect(r.withTianyi).toBe(false);
    expect(r.detail).toContain('空奇无贵地');
  });

  it('太岁不带：年干壬不在乙丙丁组而月日时带 → 孤独注记', () => {
    const r = assessSanqi([
      { gan: '壬', zhi: '子' }, { gan: '乙', zhi: '丑' },
      { gan: '丙', zhi: '子' }, { gan: '丁', zhi: '酉' },
    ]);
    expect(r.sansTaishui).toBe(true);
    expect(r.detail).toContain('孤独');
  });

  it('不齐备负例：缺丁 → hit=false', () => {
    expect(assessSanqi([
      { gan: '乙', zhi: '丑' }, { gan: '丙', zhi: '子' },
      { gan: '甲', zhi: '辰' }, { gan: '戊', zhi: '午' },
    ]).hit).toBe(false);
  });

  it('诚实登记锁：天月二德/六仪/三合入局/元辰咸池冲破/长生联动 未实装', () => {
    const mod = readFileSync('src/engine/bazi/bazi_sanqi_ren.ts', 'utf-8');
    for (const kw of ['天月二徳', '六仪', '三合入局', '元辰咸池', '长生联动']) {
      expect(mod).toContain(kw);
    }
  });

  it('接线锁：comprehensive_report 注入 B1750', () => {
    const src = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(src).toContain("from './bazi_sanqi_ren.ts'");
    expect(src).toContain('assessSanqi(');
    expect(src).toContain('B1750');
  });

  it('GAN_MAP.tianyi 单源复用（非本地重表）', () => {
    const mod = readFileSync('src/engine/bazi/bazi_sanqi_ren.ts', 'utf-8');
    expect(mod).toContain('from "./shensha_calc.ts"');
    expect(mod).not.toMatch(/乙: \['子', '申'\]/);
  });
});
