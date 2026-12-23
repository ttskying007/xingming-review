/**
 * B3063 锁：继善篇批七——通会卷十继善篇后半段 5 判据实装
 * （群龙无首/调元赞化/蛇持剑两态/透印得财官/木神水火既济）+语证+接线
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessJishanPian7 } from '../../src/engine/bazi/bazi_jishan_pian7.ts';

const P = (gan: string, zhi: string) => ({ gan, zhi });

describe('B3063 继善篇批七锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    const t = readFileSync('docs/古籍原文/三命通会_殆知阁.txt', 'utf-8');
    for (const q of ['甲乙若遇干宫会辰龙而必贵', '调元賛化因三竒自旺而自生', '蛇持劒兼金刃而贾复名髙', '透印绶而格得财官早歳镇邉隅之重任', '木神如逢壬癸得巳午以为佳']) {
      expect(t.includes(q)).toBe(true);
    }
  });

  it('1.1 群龙无首：甲日甲乙干头≥2+支见亥辰', () => {
    const r = assessJishanPian7([P('乙', '亥'), P('甲', '辰'), P('甲', '戌'), P('乙', '亥')], '甲');
    const h = r.hits.find((x) => x.rank === '群龙无首');
    expect(h).toBeTruthy();
    expect(h!.quote).toContain('甲乙若遇干宫');
  });

  it('1.2 群龙无首：支缺辰不触发', () => {
    const r = assessJishanPian7([P('乙', '亥'), P('甲', '子'), P('甲', '戌'), P('乙', '亥')], '甲');
    expect(r.hits.find((x) => x.rank === '群龙无首')).toBeUndefined();
  });

  it('1.3 调元赞化：官印财三奇全透通根', () => {
    // 丁日：庚正官/壬正印？壬=丁正官。取丁日：庚正官、甲正印、辛偏财——不行。用癸日：丙正财、戊正官、庚正印，支含巳（藏丙戊庚）
    const r = assessJishanPian7([P('丙', '寅'), P('戊', '申'), P('癸', '卯'), P('庚', '申')], '癸');
    // 丙藏寅/戊藏寅申/庚藏申——丙寅寅、戊申申、庚申申=各通根
    const h = r.hits.find((x) => x.rank === '调元赞化');
    expect(h).toBeTruthy();
  });

  it('1.4 蛇持剑两态：壬日丙多+露金=出剑/无金=象隐', () => {
    const r1 = assessJishanPian7([P('壬', '午'), P('丙', '寅'), P('壬', '戌'), P('庚', '午')], '壬');
    expect(r1.hits.find((x) => x.rank === '蛇持剑出')).toBeTruthy();
    const r2 = assessJishanPian7([P('丙', '寅'), P('丙', '午'), P('壬', '午'), P('甲', '寅')], '壬');
    const h2 = r2.hits.find((x) => x.rank === '蛇持剑隐');
    expect(h2).toBeTruthy();
  });

  it('1.5 蛇持剑：支不成局且丙单现不触发', () => {
    const r = assessJishanPian7([P('庚', '子'), P('丙', '戌'), P('壬', '辰'), P('甲', '卯')], '壬');
    expect(r.hits.find((x) => x.rank?.startsWith('蛇持剑'))).toBeUndefined();
  });

  it('1.6 透印得财官：财官双透+时透印', () => {
    const r = assessJishanPian7([P('戊', '辰'), P('辛', '酉'), P('甲', '子'), P('癸', '酉')], '甲');
    // 戊偏财+辛正官+癸正印（时）
    const h = r.hits.find((x) => x.rank === '透印得财官');
    expect(h).toBeTruthy();
    expect(h!.quote).toContain('透印绶而格得财官');
  });

  it('1.7 木神水火既济：甲乙日壬癸透+支带巳午', () => {
    const r = assessJishanPian7([P('壬', '申'), P('丁', '卯'), P('甲', '午'), P('庚', '巳')], '甲');
    // 丁非壬癸——用壬年
    const r2 = assessJishanPian7([P('壬', '申'), P('癸', '卯'), P('甲', '午'), P('庚', '巳')], '甲');
    const h = r2.hits.find((x) => x.rank === '水火既济');
    expect(h).toBeTruthy();
    void r;
  });

  it('2.1 comprehensive 接线：三命通会·继善篇批七注记面', () => {
    const s = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(s).toContain("import { assessJishanPian7 } from './bazi_jishan_pian7.ts'; // B3063");
    expect(s).toContain('assessJishanPian7(shidiPillars, chart.day.gan)');
    expect(s).toContain('【三命通会·继善篇·${j7.rank}】');
  });

  it('2.2 诚实登记：头注含查重不装清单锚', () => {
    const s = readFileSync('src/engine/bazi/bazi_jishan_pian7.ts', 'utf-8');
    expect(s).toContain('诚实不装（查重结论');
    expect(s).toContain('bazi_liushi_rishiduan');
    expect(s).toContain('B2049 真宝赋批四头注③挂账清偿');
  });
});
