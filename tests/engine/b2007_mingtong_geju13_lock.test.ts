/**
 * B2007 锁：明通赋·格局十三篇批——5 判据实装（子遥巳/専食合禄/正冲禄马/丑遥巳/倒冲禄马）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessMingTongGeJu13 } from '../../src/engine/bazi/bazi_mingtong_geju13.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2007 明通赋格局十三篇批锁', () => {
  it('0.1 语证：格局十三篇引语逐字在语料', () => {
    expect(corpus).toContain('甲子日逢子时没庚辛申酉丑午谓之禄马飞来');
    expect(corpus).toContain('时逢戊日无甲丙卯寅午丁名曰食神明旺');
    expect(corpus).toContain('庚壬子冲午禄切忌丙丁');
    expect(corpus).toContain('辛癸丑合巳宫须嫌子巳');
    expect(corpus).toContain('丙午丁巳准此最忌刑冲');
  });
  it('0.2 台账 B2007 条目已登记', () => {
    expect(ledger).toContain('B2007（五百六十二');
  });
  it('1.1 子遥巳：甲子日+子时+无填实', () => {
    const r = assessMingTongGeJu13(
      [
        { gan: '甲', zhi: '子' },
        { gan: '甲', zhi: '戌' },
        { gan: '甲', zhi: '子' },
        { gan: '甲', zhi: '子' },
      ],
      '甲', '戌',
    );
    expect(r.hits.find((h) => h.rank === '子遥巳')).toBeDefined();
  });
  it('1.2 専食合禄：戊日+庚申时', () => {
    const r = assessMingTongGeJu13(
      [
        { gan: '壬', zhi: '戌' },
        { gan: '壬', zhi: '戌' },
        { gan: '戊', zhi: '辰' },
        { gan: '庚', zhi: '申' },
      ],
      '戊', '戌',
    );
    expect(r.hits.find((h) => h.rank === '専食合禄')).toBeDefined();
  });
  it('1.3 正冲禄马：壬日+子≥2+无午丙丁', () => {
    const r = assessMingTongGeJu13(
      [
        { gan: '庚', zhi: '子' },
        { gan: '壬', zhi: '子' },
        { gan: '壬', zhi: '子' },
        { gan: '庚', zhi: '子' },
      ],
      '壬', '子',
    );
    expect(r.hits.find((h) => h.rank === '正冲禄马')).toBeDefined();
  });
  it('1.4 丑遥巳：辛日+丑≥2+无巳子', () => {
    const r = assessMingTongGeJu13(
      [
        { gan: '辛', zhi: '丑' },
        { gan: '己', zhi: '丑' },
        { gan: '辛', zhi: '丑' },
        { gan: '己', zhi: '丑' },
      ],
      '辛', '丑',
    );
    expect(r.hits.find((h) => h.rank === '丑遥巳')).toBeDefined();
  });
  it('1.5 倒冲禄马：丙日+午≥2+无辰', () => {
    const r = assessMingTongGeJu13(
      [
        { gan: '甲', zhi: '午' },
        { gan: '庚', zhi: '午' },
        { gan: '丙', zhi: '午' },
        { gan: '甲', zhi: '午' },
      ],
      '丙', '午',
    );
    expect(r.hits.find((h) => h.rank === '倒冲禄马')).toBeDefined();
  });
  it('1.6 summary 5 条+接线', () => {
    const r = assessMingTongGeJu13(
      [
        { gan: '甲', zhi: '子' },
        { gan: '甲', zhi: '戌' },
        { gan: '甲', zhi: '子' },
        { gan: '甲', zhi: '子' },
      ],
      '甲', '戌',
    );
    expect(r.summary!.split('/').length).toBe(5);
    expect(reportSrc).toContain('assessMingTongGeJu13');
    expect(reportSrc).toContain('【三命通会·明通赋·格局十三篇·');
  });
});
