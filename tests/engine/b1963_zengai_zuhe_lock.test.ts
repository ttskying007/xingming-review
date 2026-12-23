/**
 * B1963 锁：憎爱赋·组合篇第 4 批——6 判据实装（flat @400763 段）
 * 语证：「或生煞局之中文高武显或居冠带之下业大才竒…若己未见甲子为祥壬辰见丁巳为瑞
 * 壬子丙午主风光儒雅之人辛酉丙申乃俊秀荣华之士阴阳全凭纯美造化最喜相生」
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessZengAiZuHe } from '../../src/engine/bazi/bazi_zengai_zuhe.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B1963 憎爱赋组合篇锁', () => {
  it('0.1 语证：组合篇引语逐字在语料', () => {
    expect(corpus).toContain('或生煞局之中文高武显或居冠带之下业大才竒');
    expect(corpus).toContain('若己未见甲子为祥壬辰见丁巳为瑞壬子丙午主风光儒雅之人辛酉丙申乃俊秀荣华之士');
  });

  it('0.2 台账 B1963 条目已登记', () => {
    expect(ledger).toContain('B1963（五百一十八');
  });

  it('1.1 煞局文高武显：甲日申月（月柱壬申）煞当令+丙食神透（戊辰 壬申 甲子 丙寅）', () => {
    const r = assessZengAiZuHe(
      [
        { gan: '戊', zhi: '辰' },
        { gan: '壬', zhi: '申' },
        { gan: '甲', zhi: '子' },
        { gan: '丙', zhi: '寅' },
      ],
      '甲', '申',
    );
    expect(r.hits.find((h) => h.rank === '煞局文高武显')).toBeDefined();
    expect(r.hits.find((h) => h.rank === '冠带业大才竒')).toBeDefined();
  });

  it('1.2 己未见甲子为祥（己未 甲子 丙寅 戊辰）', () => {
    const r = assessZengAiZuHe(
      [
        { gan: '己', zhi: '未' },
        { gan: '甲', zhi: '子' },
        { gan: '丙', zhi: '寅' },
        { gan: '戊', zhi: '辰' },
      ],
      '丙', '未',
    );
    expect(r.hits.find((h) => h.rank === '己未见甲子为祥')).toBeDefined();
  });

  it('1.3 壬辰见丁巳为瑞（壬辰 丁巳 甲午 丙寅）', () => {
    const r = assessZengAiZuHe(
      [
        { gan: '壬', zhi: '辰' },
        { gan: '丁', zhi: '巳' },
        { gan: '甲', zhi: '午' },
        { gan: '丙', zhi: '寅' },
      ],
      '甲', '巳',
    );
    expect(r.hits.find((h) => h.rank === '壬辰见丁巳为瑞')).toBeDefined();
  });

  it('1.4 壬子丙午主风光儒雅（壬子 丙午 甲辰 戊戌）', () => {
    const r = assessZengAiZuHe(
      [
        { gan: '壬', zhi: '子' },
        { gan: '丙', zhi: '午' },
        { gan: '甲', zhi: '辰' },
        { gan: '戊', zhi: '戌' },
      ],
      '甲', '子',
    );
    expect(r.hits.find((h) => h.rank === '壬子丙午主风光儒雅')).toBeDefined();
  });

  it('1.5 辛酉丙申乃俊秀荣华（辛酉 丙申 甲寅 乙亥）', () => {
    const r = assessZengAiZuHe(
      [
        { gan: '辛', zhi: '酉' },
        { gan: '丙', zhi: '申' },
        { gan: '甲', zhi: '寅' },
        { gan: '乙', zhi: '亥' },
      ],
      '甲', '申',
    );
    expect(r.hits.find((h) => h.rank === '辛酉丙申乃俊秀荣华')).toBeDefined();
  });

  it('1.6 summary 6 条+接线', () => {
    const r = assessZengAiZuHe(
      [
        { gan: '戊', zhi: '辰' },
        { gan: '壬', zhi: '申' },
        { gan: '甲', zhi: '子' },
        { gan: '丙', zhi: '寅' },
      ],
      '甲', '申',
    );
    expect(r.summary!.split('/').length).toBe(6);
    expect(reportSrc).toContain('assessZengAiZuHe');
    expect(reportSrc).toContain('【三命通会·憎爱赋·组合篇·');
  });
});
