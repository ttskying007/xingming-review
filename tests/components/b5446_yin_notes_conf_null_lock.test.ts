/**
 * B5446 —— 两水夹脊/AI 建议线 confidence 缺失仍 0%/NaN%
 *
 * TwoWatersEmbraceNote: `x?.confidence ?? 0` → 0%；
 * YinMapView AI 线: `h.confidence * 100` → NaN%。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

describe('B5446 旁证置信 null', () => {
  it('① 两水夹脊 null → —', () => {
    const src = fs.readFileSync('src/components/panels/yin/TwoWatersEmbraceNote.tsx', 'utf8');
    expect(src).toContain("x?.confidence != null && Number.isFinite(c)");
    expect(src).toContain(": '—'");
  });

  it('② AI 建议线 confidence 缺失 → 未定', () => {
    const src = fs.readFileSync('src/components/panels/yin/YinMapView.tsx', 'utf8');
    expect(src).toContain("Number.isFinite(Number(h.confidence))");
    expect(src).toContain(": '未定'");
  });
});
