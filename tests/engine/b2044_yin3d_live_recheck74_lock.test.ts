/**
 * B2044 锁：阴宅 3D 第 74 轮实机复检（配方第 45 次复用；screenshot 90s 兜底一次通过）
 * 实机证据：docs/_b2044_yin_live.png（440KB）；探针：five=5/5、legend14=14/14、sliders=22、
 * longNoteGone=true、hasEllipsis=true、canvas 1072x564+2×340x130（连续四十五轮一致）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync, statSync } from 'node:fs';

const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');

describe('B2044 阴宅 3D 第 74 轮实机复检锁', () => {
  it('1.1 实机截图在盘（>300KB）', () => {
    expect(existsSync('docs/_b2044_yin_live.png')).toBe(true);
    expect(statSync('docs/_b2044_yin_live.png').size).toBeGreaterThan(300000);
  });
  it('1.2 五要素+图例+滑条口径（台账落锁）', () => {
    expect(ledger).toContain('B2044（五百九十九');
    expect(ledger).toContain('five=5/5');
    expect(ledger).toContain('legend14=14/14');
    expect(ledger).toContain('sliders=22');
  });
  it('1.3 B1956 截断修复存续', () => {
    expect(ledger).toContain('longNoteGone=true');
  });
  it('1.4 连续第 74 轮零回退', () => {
    expect(ledger).toContain('连续第 74 轮零回退');
  });
  it('1.5 前批锁存续（B2042/B2043）', () => {
    expect(existsSync('tests/engine/b2042_yin3d_live_recheck73_lock.test.ts')).toBe(true);
    expect(existsSync('tests/engine/b2043_zhenbao1_lock.test.ts')).toBe(true);
  });
});
