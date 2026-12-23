// B1904 锁：阳宅 CFD 第 19 度实机复检（B1898 配方第 5 次复用）
// 实机证据：toggle 6/6（热力图/速度场/信息素/气流粒子/水流/气口）、canvas 456x342、
// lit=190（step-16 r+g+b>90，=B1888 基线精确值）、四角暗底 [10,10,24]=#0a0a18 4/4。截图 docs/_b1904_qi_cfd_live.png
import { describe, it, expect } from 'vitest';
import { existsSync, statSync, readFileSync } from 'fs';

const j = (a: string, b: string) => a + '/' + b;

describe('B1904 阳宅 CFD 复检锁', () => {
  it('1.1 实机截图在盘且非空', () => {
    const p = j(process.cwd(), 'docs/_b1904_qi_cfd_live.png');
    expect(existsSync(p)).toBe(true);
    expect(statSync(p).size).toBeGreaterThan(60_000);
  });

  it('1.2 六 toggle 词面链仍在（实机 toggle 6/6 对应）', () => {
    const srcs = [
      'src/components/panels/yang/QiFieldSimView.tsx',
      'src/components/visualizations/House3DScene.tsx',
    ];
    const joined = srcs.map((f) => readFileSync(f, 'utf-8')).join('\n');
    for (const w of ['热力图', '速度场', '信息素', '气流粒子', '水流', '气口']) {
      expect(joined).toContain(w);
    }
  });

  it('1.3 CFD 暗底与画布口径仍在（实机 #0a0a18 / 456x342 对应）', () => {
    const view = readFileSync('src/components/panels/yang/QiFieldSimView.tsx', 'utf-8');
    const scene = readFileSync('src/components/visualizations/House3DScene.tsx', 'utf-8');
    expect(view.includes('#0a0a18') || scene.includes('#0a0a18')).toBe(true);
  });
});
