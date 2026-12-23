/**
 * B5409 —— 面板 shaDetected 不分类：向不合龙仍混在「外煞」里
 *
 * B5393 只修了导出；面板 shaList 仍只显示 `⚠ 向不合龙`，没有「格局瑕疵」标签。
 * 把分类抽到 yin_content_labels，导出/面板共用。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { classifyShaDetected } from '../../src/utils/yin_content_labels.ts';

describe('B5409 阴宅 shaDetected 分类', () => {
  it('① xiangbuhe/向不合龙 → 格局瑕疵；fanbo → 外煞', () => {
    expect(classifyShaDetected({ type: 'xiangbuhe', name: '向不合龙' })).toBe('格局瑕疵');
    expect(classifyShaDetected({ name: '向不合龙' })).toBe('格局瑕疵');
    expect(classifyShaDetected({ type: 'fanbo', name: '路反弓' })).toBe('外煞');
  });

  it('② 面板显示分类，导出也走同一函数', () => {
    const panel = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');
    const exportSrc = fs.readFileSync('src/utils/report_section_content.ts', 'utf8');
    expect(panel).toContain('classifyShaDetected(s)');
    expect(exportSrc).toContain('classifyShaDetected(s)');
    expect(panel).not.toMatch(/s\.type === 'xiangbuhe'/);
  });
});
