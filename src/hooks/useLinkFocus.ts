/**
 * useLinkFocus — linkId 双向联动 hook（V1.4）
 *
 * 图→文：地图标注点击（source='map'）→ 详解面板内
 * [data-fs-link=linkId] 元素滚动定位 + 高亮 3 秒。
 * 文→图：详解条目调用 focusLinkOnMap(linkId) → TerrainMap
 * 订阅后 flyTo + 标注脉冲高亮。
 */

import { useEffect } from 'react';
import { onLinkFocus, emitLinkFocus } from '../components/visualizations/fs_event_bus';

/** 详解条目点击 → 地图定位（文→图） */
export function focusLinkOnMap(linkId: string): void {
  emitLinkFocus(linkId, 'panel');
}

/**
 * 订阅图→文联动：地图标注点击后滚动定位到面板内对应
 * data-fs-link 条目并临时高亮。面板挂载一次即可。
 */
export function useLinkFocusScroll(): void {
  useEffect(() => onLinkFocus(({ linkId, source }) => {
    if (source !== 'map') return;
    const esc = typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(linkId) : linkId.replace(/"/g, '\\"');
    const el = document.querySelector(`[data-fs-link="${esc}"]`) as HTMLElement | null;
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const prevOutline = el.style.outline;
    const prevOffset = el.style.outlineOffset;
    el.style.outline = '2px solid #f59e0b';
    el.style.outlineOffset = '2px';
    window.setTimeout(() => {
      el.style.outline = prevOutline;
      el.style.outlineOffset = prevOffset;
    }, 3000);
  }), []);
}
