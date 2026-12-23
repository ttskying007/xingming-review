/**
 * 风水可视化轻量事件总线（V1.2 术语弹卡 / V1.4 双向联动共用）
 *
 * 基于 window CustomEvent，无新依赖：
 * - fs:term-click   —— 点击标注/详解中的术语链接 → 打开术语弹卡
 * - fs:link-focus   —— linkId 双向联动（图→文 / 文→图）
 */

export const FS_TERM_CLICK_EVENT = 'fs:term-click';
export const FS_LINK_FOCUS_EVENT = 'fs:link-focus';

export interface TermClickDetail {
  termId: string;
  /** S6：事件来源面板标识（可选），多面板共存时订阅方据此过滤防串扰 */
  panelId?: string;
}

export interface LinkFocusDetail {
  linkId: string;
  /** 事件来源：map=点击地图标注（文侧滚动定位），panel=点击详解条目（地图 flyTo+高亮） */
  source: 'map' | 'panel';
  /** S6：事件来源面板标识（可选），多面板共存时订阅方据此过滤防串扰 */
  panelId?: string;
}

/** 发出术语点击事件（打开术语弹卡） */
export function emitTermClick(termId: string, panelId?: string): void {
  if (!termId) return;
  window.dispatchEvent(new CustomEvent<TermClickDetail>(FS_TERM_CLICK_EVENT, { detail: { termId, panelId } }));
}

/** 订阅术语点击事件，返回取消订阅函数；传入 panelId 时仅响应同面板/无来源事件（S6） */
export function onTermClick(handler: (termId: string) => void, panelId?: string): () => void {
  const listener = (e: Event) => {
    const detail = (e as CustomEvent<TermClickDetail>).detail;
    if (!detail?.termId) return;
    if (panelId && detail.panelId && detail.panelId !== panelId) return;
    handler(detail.termId);
  };
  window.addEventListener(FS_TERM_CLICK_EVENT, listener);
  return () => window.removeEventListener(FS_TERM_CLICK_EVENT, listener);
}

/** 发出 linkId 联动事件 */
export function emitLinkFocus(linkId: string, source: LinkFocusDetail['source'], panelId?: string): void {
  if (!linkId) return;
  window.dispatchEvent(new CustomEvent<LinkFocusDetail>(FS_LINK_FOCUS_EVENT, { detail: { linkId, source, panelId } }));
}

/** 订阅 linkId 联动事件，返回取消订阅函数；传入 panelId 时仅响应同面板/无来源事件（S6） */
export function onLinkFocus(handler: (detail: LinkFocusDetail) => void, panelId?: string): () => void {
  const listener = (e: Event) => {
    const detail = (e as CustomEvent<LinkFocusDetail>).detail;
    if (!detail?.linkId) return;
    if (panelId && detail.panelId && detail.panelId !== panelId) return;
    handler(detail);
  };
  window.addEventListener(FS_LINK_FOCUS_EVENT, listener);
  return () => window.removeEventListener(FS_LINK_FOCUS_EVENT, listener);
}

let termDelegationRefCount = 0;

const termDelegationListener = (e: Event): void => {
  const target = (e.target as HTMLElement)?.closest?.('[data-fs-term]');
  if (!target) return;
  const termId = target.getAttribute('data-fs-term');
  if (termId) {
    e.preventDefault();
    emitTermClick(termId);
  }
};

/**
 * 安装术语链接事件委托（引用计数）：
 * 捕获文档内任意带 data-fs-term 属性元素的点击（Leaflet popup 等原生 HTML 场景），
 * 转为 fs:term-click 事件。
 * 返回卸载函数：计数归零时移除 document 监听，避免无订阅者时仍全局 preventDefault。
 */
export function installTermLinkDelegation(): () => void {
  if (typeof document === 'undefined') return () => {};
  termDelegationRefCount++;
  if (termDelegationRefCount === 1) {
    document.addEventListener('click', termDelegationListener);
  }
  let released = false;
  return () => {
    if (released) return;
    released = true;
    termDelegationRefCount--;
    if (termDelegationRefCount === 0) {
      document.removeEventListener('click', termDelegationListener);
    }
  };
}
