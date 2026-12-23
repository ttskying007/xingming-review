/**
 * 阴宅手动修正即时草稿层（F11）
 *
 * 编辑模式下把 yinOverrideStore 的覆盖记录实时画到 Leaflet 地图：
 * - dragonVein：金色虚线 polyline + 顶点序号（连点即时反馈，仿 EnvFeatureDrawLayer 草稿）
 * - 点选类（穴位/水口/砂体/过峡/官鬼禽曜等）：圆点 + 中文名 tooltip
 * 退出编辑模式即清空，不与引擎渲染层（YinMapView）争夺已合并结果的展示。
 */

import { useEffect, useRef } from 'react';
import { useYinOverrideStore } from '../../../stores/yinOverrideStore';
import { formatOverrideKey } from '../../../utils/yin_content_labels';

interface YinOverrideDraftLayerProps {
  /** TerrainMap onMapReady 暴露的 Leaflet map 实例 */
  map: any;
  /** TerrainMap onMapReady 暴露的 L 模块 */
  L: any;
}

const DRAFT_COLOR = '#fbbf24'; // 琥珀金：与自动分析龙脉红/水蓝区分

/** value 是 [lat, lng] 坐标的点类覆盖 */
function isLatLng(v: unknown): v is [number, number] {
  return Array.isArray(v) && v.length === 2
    && typeof v[0] === 'number' && typeof v[1] === 'number';
}

export default function YinOverrideDraftLayer({ map, L }: YinOverrideDraftLayerProps) {
  const editMode = useYinOverrideStore(s => s.editMode);
  const overrides = useYinOverrideStore(s => s.overrides);
  const groupRef = useRef<any>(null);

  useEffect(() => {
    if (!map || !L) return;
    groupRef.current = L.layerGroup().addTo(map);
    return () => {
      try { groupRef.current && map.removeLayer(groupRef.current); } catch { /* noop */ }
    };
  }, [map, L]);

  useEffect(() => {
    const g = groupRef.current;
    if (!g || !L) return;
    g.clearLayers();
    if (!editMode) return;

    // 龙脉连点草稿：虚线 + 顶点序号
    const veinPts = overrides.dragonVein?.value as [number, number][] | undefined;
    if (Array.isArray(veinPts) && veinPts.length > 0) {
      if (veinPts.length >= 2) {
        L.polyline(veinPts, { color: DRAFT_COLOR, weight: 3, dashArray: '6,6', opacity: 0.9 }).addTo(g);
      }
      veinPts.forEach((p, i) => {
        L.circleMarker(p, { radius: 5, color: DRAFT_COLOR, fillColor: '#fff', fillOpacity: 1, weight: 2 })
          .addTo(g).bindTooltip(String(i + 1), { permanent: true, direction: 'top', className: 'env-draft-idx' });
      });
    }

    // 点选类覆盖：可拖拽圆点 + 中文名（4.3 手工模式强化：拖拽即时更新坐标；评分变化经 manual_merge 在确认后重算）
    for (const [key, rec] of Object.entries(overrides)) {
      if (key === 'dragonVein' || !rec || !isLatLng(rec.value)) continue;
      L.circleMarker(rec.value, { radius: 6, color: DRAFT_COLOR, fillColor: DRAFT_COLOR, fillOpacity: 0.6, weight: 2, draggable: true })
        .on('dragend', (ev: any) => {
          const ll = ev.target.getLatLng();
          if (ll && Number.isFinite(ll.lat) && Number.isFinite(ll.lng)) {
            useYinOverrideStore.getState().setOverride(key as any, [ll.lat, ll.lng]);
          }
        })
        .addTo(g).bindTooltip(formatOverrideKey(key), { permanent: true, direction: 'top', className: 'env-draft-idx' });
    }
  }, [editMode, overrides, L]);

  return null;
}
