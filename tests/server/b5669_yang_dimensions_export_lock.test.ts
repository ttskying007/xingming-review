/**
 * B5669（用户裁定·五维分离）—— 导出/PDF 面也要有五维，不只面板。
 * 只读报告 `schoolDimensions`，不改分数；强度必须注明"不是概率"。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const SRC = readFileSync('src/utils/fengshui_pdf_export.ts', 'utf8');

describe('B5669 · 阳宅 PDF 五维表', () => {
  it('导出端读 schoolDimensions 并渲染六列', () => {
    expect(SRC).toContain('schoolDimensions');
    expect(SRC).toContain('流派五维（方向/强度/完整度/来源/冲突）');
    for (const h of ['流派', '方向', '强度', '数据', '来源', '冲突']) {
      expect(SRC).toContain(`<th>${h}</th>`);
    }
  });

  it('强度注明不是概率；权重 0 不参与综合分', () => {
    expect(SRC).toContain('强度 = 距中性 50 的距离（0–100），不是概率');
    expect(SRC).toContain('权重 0 的流派不参与综合分');
  });

  it('来源/方向/完整度有中文映射（不直出英文码）', () => {
    expect(SRC).toContain("'原文校验'");
    expect(SRC).toContain("'吉凶并见'");
    expect(SRC).toContain("'未判定'");
    expect(SRC).toContain("d === 'systematic_extrapolation' ? '外推' : '未知'");
  });
});
