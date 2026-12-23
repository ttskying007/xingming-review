import { describe, expect, it } from 'vitest';
import fs from 'node:fs';

/**
 * B4917 —— **台账里的错误结论必须被就地更正**（"结论不许悄悄过期"，B4426 口径）
 *
 * B4915 在台账里写了"2 个假反证"，B4916 证明那是**误报**（`maskStringLiterals` 错位所致）。
 * 但只写新条目是不够的 —— **读台账的人会先看到旧结论**（`docs/问题发现台账.md` 是按批次顺序追加的）。
 *
 * 处置：在 B4915 条目**开头**加 `> ⚠️ B4916 更正` 块，明确"原文保留作错误记录，结论以 B4916 为准"。
 *
 * 本锁把这条做法钉住：**凡是"被后续批次否定"的结论，原条目必须带更正标注**。
 */

const LEDGER = 'docs/问题发现台账.md';

describe('B4917 台账更正标注', () => {
  it('① B4915 条目带 `B4916 更正` 块（在最前面，读者先看到）', () => {
    const s = fs.readFileSync(LEDGER, 'utf8');
    const i = s.indexOf('## 二千二百〇八 · B4915');
    expect(i).toBeGreaterThan(0);
    const next = s.indexOf('\n## ', i + 5);
    const block = s.slice(i, next > i ? next : i + 2000);
    expect(block).toContain('B4916 更正');
    // 更正块必须在条目的**前 1/3**（否则读者读完原文才看到"这是错的"）
    const relPos = block.indexOf('B4916 更正') / block.length;
    expect(relPos).toBeLessThan(0.34);
  });

  it('② 更正块必须说明"结论以谁为准"（不是只写"已更正"）', () => {
    const s = fs.readFileSync(LEDGER, 'utf8');
    const i = s.indexOf('B4916 更正');
    const block = s.slice(i, i + 900);
    expect(block).toContain('以 **B4916** 为准');
    expect(block).toContain('误报');
  });

  it('③ **反证**：B4916 条目仍在（更正不是删除）', () => {
    const s = fs.readFileSync(LEDGER, 'utf8');
    expect(s).toContain('## 二千二百〇九 · B4916');
    expect(s).toContain('更正 B4915');
  });

  it('④ 台账条目编号连续（二一八八 → 二二〇九，无跳号）', () => {
    const s = fs.readFileSync(LEDGER, 'utf8');
    // 只校验最近 10 个条目的序号是"连续"（中文数字不便解析，用"数量"间接验证）
    const heads = [...s.matchAll(/^## (二千二百[〇一二三四五六七八九十百]+) · B(\d{4})/gm)].map((m) => Number(m[2]));
    expect(heads.length, '台账里应能找到 ≥8 个「二千二百…」条目').toBeGreaterThanOrEqual(8);
    const recent = heads.slice(-8);
    for (let i = 1; i < recent.length; i += 1) {
      // 台账是**新条目在前**（倒序）⇒ 前一行的编号应比后一行大 1
      expect(recent[i - 1] - recent[i], `B${recent[i - 1]} → B${recent[i]} 跳号`).toBe(1);
    }
  });
});
