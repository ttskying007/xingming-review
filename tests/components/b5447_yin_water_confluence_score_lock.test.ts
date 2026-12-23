/**
 * B5447 —— 水交则龙止候选 score 缺失显示 0 分
 *
 * `Number(p?.score ?? 0).toFixed(0)`：缺失 score 被写成「0分」，
 * 与「分数低」无法区分。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

describe('B5447 水交龙止候选分', () => {
  it('① score 缺失 → —，不写 0分', () => {
    const src = fs.readFileSync('src/components/panels/yin/WaterConfluenceNote.tsx', 'utf8');
    expect(src).toContain('p?.score != null && Number.isFinite(sc)');
    expect(src).toContain(": '—'");
  });
});
