/**
 * B5402 —— 龙真伪「以穴辨之」停在条文调整前（evidence 最优 57 vs 候选表 73）
 *
 * 现场：`runYinExtendedAnalysis` 在 9.0pre 用当时的 `bestPoints[0].score` 生成
 * `dragonAuthenticity.tertiary.topScore`；随后五维条文重算把记录分从 57 改成 73，
 * 但 evidence 仍写「最优 57 分」，与候选表 73 矛盾。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { resolve } from 'node:path';
import { verdictDragonAuthenticity } from '../../src/engine/fengshui/yin/dragon_classify.ts';
import { analyzeYinHouse } from '../../src/engine/fengshui/yin/index.ts';

describe('B5402 龙真伪与记录分同源', () => {
  it('① 裁断函数本身使用传入的 topScore', () => {
    const v = verdictDragonAuthenticity(
      { type: '潜龙入首', confidence: 0.65 },
      null,
      { candidateCount: 5, topScore: 73 },
    );
    expect(v.tertiary?.topScore).toBe(73);
    expect(v.evidence).toContain('最优 73 分');
  });

  it('② index.ts 在条文重算后重新裁断，且用 bestPoints[0].score', () => {
    const src = fs.readFileSync(resolve(import.meta.dirname, '../../src/engine/fengshui/yin/index.ts'), 'utf8');
    const pass = src.indexOf('passageAdjustedScore = topPoint.score;');
    const re = src.indexOf('extendedAnalysis.dragonAuthenticity = verdictDragonAuthenticity(');
    expect(pass).toBeGreaterThan(-1);
    expect(re).toBeGreaterThan(pass);
    expect(src.slice(re, re + 420)).toContain('topScore: bestPoints[0]?.score');
  });

  it('③ 旧报告样本确实存在 57 vs 73 的错位（现场留证）', () => {
    const ev = 'docs/evidence/_tmp_b4235_report_with_buildings.json';
    if (!fs.existsSync(ev)) return;
    const d = JSON.parse(fs.readFileSync(ev, 'utf8')).report.results[0].details;
    const da = d.dragonAuthenticity;
    if (!da?.tertiary || !d.bestPoints?.[0]) return;
    // 修复前样本：tertiary.topScore=57，bestPoints[0].score=73；本断言只证明现场存在错位
    expect(da.tertiary.topScore).not.toBe(d.bestPoints[0].score);
    expect(da.evidence).toContain(`最优 ${Math.round(da.tertiary.topScore)} 分`);
  });

  it('④ 真算：龙真伪 tertiary.topScore 与候选表首项记录分一致', async () => {
    const r: any = await analyzeYinHouse({ latitude: 34.6183, longitude: 112.4583, facing: 180, searchRadiusKm: 1 } as never);
    const d = r.results?.[0]?.details;
    const da = d?.dragonAuthenticity;
    const top = d?.bestPoints?.[0];
    if (!da?.tertiary || !top) return;
    expect(da.tertiary.topScore).toBe(top.score);
    expect(da.evidence).toContain(`最优 ${Math.round(top.score)} 分`);
  }, 240000);
});
