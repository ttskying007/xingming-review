/**
 * B1761 空亡变体四条目锁：《三命通会》L668-682 空亡节细分
 * ①四大空亡（旬缺水/金+纳音正犯，寿元断语不输出）②五鬼空亡 ③克害空亡 ④破祖空亡
 * + 诚实登记（行运犯/评分域总纲句）+ 单源（getGanzhiEmpty/getNayin）+ 接线合并锁。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { assessKongwangVariants } from '../../src/engine/bazi/bazi_kongwang_variants.ts';

describe('B1761 空亡变体', () => {
  it('四大空亡：甲子旬（空戌亥缺水）柱见癸亥大海水纳音水正犯', () => {
    const r = assessKongwangVariants('甲', '子', '丙',
      [{ gan: '甲', zhi: '子' }, { gan: '癸', zhi: '亥' }, { gan: '丙', zhi: '寅' }, { gan: '庚', zhi: '寅' }]);
    expect(r.sida).toBe(true);
    expect(r.detail).toContain('四大空亡');
    expect(r.detail).toContain('L669');
    // 寿元断语红线：detail 不含「夭折」「蹇滞」
    expect(r.detail).not.toMatch(/夭折|蹇滞/);
  });

  it('五鬼空亡：甲己命见午（L670）；负例：庚命柱支全辰未四表全不中', () => {
    const hit = assessKongwangVariants('甲', '辰', '甲',
      [{ gan: '甲', zhi: '午' }, { gan: '戊', zhi: '辰' }, { gan: '甲', zhi: '辰' }, { gan: '丙', zhi: '未' }]);
    expect(hit.wugui).toBe(true);
    expect(hit.detail).toContain('五鬼空亡');
    const neg = assessKongwangVariants('甲', '辰', '庚',
      [{ gan: '庚', zhi: '辰' }, { gan: '戊', zhi: '未' }, { gan: '甲', zhi: '辰' }, { gan: '丙', zhi: '未' }]);
    expect(neg.sida).toBe(false);
    expect(neg.wugui).toBe(false);
    expect(neg.kehai).toBe(false);
    expect(neg.pozu).toBe(false);
    expect(neg.detail).toBe('');
  });

  it('克害空亡按五行组：己年干（戊己组）见巳命中；庚年干见寅命中组名「庚辛」', () => {
    const a = assessKongwangVariants('甲', '子', '己',
      [{ gan: '己', zhi: '巳' }, { gan: '丁', zhi: '丑' }, { gan: '甲', zhi: '子' }, { gan: '庚', zhi: '午' }]);
    expect(a.kehai).toBe(true);
    expect(a.detail).toContain('戊己命见巳');
    const b = assessKongwangVariants('甲', '子', '庚',
      [{ gan: '庚', zhi: '子' }, { gan: '戊', zhi: '寅' }, { gan: '甲', zhi: '子' }, { gan: '丙', zhi: '子' }]);
    expect(b.kehai).toBe(true);
    expect(b.detail).toContain('庚辛命见寅');
  });

  it('破祖空亡：庚年干见子（L672）；歧义推演注记在', () => {
    const r = assessKongwangVariants('甲', '子', '庚',
      [{ gan: '庚', zhi: '子' }, { gan: '戊', zhi: '辰' }, { gan: '甲', zhi: '辰' }, { gan: '丙', zhi: '子' }]);
    expect(r.pozu).toBe(true);
    expect(r.detail).toContain('破祖空亡');
    expect(r.detail).toContain('歧义按克害表推演');
  });

  it('诚实登记：大运域/评分域不实装注记在模块头；单源与接线锁', () => {
    const src = readFileSync('src/engine/bazi/bazi_kongwang_variants.ts', 'utf-8');
    expect(src).toContain('行运至水金亦犯（大运域登记不实装）');
    expect(src).toContain('百事皆忌」吉凶凶总纲句'.replace('凶凶', '凶'));
    // 单源：getGanzhiEmpty 来自 bazi_engine；纳音来自 bazi_nayin
    expect(src).toContain('from "./bazi_engine.ts"');
    expect(src).toContain('from "./bazi_nayin.ts"');
    // 接线锁
    const rep = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(rep).toContain("assessKongwangVariants(chart.day.gan, chart.day.zhi, chart.year.gan, maPillars)");
  });
});
