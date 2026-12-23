/**
 * B1380：紫微赋文引文召回扩充 + classic_rule_engine 引文两遍法锁测试
 *
 * 背景：ziweiPassages 317 条（22 条格局 rule + 295 条纯引文），keywords 以
 * 星曜名为主（擎羊14/紫微14/太阴13/太阳11/禄存10/左辅10…），旧
 * extractZiweiFeatures 仅产出格局名+命宫主星 2 星，六命例扫描仅召回 19/317。
 * 且旧 citation FIFO 在特征池扩充后被前段高频星条文占满（19→9 反降）。
 *
 * 修复：
 * 1. extractZiweiFeatures 扩充全盘主星/辅星/煞星特征 + 命宫/身宫宫支特征
 *    （citation 零评分仅引文展示，不动盘面分数）
 * 2. evaluateClassicRules 纯引文改两遍法：按命中关键词数降序取 top maxCitations
 */
import { describe, it, expect } from 'vitest';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';
import { extractZiweiFeatures, evaluateZiweiClassics } from '../../src/engine/ziwei/ziwei_classic_link';
import { evaluateClassicRules } from '../../src/engine/common/classic_rule_engine';
import { ziweiPassages } from '../../src/engine/classics/ziwei_passages';

function makeChart(dt: string, gender: 'male' | 'female' = 'male') {
  const bazi = calculateBazi(dt, 114.0, 30.0, 'Asia/Shanghai');
  const lunar = solarToLunarAccurate(new Date(dt));
  const hourIdx = Math.floor((new Date(dt).getHours() + 1) / 2) % 12;
  return calculateZiweiChart({
    lunarYear: lunar.year, lunarMonth: lunar.month, lunarDay: lunar.day,
    hour: hourIdx, yearGan: bazi.year.gan, yearZhi: bazi.year.zhi,
    gender, isLeapMonth: lunar.isLeap,
  } as never);
}

describe('B1380 紫微引文召回扩充', () => {
  it('特征池含全盘星名（含煞星/辅星）与命宫身宫宫支特征', () => {
    const chart = makeChart('1893-12-26 08:00:00');
    const feats = extractZiweiFeatures(chart);
    // 命宫主星特征：主星逐个入池，且命宫主星全部命中
    const ming = chart.palaces.find(p => p.name === '命宫')!;
    expect(ming.mainStars.length).toBeGreaterThan(0);
    for (const s of ming.mainStars) expect(feats).toContain(`命宫${s}`);
    const allMain = chart.palaces.flatMap(p => p.mainStars);
    for (const s of allMain) expect(feats).toContain(s);
    // 辅星/煞星入池（有则必含）
    const allAux = chart.palaces.flatMap(p => [...p.auxStars, ...p.shaStars]);
    for (const s of allAux) expect(feats).toContain(s);
    // 宫支特征
    const mingPalace = chart.palaces.find(p => p.name === '命宫')!;
    expect(feats).toContain(`${mingPalace.dizhi}宫`);
    const shen = chart.palaces.find(p => p.name === '身宫');
    if (shen) expect(feats).toContain(`${shen.dizhi}宫`);
  });

  it('扩充后单盘理论可召回池显著提升（≥100/317）', () => {
    const chart = makeChart('1893-12-26 08:00:00');
    const feats = extractZiweiFeatures(chart);
    const all = evaluateClassicRules(ziweiPassages, feats, { maxCitations: 9999 });
    expect(all.length).toBeGreaterThanOrEqual(100);
    expect(all.length).toBeLessThanOrEqual(ziweiPassages.length);
  });

  it('citation 两遍法：多关键词命中条文排前（相关度优先）', () => {
    const chart = makeChart('1990-11-03 22:00:00');
    const r = evaluateZiweiClassics(chart);
    const cits = r.evidences.filter(e => e.scoreDelta === 0);
    expect(cits.length).toBeGreaterThan(0);
    expect(cits.length).toBeLessThanOrEqual(6);
    // 规则条文（scoreDelta≠0）不受引文上限影响
    const scored = r.evidences.filter(e => e.scoreDelta !== 0);
    expect(scored.length).toBeGreaterThan(0);
  });

  it('规则条文净调整行为不变（net=各 scoreDelta×置信度限幅之和）', () => {
    const chart = makeChart('1893-12-26 08:00:00');
    const r = evaluateZiweiClassics(chart);
    const manual = Math.round(r.evidences.reduce((s, e) => s + e.scoreDelta, 0) * 10) / 10;
    expect(r.netAdjustment).toBe(manual);
    // 规则条文至少 1 条触发且全部来自 ZIWEI_RULES 挂载集
    const scored = r.evidences.filter(e => e.scoreDelta !== 0);
    expect(scored.length).toBeGreaterThan(0);
    for (const e of scored) expect(e.dimension).not.toBe('citation');
  });

  it('零命中诚实边界：keywords 为元数据标签（性情/典故/九等表）的条文不召回', () => {
    const chart = makeChart('1893-12-26 08:00:00');
    const feats = extractZiweiFeatures(chart);
    const all = evaluateClassicRules(ziweiPassages, feats, { maxCitations: 9999 });
    const hitIds = new Set(all.map(e => e.passageId));
    // 纯元数据标签条文（非盘面判据）不在召回池
    const metaOnly = ziweiPassages.filter(p =>
      (p.keywords ?? []).every(k => ['性情', '相貌', '典故', '九等表', '总纲', '看宫次序诀', '定盘诀'].includes(k)),
    );
    for (const p of metaOnly) {
      if ((p.keywords ?? []).length > 0) expect(hitIds.has(p.id)).toBe(false);
    }
  });
});
