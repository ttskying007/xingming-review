/**
 * B2051 锁：真宝赋批五——5 判据实装（一气顺食/青赤相投/伤官透官隐/天地交感/金白水清长生）
 * 判据教训：①伤官透官隐「财印七煞全」按原文全口径（透干或支藏）判，但日支藏干排除（正官隐于「地支」不含日支?——诚实口径：藏干查岁月时支）；②调试用例日支申藏庚不算煞（日支排除），煞须透干或岁月时支藏；③一气顺食链≥3：断链反例须第二环即断（甲丙甲）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessZhenbao5 } from '../../src/engine/bazi/bazi_zhenbao_5.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
const engineSrc = readFileSync('src/engine/bazi/bazi_zhenbao_5.ts', 'utf-8');

describe('B2051 真宝赋批五锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('一气相生称五行之顺食位近三台');
    expect(corpus).toContain('父传子道兼文武将相而显朝廷');
    expect(corpus).toContain('伤官透而正官隠运煞印而位重权髙');
    expect(corpus).toContain('地天交而隂阳感得戊巳而三台八座');
    expect(corpus).toContain('金白水清遇长生而聪眀出众');
  });
  it('0.2 台账 B2051 条目已登记', () => {
    expect(ledger).toContain('B2051（六百零六');
  });
  it('1.1 一气顺食（链≥3 命中；断链不命中）', () => {
    const r1 = assessZhenbao5(
      [
        { gan: '甲', zhi: '子' },
        { gan: '丙', zhi: '寅' },
        { gan: '戊', zhi: '辰' },
        { gan: '庚', zhi: '申' },
      ],
      '戊', '寅',
    );
    expect(r1.hits.find((h) => h.rank === '一气顺食')).toBeDefined();
    const r1c = assessZhenbao5(
      [
        { gan: '甲', zhi: '子' },
        { gan: '丙', zhi: '寅' },
        { gan: '甲', zhi: '辰' },
        { gan: '庚', zhi: '申' },
      ],
      '甲', '寅',
    );
    expect(r1c.hits.find((h) => h.rank === '一气顺食')).toBeUndefined();
  });
  it('1.2 父传子道（二分支）', () => {
    const r2a = assessZhenbao5(
      [
        { gan: '戊', zhi: '午' },
        { gan: '丁', zhi: '卯' },
        { gan: '乙', zhi: '未' },
        { gan: '壬', zhi: '午' },
      ],
      '乙', '卯',
    );
    expect(r2a.hits.find((h) => h.rank === '青赤相投')).toBeDefined();
    const r2b = assessZhenbao5(
      [
        { gan: '癸', zhi: '子' },
        { gan: '丁', zhi: '卯' },
        { gan: '乙', zhi: '未' },
        { gan: '壬', zhi: '午' },
      ],
      '乙', '卯',
    );
    expect(r2b.hits.find((h) => h.rank === '父传子道水泛')).toBeDefined();
  });
  it('1.3 伤官透官隐（煞须透干或岁月时支藏，日支藏不计）', () => {
    const r3 = assessZhenbao5(
      [
        { gan: '壬', zhi: '酉' },
        { gan: '丁', zhi: '卯' },
        { gan: '甲', zhi: '辰' },
        { gan: '庚', zhi: '午' },
      ],
      '甲', '卯',
    );
    expect(r3.hits.find((h) => h.rank === '伤官透官隐')).toBeDefined();
    // 反例：时支未（藏己丁无煞）+时干己非煞
    const r3b = assessZhenbao5(
      [
        { gan: '壬', zhi: '酉' },
        { gan: '丁', zhi: '卯' },
        { gan: '甲', zhi: '辰' },
        { gan: '己', zhi: '未' },
      ],
      '甲', '卯',
    );
    expect(r3b.hits.find((h) => h.rank === '伤官透官隐')).toBeUndefined();
  });
  it('1.4 天地交感', () => {
    const r4 = assessZhenbao5(
      [
        { gan: '戊', zhi: '申' },
        { gan: '壬', zhi: '戌' },
        { gan: '甲', zhi: '亥' },
        { gan: '丙', zhi: '子' },
      ],
      '甲', '戌',
    );
    expect(r4.hits.find((h) => h.rank === '天地交感')).toBeDefined();
  });
  it('1.5 金白水清长生', () => {
    const r5 = assessZhenbao5(
      [
        { gan: '庚', zhi: '子' },
        { gan: '壬', zhi: '申' },
        { gan: '辛', zhi: '巳' },
        { gan: '癸', zhi: '巳' },
      ],
      '辛', '申',
    );
    expect(r5.hits.find((h) => h.rank === '金白水清长生')).toBeDefined();
  });
  it('1.6 summary 措辞+接线（真宝赋前缀续用）', () => {
    const r = assessZhenbao5(
      [
        { gan: '戊', zhi: '申' },
        { gan: '壬', zhi: '戌' },
        { gan: '甲', zhi: '亥' },
        { gan: '丙', zhi: '子' },
      ],
      '甲', '戌',
    );
    expect(r.summary).toContain('真宝赋批五');
    expect(reportSrc).toContain('assessZhenbao5');
    expect(engineSrc).toContain('Q4');
  });
});
