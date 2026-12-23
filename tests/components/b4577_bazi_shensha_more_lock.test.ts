/**
 * B4577 —— 八字流年神煞只列 6 个时必须写「+N」（此前静默丢弃）
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = 'src/components/panels/BaziPanel.tsx';

describe('B4577 八字流年神煞 +N', () => {
  it('① 面板：slice(0,6) 之后有 +N 提示与 testid', () => {
    const src = fs.readFileSync(SRC, 'utf8');
    const i = src.indexOf('ar.shenshaActive.slice(0, 6)');
    expect(i).toBeGreaterThan(0);
    const seg = src.slice(i, i + 1200);
    expect(seg).toContain('ar.shenshaActive.length > 6');
    expect(seg).toContain('ar.shenshaActive.length - 6');
    expect(seg).toContain('bazi_liunian_shensha_more');
  });

  it('② 与既有同口径写法一致（大运行用 +N 的写法必须仍在，避免我顺手删掉）', () => {
    const src = fs.readFileSync(SRC, 'utf8');
    expect(src).toMatch(/shenshaActive\.length > 3 \? `\+\$\{r\.shenshaActive\.length - 3\}`/);
  });

  it('③ 反证：去掉 +N 段 ⇒ ① 会红（判据不是恒真）', () => {
    const fake = fs.readFileSync(SRC, 'utf8').replace(/ar\.shenshaActive\.length > 6/g, 'false');
    const i = fake.indexOf('ar.shenshaActive.slice(0, 6)');
    expect(fake.slice(i, i + 1200)).not.toContain('ar.shenshaActive.length > 6');
  });
});
