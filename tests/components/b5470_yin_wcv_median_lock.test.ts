/**
 * B5470 —— 阴宅水系交叉校验「中位距离」NaN 直接拼 m
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

describe('B5470 水系交叉 medianNearestM', () => {
  it('① medianNearestM 用 isFinite，缺失写 —m', () => {
    const src = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');
    expect(src).toContain('Number.isFinite(Number(wcv.medianNearestM))');
    expect(src).not.toContain('中位 {wcv.medianNearestM}m');
  });
});
