/**
 * B2029 锁：元理赋批三——5 判据实装（土止水流/五行性气/遐龄偏枯/辰戌并冲/子卯相刑）
 * 判据教训：①土止水流需水≥3 分支有救（土≥1）/伤残（土=0），未为土构造时勿误当无土；②遐龄=五行并集≥5 且 max≤3（戊日缺水例需子支补水，构造须逐柱数五行）；③偏枯=一五行≥5 或日主失令无印比；④辰戌并冲=两支并现即冲；⑤子卯相刑=两支并现。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessYuanliFu3 } from '../../src/engine/bazi/bazi_yuanli_fu3.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2029 元理赋批三锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('土止水流全福夀水无土止必伤残');
    expect(corpus).toContain('木盛多仁土薄寡信水旺居垣须有智金坚主义却能为金水聪眀而好色水土混杂必多愚');
    expect(corpus).toContain('遐龄得于中和夭夀丧于偏枯');
    expect(corpus).toContain('辰戌尅制并冲必犯刑名');
    expect(corpus).toContain('子卯相刑门户全无礼徳');
  });
  it('0.2 台账 B2029 条目已登记', () => {
    expect(ledger).toContain('B2029（五百八十四');
  });
  it('1.1 土止水流：水≥3 土≥1→有救吉；水≥3 无土→伤残警示', () => {
    const r1a = assessYuanliFu3(
      [
        { gan: '壬', zhi: '子' },
        { gan: '壬', zhi: '申' },
        { gan: '壬', zhi: '子' },
        { gan: '戊', zhi: '戌' },
      ],
      '壬', '子',
    );
    expect(r1a.hits.find((h) => h.rank === '土止水流')).toBeDefined();
    const r1c = assessYuanliFu3(
      [
        { gan: '壬', zhi: '子' },
        { gan: '壬', zhi: '申' },
        { gan: '壬', zhi: '子' },
        { gan: '丁', zhi: '卯' },
      ],
      '壬', '子',
    );
    expect(r1c.hits.find((h) => h.rank === '水泛伤残')).toBeDefined();
  });
  it('1.2 五行性气：金水聪明与水土混杂等分支触发', () => {
    const r2a = assessYuanliFu3(
      [
        { gan: '庚', zhi: '申' },
        { gan: '壬', zhi: '子' },
        { gan: '辛', zhi: '酉' },
        { gan: '癸', zhi: '亥' },
      ],
      '辛', '酉',
    );
    expect(r2a.hits.find((h) => h.rank === '金水聪明')).toBeDefined();
    expect(r2a.hits.find((h) => h.rank === '土薄寡信')).toBeDefined();
    const r1a = assessYuanliFu3(
      [
        { gan: '壬', zhi: '子' },
        { gan: '壬', zhi: '申' },
        { gan: '壬', zhi: '子' },
        { gan: '戊', zhi: '戌' },
      ],
      '壬', '子',
    );
    expect(r1a.hits.find((h) => h.rank === '水土混杂')).toBeDefined();
  });
  it('1.3 遐龄中和与偏枯对照', () => {
    const r3f = assessYuanliFu3(
      [
        { gan: '甲', zhi: '寅' },
        { gan: '丙', zhi: '子' },
        { gan: '戊', zhi: '辰' },
        { gan: '庚', zhi: '申' },
      ],
      '戊', '子',
    );
    expect(r3f.hits.find((h) => h.rank === '遐龄中和')).toBeDefined();
    const r3e = assessYuanliFu3(
      [
        { gan: '甲', zhi: '寅' },
        { gan: '甲', zhi: '寅' },
        { gan: '戊', zhi: '戌' },
        { gan: '乙', zhi: '亥' },
      ],
      '戊', '寅',
    );
    expect(r3e.hits.find((h) => h.rank === '偏枯警示')).toBeDefined();
  });
  it('1.4 辰戌并冲：辰戌并现→触发', () => {
    const r4 = assessYuanliFu3(
      [
        { gan: '甲', zhi: '辰' },
        { gan: '丙', zhi: '戌' },
        { gan: '戊', zhi: '子' },
        { gan: '庚', zhi: '申' },
      ],
      '戊', '子',
    );
    expect(r4.hits.find((h) => h.rank === '辰戌并冲')).toBeDefined();
  });
  it('1.5 子卯相刑：子卯并现→触发', () => {
    const r5 = assessYuanliFu3(
      [
        { gan: '甲', zhi: '子' },
        { gan: '丁', zhi: '卯' },
        { gan: '己', zhi: '丑' },
        { gan: '辛', zhi: '未' },
      ],
      '己', '子',
    );
    expect(r5.hits.find((h) => h.rank === '子卯相刑')).toBeDefined();
  });
  it('1.6 summary 措辞+接线（元理赋前缀续用）', () => {
    const r = assessYuanliFu3(
      [
        { gan: '甲', zhi: '辰' },
        { gan: '丙', zhi: '戌' },
        { gan: '戊', zhi: '子' },
        { gan: '庚', zhi: '申' },
      ],
      '戊', '子',
    );
    expect(r.summary).toContain('元理赋批三');
    expect(reportSrc).toContain('assessYuanliFu3');
  });
});
