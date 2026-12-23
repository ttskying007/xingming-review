import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * B2769 — 门店方案生成后自动展开设计节锁（实机复验补充发现）
 * 背景：结果区手风琴单开（expandedSection 默认 'sha' 外煞节），生成门店布局方案后
 *   「✨ 门店布局方案」节保持折叠——空亡警告/评分加成（⚠ 坐向犯空亡宜调门）在折叠区内，
 *   用户反馈④「没有空亡提示」的 UI 次要成因。
 * 修复：handleAnalyze 成功路径 setExpandedSection('design') 自动展开设计节。
 * 实机证据：docs/_b2769_kongwang.png（朝向 188° → 建议「⚠️ 坐向犯空亡宜调门（综合加成 -14.0）」）。
 */

describe('B2769 门店方案自动展开设计节', () => {
  it('锁1：源码锚——handleAnalyze 成功路径 setExpandedSection(design)', () => {
    const src = readFileSync(join(__dirname, '../../src/components/panels/FengshuiStoreLayoutPanel.tsx'), 'utf-8');
    // 修复锚：reportActivity layout 上报后紧跟自动展开
    expect(src).toContain("setExpandedSection('design')");
    expect(src).toContain('B2769：生成方案后自动展开设计节');
    // 顺序锚：setDesign(result) 之后才展开（成功路径，非 catch）
    const setDesignIdx = src.indexOf('setDesign(result);');
    const expandIdx = src.indexOf("setExpandedSection('design')");
    expect(setDesignIdx).toBeGreaterThan(-1);
    expect(expandIdx).toBeGreaterThan(setDesignIdx);
    // 展开调用不得位于 catch 块内（catch 里只有 setError）
    const catchIdx = src.indexOf('} catch (err: any) {');
    expect(catchIdx).toBeGreaterThan(expandIdx);
  });

  it('锁2：手风琴默认节仍为 sha（不破坏既有外煞首屏体验）', () => {
    const src = readFileSync(join(__dirname, '../../src/components/panels/FengshuiStoreLayoutPanel.tsx'), 'utf-8');
    expect(src).toContain("useState<string | null>('sha')");
  });
});
