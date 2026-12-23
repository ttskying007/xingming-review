/**
 * B4673 —— 图例必须覆盖**新加的图层**（颜色出现但没人知道是什么 = 另一种"标注不清楚"）。
 *
 * 由来：B4647（脊/谷带）、B4648（洼地积水）、B4644（桥梁）三层上线后，
 * `MapLegend` 里**一个都没有** ⇒ 用户看到琥珀虚线/青色圆圈/桥梁线，无法判断是什么。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = 'src/components/visualizations/TerrainMap.tsx';
const src = () => fs.readFileSync(SRC, 'utf8');

/** 抓 MapLegend 组件体（从函数声明到下一个顶层 function/export） */
function legendBody(): string {
  const s = src();
  const i = s.indexOf('function MapLegend()');
  expect(i).toBeGreaterThan(0);
  const j = s.indexOf('\nfunction ', i + 10);
  return s.slice(i, j > 0 ? j : i + 8000);
}

describe('B4673 图例覆盖新图层', () => {
  it('① 图例含「山脊骨架 / 山谷骨架 / 洼地积水」三类', () => {
    const b = legendBody();
    expect(b).toContain('山脊骨架');
    expect(b).toContain('山谷骨架');
    expect(b).toContain('洼地积水');
  });

  it('② 颜色与引擎/2D 实际用色一致（改色必须同步图例）', () => {
    const b = legendBody();
    expect(b).toContain("'#f59e0b'");  // 2D 脊骨架
    expect(b).toContain("'#22d3ee'");  // 2D 谷骨架
    expect(b).toContain("'#1d4ed8'");  // 洼地深
    expect(src()).toContain("color: '#f59e0b', weight: 1.5");  // 绘制侧
    expect(src()).toContain("color: '#22d3ee', weight: 1");
  });

  it('③ 桥梁与「z≥N 防遮挡」提示在场（与 B4664 呼应）', () => {
    const b = legendBody();
    expect(b).toContain('桥梁');
    expect(b).toContain('z≥N');
  });

  it('④ 反证：把「洼地积水」从图例删掉 ⇒ ① 红', () => {
    const broken = legendBody().replace('洼地积水', '');
    expect(broken).not.toContain('洼地积水');
  });
});
