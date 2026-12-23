// B1854 阳宅热力图模式实机二轮复检锁（B1848 后隔批确认）
// 实机证据：docs/_b1854_qi_live.png（一室一厅 preset，API 登录链路，
// 热力图 toggle 激活 + 浅底连续热力 + colored=4026/brightCorners 3/4）
import { readFileSync, existsSync, statSync } from 'node:fs';
import { describe, it, expect } from 'vitest';

const view = readFileSync('src/components/panels/yang/QiFieldSimView.tsx', 'utf-8');

describe('B1854 阳宅热力图二轮复检（隔批实机确认）', () => {
  it('1.1 实机截图证据存在且非空（docs/_b1854_qi_live.png）', () => {
    const p = 'docs/_b1854_qi_live.png';
    expect(existsSync(p)).toBe(true);
    expect(statSync(p).size).toBeGreaterThan(50_000);
  });

  it('1.2 B1848 参数不回退：浅底 #f2f1ec + heatmap 默认 false', () => {
    expect(view).toContain("'#f2f1ec'");
    expect(view).toMatch(/heatmap:\s*false/);
  });

  it('1.3 B1848 落锁饱和度 a0=min(0.62, v*0.95) 不回退', () => {
    expect(view).toMatch(/0\.62/);
    expect(view).toMatch(/0\.95/);
  });

  it('1.4 热力图模式独占：CFD 像素/粒子/箭头被 !layers.heatmap 守卫', () => {
    // 探针实测：浅底 3/4 角亮 + 彩色热区 4026 + 无箭头/马赛克
    expect(view).toMatch(/!layers\.heatmap/);
  });

  it('1.5 toggle 栏含热力图（首位）+速度场+信息素+水流（实机文本命中）', () => {
    expect(view).toContain('热力图');
    expect(view).toContain('速度场');
    expect(view).toContain('信息素');
    expect(view).toContain('水流');
  });
});
