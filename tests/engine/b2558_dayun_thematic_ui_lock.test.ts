/**
 * B2558 锁：大限主题断语/宫位比对 UI 渲染出口补齐（⑥缺口×2）
 *
 * ⑥数据完整性缺口（b2557 同型方法平移至紫微）：
 *   - thematicReadings（B347 勘正逆转布后的桃花/学业/财运三主题断语，
 *     generateThematicReadings 产出、generateZiweiDayunReports L1102 挂载）
 *   - palaceComparison（compareDaxianToNatal 大限宫落本命宫比对，L1100 挂载）
 *   两字段在 ZiweiDayunTab.tsx 零消费——断语永不显示。
 *
 * 修复：ZiweiDayunTab 在「大限格局评价」块前补两块渲染（主题断语粉色系、
 * 宫位比对紫色系），类型 ThematicReading/PalaceComparisonResult 显式导入。
 *
 * 锁：
 * ①引擎挂载存续（L1100/L1102 不回退）；
 * ②UI 消费在位（两块渲染+标题+B2558 锚）；
 * ③ZiweiDayunReport 接口字段零缺口（palaceComparison/thematicReadings 至少一处消费）。
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const read = (p: string) => readFileSync(ROOT + p, 'utf-8');

describe('B2558 大限 UI 渲染出口锁', () => {
  it('引擎挂载存续：thematicReadings/palaceComparison 写入 report', () => {
    const eng = read('src/engine/ziwei/ziwei_dayun_report.ts');
    expect(eng).toContain('thematicReadings: thematicReadings.length > 0 ? thematicReadings : undefined');
    expect(eng).toContain('palaceComparison,');
    expect(eng).toContain('const thematicReadings = generateThematicReadings(chart, daxianPalaceIdx);');
    expect(eng).toContain('const palaceComparison = compareDaxianToNatal(daxianPalaceIdx, chart.mingGong, chart.palaces);');
  });

  it('UI 消费在位：ZiweiDayunTab 两块渲染+标题+B2558 锚', () => {
    const ui = read('src/components/panels/ZiweiDayunTab.tsx');
    expect(ui).toContain('report.thematicReadings && report.thematicReadings.length > 0');
    expect(ui).toContain('report.palaceComparison && report.palaceComparison.length > 0');
    expect(ui).toContain('大限主题断语');
    expect(ui).toContain('大限宫落本命宫比对');
    expect(ui).toContain('B2558');
    expect(ui).toContain('import type { ThematicReading, PalaceComparisonResult }');
  });

  it('B347 勘误存续：主题定位逆转布（-2 夫妻）不被回退', () => {
    const eng = read('src/engine/ziwei/ziwei_dayun_report.ts');
    expect(eng).toContain('const dxFuqiIdx = mod(daxianPalaceIdx - 2, 12); // 夫妻宫 = 大限命-2');
  });
});
