/**
 * B2013 锁：明通赋·凶煞诸忌篇批——5 判据实装（沐浴逢煞/阳关阴关/伤官见官/官煞混杂/官库冲开）
 * 判据教训：①沐浴逢煞=日支沐浴+七煞透+无食制无印化（丙食神解对照）；②阳关（甲辰/丙未申/庚戌/壬丑重）阴关（乙辰/丁未申/辛戌/癸丑轻）按日干表；③伤官见官=月令藏主气伤官+官透，财透有解/无财祸患百端；④官煞混杂=官煞并透+印食分层（能文/能武/碌碌）；⑤官库冲开=甲日丑未各恰一+干无丁（丁透破对照正确不触发）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessMingTongXiongSha } from '../../src/engine/bazi/bazi_mingtong_xiongsha.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2013 明通赋凶煞诸忌篇批锁', () => {
  it('0.1 语证：凶煞诸忌篇引语逐字在语料', () => {
    expect(corpus).toContain('若也沐浴逢煞魄徃酆都元犯再伤魂归岳府');
    expect(corpus).toContain('畏煞逢煞则夭忧关落关即亡');
    expect(corpus).toContain('伤官见官祸患百端逐马逢马劳苦千般');
    expect(corpus).toContain('喜印无制能文喜制无印能武制印俱有碌碌难成');
    expect(corpus).toContain('官禄尅破夭死兮库墓冲防无食兮');
  });
  it('0.2 台账 B2013 条目已登记', () => {
    expect(ledger).toContain('B2013（五百六十八');
  });
  it('1.1 沐浴逢煞：甲坐子+煞透无食印→触发；加丙食神→不触发', () => {
    const r1 = assessMingTongXiongSha(
      [
        { gan: '庚', zhi: '戌' },
        { gan: '戊', zhi: '戌' },
        { gan: '甲', zhi: '子' },
        { gan: '庚', zhi: '午' },
      ],
      '甲', '戌',
    );
    expect(r1.hits.find((h) => h.rank === '沐浴逢煞')).toBeDefined();
    const r1b = assessMingTongXiongSha(
      [
        { gan: '庚', zhi: '戌' },
        { gan: '丙', zhi: '戌' },
        { gan: '甲', zhi: '子' },
        { gan: '庚', zhi: '午' },
      ],
      '甲', '戌',
    );
    expect(r1b.hits.find((h) => h.rank === '沐浴逢煞')).toBeUndefined();
  });
  it('1.2 阳关阴关：甲见辰=阳关；癸见丑=阴关', () => {
    const r2 = assessMingTongXiongSha(
      [
        { gan: '甲', zhi: '辰' },
        { gan: '丙', zhi: '寅' },
        { gan: '甲', zhi: '寅' },
        { gan: '甲', zhi: '戌' },
      ],
      '甲', '寅',
    );
    expect(r2.hits.find((h) => h.rank === '阳关')).toBeDefined();
    const r3 = assessMingTongXiongSha(
      [
        { gan: '癸', zhi: '丑' },
        { gan: '甲', zhi: '寅' },
        { gan: '癸', zhi: '卯' },
        { gan: '癸', zhi: '亥' },
      ],
      '癸', '寅',
    );
    expect(r3.hits.find((h) => h.rank === '阴关')).toBeDefined();
  });
  it('1.3 伤官见官：庚日子月+丁官透，财透有解/无财无解', () => {
    const r4 = assessMingTongXiongSha(
      [
        { gan: '丁', zhi: '亥' },
        { gan: '丙', zhi: '子' },
        { gan: '庚', zhi: '子' },
        { gan: '甲', zhi: '申' },
      ],
      '庚', '子',
    );
    const hit4 = r4.hits.find((h) => h.rank === '伤官见官');
    expect(hit4).toBeDefined();
    expect(hit4!.verdict).toContain('有解');
    const r5 = assessMingTongXiongSha(
      [
        { gan: '丁', zhi: '亥' },
        { gan: '丙', zhi: '子' },
        { gan: '庚', zhi: '子' },
        { gan: '戊', zhi: '寅' },
      ],
      '庚', '子',
    );
    const hit5 = r5.hits.find((h) => h.rank === '伤官见官');
    expect(hit5).toBeDefined();
    expect(hit5!.verdict).toContain('无解');
  });
  it('1.4 官煞混杂：甲日辛官庚煞并透+癸印→能文', () => {
    const r6 = assessMingTongXiongSha(
      [
        { gan: '辛', zhi: '未' },
        { gan: '癸', zhi: '酉' },
        { gan: '甲', zhi: '辰' },
        { gan: '庚', zhi: '午' },
      ],
      '甲', '酉',
    );
    const hit = r6.hits.find((h) => h.rank === '官煞混杂');
    expect(hit).toBeDefined();
    expect(hit!.verdict).toContain('能文');
  });
  it('1.5 官库冲开：甲日丑未各一+无丁→触发；丁透破→不触发', () => {
    const r7 = assessMingTongXiongSha(
      [
        { gan: '辛', zhi: '未' },
        { gan: '戊', zhi: '辰' },
        { gan: '甲', zhi: '丑' },
        { gan: '戊', zhi: '辰' },
      ],
      '甲', '未',
    );
    expect(r7.hits.find((h) => h.rank === '官库冲开')).toBeDefined();
    const r8 = assessMingTongXiongSha(
      [
        { gan: '丁', zhi: '未' },
        { gan: '戊', zhi: '辰' },
        { gan: '甲', zhi: '丑' },
        { gan: '戊', zhi: '辰' },
      ],
      '甲', '未',
    );
    expect(r8.hits.find((h) => h.rank === '官库冲开')).toBeUndefined();
  });
  it('1.6 summary 5 条+接线', () => {
    const r = assessMingTongXiongSha(
      [
        { gan: '庚', zhi: '戌' },
        { gan: '戊', zhi: '戌' },
        { gan: '甲', zhi: '子' },
        { gan: '庚', zhi: '午' },
      ],
      '甲', '戌',
    );
    expect(r.summary!.split('/').length).toBe(5);
    expect(reportSrc).toContain('assessMingTongXiongSha');
    expect(reportSrc).toContain('【三命通会·明通赋·凶煞诸忌·');
  });
});
