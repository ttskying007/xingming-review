/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * B3282 锁：阴宅寻龙降级归因（低分 DEM 瓶颈可读化）
 *
 * 用户反馈（2026-10-19）：「无高精度 DEM 如何保证准确」——阴宅侧的具体风险：
 * 粗分辨率 DEM（90m/250m）或平原低山场景下寻龙层可能为空，引擎会兜底生成合成参考脉，
 * 若不在结果层说明因由，用户会把「寻龙失败」误读为「此地无龙」（缺失≠否证）。
 * 本批：①契约层纯函数 describeVeinDegradation（因由 causes + 处置 actions + 等级）；
 * ②yin/index.ts 结果透出 veinDegradation；③useYinDerived 并入警告流 + 面板专用卡。
 * 实证锚：B2649（51m DEM 平原封土无算法改良路径）/B2658（90m 档寻龙层空＝参数敏感性）。
 * 红线：注记分级不改寻龙算法与评分（B2626 注记级政策）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describeVeinDegradation } from '../../src/engine/fengshui/yin/vein_contract.ts';

describe('B3282 寻龙降级归因', () => {
  it('锁1：全绿情形 level=ok 且无因由/建议', () => {
    const d = describeVeinDegradation({ demResolution: 30, realVeinCount: 5, hasVeinFallback: true });
    expect(d.level).toBe('ok');
    expect(d.causes).toEqual([]);
    expect(d.actions).toEqual([]);
    expect(d.realVeinCount).toBe(5);
    expect(d.syntheticOnly).toBe(false);
  });

  it('锁2：粗分辨率（>30m）→ degraded + 分辨率因由 + 升级数字源建议', () => {
    const d = describeVeinDegradation({ demResolution: 90, realVeinCount: 3, hasVeinFallback: true });
    expect(d.level).toBe('degraded');
    /**
     * B4445 按能力迁移：文案从「DEM 分辨率 Xm」改为「DEM **有效**分辨率 Xm」
     * （请求值可能因 gridCap/合成兜底失真数倍，判粗细必须用有效值）。
     */
    expect(d.causes.join('|')).toContain('DEM 有效分辨率 90m');
    expect(d.causes.join('|')).toContain('不可分辨');
    expect(d.actions.join('|')).toContain('30 米');
    expect(d.actions.join('|')).toContain('≤10m');
    // 阈值可配（缺省 30m）
    expect(describeVeinDegradation({ demResolution: 25, realVeinCount: 2, hasVeinFallback: true }).level).toBe('ok');
  });

  it('锁3：仅合成参考脉 → fallback + 明示「不判定主龙」', () => {
    const d = describeVeinDegradation({
      demResolution: 90, realVeinCount: 0, hasVeinFallback: true,
    });
    expect(d.level).toBe('fallback');
    expect(d.syntheticOnly).toBe(true);
    expect(d.causes.join('|')).toContain('合成参考脉');
    expect(d.causes.join('|')).toContain('不判定主龙');
  });

  it('锁4：合成地形/降级源/非 strict 重试各自独立归因且建议去重', () => {
    const d = describeVeinDegradation({
      demResolution: 250, demSynthetic: true, demDegraded: true, nonStrictRetry: true,
      realVeinCount: 0, hasVeinFallback: true,
    });
    expect(d.level).toBe('fallback'); // 合成地形优先 fallback
    const j = d.causes.join('|');
    expect(j).toContain('合成地形');
    expect(j).toContain('源降级');
    expect(j).toContain('strict');
    // actions 去重（Set 化）
    expect(new Set(d.actions).size).toBe(d.actions.length);
    expect(d.actions.join('|')).toContain('手工标注校正');
  });

  it('锁5：空结果（无任何脉、无兜底）不误判 syntheticOnly', () => {
    const d = describeVeinDegradation({ demResolution: 30, realVeinCount: 0, hasVeinFallback: false });
    expect(d.syntheticOnly).toBe(false);
    expect(d.level).toBe('ok'); // 无降级因由时不臆造反转（空结果由其他链路面）
  });

  it('锁6：引擎接线锚——details.veinDegradation + 合成标记计数', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/fengshui/yin/index.ts'), 'utf-8');
    expect(src).toContain('B3282：寻龙降级归因');
    expect(src).toContain('veinDegradation: describeVeinDegradation({');
    expect(src).toContain("realVeinCount: dragonVeins.filter(v => !(v as { synthetic?: boolean }).synthetic).length");
    expect(src).toContain('describeVeinDegradation,');
  });

  it('锁7：前端锚——派生并入警告流 + 面板归因卡', () => {
    const derived = readFileSync(join(__dirname, '../../src/components/panels/yin/useYinDerived.ts'), 'utf-8');
    expect(derived).toContain('B3282：寻龙降级归因');
    expect(derived).toContain("veinDegradation.level !== 'ok'");
    const ui = readFileSync(join(__dirname, '../../src/components/panels/yin/YinResultsPanel.tsx'), 'utf-8');
    expect(ui).toContain('寻龙精度降级');
    expect(ui).toContain('处置建议');
    expect(ui).toContain('不判定主龙');
  });

  it('锁8：红线锚——纯函数不参与评分（无 score 写回/权重）', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/fengshui/yin/vein_contract.ts'), 'utf-8');
    const seg = src.slice(src.indexOf('describeVeinDegradation'), src.indexOf('/**\n * B3282') === -1 ? undefined : undefined);
    expect(seg).not.toContain('score +=');
    expect(seg).not.toContain('score -=');
    expect(src).toContain('不参与评分');
  });
});
