/**
 * M6-T6.3 渲染样式决策测试：
 * 根因 R2（直连视觉直线）+ R3（truncated 被隐藏）。
 * 断言：pathFidelity>1 低保真段虚线化（2D）/ 降不透明度（3D）；
 * truncated 脉半透明显示不隐藏；正常主脉保持实线 0.92。
 * （决策纯函数 veinRenderStyle 放引擎层，2D/3D 绘制端共同消费；
 *   绘制接线在 CodeReview 中核对，本测试不依赖 Leaflet/THREE。）
 */
import { describe, it, expect } from 'vitest';
import { veinRenderStyle } from '../../src/engine/fengshui/yin/dragon_vein';

describe('M6-T6.3: veinRenderStyle 决策', () => {
  it('正常主脉：实线、0.92 不透明度', () => {
    const s = veinRenderStyle({ level: 'main', pathFidelity: 0.5 });
    expect(s.dashArray).toBeUndefined();
    expect(s.opacity).toBe(0.92);
  });

  it('低保真主脉（pathFidelity>1）：虚线化 + 0.7', () => {
    const s = veinRenderStyle({ level: 'main', pathFidelity: 1.5 });
    expect(s.dashArray).toBeDefined();
    expect(s.opacity).toBe(0.7);
  });

  it('truncated 主脉：半透明 0.6 且不隐藏（显示不隐藏）', () => {
    const s = veinRenderStyle({ level: 'main', truncated: true });
    expect(s.opacity).toBe(0.6);
    expect(s.opacity).toBeGreaterThan(0);
  });

  it('branch truncated + 低保真叠加：取更透明档 0.4（truncated 0.4 < 低保真 0.45）', () => {
    const s = veinRenderStyle({ level: 'branch', truncated: true, pathFidelity: 1.8 });
    expect(s.opacity).toBe(0.4); // branch 档 truncated 0.4 < 低保真 0.45
  });

  it('支脉：低保真段虚线样式切换（8,4 → 4,4）', () => {
    const normal = veinRenderStyle({ level: 'branch', pathFidelity: 0.8 });
    const low = veinRenderStyle({ level: 'branch', pathFidelity: 1.2 });
    expect(normal.dashArray).toBe('8,4');
    expect(low.dashArray).toBe('4,4');
  });

  it('砂脉：truncated 0.2 半透明', () => {
    const s = veinRenderStyle({ level: 'sand', truncated: true });
    expect(s.opacity).toBe(0.2);
  });

  it('pathFidelity 缺失/边界：undefined 与 1.0 均按正常档（>1 才触发低保真）', () => {
    expect(veinRenderStyle({ level: 'main' }).opacity).toBe(0.92);
    expect(veinRenderStyle({ level: 'main', pathFidelity: 1 }).dashArray).toBeUndefined();
    expect(veinRenderStyle({ level: 'sand' }).dashArray).toBe('5,5');
    expect(veinRenderStyle({ level: 'sand' }).opacity).toBe(0.3);
  });

  it('main truncated+低保真叠加：虚线 6,4 与透明度 0.6 两维度独立生效', () => {
    const s = veinRenderStyle({ level: 'main', truncated: true, pathFidelity: 1.5 });
    expect(s.dashArray).toBe('6,4');
    expect(s.opacity).toBe(0.6);
  });
});
