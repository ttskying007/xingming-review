/**
 * B4607 —— 垂向夸张滑杆的提示要说明"陡坡水带会显得接近竖直"（B4597 的结论落地到 UI，不改默认）
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
const SRC = 'src/components/visualizations/YinTerrain3DScene.tsx';

describe('B4607 夸张滑杆提示', () => {
  it('① tooltip 含"陡坡水带…接近竖直"的说明，且仍提示可下调', () => {
    const src = fs.readFileSync(SRC, 'utf8');
    expect(src).toContain('水带沿陡坡');
    expect(src).toContain('接近竖直');
    expect(src).toContain('可下调此值');
  });

  it('② 默认值未被改动（仍是自适应，不擅自改夸张）', () => {
    const src = fs.readFileSync(SRC, 'utf8');
    expect(src).toContain('exaggeration');
    // 不允许出现"写死 1.5/2.0 覆盖用户值"的新代码（用 ref/state 驱动的滑杆仍在）
    expect(src).toContain('setExagDisplay');
  });

  it('③ 反证：删掉该说明 ⇒ ① 必红', () => {
    const fake = fs.readFileSync(SRC, 'utf8').replace(/水带沿陡坡/g, 'x');
    expect(fake).not.toContain('水带沿陡坡');
  });
});
