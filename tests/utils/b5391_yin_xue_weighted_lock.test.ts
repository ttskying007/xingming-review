/**
 * B5391 —— 阴宅候选穴位表「加权分」列大量显示「—」，而分数构成里有 weightedBase
 *
 * 现场（真报告）：#1 rawWeightedScore=73；#2–#5 没有 rawWeightedScore，
 * 但 `scoreExplanation.weightedBase` 分别为 64/63/70/65。B5383 的表只读前者 ⇒ 后四行「—」。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildFengshuiSectionBlocks } from '../../src/utils/report_section_content.ts';
import { getSectionsByCategory } from '../../src/components/report/v2/section_registry.ts';

const section = getSectionsByCategory('yin').find((s) => s.id === 'yin_xueScore')!;
const build = (data: unknown) => buildFengshuiSectionBlocks({ type: 'yin', data, sections: [section] })[0].bodyHtml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

describe('B5391 阴宅候选穴位加权分', () => {
  it('① rawWeightedScore 缺失时回退 scoreExplanation.weightedBase', () => {
    const html = build({ results: [{ details: { bestPoints: [
      { score: 73, rawWeightedScore: 73, guaPosition: '艮', notes: 'a' },
      { score: 56, scoreExplanation: { weightedBase: 64 }, guaPosition: '巽', notes: 'b' },
    ] } }] });
    expect(html).toContain('#1 73 — 艮');
    expect(html).toContain('#2 56 64 巽');
  });

  it('② 真报告 #2–#5 的加权分不再是「—」', () => {
    const ev = 'docs/evidence/_tmp_b4235_report_with_buildings.json';
    if (!fs.existsSync(ev)) return;
    const report = JSON.parse(fs.readFileSync(ev, 'utf8')).report;
    const html = build(report);
    expect(html).toContain('#2 56 64 巽');
    expect(html).toContain('#3 55 63 巽');
    expect(html).toContain('#4 54 70 艮');
    expect(html).toContain('#5 49 65 艮');
  });
});
