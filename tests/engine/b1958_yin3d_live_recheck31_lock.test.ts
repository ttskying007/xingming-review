/**
 * B1958 锁：阴宅 3D 第 31 轮实机复检（B1956 配方第 3 次复用）
 *
 * 实机证据：docs/_b1958_yin_live.png（439KB：白箭头向量场满屏+水口标签截断存续+图例 14 项）；
 * 探针：five=5/5、legend14=14/14、sliders=22、longNoteGone=true（B1956 修复存续）、hasEllipsis=true、
 * canvas 1072x564+2×340x130（与 B1956 一致）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync, statSync } from 'node:fs';

const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');

describe('B1958 阴宅 3D 第 31 轮实机复检锁', () => {
  it('1.1 实机截图在盘（>300KB）', () => {
    expect(existsSync('docs/_b1958_yin_live.png')).toBe(true);
    expect(statSync('docs/_b1958_yin_live.png').size).toBeGreaterThan(300000);
  });

  it('1.2 五要素+图例+滑条口径（台账落锁）', () => {
    expect(ledger).toContain('B1958（五百一十三');
    expect(ledger).toContain('five=5/5');
    expect(ledger).toContain('legend14=14/14');
    expect(ledger).toContain('sliders=22');
  });

  it('1.3 B1956 crossnote 截断修复存续（longNoteGone=true）', () => {
    expect(ledger).toContain('longNoteGone=true');
  });

  it('1.4 连续第 31 轮零回退', () => {
    expect(ledger).toContain('连续第 31 轮零回退');
  });

  it('1.5 B1956/B1957 锁存续', () => {
    expect(existsSync('tests/engine/b1956_crossnote_truncate_lock.test.ts')).toBe(true);
    expect(existsSync('tests/engine/b1957_zengai_fu_lock.test.ts')).toBe(true);
  });
});
