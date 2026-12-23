// B1898 锁：阳宅 CFD 默认模式实机复检（B1888 后隔 10 批）
// 实机证据：canvas 456x342、toggle 6/6（热力图/速度场/信息素/气流粒子/水流/气口）、
// 暗底 4/4 角 [10,10,24]=#0a0a18 精确、lit=206（step-16，B1888 基线 190）。
// 截图 docs/_b1898_qi_cfd_live.png
import { describe, it, expect } from 'vitest';
import { existsSync, statSync, readFileSync } from 'fs';
import { join } from 'path';

const view = readFileSync('src/components/panels/yang/QiFieldSimView.tsx', 'utf-8');

describe('B1898 CFD 复检锁', () => {
  it('1.1 实机截图在盘且非空', () => {
    const p = join(process.cwd(), 'docs/_b1898_qi_cfd_live.png');
    expect(existsSync(p)).toBe(true);
    expect(statSync(p).size).toBeGreaterThan(50_000);
  });

  it('1.2 B1888 落锁参数不回退：暗底 #0a0a18 + CFD 默认 + 独占守卫', () => {
    expect(view).toContain('#0a0a18');
    expect(view).toMatch(/heatmap:\s*false/);
    expect(view).toMatch(/!layers\.heatmap/);
  });

  it('1.3 toggle 六词面（实机 6/6 命中）不回退', () => {
    for (const w of ['热力图', '速度场', '信息素', '气流粒子', '水流', '气口']) {
      expect(view).toContain(w);
    }
  });
});
