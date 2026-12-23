/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * AnchorNav — 锚点快速导航
 * 横向固定，IntersectionObserver 高亮当前可见 section
 */

import React, { useEffect, useState, useRef } from "react";

export interface ReportSection {
  id: string;
  label: string;
  icon: string;
}

export const REPORT_SECTIONS: ReportSection[] = [
  // B5314：顺序必须与 ReportLayout 的 DOM 顺序一致（b5314 锁会按源码位置对拍）
  { id: "bazi",           label: "八字",         icon: "☰" },
  { id: "ziwei-qizheng",  label: "紫微·七政",    icon: "☆" },
  { id: "numerology",     label: "铁板·邵子·皇极", icon: "☷" },
  { id: "dading",         label: "大定数",       icon: "◉" },
  { id: "qimen",          label: "奇门·六爻",    icon: "◈" },
  { id: "dayun",          label: "大运流年",      icon: "⟳" },
  { id: "validation",     label: "交叉验证",      icon: "⚖" },
  { id: "kinship",        label: "六亲神煞",      icon: "☯" },
  { id: "completeness",   label: "完整性·口径",   icon: "✓" },
  { id: "conclusion",     label: "综合结论",      icon: "★" },
];

interface AnchorNavProps {
  sections?: ReportSection[];
  containerRef?: React.RefObject<HTMLElement | null>;
}

export default function AnchorNav({
  sections = REPORT_SECTIONS,
  containerRef,
}: AnchorNavProps) {
  const [activeId, setActiveId] = useState<string>(sections[0]?.id ?? "");
  const observerRef = useRef<IntersectionObserver | null>(null);

  useEffect(() => {
    const root = containerRef?.current ?? null;
    const ids = sections.map(s => s.id);

    observerRef.current?.disconnect();

    const cb: IntersectionObserverCallback = (entries) => {
      // pick the entry that is most visible
      let best: IntersectionObserverEntry | null = null;
      for (const entry of entries) {
        if (entry.isIntersecting) {
          if (!best || entry.intersectionRatio > best.intersectionRatio) {
            best = entry;
          }
        }
      }
      if (best) {
        setActiveId(best.target.id);
      }
    };

    observerRef.current = new IntersectionObserver(cb, {
      root,
      rootMargin: "-80px 0px -60% 0px",
      threshold: [0, 0.1, 0.5],
    });

    ids.forEach(id => {
      const el = document.getElementById(id);
      if (el) observerRef.current?.observe(el);
    });

    return () => observerRef.current?.disconnect();
  }, [sections, containerRef]);

  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <nav
      className="flex items-center gap-0.5 px-2 py-1 overflow-x-auto scrollbar-none"
      role="tablist"
    >
      {sections.map(sec => {
        const active = sec.id === activeId;
        return (
          <button
            key={sec.id}
            role="tab"
            aria-selected={active}
            onClick={() => scrollTo(sec.id)}
            className={[
              "flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap transition-all cursor-pointer select-none",
              active
                ? "bg-amber-900/40 text-amber-300 border border-amber-600/50 shadow-sm"
                : "text-slate-500 hover:text-slate-300 hover:bg-slate-800/60 border border-transparent",
            ].join(" ")}
          >
            <span className="text-[10px] leading-none">{sec.icon}</span>
            <span>{sec.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
