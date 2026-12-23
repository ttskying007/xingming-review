/**
 * B2043 锁：真宝赋批一——5 判据实装（财资七煞/煞刃月令/印司令/时上偏财/趋艮趋干）
 * 判据教训：①shaWu「煞=克日干者」须反向查 KE[w]===dayWu——首版误用 KE[WU[dayGan]]（财向）致煞刃月令判据不触发（与 B2041 财临煞位同型陷阱二次确认）；②六甲趋干例须财印分透（癸=印戊=财——乙年劫财不算财）；③时上偏财比劫透即否决（乙劫财年→不触发）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessZhenbao1 } from '../../src/engine/bazi/bazi_zhenbao_1.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2043 真宝赋批一锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('财资七煞威权独压万人印若相扶断定官居极品');
    expect(corpus).toContain('月会既同煞刃英名俦汉室之霍光时歳复带印财髙位埓中兴之邓禹');
    expect(corpus).toContain('印司令而煞相扶再见财而官翰苑');
    expect(corpus).toContain('偏财时上见官早歳名标金榜更得食神相辅少年日近天顔');
    expect(corpus).toContain('六壬趋艮透财印以为竒官煞相侵反贫穷而下贱');
    expect(corpus).toContain('六甲趋干喜财印而位重名髙');
  });
  it('0.2 台账 B2043 条目已登记', () => {
    expect(ledger).toContain('B2043（五百九十八');
  });
  it('1.1 财资七煞+煞印相扶（二分支）', () => {
    const r1 = assessZhenbao1(
      [
        { gan: '甲', zhi: '寅' },
        { gan: '丙', zhi: '子' },
        { gan: '庚', zhi: '辰' },
        { gan: '戊', zhi: '寅' },
      ],
      '庚', '子',
    );
    expect(r1.hits.find((h) => h.rank === '财资七煞')).toBeDefined();
    expect(r1.hits.find((h) => h.rank === '煞印相扶')).toBeDefined();
    const r1b = assessZhenbao1(
      [
        { gan: '甲', zhi: '寅' },
        { gan: '丙', zhi: '子' },
        { gan: '庚', zhi: '辰' },
        { gan: '壬', zhi: '午' },
      ],
      '庚', '子',
    );
    expect(r1b.hits.find((h) => h.rank === '财资七煞')).toBeDefined();
    expect(r1b.hits.find((h) => h.rank === '煞印相扶')).toBeUndefined();
  });
  it('1.2 煞刃月令带印财', () => {
    const r2 = assessZhenbao1(
      [
        { gan: '甲', zhi: '子' },
        { gan: '丁', zhi: '巳' },
        { gan: '庚', zhi: '辰' },
        { gan: '戊', zhi: '酉' },
      ],
      '庚', '巳',
    );
    expect(r2.hits.find((h) => h.rank === '煞刃月令带印财')).toBeDefined();
  });
  it('1.3 印司令煞扶', () => {
    const r3 = assessZhenbao1(
      [
        { gan: '甲', zhi: '午' },
        { gan: '丙', zhi: '未' },
        { gan: '庚', zhi: '辰' },
        { gan: '壬', zhi: '申' },
      ],
      '庚', '未',
    );
    expect(r3.hits.find((h) => h.rank === '印司令煞扶')).toBeDefined();
  });
  it('1.4 时上偏财见官（比劫忌）', () => {
    const r4 = assessZhenbao1(
      [
        { gan: '辛', zhi: '巳' },
        { gan: '丙', zhi: '寅' },
        { gan: '甲', zhi: '子' },
        { gan: '戊', zhi: '辰' },
      ],
      '甲', '巳',
    );
    expect(r4.hits.find((h) => h.rank === '时上偏财见官')).toBeDefined();
    const r4b = assessZhenbao1(
      [
        { gan: '乙', zhi: '巳' },
        { gan: '丙', zhi: '寅' },
        { gan: '甲', zhi: '子' },
        { gan: '戊', zhi: '辰' },
      ],
      '甲', '巳',
    );
    expect(r4b.hits.find((h) => h.rank === '时上偏财见官')).toBeUndefined();
  });
  it('1.5 六壬趋艮与六甲趋干（二分支）', () => {
    const r5a = assessZhenbao1(
      [
        { gan: '辛', zhi: '寅' },
        { gan: '壬', zhi: '寅' },
        { gan: '壬', zhi: '申' },
        { gan: '壬', zhi: '寅' },
      ],
      '壬', '寅',
    );
    expect(r5a.hits.find((h) => h.rank === '六壬趋艮')).toBeDefined();
    const r5b = assessZhenbao1(
      [
        { gan: '癸', zhi: '亥' },
        { gan: '戊', zhi: '亥' },
        { gan: '甲', zhi: '辰' },
        { gan: '乙', zhi: '亥' },
      ],
      '甲', '亥',
    );
    expect(r5b.hits.find((h) => h.rank === '六甲趋干')).toBeDefined();
  });
  it('1.6 summary 措辞+接线（真宝赋前缀）', () => {
    const r = assessZhenbao1(
      [
        { gan: '甲', zhi: '寅' },
        { gan: '丙', zhi: '子' },
        { gan: '庚', zhi: '辰' },
        { gan: '戊', zhi: '寅' },
      ],
      '庚', '子',
    );
    expect(r.summary).toContain('真宝赋批一');
    expect(reportSrc).toContain('assessZhenbao1');
  });
});
