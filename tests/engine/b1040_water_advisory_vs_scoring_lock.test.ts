/**
 * B1040 永久测试：水法四步（判读提示）↔ **既有水法评分链** 口径一致性锁
 *
 * 审计结论（本批）——两者是**两条不同口径的链路**，不可直接互推：
 *
 * | 信号 | 是否进入**水法评分** | 是否进入**判读提示/可视化** |
 * |---|---|---|
 * | `waterGate.isLocked`（人工/合并判定） | ✅ 关锁 +15（`point_selection.scoreWaterWithBreakdown`） | ✅ |
 * | `waterMouthSands`（DEM 水口砂六类，R15-T1.6） | ❌ **不参与** | ✅（B1033 关拦提示 + 3D「水口砂」层） |
 * | DEM 汇流水口（B1031） | ❌ 不参与 | ✅ |
 * | 双口径互参（B1032）/ 坐向↔水口（B1037） | ❌ 不参与 | ✅ |
 * | 三合来水/去水方位（《地理五诀》） | ✅ 计分因子 | ✅（面板水法评语） |
 *
 * ⇒ **风险**：用户可能看到「关拦有力」（砂类推导）而水法**分数不高**，形成**表面矛盾**。
 *   处置：① 台账登记；② 汇总卡内**明示口径差异**（「二者不可直接互推」）；
 *   ③ 本测试锁定该分工，使未来任何一侧改动都需**显式**更新本测试（避免悄悄改口径）。
 *
 * 说明：本批**不改动任何评分**（避免无据调分，红线 4）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const POINT = read('src/engine/fengshui/yin/point_selection.ts');
const SCENE = read('src/components/visualizations/YinTerrain3DScene.tsx');

describe('B1040 判读提示 ↔ 水法评分 口径一致性', () => {
  it('评分侧：水口关锁以 `isLocked` 为唯一依据（+15），且不消费水口砂类', () => {
    expect(POINT).toContain('gate: { isLocked: boolean; position: [number, number] }');
    expect(POINT).toContain('if (gate.isLocked) score += 15; // 水口关锁加分');
    expect(POINT).toContain("name: '水口关锁'");
    // 关键：评分链**不出现** waterMouthSands（砂类为显示层信号）
    expect(POINT).not.toContain('waterMouthSands');
  });

  it('评分侧：三合来水/去水方位为既有因子（《地理五诀》口径）', () => {
    expect(POINT).toContain('去水方位(三合水法)');
    expect(POINT).toContain('《地理五诀》');
  });

  it('提示侧：关拦提示同时使用 isLocked 与砂类（粒度更细，故可能与评分不一致）', () => {
    const cross = read('src/engine/fengshui/yin/water_gate_crosscheck.ts');
    expect(cross).toContain('sandKinds?: string[];');
    expect(cross).toContain('hasSand && (locked === true || mutual)');
    // 汇总卡由砂类 + isLocked 现算（3D 侧）
    expect(SCENE).toContain('const sands = (dragonFeatures?.waterMouthSands ?? []) as Array<{ kind?: string }>;');
    expect(SCENE).toContain('waterGateLockAdvisory({ sandKinds: kinds, isLocked: waterGate?.isLocked })');
  });

  it('汇总卡**明示口径差异**（避免读数与分数表面矛盾）', () => {
    expect(SCENE).toContain('注：以上为判读提示（DEM/要素几何推算）；「水法评分」另有口径（关锁判定 + 三合来去水方位），二者不可直接互推。');
  });

  it('红线：本批未对评分链做任何数值改动（含 15 分关锁项保持原值）', () => {
    // 关锁加分仍为 15（未被本批调整）
    const m = /if \(gate\.isLocked\) score \+= (\d+)/.exec(POINT);
    expect(m?.[1]).toBe('15');
    // 提示模块不引用评分链路（单向依赖）
    for (const f of [
      'src/engine/fengshui/yin/water_gate_crosscheck.ts',
      'src/engine/fengshui/yin/water_method_summary.ts',
      'src/engine/fengshui/yin/orientation_water_relation.ts',
      'src/engine/fengshui/yin/dragon_water_interaction.ts',
    ]) {
      const src = read(f);
      expect(src, f).not.toContain('point_selection');
      expect(src, f).not.toContain('weights');
    }
  });
});
