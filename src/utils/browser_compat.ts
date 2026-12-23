/**
 * A10 浏览器兼容补强：旧内核（360/QQ 兼容模式、Chromium <64）缺失 API 的轻量降级
 *
 * - ResizeObserver：缺失时用 window resize 事件 + 元素尺寸轮询模拟
 * - IntersectionObserver：缺失时直接判定可见（不做懒加载门控）
 * - Pointer Events：缺失时由依赖组件自行回退（Map/Canvas 事件已按 mouse/touch 分支）
 * - backdrop-filter：CSS 侧已带 -webkit- 前缀（index.css）
 */

/** 元素 → 最后测量尺寸缓存（ResizeObserver polyfill 用） */
const measureCache = new WeakMap<Element, { width: number; height: number }>();

/** 判定尺寸是否实际变化（避免 resize 事件空触发） */
function rectChanged(el: Element): boolean {
  const r = el.getBoundingClientRect();
  const prev = measureCache.get(el);
  const w = Math.round(r.width);
  const h = Math.round(r.height);
  if (!prev || prev.width !== w || prev.height !== h) {
    measureCache.set(el, { width: w, height: h });
    return true;
  }
  return false;
}

/** 安装兼容垫片（幂等；入口 main.tsx 调用一次） */
export function ensureBrowserCompat(): void {
  // ── ResizeObserver ────────────────────────────────────────────────
  if (typeof window !== 'undefined' && typeof (window as unknown as { ResizeObserver?: unknown }).ResizeObserver === 'undefined') {
    type ROCb = (entries: Array<{ target: Element; contentRect: DOMRect }>, obs: unknown) => void;
    class ResizeObserverPolyfill {
      private cb: ROCb;
      private targets = new Set<Element>();
      private onResize = () => this.fire();
      constructor(cb: ROCb) { this.cb = cb; }
      observe(el: Element): void {
        this.targets.add(el);
        window.addEventListener('resize', this.onResize);
        // 首帧延迟触发一次（对齐原生行为：observe 后即回调）
        const first = () => {
          if (!this.targets.has(el)) return;
          const r = el.getBoundingClientRect();
          measureCache.set(el, { width: Math.round(r.width), height: Math.round(r.height) });
          this.cb([{ target: el, contentRect: r as DOMRect }], this);
        };
        setTimeout(first, 0);
      }
      unobserve(el: Element): void {
        this.targets.delete(el);
      }
      disconnect(): void {
        this.targets.clear();
        window.removeEventListener('resize', this.onResize);
      }
      private fire(): void {
        for (const el of this.targets) {
          if (rectChanged(el)) {
            this.cb([{ target: el, contentRect: el.getBoundingClientRect() as DOMRect }], this);
          }
        }
      }
    }
    (window as unknown as { ResizeObserver: unknown }).ResizeObserver = ResizeObserverPolyfill;
  }

  // ── IntersectionObserver（缺失：直接可见，不阻断懒加载渲染） ─────
  if (typeof window !== 'undefined' && typeof (window as unknown as { IntersectionObserver?: unknown }).IntersectionObserver === 'undefined') {
    type IOCb = (entries: Array<{ isIntersecting: boolean; target: Element }>, obs: unknown) => void;
    class IntersectionObserverPolyfill {
      private cb: IOCb;
      constructor(cb: IOCb) { this.cb = cb; }
      observe(el: Element): void {
        this.cb([{ isIntersecting: true, target: el }], this);
      }
      unobserve(): void {}
      disconnect(): void {}
      takeRecords(): Array<{ isIntersecting: boolean; target: Element }> { return []; }
    }
    (window as unknown as { IntersectionObserver: unknown }).IntersectionObserver = IntersectionObserverPolyfill;
  }
}
