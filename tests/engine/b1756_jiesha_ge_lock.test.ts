/**
 * B1756 劫煞三格（聚宝/奏号/呈瑞）锁测试（《三命通会》卷三 论劫煞亡神 L619-623）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { assessJieshaGe } from '../../src/engine/bazi/bazi_jiesha_ge.ts';

describe('B1756 劫煞三格', () => {
  it('聚宝锚：庚年（金命）克寅劫（木）→ 富裕', () => {
    // 巳酉丑组劫在寅；庚金克木
    const r = assessJieshaGe('庚', '丑', '丙', [
      { gan: '庚', zhi: '寅' }, { gan: '戊', zhi: '子' },
      { gan: '丙', zhi: '戌' }, { gan: '辛', zhi: '卯' },
    ]);
    expect(r.jubaobao).toBe(true);
    expect(r.detail).toContain('聚宝');
  });

  it('奏号锚：丙日天乙在酉亥——亥年劫在亥=贵人位 → 命中', () => {
    // 寅午戌组劫在亥；丙天乙=酉、亥（GAN_MAP.tianyi 丙丁亥酉）
    const r = assessJieshaGe('甲', '午', '丙', [
      { gan: '甲', zhi: '戌' }, { gan: '乙', zhi: '亥' },
      { gan: '丙', zhi: '午' }, { gan: '庚', zhi: '寅' },
    ]);
    expect(r.zouhao).toBe(true);
    expect(r.detail).toContain('奏号');
  });

  it('呈瑞锚：亥年劫在申=壬长生+柱带财官（丙火日官水财金）→ 主贵', () => {
    // 亥卯未组劫在申；壬日长生申；官=土?丙火日：克我=水官、我克=金财
    const r = assessJieshaGe('乙', '亥', '壬', [
      { gan: '庚', zhi: '申' }, { gan: '戊', zhi: '子' },
      { gan: '壬', zhi: '卯' }, { gan: '辛', zhi: '丑' },
    ]);
    // 壬长生=申 ✓；柱干带财官：庚辛金=财 ✓
    expect(r.chengrui).toBe(true);
    expect(r.detail).toContain('呈瑞');
  });

  it('负例：年支无劫支柱 → detail 仅头注或空；巳年劫在寅柱无寅 → 无三格', () => {
    const r = assessJieshaGe('庚', '巳', '丙', [
      { gan: '庚', zhi: '子' }, { gan: '戊', zhi: '辰' },
      { gan: '丙', zhi: '戌' }, { gan: '辛', zhi: '卯' },
    ]);
    expect(r.jubaobao).toBe(false);
    expect(r.zouhao).toBe(false);
    expect(r.chengrui).toBe(false);
  });

  it('诚实登记锁：十六般余十般+亡神 B291 未混装', () => {
    const mod = readFileSync('src/engine/bazi/bazi_jiesha_ge.ts', 'utf-8');
    for (const kw of ['宜权', '嘉谟', '为霖', '库堂', '类争', '提孩', '贪玩', 'B291', '元辰空亡为盗']) {
      expect(mod).toContain(kw);
    }
  });

  it('单源锁：劫位 SANHE_TABLE.jiesha+贵人 GAN_MAP.tianyi 复用禁重表', () => {
    const mod = readFileSync('src/engine/bazi/bazi_jiesha_ge.ts', 'utf-8');
    expect(mod).toContain('SANHE_TABLE.jiesha');
    expect(mod).toContain('GAN_MAP.tianyi');
    expect(mod).not.toContain("巳: '寅'");
  });

  it('接线锁：comprehensive_report 注入 B1756', () => {
    const src = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(src).toContain("from './bazi_jiesha_ge.ts'");
    expect(src).toContain('assessJieshaGe(');
    expect(src).toContain('B1756');
  });
});
