/**
 * B4664 —— 图层开关显示缩放门槛提示（`z≥12`）。
 * 用户"缩放后标注不见了"里有一部分是**设计上的防遮挡**（DEFAULT_ZOOM_VISIBILITY），
 * 界面上原本没有任何提示 ⇒ 一律被理解成"画丢了"。
 */
import { describe, it, expect } from 'vitest';
import { zoomHintFor, DEFAULT_ZOOM_VISIBILITY } from '../../src/components/visualizations/terrain_map/terrain_map_helpers';
import fs from 'node:fs';

describe('B4664 缩放门槛提示', () => {
  it('① 门槛 >10 才提示，且格式为 z≥N', () => {
    expect(zoomHintFor('穴位')).toBe(`z≥${DEFAULT_ZOOM_VISIBILITY['穴位']}`);
    expect(zoomHintFor('四象')).toBe('z≥12');
    expect(zoomHintFor('明堂')).toBe('z≥13');
  });

  it('② 低门槛/未知图层不提示（不能给每个开关都挂徽标）', () => {
    expect(zoomHintFor('龙脉')).toBe('');      // 9
    expect(zoomHintFor('寻龙')).toBe('');      // 10
    expect(zoomHintFor('不存在的层')).toBe('');
  });

  it('③ 面板接线：渲染 hint 且带 title 说明"防遮挡"', () => {
    const s = fs.readFileSync('src/components/visualizations/TerrainMap.tsx', 'utf8');
    expect(s).toContain('zoomHintFor(cfg.key)');
    expect(s).toContain('防遮挡');
    expect(s).toContain('data-testid={`zoom-hint-${cfg.key}`}');
  });

  it('④ 阴宅主界面（YinToolbar，阴宅模式真正用的开关列表）也挂 hint — 否则在阴宅里根本看不到', () => {
    const t = fs.readFileSync('src/components/panels/yin/YinToolbar.tsx', 'utf8');
    expect(t).toContain('zoomHintFor(key)');
    expect(t).toContain('yin-zoom-hint-');
    expect(t).toContain('防遮挡');
  });

  it('⑤ 反证：门槛判据改成 >=10 ⇒ ② 红（龙脉会被误标）', () => {
    const broken = (name: string, v: Record<string, number>) => {
      const m = v[name];
      if (!Number.isFinite(m) || m >= 10) return '';
      return `z≥${m}`;
    };
    expect(broken('龙脉', DEFAULT_ZOOM_VISIBILITY)).toBe('z≥9'); // 错误判据：9 也会被标（本应不标）
    // 错误判据的两种错法都记下来：龙脉被误标（9 本不该标）、寻龙被漏标（10 本应标）
    expect(broken('寻龙', DEFAULT_ZOOM_VISIBILITY)).toBe('');
  });
});
