/**
 * B964 永久测试：大限限法（limitMode）随盘记录 + 界面/导出标注
 *
 * 审计（B951/B960/B962/B963 同型续查：「口径随产物携带」）：
 *   `limitMode`（`DONGWEI_DEGREE` 一岁一度行限 / `DONGWEI_PALACE` 百六宫分限）**被读取**
 *   （`processor.ts:297` → `calculateSimulatedTimeline` 分支 ✓），但：
 *     · `AstroChart` **未记录** → 下游/导出件无法说明本盘采用何种限法 ✗；
 *     · 界面仅在选择器处可见，**面板与报告封面均无标注** ✗。
 *
 * 修复（B964）：① `AstroChart` 增 `limitMode?`，`processor_natal` 写入**实际生效值**
 *   （`activeConfig.limitMode ?? 'DONGWEI_DEGREE'`，与 `calculateSimulatedTimeline` 的缺省分支一致）；
 *   ② 报告封面口径行（B962 所建）追加「大限 <洞微度限|百六宫分限>」；
 *   ③ 七政面板「大限限法」InfoRow 如实标注。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

describe('B964 大限限法随盘记录与标注', () => {
  it('AstroChart 增 limitMode 字段并在本命构造时写入实际生效值', () => {
    const t = read('src/engine/types.ts');
    expect(t).toContain('limitMode?: "DONGWEI_DEGREE" | "DONGWEI_PALACE";');
    const natal = read('src/engine/processor_natal.ts');
    expect(natal).toContain('limitMode: activeConfig.limitMode ?? "DONGWEI_DEGREE"');
  });

  it('生效值口径与 calculateSimulatedTimeline 的缺省分支一致（非 PALACE 即度限）', () => {
    const s = read('src/engine/processor_limit.ts');
    // 缺省（非 DONGWEI_PALACE）走一岁一度行限
    expect(s).toContain('if (limitMode === "DONGWEI_PALACE") return calculateDongweiPalaceLimitTimeline(chart);');
    expect(s).toContain('export function calculateSimulatedTimeline(chart: AstroChart, limitMode?:');
  });

  it('报告封面口径行标注大限限法（取自盘上记录）', () => {
    const s = read('src/components/report/ReportLayout.tsx');
    expect(s).toContain('report.astrometricData?.limitMode');
    expect(s).toContain('百六宫分限');
    expect(s).toContain('一岁一度限');
    expect(s).toContain('大限 ${limitTxt}');
  });

  it('七政面板如实标注大限限法', () => {
    const s = read('src/components/panels/QizhengPanel.tsx');
    expect(s).toContain('大限限法');
    expect(s).toContain('chart.limitMode === "DONGWEI_PALACE"');
    expect(s).toContain('百六宫分限（非匀速）');
    expect(s).toContain('一岁一度行限（洞微度限）');
  });

  it('选择器文案与引擎口径一致（度限=一岁一度行限 / 宫分限=百六宫分非匀速限）', () => {
    const s = read('src/components/panels/VersionConfigPanel.tsx');
    expect(s).toContain('DONGWEI_DEGREE');
    expect(s).toContain('DONGWEI_PALACE');
    expect(s).toContain('一岁一度行限');
    expect(s).toContain('百六宫分');
  });
});
