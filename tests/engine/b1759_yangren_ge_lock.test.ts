/**
 * B1759 论羊刃选格锁测试（《三命通会》卷三 L660-666）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { assessYangrenGe } from '../../src/engine/bazi/bazi_yangren_ge.ts';

describe('B1759 论羊刃选格', () => {
  it('刃头财锚（原例）：甲人见己卯', () => {
    const r = assessYangrenGe('甲', '子', [
      { gan: '庚', zhi: '午' }, { gan: '戊', zhi: '辰' },
      { gan: '己', zhi: '卯' }, { gan: '壬', zhi: '申' },
    ]);
    expect(r.rentouCai).toBe(true);
    expect(r.rentouGui).toBe(false);
    expect(r.detail).toContain('销镕');
  });

  it('刃头鬼锚（原例）：甲人见辛卯', () => {
    const r = assessYangrenGe('甲', '子', [
      { gan: '庚', zhi: '午' }, { gan: '戊', zhi: '辰' },
      { gan: '辛', zhi: '卯' }, { gan: '壬', zhi: '申' },
    ]);
    expect(r.rentouGui).toBe(true);
    expect(r.rentouCai).toBe(false);
    expect(r.detail).toContain('持刃');
  });

  it('连珠刃锚（原表组）：庚戌+辛酉', () => {
    const r = assessYangrenGe('庚', '戌', [
      { gan: '庚', zhi: '戌' }, { gan: '辛', zhi: '酉' },
      { gan: '丙', zhi: '寅' }, { gan: '戊', zhi: '辰' },
    ]);
    expect(r.lianzhuRen).toBe(true);
    expect(r.detail).toContain('连珠刃');
  });

  it('负例：丙年无刃头财鬼且无连珠对 → 全否', () => {
    const r = assessYangrenGe('丙', '寅', [
      { gan: '甲', zhi: '午' }, { gan: '戊', zhi: '辰' },
      { gan: '丙', zhi: '戌' }, { gan: '庚', zhi: '寅' },
    ]);
    // 甲午：甲木非丙火所克（丙克金）也非克丙（木生火非克）→否
    expect(r.rentouCai).toBe(false);
    expect(r.rentouGui).toBe(false);
    expect(r.lianzhuRen).toBe(false);
  });

  it('健康/女命敏感断语不展开锁', () => {
    const r1 = assessYangrenGe('甲', '子', [
      { gan: '庚', zhi: '午' }, { gan: '戊', zhi: '辰' },
      { gan: '辛', zhi: '卯' }, { gan: '壬', zhi: '申' },
    ]);
    expect(r1.detail).not.toMatch(/脑疽|发背|不令终/);
    const r2 = assessYangrenGe('庚', '戌', [
      { gan: '庚', zhi: '戌' }, { gan: '辛', zhi: '酉' },
      { gan: '丙', zhi: '寅' }, { gan: '戊', zhi: '辰' },
    ]);
    expect(r2.detail).not.toMatch(/克夫|害子/);
    const mod = readFileSync('src/engine/bazi/bazi_yangren_ge.ts', 'utf-8');
    expect(mod).toContain('登记不展开');
  });

  it('诚实登记锁+单源锁+接线锁', () => {
    const mod = readFileSync('src/engine/bazi/bazi_yangren_ge.ts', 'utf-8');
    for (const kw of ['相蚀', '朝元', '运行羊刃', '揽辔澄清', 'bazi_kongwang', 'GAN_MAP.yangren', 'LIANZHU_PAIRS', 'L661', 'L662', 'L665', 'L667']) {
      expect(mod).toContain(kw);
    }
    const src = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(src).toContain("from './bazi_yangren_ge.ts'");
    expect(src).toContain('assessYangrenGe(');
    expect(src).toContain('B1759');
  });
});
