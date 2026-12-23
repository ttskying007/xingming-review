/**
 * B5326 —— 紫微概要把**地支宫索引**当宫名显示：「命宫 紫微(0)」
 *
 * `ZiweiChart.mingGong/shenGong` 是 0–11 的索引；旧实现
 * `const mingGongName = ziwei?.mingGong || "—"` 直接插值成 "(0)"。
 * 修：取 `palaces[mingGong].dizhi`（子/丑…），身宫同理。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const PANEL = 'src/components/panels/SummaryReportPanel.tsx';

describe('B5326 紫微宫名显示', () => {
  it('① 命宫/身宫显示地支，不再显示索引数字', () => {
    const s = fs.readFileSync(PANEL, 'utf8');
    expect(s).toContain('palaces?.[ziwei.mingGong]?.dizhi');
    expect(s).toContain('palaces?.[ziwei.shenGong]?.dizhi');
    expect(s).not.toContain('const mingGongName = ziwei?.mingGong ||');
    expect(s).toContain('({shenGongBranch})');
  });
});
