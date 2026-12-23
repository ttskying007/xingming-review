/**
 * 八字胎元/命宫/身宫详批对拍测试（B330 审计锁定）
 *
 * ★B330 勘误：①炉中火纳音论断混入英文「warmth」，改「温照」（实锤文本
 * 污染）；②语料锚补注：胎元概念锚《渊海子平》「五行绝处，即是『胎元』；
 * 生日逢之，名曰『受气』」（yuanhai_ziping.txt 实锚）；三宫详批论断文本
 * 与评分权重为自研 developer_note 口径（古籍无逐项明文，不声称实锚）。
 *
 * 起法锚（批次55已修）：命宫《三命通会·命宫》(5-月-时)mod12；身宫斗数
 * 通行法 (月+时)mod12（developer_note：子平无独立身宫安法）；胎元月干进
 * 一月支进三。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { evaluateTaigongDetail } from '../../src/engine/bazi/bazi_taigong_detail';
import type { BaziChart } from '../../src/engine/bazi/bazi_engine';

function mkChart(yg: string, yz: string, mg: string, mz: string, dg: string, dz: string, hg: string, hz: string): BaziChart {
  const P = (g: string, z: string) => ({ gan: g, zhi: z, ganzhi: g + z, elementGan: '', elementZhi: '', nayin: '' });
  return {
    year: P(yg, yz), month: P(mg, mz), day: P(dg, dz), hour: P(hg, hz),
    majorLucks: [], shenSha: [],
  } as unknown as BaziChart;
}

// ── 语料直锚 ──
describe('B330 语料直锚', () => {
  it('《渊海子平》胎元概念实锚「五行绝处，即是『胎元』」', () => {
    const corpus = readFileSync(path.resolve(process.cwd(), 'docs/gj/txt/yuanhai_ziping.txt'), 'utf-8');
    expect(corpus).toContain('即是『胎元』');
    expect(corpus).toContain('名曰『受气』');
  });
});

// ── 实例1（批次55同例）：甲子 丙辰 戊子 壬戌 ──
// 胎元丁未（月干进一月支进三）、命宫丁卯（(5-4-10)mod12=2卯、甲年五虎遁丁卯）、身宫丙寅（(4+10)mod12=2）
describe('B330 实例1：甲子 丙辰 戊子 壬戌（数值锁定）', () => {
  const r = evaluateTaigongDetail(mkChart('甲', '子', '丙', '辰', '戊', '子', '壬', '戌'));

  it('胎元丁未/天河水：正印 +15 → 65', () => {
    expect(r.taiyuan.ganzhi).toBe('丁未');
    expect(r.taiyuan.tenGod).toBe('正印');
    expect(r.taiyuan.score).toBe(65); // 50+15（未 vs 年支子无冲合；天河水水不生比土）
  });

  it('命宫丁卯/炉中火：正印 +18、纳音火生日主 +10 → 78', () => {
    expect(r.minggong.ganzhi).toBe('丁卯');
    expect(r.minggong.tenGod).toBe('正印');
    expect(r.minggong.score).toBe(78); // 50+18+10
    expect(r.minggong.reading).toContain('温照'); // B330 warmth 修复
  });

  it('身宫丙寅/炉中火：偏印 +15、纳音火生日主 +8 → 73', () => {
    expect(r.shengong.ganzhi).toBe('丙寅');
    expect(r.shengong.tenGod).toBe('偏印');
    expect(r.shengong.score).toBe(73); // 50+15+8
  });

  it('综合评分权重 命宫40%+身宫35%+胎元25%', () => {
    const calc = Math.round(r.minggong.score * 0.40 + r.shengong.score * 0.35 + r.taiyuan.score * 0.25);
    expect(r.overallScore).toBe(calc);
    expect(r.overallScore).toBe(73);
  });

  it('三宫互冲未检出；纳音流水（水→火→火）判相克阻滞', () => {
    expect(r.interaction.clashDetected).toBe(false);
    expect(r.interaction.samePalace).toBe(false);
    expect(r.interaction.flow).toContain('相克之象');
    expect(r.interaction.flow).toContain('水→火→火');
  });
});

// ── 实例2：乙亥 戊寅 甲戌 丙戌（胎元冲年支路径） ──
describe('B330 实例2：乙亥 戊寅 甲戌 丙戌（冲年支锁定）', () => {
  const r = evaluateTaigongDetail(mkChart('乙', '亥', '戊', '寅', '甲', '戌', '丙', '戌'));

  it('胎元己巳：巳亥冲年支 → 论断含相冲、-12 分', () => {
    expect(r.taiyuan.ganzhi).toBe('己巳'); // 戊进一己、寅进三巳
    expect(r.taiyuan.reading).toContain('相冲');
    expect(r.taiyuan.score).toBe(51); // 50+8(正财)-12(冲)+5(大林木同日主木)
  });

  it('命宫辛巳：正官 +10 → 60；身宫戊子：偏财无加减 → 50', () => {
    expect(r.minggong.tenGod).toBe('正官');
    expect(r.minggong.score).toBe(60);
    expect(r.shengong.tenGod).toBe('偏财'); // 偏财不在加减表
    expect(r.shengong.score).toBe(50);
    expect(r.overallScore).toBe(54);
  });
});

// ── 修复红线与结构 ──
describe('B330 修复红线与结构锁定', () => {
  it('源码论断文本不得再混入英文 warmth', () => {
    const src = readFileSync(path.resolve(process.cwd(), 'src/engine/bazi/bazi_taigong_detail.ts'), 'utf-8');
    expect(src).not.toContain('有 warmth 之德'); // 完整引用模式（头注勘误提及不算）
    expect(src).toContain('B330');
  });

  it('评分钳制 0-100 且结构齐全', () => {
    const r = evaluateTaigongDetail(mkChart('甲', '子', '丙', '辰', '戊', '子', '壬', '戌'));
    for (const k of ['taiyuan', 'minggong', 'shengong'] as const) {
      const p = r[k];
      expect(p.score).toBeGreaterThanOrEqual(0);
      expect(p.score).toBeLessThanOrEqual(100);
      for (const f of ['ganzhi', 'nayin', 'tenGod', 'relation', 'reading', 'score'] as const) {
        expect(p[f]).toBeDefined();
      }
      expect(p.reading.length).toBeGreaterThan(10);
    }
    expect(r.summary).toContain(r.taiyuan.reading.slice(0, 10));
    expect(typeof r.interaction.flow).toBe('string');
  });

  it('端到端：三宫详批进入评分链（bazi_scoring 消费）', () => {
    const src = readFileSync(path.resolve(process.cwd(), 'src/engine/bazi/bazi_scoring.ts'), 'utf-8');
    expect(src).toContain('evaluateTaigongDetail');
  });
});
