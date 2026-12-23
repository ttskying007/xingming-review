/**
 * B1038 永久测试：「水法四步」汇总（水口 / 互参 / 关拦 / 坐向）
 *
 * 目的：把 B1031–B1037 分散的水法判读**汇总为一张卡 + 一段可复制文本**，
 * 便于用户阅读与报告/档案导出（用户「反复迭代阴宅寻龙」诉求的收束环节）。
 *
 * 设计：聚合器为**纯函数**（缺项自动省略）；结论 tone 三档（good/caution/bad/neutral）；
 * 提供 `waterMethodCaution` 摘要用于显眼处提示。**不改变任何既有评分**。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  summarizeWaterMethod, waterMethodCaution,
} from '../../src/engine/fengshui/yin/water_method_summary.ts';
import { crossCheckWaterGate, waterGateLockAdvisory } from '../../src/engine/fengshui/yin/water_gate_crosscheck.ts';
import { analyzeOrientationWaterRelation } from '../../src/engine/fengshui/yin/orientation_water_relation.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const SCENE = read('src/components/visualizations/YinTerrain3DScene.tsx');
const MOD = read('src/engine/fengshui/yin/water_method_summary.ts');

const demGate = {
  outlet: { coord: [29.5, 114.9] as [number, number], col: 9, row: 5, areaM2: 1.2e6, areaKm2: 1.2, elevM: 100, kind: 'edge' as const },
  bearingDeg: 95,
  distanceM: 1200,
  areaKm2: 1.2,
};
const mutual = crossCheckWaterGate({
  demGate: { coord: [29.5, 114.9] },
  osmGate: { position: [29.5, 114.92], isLocked: true },
  refPos: [29.5, 114.5],
});

describe('B1038 水法四步汇总', () => {
  it('全量输入 → 四步齐备，顺序为 水口/互参/关拦/坐向', () => {
    const s = summarizeWaterMethod({
      demGate,
      crossCheck: mutual,
      lockAdvisory: waterGateLockAdvisory({ sandKinds: ['hanmen'], isLocked: true }),
      orientation: analyzeOrientationWaterRelation({ sittingDeg: 0, facingDeg: 180, waterGateBearingDeg: 225 }),
    });
    expect(s.hasData).toBe(true);
    expect(s.items.map((i) => i.title)).toEqual(['水口', '互参', '关拦', '坐向']);
    expect(s.items.map((i) => i.step)).toEqual([1, 2, 3, 4]);
    // 水口：方位词 + 面积
    expect(s.items[0].headline).toContain('方');
    expect(s.items[0].headline).toContain('km²');
    // 互参：互为印证 + 角差
    expect(s.items[1].headline).toContain('互为印证');
    expect(s.items[1].tone).toBe('good');
    // 关拦：有力 + 砂类数
    expect(s.items[2].headline).toContain('关拦有力');
    expect(s.items[2].headline).toContain('水口砂');
    // 坐向：下手（good）
    expect(s.items[3].headline).toContain('水口在下手');
    expect(s.items[3].tone).toBe('good');
  });

  it('缺项自动省略；全缺 → hasData=false 且 text 为空', () => {
    const onlyGate = summarizeWaterMethod({ demGate });
    expect(onlyGate.items.map((i) => i.title)).toEqual(['水口']);
    expect(onlyGate.hasData).toBe(true);

    const empty = summarizeWaterMethod({});
    expect(empty.hasData).toBe(false);
    expect(empty.items).toEqual([]);
    expect(empty.text).toBe('');
    expect(waterMethodCaution(empty)).toBeNull();
  });

  it('tone 语义：分岐=bad、未见关拦=bad、水口当面=bad、仅单口径=caution', () => {
    const diverge = crossCheckWaterGate({
      demGate: { coord: [29.5, 114.95] },
      osmGate: { position: [29.5, 114.05] },
      refPos: [29.5, 114.5],
    });
    const s = summarizeWaterMethod({
      crossCheck: diverge,
      lockAdvisory: waterGateLockAdvisory({ isLocked: false }),
      orientation: analyzeOrientationWaterRelation({ sittingDeg: 0, facingDeg: 180, waterGateBearingDeg: 180 }),
    });
    expect(s.items.find((i) => i.title === '互参')!.tone).toBe('bad');
    expect(s.items.find((i) => i.title === '关拦')!.tone).toBe('bad');
    expect(s.items.find((i) => i.title === '坐向')!.tone).toBe('bad');

    const single = summarizeWaterMethod({
      crossCheck: crossCheckWaterGate({ demGate: { coord: [29.5, 114.9] } }),
    });
    expect(single.items[0].tone).toBe('caution');
  });

  it('导出文本：含步骤标题、已去 Markdown 星号，且每步独占两行', () => {
    const s = summarizeWaterMethod({
      demGate,
      crossCheck: mutual,
      lockAdvisory: waterGateLockAdvisory({ sandKinds: ['luoxing'] }),
      orientation: analyzeOrientationWaterRelation({ sittingDeg: 0, facingDeg: 180, waterGateBearingDeg: 135 }),
    });
    expect(s.text).toContain('【1. 水口】');
    expect(s.text).toContain('【4. 坐向】');
    expect(s.text).not.toMatch(/[*]{2}/);
    const blocks = s.text.split('\n');
    expect(blocks.filter((l) => l.startsWith('【')).length).toBe(4);
  });

  it('caution 摘要：优先报 bad，其次 caution，全 good/neutral 时为空', () => {
    const bad = summarizeWaterMethod({
      crossCheck: crossCheckWaterGate({
        demGate: { coord: [29.5, 114.95] },
        osmGate: { position: [29.5, 114.05] },
        refPos: [29.5, 114.5],
      }),
      lockAdvisory: waterGateLockAdvisory({ isLocked: false }),
    });
    expect(waterMethodCaution(bad)).toContain('须留意');

    const caution = summarizeWaterMethod({ crossCheck: crossCheckWaterGate({ demGate: { coord: [29.5, 114.9] } }) });
    expect(waterMethodCaution(caution)).toContain('待察');

    const good = summarizeWaterMethod({
      crossCheck: mutual,
      lockAdvisory: waterGateLockAdvisory({ sandKinds: ['hanmen'], isLocked: true }),
    });
    expect(waterMethodCaution(good)).toBeNull();

    // 水口（neutral）单独时也不产生提示
    expect(waterMethodCaution(summarizeWaterMethod({ demGate }))).toBeNull();
  });

  it('advisory-only 红线 + 覆盖层接线（汇总卡 + 复制导出）', () => {
    expect(MOD).not.toContain('point_selection');
    expect(MOD).not.toContain('weights');
    expect(MOD).not.toContain('score');

    expect(SCENE).toContain('const waterMethodSummary = useMemo(');
    expect(SCENE).toContain('summarizeWaterMethod({');
    expect(SCENE).toContain('水法四步');
    expect(SCENE).toContain('navigator.clipboard?.writeText(waterMethodSummary.text)');
    expect(SCENE).toContain('waterMethodCaution(waterMethodSummary)');
    // 依赖项完整
    expect(SCENE).toContain('[waterGateEstimate, waterGateCrossCheck, dragonFeatures, waterGate, facing],');
  });
});
