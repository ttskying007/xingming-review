/**
 * B4019 — 「水交则龙止」面板注记
 *
 * 《撼龙经》「分枝劈脉纵横去，气血钩连逢水住」：两条水系交汇处后方微隆起 = 龙止结穴候选。
 * 引擎侧 `detectWaterConfluenceXue`（`yin/dragon_vein.ts`）原为**零引用死代码**（B4018 标 `@unwired`），
 * B4019 接进 `results[0].details.waterConfluenceXue`；本组件负责**可见化**。
 *
 * 口径：
 * - **advisory-only**：不参与评分（缺 OSM 水系时判据会退化，加分等于把“缺数据”变“结论变好”）；
 * - `count === 0` 也要显示（“已扫描但没有”本身就是结论，不显示会被读成“没算”）；
 * - 字段缺失（老报告/降级路径）时**不渲染**，不编造。
 */
import React from 'react';

export interface WaterConfluenceXueData {
  count?: number;
  points?: { position?: [number, number]; score?: number; elevation?: number }[];
  note?: string;
  sampledWaterCount?: number;
}

export default function WaterConfluenceNote({ wcx }: { wcx?: WaterConfluenceXueData | null }) {
  if (!wcx || typeof wcx.count !== 'number') return null;
  if (wcx.count === 0) {
    return (
      <div className="text-[11px] text-slate-500 mt-0.5" data-testid="water-confluence-note">
        水交则龙止：{wcx.note || '未检出交汇结穴'}
      </div>
    );
  }
  const top = (wcx.points ?? []).slice(0, 3);
  return (
    <div className="text-[11px] text-sky-300/80 mt-0.5" data-testid="water-confluence-note">
      水交则龙止：检出共 <span className="font-semibold">{wcx.count}</span> 处交汇结穴候选
      {top.length > 0 && (
        <span className="text-slate-500">
          （前 {top.length}：{top.map((p) => {
            const sc = Number(p?.score);
            return p?.score != null && Number.isFinite(sc) ? `${sc.toFixed(0)}分` : '—';
          }).join(' · ')}）
        </span>
      )}
      <span className="text-slate-500"> · 仅注记不计分，宜实地核验</span>
    </div>
  );
}
