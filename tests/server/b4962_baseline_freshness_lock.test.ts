import { describe, expect, it } from 'vitest';
import fs from 'node:fs';

/**
 * B4962 —— `AGENTS.md §十` 的基线**必须带日期且不能被旧值盖住**
 *
 * 现场：§十 的基线表停在 **B4238（2026-11-10，3,272 文件 / 20,340 用例）**，
 * 而 500+ 批之后实测是 **3,767 文件 / 22,558 用例** —— 读它的人会以为"锁只有 2 万个"。
 *
 * 处置：**保留旧表**（作废标注）+ **追加 B4961 实测表**；本锁检查：
 * ① 最新一张表带"B4961"与"22,558"；
 * ② 旧表带"已作废"标注（不是删掉 —— 历史对照有用）；
 * ③ **不许**只有旧表没有新表。
 */

describe('B4962 AGENTS §十 基线刷新', () => {
  const A = 'AGENTS.md';

  /**
   * B4978 —— **① 原来锁的是 22,558 / 3,767（会腐化的具体数字）**，
   * 而 B4976/B4977 之后真实值是 22,831 / 3,822；
   * 它**当时仍在绿**，因为我在 B4973 的"更正说明"里写过 `3,767 / 22,558`
   * ⇒ **它找到了历史注释，不是当前基线**。这是**假绿**。
   *
   * 正解：只锁"**有那张表**"（结构），数字由 `b4973`（合计≥行和）与 `b4976`（与 walker ±2%）负责。
   */
  it('① 有新基线表（结构；不锁具体数字 —— 会腐化）', () => {
    const s = fs.readFileSync(A, 'utf8');
    expect(s).toContain('B4961 四片实测');
    expect(s).toMatch(/合计 ≈ [\d,]+ 文件 \/ ≈ [\d,]+ 用例/);
  });

  it('② 旧表保留且标"已作废"（历史对照有用，不许删）', () => {
    const s = fs.readFileSync(A, 'utf8');
    expect(s).toContain('上表已作废');
    expect(s).toContain('20,340');
  });

  it('③ **反证**：新表在旧表**之后**（读的人先看到作废标注）', () => {
    const s = fs.readFileSync(A, 'utf8');
    const oldIdx = s.indexOf('20,340');
    const newIdx = s.indexOf('B4961 四片实测');
    expect(oldIdx).toBeGreaterThan(0);
    expect(newIdx).toBeGreaterThan(oldIdx);
  });

  it('④ 新表带"跑整片的时机"与"四片必须串行"（B3554/B3895 口径）', () => {
    const s = fs.readFileSync(A, 'utf8');
    const i = s.indexOf('B4961 四片实测');
    const block = s.slice(i, i + 1600);
    expect(block).toContain('跑整片的时机');
    expect(block).toContain('四片必须串行');
  });
});
