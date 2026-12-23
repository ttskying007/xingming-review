/**
 * B4518 —— 候选穴「分数构成」必须与记录分**对得上**（此前 `scoreExplanation` 停在 evaluate 阶段）
 *
 * 现场（2026-11-17 真机）：面板显示「加权 67 -10（向不合龙） = 57（记录分 75）」——`final 57` 是旧值，
 * 而 `score` 已被条文重算成 75；其余候选更糟：`score=40` 而 `final=62` 且**没有 floor**。
 *
 * 处置：①主穴重算后同步 `adjustments/final/floor`（B4518）；②**投影时**给所有 `score < final` 的穴补 `floor`（B4518b）。
 * 恒等式（锁）：`weightedBase + Σadjustments === final`；`floor` 存在 ⇒ `floor.to === score`；无 floor ⇒ `final === score`。
 */
import { describe, it, expect } from 'vitest';
import { analyzeYinHouse } from '../../src/engine/fengshui/yin/index';

const cases: Array<[number, number, string]> = [[34.3814, 109.2542, '秦始皇陵'], [34.6126, 112.4786, '关林']];

describe('B4518 阴宅分构成一致性', () => {
  it('① 每个候选穴：构成求和 = final，且 floor.to = score（无 floor 则 final = score）', async () => {
    for (const [lat, lng, name] of cases) {
      const r: any = await analyzeYinHouse({ latitude: lat, longitude: lng, facing: 180, searchRadiusKm: 1 } as never);
      const pts = r.results?.[0]?.details?.bestPoints ?? [];
      expect(pts.length, name).toBeGreaterThan(0);
      for (const [i, p] of pts.entries()) {
        const e = p.scoreExplanation;
        if (!e) continue;
        const sum = Math.round((e.weightedBase + (e.adjustments ?? []).reduce((s: number, a: any) => s + a.points, 0)) * 10) / 10;
        expect(sum, `${name} #${i + 1} 构成求和`).toBeCloseTo(e.final, 5);
        if (e.floor) expect(e.floor.to, `${name} #${i + 1} floor.to 应等于记录分`).toBe(p.score);
        else expect(e.final, `${name} #${i + 1} 无降档时 final 应等于记录分`).toBe(p.score);
      }
    }
  }, 240000);

  it('② 主穴被否决时 floor.reason 必须有内容（不许空字符串）', async () => {
    const r: any = await analyzeYinHouse({ latitude: 34.3814, longitude: 109.2542, facing: 180, searchRadiusKm: 1 } as never);
    const vetoed = (r.results?.[0]?.details?.bestPoints ?? []).filter((p: any) => p.scoreExplanation?.floor);
    for (const p of vetoed) {
      expect(String(p.scoreExplanation.floor.reason ?? '').trim().length).toBeGreaterThan(0);
    }
  }, 240000);

  it('③ 反证：源码必须两处都做（重算同步 + 投影补 floor），删任一处即不成立', async () => {
    const fs = await import('node:fs');
    const src = fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf8');
    expect(src).toContain("exp.adjustments.push({ kind: '五维条文重算'");
    expect(src).toContain('cloned.floor = { from: exp.final, to: scoreVal');
  });
});
