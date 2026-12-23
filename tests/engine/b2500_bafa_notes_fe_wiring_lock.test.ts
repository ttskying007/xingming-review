/** B2500 锁：bafaNotes 前端消费面接线（B2483 教训——引擎产出必须核前端消费链）
 *
 * B2499 实装 assessNvBafa 后 bafaNotes 仅 engine/runner 两处引用=零前端消费缺口。
 * 本轮修复：BaziPanel 规则组接线（女命八法组，映射 fa→id/detail→reason/出处 citation）。
 * B940 ReportDataExplorerSection 通用递归渲染器已登记 nvmingResult——bafaNotes 随对象
 * 递归上屏（第二出口，无需改动）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const panel = readFileSync('src/components/panels/BaziPanel.tsx', 'utf-8').replace(/\r\n/g, '\n');
const explorer = readFileSync('src/components/report/ReportDataExplorerSection.tsx', 'utf-8').replace(/\r\n/g, '\n');

describe('B2500 bafaNotes 前端接线锁', () => {
  it('锁1 BaziPanel 女命八法规则组在案（bafaNotes→rules 映射 + 仅女命标注 + 出处）', () => {
    expect(panel).toContain('nvmingResult?.bafaNotes?.map');
    expect(panel).toContain('女命八法·正四法');
    expect(panel).toContain('仅女命');
    expect(panel).toContain('bafa-${n.fa}');
    expect(panel).toContain('《三命通会》论女命');
  });

  it('锁2 B940 探查器第二出口：nvmingResult 登记在案（递归渲染随对象上屏）', () => {
    expect(explorer).toContain("['nvmingResult'");
    // B940 通用递归渲染机制在案（杜绝「算了不显示」断链的兜底）
    expect(explorer).toContain('通用递归渲染');
  });
});
