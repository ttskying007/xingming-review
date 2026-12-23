/**
 * 全生命周期事件窗口共享 hook（goal 087acfa8）
 *
 * 动机：四体系事件时间轴此前各自窄区间重算（紫微 5 年 / 七政近 3 年 / 八字当前大运 10 年），
 * 而聚合器 collectReportEventWindows 已支持全寿程（birthYear+80）全周期输出。
 * 本 hook 将聚合结果提升为 React hook，四面板共享同一份计算（避免重复天象/流年重算），
 * 与 OverviewPanel 主轴同口径（同一引擎函数、同一区间语义）。
 *
 * 体系独立性红线：各体系事件窗由各体系引擎独立产出，本 hook 仅聚合转发，不做跨体系融合改写。
 * 性能：七政流月全周期 ~4.6s（星历逐月中气点），故计算放 setTimeout(0) 让出首屏，
 * 结果缓存按 report 引用缓存（同一命盘不重算）。
 */
import { useEffect, useState } from 'react';
// B3005：aggregator（cross_system→四系引擎全家 ~5.9MB）改动态 import——hook 本体保持
// 轻链，静态 import 会把 ZiweiPanel/OverviewPanel 首开闭包重新拉回全家。
import type { EventWindow } from '../engine/types.ts';
import type { FullXMSYReport } from '../engine/types.ts';

export interface SystemEventEntry {
  system: string;
  events: EventWindow[];
}

export interface LifecycleEventState {
  /** 各体系全周期事件窗（system → windows）；未产出体系缺席 */
  bySystem: Map<string, EventWindow[]>;
  computing: boolean;
}

/** 模块级缓存：同一 report 引用 + 同一 windowYears 只算一次（切面板/Tab 不重算） */
const cache = new WeakMap<FullXMSYReport, LifecycleEventState>();

export function useLifecycleEventWindows(report: FullXMSYReport | null | undefined): LifecycleEventState {
  const [state, setState] = useState<LifecycleEventState>(() => {
    const hit = report ? cache.get(report) : undefined;
    return hit ?? { bySystem: new Map(), computing: true };
  });

  useEffect(() => {
    if (!report) {
      setState({ bySystem: new Map(), computing: false });
      return;
    }
    const cached = cache.get(report);
    if (cached) {
      setState(cached);
      return;
    }
    let cancelled = false;
    setState({ bySystem: new Map(), computing: true });
    // 让出首帧（与 OverviewPanel 同策略：setTimeout 0 而非 requestIdleCallback）
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      import('../engine/cross_system/report_event_aggregator.ts')
        .then((m) => {
          if (cancelled) return;
          const entries = m.collectReportEventWindows(report);
          const bySystem = new Map<string, EventWindow[]>();
          for (const e of entries) bySystem.set(e.system, e.events);
          const next: LifecycleEventState = { bySystem, computing: false };
          cache.set(report, next);
          setState(next);
        })
        .catch((e) => {
          console.warn('[useLifecycleEventWindows] 全周期事件聚合失败，各面板回退为空:', e);
          if (!cancelled) setState({ bySystem: new Map(), computing: false });
        });
    }, 0);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [report]);

  return state;
}

/** 便捷取用：某体系事件窗（无数据返回空数组） */
export function useSystemEvents(report: FullXMSYReport | null | undefined, system: string): {
  events: EventWindow[];
  computing: boolean;
} {
  const { bySystem, computing } = useLifecycleEventWindows(report);
  return { events: bySystem.get(system) ?? [], computing };
}
