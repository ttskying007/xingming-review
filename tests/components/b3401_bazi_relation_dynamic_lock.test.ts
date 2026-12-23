/**
 * B3401：八字五行生克图「时间轴 + 手工选大运」接线锁（需求 5 复核）
 *
 * 旧审计（2026-08-17）判「静态三视图、无时间轴/手工选大运」= ❌。
 * 复核代码：`BaziRelationGraph` 早已接收 `selectedDayun/onSelectDayun`，
 * 并以 `activeDayunGZ = selectedDayun.ganzhi || dayunGanZhi` 驱动后续关系计算；
 * 面板 `BaziPanel` 把 `selectedDayun` 状态下发并回写。故该项实为 ✅。
 *
 * 本锁防止「已经实现的能力被再次判定缺失/回退」。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');

describe('B3401 五行生克图动态选运', () => {
  it('锁1：图组件以选中大运驱动 activeDayunGZ', () => {
    const g = read('src/components/BaziRelationGraph.tsx');
    expect(g).toContain('const effSelectedDayun = selectedDayun !== undefined ? selectedDayun : internalSelDayun;');
    expect(g).toContain('const activeDayunGZ = effSelectedDayun?.ganzhi || dayunGanZhi;');
  });

  it('锁2：大运点击可选中/取消（手工选运交互在）', () => {
    const g = read('src/components/BaziRelationGraph.tsx');
    expect(g).toMatch(/onClick=\{\(\) => effSelectDayun\(/);
    expect(g).toContain('已选大运');
  });

  it('锁3：面板状态下发与回写（受控，不是图内私有态）', () => {
    const p = read('src/components/panels/BaziPanel.tsx');
    expect(p).toContain('selectedDayun={selectedDayun}');
    expect(p).toContain('onSelectDayun={setSelectedDayun}');
  });

  it('锁4：大运总览视图支持 onSelectDayun（三视图之一）', () => {
    const v = read('src/components/BaziRelationGraphViews.tsx');
    expect(v).toContain('onSelectDayun');
  });
});
