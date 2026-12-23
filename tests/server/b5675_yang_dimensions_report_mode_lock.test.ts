/**
 * B5675（用户裁定·五维分离）—— 报告模式/打印端也要有五维（与面板、PDF 同源）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const SRC = readFileSync('src/utils/report_section_content.ts', 'utf8');

describe('B5675 · 报告模式五维', () => {
  it('schools 章读取 schoolDimensions 并渲染六列', () => {
    expect(SRC).toContain('schoolDimensions');
    expect(SRC).toContain('流派五维（方向/强度/完整度/来源/冲突）');
    expect(SRC).toContain("dataTable(['流派', '方向', '强度', '数据', '来源', '冲突']");
  });

  it('强度写明不是概率；权重 0 不参与综合分', () => {
    expect(SRC).toContain('强度 = 距中性 50 的距离（0–100），不是概率');
    expect(SRC).toContain('权重 0 的流派不参与综合分');
  });

  it('标签映射复用中文（不直出英文码）', () => {
    expect(SRC).toContain("'吉凶并见'");
    expect(SRC).toContain("'原文校验'");
    expect(SRC).toContain("'外推'");
  });
});
