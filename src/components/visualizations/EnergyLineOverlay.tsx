/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 能量线 & 煞气可视化叠加层（R2a）
 *
 * 消费 envFeatureStore 的手动标注 + sha_detection / env_feature_merge 的分析产出，
 * 在 Leaflet map 上渲染「派生」能量图层（区别于 EnvFeatureDrawLayer 的可编辑要素）：
 *   - 龙脉：由 mountain 重心指向目标的金色流动虚线
 *   - 气场：以 target 为中心的能量等值圈（有煞转橙、无煞金）
 *   - 煞气：detectSha 结果，从目标射向煞源的红色警示线 + 强度标签
 * 图层开关内置于左下角小图例。
 */

import React, { useEffect, useRef, useState } from 'react';
import { useEnvFeatureStore } from '../../stores/envFeatureStore.ts';
import { detectSha } from '../../engine/fengshui/sha_detection.ts';
import type { LatLng } from '../../engine/fengshui/annotation_schema.ts';
import { FS_COLORS } from '../../engine/fengshui/annotation_schema.ts';

interface EnergyLineOverlayProps {
  map: any;
  L: any;
  facing?: number;
}

function centroid(pts: LatLng[]): LatLng {
  let la = 0, ln = 0;
  for (const p of pts) { la += p[0]; ln += p[1]; }
  return [la / pts.length, ln / pts.length];
}

export default function EnergyLineOverlay({ map, L, facing }: EnergyLineOverlayProps) {
  const features = useEnvFeatureStore(s => s.features);
  const [show, setShow] = useState({ dragon: true, qi: true, sha: true });
  const groupRef = useRef<any>(null);

  useEffect(() => {
    if (!map || !L) return;
    groupRef.current = L.layerGroup().addTo(map);
    return () => { try { groupRef.current && map.removeLayer(groupRef.current); } catch { /* noop */ } };
  }, [map, L]);

  useEffect(() => {
    const g = groupRef.current;
    if (!g || !L) return;
    g.clearLayers();

    const active = features.filter(f => f.enabled !== false);
    const target = active.find(f => f.type === 'target')?.points?.[0];

    // ── 龙脉：山体 → 目标 金色流动虚线 ──
    if (show.dragon && target) {
      const mountains = active.filter(f => f.type === 'mountain' && f.points.length >= 3);
      for (const m of mountains) {
        const c = centroid(m.points);
        L.polyline([c, target], {
          color: FS_COLORS.mingtang, weight: 2.5, opacity: 0.7, dashArray: '10,8',
          className: 'env-flow-dragon',
        }).addTo(g).bindTooltip('龙脉来势', { direction: 'center', className: 'env-line-tip' });
      }
    }

    // ── 煞气：detectSha 红色警示线 ──
    let hasSha = false;
    if (show.sha && target) {
      const shas = detectSha(active, target);
      hasSha = shas.length > 0;
      for (const s of shas) {
        const src = active.find(f => f.id === s.featureId);
        if (!src?.points?.length) continue;
        const srcPt = src.points[0];
        L.polyline([srcPt, target], {
          color: FS_COLORS.inauspicious, weight: 2.5, opacity: 0.85, dashArray: '4,4',
          className: 'env-flow-sha',
        }).addTo(g).bindPopup(
          `<b style="color:#ef4444">${s.name}</b><br/>方位：${s.directionLabel}（${Math.round(s.direction)}°）<br/>` +
          `强度：${Math.round(s.strength)}／100　距离：${Math.round(s.distance)}m<br/>` +
          `<span style="color:#94a3b8">${s.description}</span><br/>` +
          `<span style="color:#22c55e">化解：${s.remediation}</span>`
        );
      }
    }

    // ── 气场：目标能量等值圈 ──
    if (show.qi && target) {
      const ringColor = hasSha ? FS_COLORS.warning : FS_COLORS.mingtang;
      [60, 120, 200].forEach((r, i) => {
        L.circle(target, {
          radius: r, color: ringColor, weight: 1.2, opacity: 0.5 - i * 0.1,
          fillColor: ringColor, fillOpacity: i === 0 ? 0.08 : 0.03, dashArray: '3,6',
        }).addTo(g);
      });
    }
  }, [features, show, facing, L]);

  // 注入流动动画样式（一次）
  useEffect(() => {
    if (document.getElementById('env-flow-style')) return;
    const st = document.createElement('style');
    st.id = 'env-flow-style';
    st.textContent = `
      @keyframes envDash { to { stroke-dashoffset: -100; } }
      .env-flow-dragon { animation: envDash 3s linear infinite; }
      .env-flow-sha { animation: envDash 1.5s linear infinite; }
    `;
    document.head.appendChild(st);
  }, []);

  const Toggle = ({ k, label, color }: { k: keyof typeof show; label: string; color: string }) => (
    <label className="flex items-center gap-1 cursor-pointer select-none">
      <input type="checkbox" checked={show[k]} onChange={() => setShow(s => ({ ...s, [k]: !s[k] }))} className="w-3 h-3" />
      <span style={{ color }} className="text-[10px]">{label}</span>
    </label>
  );

  return (
    <div className="absolute bottom-2 left-2 z-[880] flex flex-col gap-0.5 px-2 py-1.5 rounded-lg bg-slate-900/80 border border-slate-700 shadow-md">
      <span className="text-[11px] text-slate-400 select-none">能量线</span>
      <Toggle k="dragon" label="龙脉" color={FS_COLORS.mingtang} />
      <Toggle k="qi" label="气场" color={FS_COLORS.mingtang} />
      <Toggle k="sha" label="煞气" color={FS_COLORS.inauspicious} />
    </div>
  );
}
