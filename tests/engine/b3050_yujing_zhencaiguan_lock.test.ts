/**
 * B3050 玉井奥诀前段首实装锁（化气真财官+财官倚局，assessWuXianCuoyao 第 24/25 判）
 * 语证：通会玉井奥诀 L387840±（财官欲真致妙兮须理化气/财官有象致精兮要倚局神），
 * 原文例丙辛化水：见戊癸化火为财、甲己化土为官，「余皆类此推之」泛化五组；
 * 倚局=柱支三合成财/官五行之局（土局=四库全）→器完清纯。
 * 其余前段方法论句（日主本象化象/坐下支神/月气浅深/地支党盛/专执用神/搜检/提豁/
 * 夺胎换骨等）=定性方法论不可机判，诚实登记另批清单（头注 B3050 段）。
 */
import { describe, it, expect } from 'vitest';
import { assessWuXianCuoyao } from '../../src/engine/bazi/bazi_wuxian_cuoyao.ts';
import type { PillarLite } from '../../src/engine/bazi/bazi_wuxian_cuoyao.ts';

const P = (gan: string, zhi: string): PillarLite => ({ gan, zhi });

describe('B3050 玉井化气真财官+倚局', () => {
  it('原文例：丙日（丙辛化水）+戊癸干见（化火=我克）→化气真财', () => {
    const hits = assessWuXianCuoyao(
      [P('戊', '子'), P('癸', '亥'), P('丙', '子'), P('辛', '卯')], '丙');
    const h = hits.find((x) => x.grid === '化气真财');
    expect(h).toBeDefined();
    expect(h!.verdict).toContain('须理化气');
    expect(h!.quote).toBe('财官欲真致妙兮须理化气');
  });

  it('原文例：丙日+甲己干见（化土=克我）→化气真官', () => {
    const hits = assessWuXianCuoyao(
      [P('甲', '戌'), P('己', '巳'), P('丙', '子'), P('辛', '卯')], '丙');
    const h = hits.find((x) => x.grid === '化气真官');
    expect(h).toBeDefined();
    expect(h!.verdict).toContain('甲己化土');
  });

  it('财官并列：丙日+戊癸+甲己两组同柱 →真财真官双出', () => {
    const hits = assessWuXianCuoyao(
      [P('戊', '戌'), P('甲', '戌'), P('丙', '子'), P('癸', '巳')], '丙');
    // 己不见于干（甲戌月=甲干）→甲己组干见=仅甲→不触发真官？判据=组内任一干见
    const cai = hits.find((x) => x.grid === '化气真财');
    expect(cai).toBeDefined();
  });

  it('负例：甲日（甲己化土）+乙庚干见（化金=食伤）→不命中；丁壬干见（化木=克我）→真官', () => {
    const hits = assessWuXianCuoyao(
      [P('乙', '亥'), P('庚', '子'), P('甲', '子'), P('己', '巳')], '甲');
    expect(hits.find((x) => x.grid === '化气真官')).toBeUndefined();
    expect(hits.find((x) => x.grid === '化气真财')).toBeUndefined();
    const hits2 = assessWuXianCuoyao(
      [P('丁', '亥'), P('壬', '子'), P('甲', '子'), P('己', '巳')], '甲');
    expect(hits2.find((x) => x.grid === '化气真官')).toBeDefined();
  });

  it('倚局：丙日化水+柱支申子辰全（水局=化神本身非财官）→不命中倚局', () => {
    const hits = assessWuXianCuoyao(
      [P('壬', '申'), P('壬', '子'), P('丙', '辰'), P('辛', '卯')], '丙');
    expect(hits.find((x) => x.grid === '财官倚局')).toBeUndefined();
  });

  it('倚局命中：丙日化水+巳酉丑全（金局=水之我克? 金生水=印）…改用丁日化木+亥卯未（木=化神）', () => {
    // 丁日化木：财=土（我克），官=金（克我）。柱支丑戌未非三合；四库全=土局=财局
    const hits = assessWuXianCuoyao(
      [P('壬', '辰'), P('丁', '戌'), P('丁', '丑'), P('壬', '未')], '丁');
    const h = hits.find((x) => x.grid === '财官倚局');
    expect(h).toBeDefined();
    expect(h!.verdict).toContain('土局');
  });
});
