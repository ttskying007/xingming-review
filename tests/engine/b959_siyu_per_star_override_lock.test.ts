/**
 * B959 永久测试：四余「单星算法覆盖」链路锁 + 休眠扩展点登记
 *
 * 审计（B958 之后续查配置门控：`ziqiAlgorithm`/`yueboAlgorithm`/`rahuAlgorithm`/`ketuAlgorithm`）：
 *   - 四个 per-star 覆盖参数**功能有效** ✓：`processor_natal` 透传 → `calculateSiyu` →
 *     `SiyuAlgorithmEngine.calculateAll` 逐星 `overrides?.x || globalAlgorithm` ✓。
 *   - 但全仓扫描显示：除 `types.ts`（声明）与 `processor_natal.ts`（透传）外**无处设置**
 *     （无 UI、无默认值、无 config.json 项）→ 属**休眠扩展点**（可配但无处配），当前行为恒为
 *     全局 `siyuAlgorithm` ✓ —— **非准确性缺陷**，登记备查（B952 同型）。
 *   - 该链路**此前零测试覆盖** ✗ → 本批补锁，防止未来重构断链（覆盖参数失效将静默退回全局）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { SiyuAlgorithmEngine } from '../../src/engine/siyu_algorithm_engine.ts';
import { calculateSiyu } from '../../src/engine/siyu_algorithms.ts';
import type { SiyuAlgorithmVal } from '../../src/engine/types.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const JD = 2460000.5;
const GLOBAL: SiyuAlgorithmVal = 'GEOCENTRIC_CORRECTED';
const OVERRIDE: SiyuAlgorithmVal = 'CONSTANT_DRIVE';

describe('B959 四余单星覆盖链路', () => {
  it('无覆盖时四星均取全局算法', () => {
    for (const star of ['紫气', '月孛', '罗睺', '计都']) {
      const viaGlobal = SiyuAlgorithmEngine.calculateStar(star, JD, GLOBAL);
      const all = SiyuAlgorithmEngine.calculateAll(JD, GLOBAL, {});
      expect(all[star as '紫气'].correctedLongitude, `${star} 应与全局一致`).toBeCloseTo(viaGlobal.correctedLongitude, 9);
    }
  });

  it('单星覆盖仅作用于该星（罗睺实测可分歧，其余保持全局）', () => {
    const base = SiyuAlgorithmEngine.calculateAll(JD, GLOBAL, {});
    const over = SiyuAlgorithmEngine.calculateAll(JD, GLOBAL, { rahu: OVERRIDE });
    // 罗睺：覆盖生效（该时刻 CONSTANT_DRIVE 与全局确有差异，B951 探针实测）
    expect(over['罗睺'].correctedLongitude).not.toBeCloseTo(base['罗睺'].correctedLongitude, 6);
    expect(over['罗睺'].correctedLongitude).toBeCloseTo(
      SiyuAlgorithmEngine.calculateStar('罗睺', JD, OVERRIDE).correctedLongitude, 9,
    );
    // 其余三星不受影响
    for (const star of ['紫气', '月孛', '计都'] as const) {
      expect(over[star].correctedLongitude, `${star} 不应受 rahu 覆盖影响`).toBeCloseTo(base[star].correctedLongitude, 9);
    }
  });

  it('四键均可独立覆盖（plumbing 全通）', () => {
    const keyOf: Record<string, 'ziqi' | 'yuebo' | 'rahu' | 'ketu'> = {
      紫气: 'ziqi', 月孛: 'yuebo', 罗睺: 'rahu', 计都: 'ketu',
    };
    for (const [star, key] of Object.entries(keyOf)) {
      const over = SiyuAlgorithmEngine.calculateAll(JD, GLOBAL, { [key]: OVERRIDE });
      expect(over[star as '紫气'].correctedLongitude, `${star} 覆盖未生效`).toBeCloseTo(
        SiyuAlgorithmEngine.calculateStar(star, JD, OVERRIDE).correctedLongitude, 9,
      );
    }
  });

  it('calculateSiyu 透传 overrides（等价于 calculateAll）', () => {
    const a = calculateSiyu(JD, GLOBAL, { rahu: OVERRIDE });
    const b = SiyuAlgorithmEngine.calculateAll(JD, GLOBAL, { rahu: OVERRIDE });
    expect(a['罗睺'].correctedLongitude).toBeCloseTo(b['罗睺'].correctedLongitude, 9);
    expect(a['罗睺'].speed).toBeCloseTo(b['罗睺'].speed, 9);
  });

  it('休眠扩展点登记：四键仅在 types 声明 + processor_natal 透传，无 UI/默认值设置点', () => {
    const natal = read('src/engine/processor_natal.ts');
    for (const k of ['ziqiAlgorithm', 'yueboAlgorithm', 'rahuAlgorithm', 'ketuAlgorithm']) {
      expect(natal, `${k} 应在 processor_natal 透传`).toContain(k);
    }
    // 无 UI 侧设置（组件/配置面板不得出现这四键）
    const ui = read('src/components/panels/VersionConfigPanel.tsx');
    for (const k of ['ziqiAlgorithm', 'yueboAlgorithm', 'rahuAlgorithm', 'ketuAlgorithm']) {
      expect(ui.includes(k), `${k} 不应出现在版本配置面板（休眠扩展点）`).toBe(false);
    }
  });
});
