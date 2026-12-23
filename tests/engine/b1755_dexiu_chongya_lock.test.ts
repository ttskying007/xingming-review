/**
 * B1755 德秀破冲克压复验+学堂财官组合锁测试（《三命通会》卷三 论德秀 L613）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { assessDexiuChongya } from '../../src/engine/bazi/bazi_dexiu_chongya.ts';

describe('B1755 德秀破冲克压复验', () => {
  it('原例锚：戌月（寅午戌组）日干丙=德，柱丙午无冲克 → 聪明温厚', () => {
    const r = assessDexiuChongya('戌', '丙', [
      { gan: '甲', zhi: '午' }, { gan: '丙', zhi: '寅' },
      { gan: '丙', zhi: '戌' }, { gan: '庚', zhi: '寅' },
    ]);
    expect(r.hit).toBe(true);
    expect(r.chongya).toBe(false);
    expect(r.detail).toContain('无破冲克压');
  });

  it('冲例：德秀柱寅被申冲 → 减力注记', () => {
    const r = assessDexiuChongya('戌', '丙', [
      { gan: '甲', zhi: '午' }, { gan: '丙', zhi: '申' },
      { gan: '丙', zhi: '戌' }, { gan: '庚', zhi: '寅' },
    ]);
    expect(r.chongya).toBe(true);
    expect(r.detail).toContain('冲克减力');
  });

  it('克压例：德秀干丙被他柱壬克（水克火）→ 减力', () => {
    const r = assessDexiuChongya('戌', '丙', [
      { gan: '壬', zhi: '子' }, { gan: '丙', zhi: '寅' },
      { gan: '丙', zhi: '戌' }, { gan: '戊', zhi: '戌' },
    ]);
    expect(r.chongya).toBe(true);
    expect(r.detail).toContain('克压');
  });

  it('学堂财官组合：德秀+丙长生寅+庚金财 → 主贵', () => {
    const r = assessDexiuChongya('戌', '丙', [
      { gan: '甲', zhi: '午' }, { gan: '庚', zhi: '寅' },
      { gan: '丙', zhi: '戌' }, { gan: '辛', zhi: '卯' },
    ]);
    expect(r.withXuetangCaiguan).toBe(true);
    expect(r.detail).toContain('主贵');
  });

  it('负例：申月（申子辰组）日干丙非德秀干 → hit=false', () => {
    const r = assessDexiuChongya('申', '丙', [
      { gan: '甲', zhi: '午' }, { gan: '丙', zhi: '寅' },
      { gan: '丙', zhi: '戌' }, { gan: '庚', zhi: '寅' },
    ]);
    expect(r.hit).toBe(false);
  });

  it('诚实登记锁：德秀本神单一来源复用/重表禁止（不锁内部批次号）', () => {
    const mod = readFileSync('src/engine/bazi/bazi_dexiu_chongya.ts', 'utf-8');
    // B5303：B5266 已把 UI 可见批次号清零；锁"单源复用"的实质与显式口径文案
    expect(mod).toContain('单源复用不重表');
    expect(mod).toContain('单一来源口径');
    expect(mod).not.toContain('B1735 单源');
    expect(mod).toContain('MONTH_GAN_TABLE.dexiu_de');
    expect(mod).not.toContain("寅: ['丙', '丁']");
  });

  it('接线锁：comprehensive_report 注入 B1755', () => {
    const src = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(src).toContain("from './bazi_dexiu_chongya.ts'");
    expect(src).toContain('assessDexiuChongya(');
    expect(src).toContain('B1755');
  });
});
