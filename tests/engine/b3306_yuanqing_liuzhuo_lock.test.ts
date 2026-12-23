import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { assessYuanQingLiuZhuo } from '../../src/engine/bazi/bazi_yuanqing_liuzhuo.ts';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine.ts';
import { calculateBaziScoring } from '../../src/engine/bazi/bazi_scoring.ts';
import { generateComprehensiveReport } from '../../src/engine/bazi/bazi_comprehensive_report.ts';
import type { PillarLite } from '../../src/engine/bazi/bazi_wuxing_shidi.ts';

/**
 * B3306 — 《三命通会》卷六「源清流浊 / 源浊流清」装机锁
 *
 * 语证（docs/gj/txt/sanming_tonghui.txt 卷六）：
 *   「源清流浊：天干用神年月通气生旺得助，日时引日主用神无力或衰败死絶之地，
 *    或早年运吉后运无气，必主晚年孤穷。」
 *   「源浊流清：年月财官用神败絶或空亡早年艰苦，日时却引财官用神生旺之地，
 *    必主中末荣华……月令力轻，日时引旺，故主先贫后富。」
 *
 * 口径：「源」=年月、「流」=日时；「见用神」=干/支本气同用神或支本气生用神；
 * 「引枯/引旺」按诗「年月生旺日时枯」「日时生旺过年月」取**日时俱至**（两支皆中）。
 * 标定：初版「日时任一枯/旺」在 60 例抽样命中 50%（滥报），收紧为「日时俱至」后 20%。
 */

const P = (gan: string, zhi: string): PillarLite => ({ gan, zhi });

describe('B3306 源清流浊 / 源浊流清', () => {
  it('锁1：语料锚（两段原文逐字在位）', () => {
    const corpus = readFileSync(join(__dirname, '../../docs/gj/txt/sanming_tonghui.txt'), 'utf-8');
    // 语料为竖排转换文本，「源清流浊」「源浊流清」标题与正文之间带换行
    expect(corpus).toContain('源清流浊');
    expect(corpus).toContain('天干用神年月通气生旺得助日时引日主用神无力或衰败死絶之地');
    expect(corpus).toContain('必主晚年孤穷');
    expect(corpus).toContain('源浊流清');
    expect(corpus).toContain('年月财官用神败絶或空亡早年艰苦日时却引财官用神生旺之地必主中末荣华');
    expect(corpus).toContain('月令力轻日时引旺故主先贫后富');
  });

  it('锁2：源清流浊——年月见用神、日时俱枯（午死/巳病）', () => {
    const hit = assessYuanQingLiuZhuo(
      [P('甲', '寅'), P('乙', '卯'), P('丙', '午'), P('丁', '巳')], '丙', '木', [],
    );
    expect(hit).toHaveLength(1);
    expect(hit[0].grid).toBe('源清流浊');
    expect(hit[0].verdict).toContain('晚年孤穷');
  });

  it('锁3：源清流浊负例——日时只一支枯（午死/戌胎）不注', () => {
    const hit = assessYuanQingLiuZhuo(
      [P('甲', '寅'), P('乙', '卯'), P('丙', '午'), P('甲', '戌')], '丙', '木', [],
    );
    expect(hit).toHaveLength(0);
  });

  it('锁4：源浊流清——年月不见用神、日时俱旺（寅临官/卯帝旺）', () => {
    const hit = assessYuanQingLiuZhuo(
      [P('庚', '申'), P('辛', '酉'), P('甲', '寅'), P('乙', '卯')], '甲', '木', [],
    );
    expect(hit).toHaveLength(1);
    expect(hit[0].grid).toBe('源浊流清');
    expect(hit[0].verdict).toContain('先贫后富');
  });

  it('锁5：源浊流清——年月用神落旬空（己亥/乙亥，日柱甲子空戌亥）+日时俱旺', () => {
    const hit = assessYuanQingLiuZhuo(
      [P('己', '亥'), P('乙', '亥'), P('甲', '子'), P('乙', '亥')], '甲', '水', ['戌', '亥'],
    );
    expect(hit).toHaveLength(1);
    expect(hit[0].grid).toBe('源浊流清');
    expect(hit[0].verdict).toContain('落旬空');
  });

  it('锁6：无命中不注（年月见用神且日时亦见——源流俱通）', () => {
    const hit = assessYuanQingLiuZhuo(
      [P('甲', '寅'), P('乙', '卯'), P('甲', '子'), P('乙', '亥')], '甲', '木', [],
    );
    expect(hit).toHaveLength(0);
  });

  it('锁7：接线——综合报告 yongshenAnalysis.yuanQingLiuZhuo 透出（2001 例用神火=源清流浊）', () => {
    const chart = calculateBazi('2001-07-19 14:00:00', 116.4, 39.9, 'Asia/Shanghai', '女', false);
    const report = generateComprehensiveReport(chart, calculateBaziScoring(chart));
    const out = report.yongshenAnalysis.yuanQingLiuZhuo ?? [];
    expect(out.some((t) => t.startsWith('源清流浊'))).toBe(true);
    // 无命中例（1975 例用神金，日时未俱枯/俱旺）→ 字段缺省
    const chart2 = calculateBazi('1975-11-02 05:30:00', 116.4, 39.9, 'Asia/Shanghai', '男', false);
    const report2 = generateComprehensiveReport(chart2, calculateBaziScoring(chart2));
    expect(report2.yongshenAnalysis.yuanQingLiuZhuo).toBeUndefined();
  });

  it('锁8：UI 消费锚 + 纯注记红线 + 同名异义登记', () => {
    const panel = readFileSync(join(__dirname, '../../src/components/panels/ComprehensiveReportPanel.tsx'), 'utf-8');
    expect(panel).toContain('yongshenAnalysis.yuanQingLiuZhuo');
    expect(panel).toContain('【源流】');
    const src = readFileSync(join(__dirname, '../../src/engine/bazi/bazi_yuanqing_liuzhuo.ts'), 'utf-8');
    expect(src).not.toContain('score +=');
    expect(src).not.toContain('score -=');
    // 与《兰台妙选》「源清流浊，天乙星嗔」（同名异义）并存登记
    expect(src).toContain('同名异义');
    expect(src).toContain('bazi_miaoxuan_geju');
  });
});
