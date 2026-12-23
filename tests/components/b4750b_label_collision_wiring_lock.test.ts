/**
 * B4750b —— 标签压制必须**两条绘制路径都接线**，且缩放/平移后重排（否则"放大仍看不见"）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const TM = 'src/components/visualizations/TerrainMap.tsx';

describe('B4750b 标签压制接线', () => {
  it('① 主 effect 与增量路径各调一次 applyLabelCollision', () => {
    const s = fs.readFileSync(TM, 'utf8');
    // B4754 起调用点带上了 __layers（开关状态），按能力匹配"两次调用"
    const calls = s.match(/applyLabelCollision\(map, /g) ?? [];
    expect(calls.length).toBeGreaterThanOrEqual(2);
  });

  it('② zoomend/moveend 去抖重排，且 cleanup 解绑', () => {
    const s = fs.readFileSync(TM, 'utf8');
    expect(s).toContain("map.on('zoomend', relayoutLabels)");
    expect(s).toContain("map.on('moveend', relayoutLabels)");
    expect(s).toContain("map.off('zoomend', relayoutLabels)");
    expect(s).toContain("map.off('moveend', relayoutLabels)");
  });

  it('③ 只设 opacity（不删对象）+ 重算前先复位', () => {
    const s = fs.readFileSync(TM, 'utf8');
    expect(s).toContain("candidates[i].el.style.opacity = '0'");
    expect(s).toContain("c.el.style.opacity = ''");
    expect(s).not.toContain('removeLayer(c.el)');
  });

  it('④ 自证计数写进 __yin2dDebug.labelCollision', () => {
    expect(fs.readFileSync(TM, 'utf8')).toMatch(/debug\.labelCollision = \{[^}]*labels: candidates\.length[^}]*suppressed: hidden\.size/);
  });
});
