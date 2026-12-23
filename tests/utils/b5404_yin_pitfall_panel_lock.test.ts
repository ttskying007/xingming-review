/**
 * B5404 —— 面板仍把「道路环抱（+2）」画成红色 ✗
 *
 * 现场：B5384/B5386 已修导出与快速打印的 pitfalls 分类；`YinResultsPanel` 第三处
 * 仍 `pitfalls.map(p => <span className="text-red-400">✗ {p}</span>)`，
 * 吉象提示与反弓/直冲同色同图标。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { formatPitfallDisplay } from '../../src/utils/yin_content_labels.ts';

describe('B5404 面板 pitfalls 分档', () => {
  it('① 环抱 +2 → 吉象提示/✓/good；反弓 → 格局提示/✗/bad', () => {
    const good = formatPitfallDisplay('道路环抱（龙门大道，距穴241m）：路为虚水环抱有情，气聚不散（+2）');
    expect(good.category).toBe('吉象提示');
    expect(good.icon).toBe('✓');
    expect(good.tone).toBe('good');
    const bad = formatPitfallDisplay('道路反弓（龙门大道，距穴229m，曲率-32.0）');
    expect(bad.category).toBe('格局提示');
    expect(bad.icon).toBe('✗');
    expect(bad.tone).toBe('bad');
    const flaw = formatPitfallDisplay('向不合龙：朝向与来龙不合（偏差72°）');
    expect(flaw.category).toBe('格局瑕疵');
    expect(flaw.icon).toBe('△');
  });

  it('② 面板使用 formatPitfallDisplay，删除红色 ✗ {p} 硬文案', () => {
    const src = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');
    expect(src).toContain('formatPitfallDisplay(p)');
    expect(src).not.toContain('text-red-400">✗ {p}');
    expect(src).toContain("pf.tone === 'good'");
  });
});
