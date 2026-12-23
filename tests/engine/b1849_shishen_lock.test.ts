// B1849 三命通会·论食神 锁测试（主体 7 线 + 外格 3）
import { describe, it, expect } from 'vitest';
import { assessShiShen } from '../../src/engine/bazi/bazi_shishen_lun';

const P = (g: string, z: string) => ({ gan: g, zhi: z });

describe('B1849 论食神·外格', () => {
  it('専食合禄：戊日庚申时，无甲丙卯寅', () => {
    const r = assessShiShen([P('壬', '戌'), P('壬', '戌'), P('戊', '午'), P('庚', '申')], '戊', '戌');
    expect(r?.grid).toBe('専食合禄');
    expect(r?.verdict).toContain('虚合卯中乙木');
  });

  it('専食合禄反例：甲透坏格→不入', () => {
    const r = assessShiShen([P('甲', '戌'), P('壬', '戌'), P('戊', '午'), P('庚', '申')], '戊', '戌');
    expect(r?.grid).not.toBe('専食合禄');
  });

  it('専印合禄：癸日庚申时，无戊己午丙寅', () => {
    const r = assessShiShen([P('辛', '丑'), P('辛', '丑'), P('癸', '未'), P('庚', '申')], '癸', '丑');
    expect(r?.grid).toBe('専印合禄');
    expect(r?.verdict).toContain('虚合巳中戊土');
  });

  it('専印合禄反例：丙尅庚→不入', () => {
    const r = assessShiShen([P('丙', '寅'), P('辛', '丑'), P('癸', '未'), P('庚', '申')], '癸', '丑');
    expect(r?.grid).not.toBe('専印合禄');
  });

  it('天厨禄：甲日食丙透+巳禄支全见', () => {
    const r = assessShiShen([P('辛', '巳'), P('丙', '寅'), P('甲', '午'), P('庚', '午')], '甲', '寅');
    expect(r?.grid).toBe('天厨禄');
    expect(r?.verdict).toContain('食神位上就见禄');
  });

  it('天厨禄反例：有丙无巳（干支不全）→不入', () => {
    const r = assessShiShen([P('辛', '未'), P('丙', '寅'), P('甲', '午'), P('庚', '午')], '甲', '寅');
    expect(r?.grid).not.toBe('天厨禄');
  });
});

describe('B1849 论食神·主纲', () => {
  it('T4 食多散气：食神重见（二丙透）→散气/变伤官', () => {
    const r = assessShiShen([P('丙', '寅'), P('丙', '子'), P('甲', '戌'), P('庚', '午')], '甲', '子');
    expect(r?.verdict).toContain('散气');
    expect(r?.verdict).toContain('令人少子');
  });

  it('T1 倒食：甲日丙食透+壬枭透→逢枭不贫则夭', () => {
    const r = assessShiShen([P('壬', '申'), P('丙', '子'), P('甲', '辰'), P('辛', '未')], '甲', '子');
    expect(r?.verdict).toContain('倒食');
    expect(r?.verdict).toContain('不贫则夭');
  });

  it('T5 食神制煞：甲日丙食+庚煞透→煞被食制', () => {
    const r = assessShiShen([P('庚', '午'), P('丙', '子'), P('甲', '辰'), P('乙', '亥')], '甲', '子');
    expect(r?.verdict).toContain('制煞');
    expect(r?.verdict).toContain('煞被食制');
  });

  it('T5b 食神生财：甲日丙食+戊偏财透→天禄自然之财', () => {
    const r = assessShiShen([P('戊', '辰'), P('丙', '子'), P('甲', '辰'), P('乙', '亥')], '甲', '子');
    expect(r?.verdict).toContain('生财');
    expect(r?.verdict).toContain('天禄自然之财');
  });

  it('T3 阳日纯粹：甲日一位丙食、无枭煞财印→暗合官星', () => {
    const r = assessShiShen([P('辛', '未'), P('丙', '子'), P('甲', '辰'), P('乙', '亥')], '甲', '子');
    expect(r?.verdict).toContain('暗合官星');
    expect(r?.verdict).toContain('富而有夀');
  });

  it('T3b 阴日纯粹：乙日一位丁食→暗合正印', () => {
    const r = assessShiShen([P('庚', '辰'), P('丁', '丑'), P('乙', '未'), P('丙', '戌')], '乙', '丑');
    expect(r?.verdict).toContain('暗合正印');
  });

  it('T2 月令生旺：食神不透但月令禄地→生旺线', () => {
    const r = assessShiShen([P('辛', '未'), P('庚', '寅'), P('甲', '辰'), P('乙', '亥')], '甲', '寅');
    expect(r?.verdict).toContain('月令生旺');
    expect(r?.verdict).toContain('胜似财官');
  });

  it('fallback：食神不透+月令非生旺地→null', () => {
    const r = assessShiShen([P('辛', '未'), P('庚', '申'), P('甲', '辰'), P('乙', '亥')], '甲', '申');
    expect(r).toBeNull();
  });
});
