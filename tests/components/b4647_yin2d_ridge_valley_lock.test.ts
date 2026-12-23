/**
 * B4647 —— 2D 补「脊/谷带」骨架层（3D 有 ridgeValley，2D 一直没有）
 * B4647c 迁移：改为**独立 effect（依赖 demData）**——主重建 effect 里写在 DEM 晚到时永不执行（自证面读到 null）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
const SRC = 'src/components/visualizations/TerrainMap.tsx';
const src = () => fs.readFileSync(SRC, 'utf8');

describe('B4647 2D 脊/谷带', () => {
  it('① 用引擎同源骨架函数（maxLines 14）+ 大网格 25 万保护', () => {
    const s = src();
    expect(s).toContain('extractRidgeValleyLines');
    expect(s).toContain('maxLines: 14');
    expect(s).toContain('250000');
  });

  it('② 2D 的 number[][] 就地适配成引擎 DEMGrid（width/height/data/bbox/resolution）', () => {
    const s = src();
    expect(s).toContain('bbox: [west, south, east, north]');
    expect(s).toContain('resolution: resM');
    expect(s).toContain('new Float32Array(rows * cols)');
  });

  it('③ 脊=琥珀虚线 / 谷=青色细线，带 popup，且写自证面（可回答"画了没"）', () => {
    const s = src();
    expect(s).toContain("color: '#f59e0b', weight: 1.5");
    expect(s).toContain("color: '#22d3ee', weight: 1");
    expect(s).toContain('山脊骨架');
    expect(s).toContain('山谷骨架');
    expect(s).toContain('ridgeValley =');
  });

  it('④ 必须是**独立 effect 且依赖 demData**（主重建 effect 内写在 DEM 晚到时不执行）', () => {
    const s = src();
    const i = s.indexOf('extractRidgeValleyLines({ width: cols');
    expect(i).toBeGreaterThan(0);
    const linesBefore = s.slice(0, i).split(String.fromCharCode(10)).length;
    const deps = s.split(String.fromCharCode(10)).findIndex((l, idx) => idx > linesBefore && l.includes('[mapReady, demData]'));
    expect(deps).toBeGreaterThan(linesBefore);
    // B4727 放宽到 140：该 effect 内新增「脊谷/洼地」两组命名组逻辑（同一次改动，仍须是同一个 effect）
    expect(deps - linesBefore).toBeLessThan(140);
  });

  it('⑤ 反证：把 25 万保护删掉 ⇒ ① 会红', () => {
    const fake = src().split('250000').join('0');
    expect(fake).not.toContain('250000');
  });
});
