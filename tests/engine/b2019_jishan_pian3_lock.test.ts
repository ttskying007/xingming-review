/**
 * B2019 锁：继善篇批三——5 判据实装（巳亥损夀/庚寅遇丙/乙巳身衰/独水体全/金土还魂）
 * 判据教训：①巳亥损夀解救=时柱丙寅（verdict 分层）；②庚寅遇丙与金土还魂可同柱共触（r2 组合用例）；③独水体全水计数=支+干（除日干）；④身衰=失令+无印比（B2015 同口径）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessJishanPian3 } from '../../src/engine/bazi/bazi_jishan_pian3.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2019 继善篇批三锁', () => {
  it('0.1 语证：继善篇引语逐字在语料', () => {
    expect(corpus).toContain('巳入亥宫见阴木终为损夀');
    expect(corpus).toContain('时遇丙寅则冠带');
    expect(corpus).toContain('庚值寅而遇丙主旺无危');
    expect(corpus).toContain('乙遇巳而见辛身衰有祸');
    expect(corpus).toContain('独水三犯庚辛号曰体全之象');
    expect(corpus).toContain('金逢艮而遇土号曰还魂');
  });
  it('0.2 台账 B2019 条目已登记', () => {
    expect(ledger).toContain('B2019（五百七十四');
  });
  it('1.1 巳亥损夀：日支巳+亥+乙透→触发；时柱丙寅→解救注记', () => {
    const r1 = assessJishanPian3(
      [
        { gan: '乙', zhi: '亥' },
        { gan: '戊', zhi: '寅' },
        { gan: '甲', zhi: '巳' },
        { gan: '庚', zhi: '午' },
      ],
      '甲', '寅',
    );
    const h1 = r1.hits.find((h) => h.rank === '巳亥损夀');
    expect(h1).toBeDefined();
    expect(h1?.verdict).toContain('损夀警示');
    const r1b = assessJishanPian3(
      [
        { gan: '乙', zhi: '亥' },
        { gan: '戊', zhi: '寅' },
        { gan: '甲', zhi: '巳' },
        { gan: '丙', zhi: '寅' },
      ],
      '甲', '寅',
    );
    const h1b = r1b.hits.find((h) => h.rank === '巳亥损夀');
    expect(h1b?.verdict).toContain('丙寅');
    expect(h1b?.verdict).toContain('冠带缨');
  });
  it('1.2 庚寅遇丙无危：庚日+寅+丙透→触发', () => {
    const r2 = assessJishanPian3(
      [
        { gan: '丙', zhi: '戌' },
        { gan: '戊', zhi: '寅' },
        { gan: '庚', zhi: '申' },
        { gan: '戊', zhi: '寅' },
      ],
      '庚', '寅',
    );
    expect(r2.hits.find((h) => h.rank === '庚寅遇丙无危')).toBeDefined();
  });
  it('1.3 乙巳见辛身衰：乙日+巳+辛透+酉月失令无印比→触发', () => {
    const r3 = assessJishanPian3(
      [
        { gan: '辛', zhi: '酉' },
        { gan: '丁', zhi: '酉' },
        { gan: '乙', zhi: '巳' },
        { gan: '辛', zhi: '巳' },
      ],
      '乙', '酉',
    );
    expect(r3.hits.find((h) => h.rank === '乙巳见辛身衰')).toBeDefined();
  });
  it('1.4 独水体全：水≥3+庚辛齐透→触发', () => {
    const r4 = assessJishanPian3(
      [
        { gan: '庚', zhi: '子' },
        { gan: '壬', zhi: '子' },
        { gan: '癸', zhi: '亥' },
        { gan: '辛', zhi: '酉' },
      ],
      '癸', '子',
    );
    expect(r4.hits.find((h) => h.rank === '独水体全')).toBeDefined();
  });
  it('1.5 金土还魂：庚日+寅+土印透→触发', () => {
    const r5 = assessJishanPian3(
      [
        { gan: '戊', zhi: '寅' },
        { gan: '戊', zhi: '寅' },
        { gan: '庚', zhi: '申' },
        { gan: '戊', zhi: '辰' },
      ],
      '庚', '寅',
    );
    expect(r5.hits.find((h) => h.rank === '金土还魂')).toBeDefined();
  });
  it('1.6 summary 措辞+接线', () => {
    const r = assessJishanPian3(
      [
        { gan: '戊', zhi: '寅' },
        { gan: '戊', zhi: '寅' },
        { gan: '庚', zhi: '申' },
        { gan: '戊', zhi: '辰' },
      ],
      '庚', '寅',
    );
    expect(r.summary).toContain('继善篇批三');
    expect(reportSrc).toContain('assessJishanPian3');
    expect(reportSrc).toContain('【三命通会·继善篇·');
  });
});
