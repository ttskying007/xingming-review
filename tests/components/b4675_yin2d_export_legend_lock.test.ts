/**
 * B4675 —— **导出图例**也要含 2D 新增层（B4647 脊/谷带、B4648 洼地、B4644 桥梁）。
 *
 * 由来：面板图例（B4673）补了，但导出 PNG 走的是另一份字典 `FENGSHUI_LEGEND_ITEMS`
 * ⇒ 导出的图上"有颜色没说明"。本次新增 `YIN2D_LEGEND_ITEMS` 并在两条导出路径合并，
 * **不并进共用字典**（阳宅不画这几层，并进去会让阳宅导出出现看不见的条目）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { FENGSHUI_LEGEND_ITEMS, YIN2D_LEGEND_ITEMS } from '../../src/components/visualizations/LegendPanel';

const TM = 'src/components/visualizations/TerrainMap.tsx';
const YIN = 'src/components/panels/yin/YinResultsPanel.tsx';

describe('B4675 导出图例含 2D 新层', () => {
  it('① YIN2D 字典四项齐全且颜色与绘制侧同值', () => {
    // B4736 起字典还含"未检出/未定"占位条目 ⇒ 判据改为"必备四项齐全"（能力断言，锁定增长但必含）
    for (const k of ['山脊骨架', '山谷骨架', '洼地积水', '桥梁']) expect(Object.keys(YIN2D_LEGEND_ITEMS)).toContain(k);
    expect(YIN2D_LEGEND_ITEMS['山脊骨架']).toBe('#f59e0b');
    expect(YIN2D_LEGEND_ITEMS['山谷骨架']).toBe('#22d3ee');
    const tm = fs.readFileSync(TM, 'utf8');
    expect(tm).toContain("color: '#f59e0b', weight: 1.5");
    expect(tm).toContain("color: '#22d3ee', weight: 1");
  });

  it('② 两条导出路径都做了合并（TerrainMap 截图 + 阴宅报告导出）', () => {
    for (const f of [TM, YIN]) {
      const s = fs.readFileSync(f, 'utf8');
      expect(s).toContain('YIN2D_LEGEND_ITEMS');
      expect(s).toContain('...FENGSHUI_LEGEND_ITEMS, ...YIN2D_LEGEND_ITEMS');
    }
  });

  it('③ 不污染共用字典（阳宅不画这几层，不应出现在 FENGSHUI_LEGEND_ITEMS）', () => {
    expect(Object.keys(FENGSHUI_LEGEND_ITEMS)).not.toContain('山脊骨架');
    expect(Object.keys(FENGSHUI_LEGEND_ITEMS)).not.toContain('洼地积水');
  });

  it('④ 反证：把交集合并改成只取共用字典 ⇒ ② 红（导出会丢掉新层）', () => {
    const onlyShared = Object.entries({ ...FENGSHUI_LEGEND_ITEMS }).map(([l]) => l);
    expect(onlyShared).not.toContain('桥梁');
    const merged = Object.entries({ ...FENGSHUI_LEGEND_ITEMS, ...YIN2D_LEGEND_ITEMS }).map(([l]) => l);
    expect(merged).toContain('桥梁');
  });
});
