/**
 * B1047b 永久测试：跨系**时辰口径检查**（display-only 修复）
 *
 * 背景：B1047 审计发现三系「时」基准不一致 —— 八字（真太阳时）/七政（真太阳时）vs
 * 紫微（钟表时）。在临时辰边界二者时支可能相差一支，用户跨系对照会看到冲突而不明原因。
 *
 * 处置：新增 `checkHourBasis()` **只检测与提示**（不参与计算、不改盘面 —— 红线 4），
 * 并在紫微面板**仅在不一致时**显示告警；一致时返回说明性文案。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { checkHourBasis, HOUR_BRANCHES } from '../../src/engine/cross_system/hour_basis_check.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf-8');

describe('B1047b 跨系时辰口径检查', () => {
  it('一致时：consistent=true 且文案说明一致', () => {
    // 八字午时（zhi 索引 6）↔ 紫微 hour=6
    const r = checkHourBasis('午', 6)!;
    expect(r.consistent).toBe(true);
    expect(r.baziHourZhi).toBe('午');
    expect(r.ziweiHourZhi).toBe('午');
    expect(r.message).toContain('一致');
  });

  it('不一致时：consistent=false，文案含八字口径/紫微口径/核实建议（诚实标注）', () => {
    const r = checkHourBasis('未', 6)!; // 八字未时 vs 紫微午时（钟表时）
    expect(r.consistent).toBe(false);
    expect(r.message).toContain('未');
    expect(r.message).toContain('午');
    expect(r.message).toContain('真太阳时');
    expect(r.message).toContain('钟表时');
    expect(r.message).toContain('核实');
  });

  it('地支序完整且为十二支（子…亥）', () => {
    expect(HOUR_BRANCHES).toHaveLength(12);
    expect(HOUR_BRANCHES[0]).toBe('子');
    expect(HOUR_BRANCHES[11]).toBe('亥');
    for (const idx of [0, 6, 11]) {
      expect(checkHourBasis(HOUR_BRANCHES[idx], idx)!.consistent).toBe(true);
    }
  });

  it('健壮性：非法入参返回 null（不抛错）', () => {
    expect(checkHourBasis(undefined, 3)).toBeNull();
    expect(checkHourBasis('午', undefined)).toBeNull();
    expect(checkHourBasis('', 3)).toBeNull();
    expect(checkHourBasis('午', Number.NaN)).toBeNull();
    // 越界索引被夹取（不产生 undefined 文案）
    expect(checkHourBasis('子', 99)!.ziweiHourZhi).toBe('亥');
    expect(checkHourBasis('子', -5)!.ziweiHourZhi).toBe('子');
  });

  it('**display-only 红线**：模块不引用评分/权重/穴位选择', () => {
    const src = read('src/engine/cross_system/hour_basis_check.ts');
    expect(src).not.toMatch(/\bscore\b|\bweights\b|point_selection/);
    expect(src).not.toMatch(/Math\.random|Date\.now/);
  });

  it('面板接线：紫微面板引入并在**不一致时**渲染告警', () => {
    const panel = read('src/components/panels/ZiweiPanel.tsx');
    expect(panel).toContain('checkHourBasis');
    expect(panel).toContain('hourBasisCheck && !hourBasisCheck.consistent');
    expect(panel).toContain('hourBasisCheck.message');
  });

  it('与 B1047 差异登记呼应：注释指明「八字真太阳时 / 紫微钟表时」与 P2', () => {
    const src = read('src/engine/cross_system/hour_basis_check.ts');
    expect(src).toContain('B1047');
    expect(src).toContain('真太阳时');
    expect(src).toContain('钟表时');
  });
});
