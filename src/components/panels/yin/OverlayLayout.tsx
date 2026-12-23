/**
 * 阴宅面板浮层布局（阶段1-10）
 *
 * R6：实现提升为通用组件 shared/OverlayLayout（阴阳宅共用），
 * 本文件保留 re-export，阴宅消费方（YinToolbar/YinResultsPanel/YinPanelOverlays）零改动。
 */
export {
  OVERLAY_Z,
  OverlaySlot,
  OverlaySection,
  OverlayManager,
  OverlayCollapsible,
  OverlayMasterToggle,
  useOverlayManager,
} from '../shared/OverlayLayout';
export type { OverlaySlotName } from '../shared/OverlayLayout';
