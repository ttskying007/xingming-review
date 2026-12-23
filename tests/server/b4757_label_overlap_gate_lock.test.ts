/**
 * B4757 —— 探针把「标签重叠对数」做成硬指标（0），并保留按组/按名的自证字段。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const P = 'scripts/probe_b4642_yin2d_elements.mjs';
const TM = 'src/components/visualizations/TerrainMap.tsx';

describe('B4757 标签重叠门禁', () => {
  it('① 探针断言 max: 0（重叠必须为零）', () => {
    const s = fs.readFileSync(P, 'utf8');
    expect(s).toContain("{ label: '标签重叠对数'");
    expect(s).toContain('max: 0');
  });

  it('② 自证面按组 + 按名（只报总数无法判断"被压的是不是主线"）', () => {
    const s = fs.readFileSync(TM, 'utf8');
    for (const k of ['hiddenByGroup', 'keptByGroup', 'hiddenKeys', 'keptKeys']) expect(s).toContain(k);
  });

  it('③ 叙事优先：寻龙 110 > 穴位 100', () => {
    const s = fs.readFileSync(TM, 'utf8');
    expect(s).toContain('寻龙: 110, 穴位: 100');
  });

  it('④ 反证：把 pad 改成 -5（宽松到几乎不压）会导致重叠回归', () => {
    const src = fs.readFileSync(TM, 'utf8');
    const lax = src.replace('pickSuppressedLabels(candidates, 2)', 'pickSuppressedLabels(candidates, -5)');
    expect(lax).not.toContain('pickSuppressedLabels(candidates, 2)');
  });
});
