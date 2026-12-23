/**
 * B3210 锁：命海全编卷六·十二宫长生歌诀对拍 8 判（bazi_changsheng_ge.ts）
 * 语证：minghai_quanbian_juan6.txt @7757-8300（論定長生→論定胎養全段照录）。
 * 口径：日主×日支/时支十二长生位（getTwelveChangsheng 单源）；注记级不评分；女命沐浴分支。
 * 甲干行地（顺行）：亥长生/子沐浴/丑冠带/寅临官/卯帝旺/辰衰/巳病/午死/未墓/申绝/酉胎/戌养。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { assessChangshengGe } from '../../src/engine/bazi/bazi_changsheng_ge.ts';
import type { PillarLite } from '../../src/engine/bazi/bazi_wuxing_shidi.ts';

const P = (gan: string, zhi: string): PillarLite => ({ gan, zhi });
// 甲子年 丙子月 甲子日 甲子时 → 时支子=沐浴
const BATH_CHART = [P('甲', '子'), P('丙', '子'), P('甲', '子'), P('甲', '子')];
// 甲辰年 丙寅月 甲寅日 丁卯时 → 日支寅临官+时支卯帝旺=两相逢域
const GUANWANG_CHART = [P('甲', '辰'), P('丙', '寅'), P('甲', '寅'), P('丁', '卯')];
// 甲子年 甲戌月 甲戌日 甲戌时 → 时日支戌=养（胎养域）
const TAIYANG_CHART = [P('甲', '子'), P('甲', '戌'), P('甲', '戌'), P('甲', '戌')];
// 甲子年 甲戌月 甲戌日 甲辰时 → 日支戌养+时支辰衰（衰病死域+天乙丑未不在→无救语）
const SHUAI_CHART = [P('甲', '子'), P('甲', '戌'), P('甲', '戌'), P('甲', '辰')];
// 甲子年 癸未月 甲申日 甲申时 → 日时支申=绝（胞胎域）
const BAO_CHART = [P('甲', '子'), P('癸', '未'), P('甲', '申'), P('甲', '申')];

describe('b3210 命海卷六十二宫长生歌诀锁', () => {
  it('锁1: 长生歌——日/时支逢长生出注记（甲日亥支）', () => {
    const chart = [P('甲', '子'), P('丙', '子'), P('甲', '亥'), P('甲', '子')];
    const r = assessChangshengGe(chart, '甲');
    const hit = r.hits.find(h => h.rank === '长生');
    expect(hit, JSON.stringify(r)).toBeTruthy();
    expect(hit!.quote).toContain('長生管取命長榮');
    expect(hit!.verdict).toContain('命長榮');
  });

  it('锁2: 沐浴歌——男命孤独语+女命别离分支语', () => {
    const male = assessChangshengGe(BATH_CHART, '甲', false);
    expect(male.hits.filter(h => h.rank === '沐浴').length).toBeGreaterThan(0);
    expect(male.hits[0].verdict).toContain('男人值此應孤獨');
    const female = assessChangshengGe(BATH_CHART, '甲', true);
    expect(female.hits[0].verdict).toContain('女命逢之定别離');
    expect(female.hits[0].verdict).toContain('破敗兩三家不足');
  });

  it('锁3: 临官帝旺歌——两相逢域（日寅时卯）双支注记', () => {
    const r = assessChangshengGe(GUANWANG_CHART, '甲');
    const hits = r.hits.filter(h => h.rank === '临官帝旺');
    expect(hits.length).toBe(2);
    expect(hits[0].quote).toContain('臨官帝旺最爲奇');
    expect(hits[0].verdict).toContain('黄甲脱麻衣');
  });

  it('锁4: 墓库歌——日支未逢墓（甲日）积穀拘财语', () => {
    const chart = [P('甲', '子'), P('辛', '未'), P('甲', '未'), P('甲', '子')];
    const r = assessChangshengGe(chart, '甲');
    const hit = r.hits.find(h => h.rank === '墓库');
    expect(hit).toBeTruthy();
    expect(hit!.quote).toContain('積穀拘財難計數');
  });

  it('锁5: 胎养歌——半凶半吉中性判（日时支戌养）', () => {
    const r = assessChangshengGe(TAIYANG_CHART, '甲');
    const hits = r.hits.filter(h => h.rank === '胎养');
    expect(hits.length).toBe(2);
    expect(hits[0].verdict).toContain('半凶半吉兩相當');
  });

  it('锁6: 衰病死歌——辰衰+吉神豁免语（天乙丑未不在柱→无救语反断）', () => {
    const r = assessChangshengGe(SHUAI_CHART, '甲');
    const hit = r.hits.find(h => h.rank === '衰病死');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).not.toContain('吉神來救');
    expect(hit!.quote).toContain('納音衰病死重逢');
  });

  it('锁7: 胞胞胎养歌——申绝胞胎判据', () => {
    const r = assessChangshengGe(BAO_CHART, '甲');
    const hit = r.hits.find(h => h.rank === '胞胎');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('絶中逢旺少人知');
  });

  it('锁8: summary 汇总+接线锚+语证锚', () => {
    const r = assessChangshengGe(GUANWANG_CHART, '甲');
    expect(r.summary).toContain('临官帝旺');
    const src = readFileSync(join(__dirname, '../../src/engine/bazi/bazi_comprehensive_report.ts'), 'utf-8');
    expect(src).toContain('assessChangshengGe(shidiPillars');
    expect(src).toContain('【命海全编·${cg.rank}歌·${cg.pillar}】');
    const corpus = readFileSync(join(__dirname, '../../docs/gj/txt/minghai_quanbian_juan6.txt'), 'utf-8');
    expect(corpus).toContain('長生管取命長榮');
    expect(corpus).toContain('頭男頭女須防哭');
  });
});
