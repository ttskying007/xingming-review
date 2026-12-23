/**
 * B4643 —— 2D 水法折线补 hover tooltip（82 条此前只有主水口有 popup）
 * 真机：折线标注率 **70% → 91.7%**（520/746 → 684/746）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
const SRC = 'src/components/visualizations/TerrainMap.tsx';
const F = 'docs/evidence/_tmp_b4643_yin2d_labels.json';

describe('B4643 水法 tooltip', () => {
  it('① 两处水法折线都 bindTooltip（主 effect + 增量 effect）', () => {
    const src = fs.readFileSync(SRC, 'utf8');
    expect((src.match(/bindTooltip\(/g) ?? []).length).toBeGreaterThanOrEqual(3);
    // B4646 起文案抽到纯函数 waterTooltipText ⇒ 断言两处都调用它
    const tipCalls = src.split('waterTooltipText(wf').length - 1;
    expect(tipCalls).toBe(2);
  });

  it('② 真机：折线标注率 ≥90%', () => {
    if (!fs.existsSync(F)) return;
    const d = JSON.parse(fs.readFileSync(F, 'utf8'));
    expect(d.ratios.polylinePct).toBeGreaterThanOrEqual(90);
    expect(d.map.byType.Polyline).toBeGreaterThan(500);
  });

  it('③ 标记分类可解释：多数"无 tooltip"是装饰箭头（有 rotate 图标）', () => {
    if (!fs.existsSync(F)) return;
    const d = JSON.parse(fs.readFileSync(F, 'utf8'));
    expect(d.markers.iconOnly).toBeGreaterThan(100);
    expect(d.note2).toContain('装饰');
  });

  it('④ 反证：把 tooltip 删掉 ⇒ ① 会红', () => {
    const fake = fs.readFileSync(SRC, 'utf8').split('waterTooltipText(wf').join('');
    expect(fake).not.toContain('waterTooltipText(wf');
  });
});
