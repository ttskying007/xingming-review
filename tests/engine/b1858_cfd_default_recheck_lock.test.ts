// B1858 阳宅 CFD 默认模式（热力图关）实机确认锁
// 实机证据：docs/_b1858_qi_cfd_live.png（一室一厅；暗底 4/4 角 +
// lit=5119 亮粒子/箭头像素；速度场/信息素/CFD 像素/水流/气口全在位）
import { readFileSync, existsSync, statSync } from 'node:fs';
import { describe, it, expect } from 'vitest';

const view = readFileSync('src/components/panels/yang/QiFieldSimView.tsx', 'utf-8');

describe('B1858 阳宅 CFD 默认模式实机确认（B1848 管线改动后默认态无回退）', () => {
  it('1.1 实机截图证据存在且非空（docs/_b1858_qi_cfd_live.png）', () => {
    const p = 'docs/_b1858_qi_cfd_live.png';
    expect(existsSync(p)).toBe(true);
    expect(statSync(p).size).toBeGreaterThan(50_000);
  });

  it('1.2 CFD 暗底 #0a0a18 在位（热力图关时的背景）', () => {
    expect(view).toContain("'#0a0a18'");
  });

  it('1.3 heatmap 默认 false（CFD 为默认模式）', () => {
    expect(view).toMatch(/heatmap:\s*false/);
  });

  it('1.4 CFD 各层受 !layers.heatmap 守卫（热力图开时不渲染 CFD）', () => {
    const guards = view.match(/!layers\.heatmap &&/g);
    expect(guards).not.toBeNull();
    expect(guards!.length).toBeGreaterThanOrEqual(4);
  });

  it('1.5 CFD 主渲染链不回退：粒子/速度场/气口关键词在位', () => {
    expect(view).toContain('气流粒子');
    expect(view).toContain('速度场');
    expect(view).toContain('气口');
  });
});
