/**
 * B4020 — 「两水夹一脊」面板注记
 *
 * 《撼龙经》「两水夹处是真龙」：两条平行水系（间距 100m–1km）之间的微隆土脊 = 龙脉候选。
 * 引擎 `detectTwoWatersEmbrace` 原为**零引用死代码**（B4018 标 `@unwired`），B4020 接进
 * `results[0].details.twoWatersEmbrace`；本组件负责可见化。
 *
 * 口径（与 B4019 一致）：**advisory-only 不计分**；`count === 0` 也显示（“扫过但没有”是结论）；
 * 字段缺失不渲染（不编造）。
 */
import React from 'react';

export interface TwoWatersEmbraceData {
  count?: number;
  items?: { ridgePath?: [number, number][]; confidence?: number; waterNames?: [string, string] }[];
  note?: string;
  sampledWaterCount?: number;
}

export default function TwoWatersEmbraceNote({ tw }: { tw?: TwoWatersEmbraceData | null }) {
  if (!tw || typeof tw.count !== 'number') return null;
  if (tw.count === 0) {
    return (
      <div className="text-[11px] text-slate-500 mt-0.5" data-testid="two-waters-embrace-note">
        两水夹一脊：{tw.note || '未检出夹脊龙脉'}
      </div>
    );
  }
  const top = (tw.items ?? []).slice(0, 2);
  return (
    <div className="text-[11px] text-emerald-300/80 mt-0.5" data-testid="two-waters-embrace-note">
      两水夹一脊：检出共 <span className="font-semibold">{tw.count}</span> 处夹脊龙脉候选
      {top.length > 0 && (
        <span className="text-slate-500">
          （置信 {top.map((x) => {
            const c = Number(x?.confidence);
            return x?.confidence != null && Number.isFinite(c) ? `${Math.round(c * 100)}%` : '—';
          }).join(' · ')}）
        </span>
      )}
      <span className="text-slate-500"> · 仅注记不计分，宜实地核验</span>
    </div>
  );
}
