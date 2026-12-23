/**
 * B1748 驿马变体锁测试（《三命通会》卷三 论驿马 L527-533）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import {
  MA_BRANCH,
  MA_VARIANTS,
  assessMaVariants,
  assessGanzhiHeMa,
} from '../../src/engine/bazi/bazi_ma_variants.ts';

describe('B1748 驿马变体', () => {
  it('马位表十二支完备且三合组一致', () => {
    expect(MA_BRANCH['寅']).toBe('申');
    expect(MA_BRANCH['申']).toBe('寅');
    expect(MA_BRANCH['巳']).toBe('亥');
    expect(MA_BRANCH['亥']).toBe('巳');
    expect(Object.keys(MA_BRANCH).length).toBe(12);
  });

  it('变体表四马位各 5 条共 20 条', () => {
    for (const zhi of Object.keys(MA_VARIANTS)) {
      expect(Object.keys(MA_VARIANTS[zhi]).length, `${zhi} 应 5 条`).toBe(5);
    }
    expect(Object.keys(MA_VARIANTS).length).toBe(4);
  });

  it('原例锚：寅午戌人见壬申=劣马断语', () => {
    const hits = assessMaVariants('午', [
      { gan: '壬', zhi: '申' }, { gan: '甲', zhi: '午' },
      { gan: '丙', zhi: '寅' }, { gan: '庚', zhi: '午' },
    ]);
    expect(hits.map(h => h.pillar)).toEqual(['壬申']);
    expect(hits[0].reading).toContain('劣马');
  });

  it('原例锚：申子辰人见甲寅=正禄文星马', () => {
    const hits = assessMaVariants('子', [{ gan: '甲', zhi: '寅' }, { gan: '丙', zhi: '子' }, { gan: '戊', zhi: '辰' }, { gan: '庚', zhi: '申' }]);
    expect(hits[0].reading).toContain('文星');
  });

  it('非马位或乘干不在表 → 不命中', () => {
    expect(assessMaVariants('午', [{ gan: '乙', zhi: '申' }, { gan: '甲', zhi: '午' }, { gan: '丙', zhi: '子' }, { gan: '戊', zhi: '辰' }])).toEqual([]);
  });

  it('干支合马：申子辰人马位寅+亥支同现 → 官职崇重；寅年人 → 空', () => {
    expect(assessGanzhiHeMa('子', [{ gan: '甲', zhi: '寅' }, { gan: '己', zhi: '亥' }, { gan: '丙', zhi: '子' }, { gan: '戊', zhi: '辰' }])).toContain('官职崇重');
    expect(assessGanzhiHeMa('寅', [{ gan: '甲', zhi: '寅' }, { gan: '己', zhi: '亥' }, { gan: '丙', zhi: '子' }, { gan: '戊', zhi: '辰' }])).toBe('');
  });

  it('诚实登记锁：十二驿马/马头带劒/马骤天庭/驿马清浊/倒食 未实装', () => {
    const mod = readFileSync('src/engine/bazi/bazi_ma_variants.ts', 'utf-8');
    for (const kw of ['欵叚', '蹶蹄', '马头带劒', '马骤天庭', '驿马清浊', '倒食']) {
      expect(mod).toContain(kw);
    }
  });

  it('接线锁：comprehensive_report 注入 B1748 驿马变体', () => {
    const src = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(src).toContain("from './bazi_ma_variants.ts'");
    expect(src).toContain('assessMaVariants(');
    expect(src).toContain('B1748');
  });
});
