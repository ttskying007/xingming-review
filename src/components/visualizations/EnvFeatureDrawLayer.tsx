/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 外环境特征绘制层（R2a）
 *
 * 挂在 TerrainMap 暴露的 Leaflet map 实例上，提供 8 类环境特征的绘制工具链：
 *   - 单点类（target / building / sharp_sha / energy_boost）：点击放置；sharp_sha 放置后
 *     出现方向把手（可拖拽）调整朝向角
 *   - 折线类（water / road / reverse_bow）：连续点击加点 → 双击 / 回车完成 → ESC / 右键取消
 *   - 多边形类（mountain）：连续点击加点 → 双击 / 回车完成（自动首尾闭合）
 *   - 选中特征后顶点可拖拽微调
 * 工具栏含 8 类按钮 + 撤销 + 清空。数据读写 useEnvFeatureStore，纯前端本地持久化。
 */

import React, { useEffect, useRef, useCallback } from 'react';
import {
  useEnvFeatureStore, type EnvFeature, type EnvFeatureType, type EnvDrawTool,
} from '../../stores/envFeatureStore.ts';
import type { LatLng } from '../../engine/fengshui/annotation_schema.ts';
import { FS_COLORS } from '../../engine/fengshui/annotation_schema.ts';
import {
  MapPin, Mountain, Waves, Route, Building2, Triangle, Sparkles,
  RotateCcw, Trash2, Undo2, Move,
} from 'lucide-react';
import { OverlaySlot, OverlayCollapsible } from '../panels/shared/OverlayLayout.tsx';

interface EnvFeatureDrawLayerProps {
  /** TerrainMap onMapReady 暴露的 Leaflet map 实例 */
  map: any;
  /** TerrainMap onMapReady 暴露的 L 模块 */
  L: any;
  /** 目标朝向（用于方向把手默认值） */
  facing?: number;
  /** true 时不渲染自带 top-center 工具栏（改由 TerrainMap 的 toolbarExtra 内联合并显示） */
  toolbarInline?: boolean;
}

type ToolMeta = { key: EnvFeatureType; label: string; icon: React.ReactNode; geom: 'point' | 'line' | 'polygon' };

const TOOLS: ToolMeta[] = [
  { key: 'target', label: '目标', icon: <MapPin className="w-3.5 h-3.5" />, geom: 'point' },
  { key: 'mountain', label: '山体', icon: <Mountain className="w-3.5 h-3.5" />, geom: 'polygon' },
  { key: 'water', label: '水路', icon: <Waves className="w-3.5 h-3.5" />, geom: 'line' },
  { key: 'road', label: '道路', icon: <Route className="w-3.5 h-3.5" />, geom: 'line' },
  { key: 'reverse_bow', label: '反弓', icon: <Waves className="w-3.5 h-3.5" />, geom: 'line' },
  { key: 'building', label: '高楼', icon: <Building2 className="w-3.5 h-3.5" />, geom: 'point' },
  { key: 'sharp_sha', label: '尖角煞', icon: <Triangle className="w-3.5 h-3.5" />, geom: 'point' },
  { key: 'energy_boost', label: '生气点', icon: <Sparkles className="w-3.5 h-3.5" />, geom: 'point' },
];

const GEOM: Record<EnvFeatureType, 'point' | 'line' | 'polygon'> = TOOLS.reduce((acc, t) => {
  acc[t.key] = t.geom; return acc;
}, {} as Record<EnvFeatureType, 'point' | 'line' | 'polygon'>);

const STYLE: Record<EnvFeatureType, { color: string; fill?: string }> = {
  mountain: { color: FS_COLORS.sand, fill: FS_COLORS.sand },
  water: { color: FS_COLORS.water },
  road: { color: FS_COLORS.info },
  reverse_bow: { color: FS_COLORS.inauspicious },
  building: { color: '#64748b', fill: '#64748b' },
  sharp_sha: { color: FS_COLORS.inauspicious },
  target: { color: FS_COLORS.mingtang },
  energy_boost: { color: FS_COLORS.auspicious },
};

const TYPE_LABEL: Record<EnvFeatureType, string> = {
  mountain: '山体', water: '水路', road: '道路', reverse_bow: '反弓',
  building: '高楼', sharp_sha: '尖角煞', target: '目标', energy_boost: '生气点',
};

export default function EnvFeatureDrawLayer({ map, L, facing, toolbarInline = false }: EnvFeatureDrawLayerProps) {
  const features = useEnvFeatureStore(s => s.features);
  const drawTool = useEnvFeatureStore(s => s.drawTool);
  const editingId = useEnvFeatureStore(s => s.editingId);
  const setDrawTool = useEnvFeatureStore(s => s.setDrawTool);
  const setEditingId = useEnvFeatureStore(s => s.setEditingId);
  const addFeature = useEnvFeatureStore(s => s.addFeature);
  const updateFeature = useEnvFeatureStore(s => s.updateFeature);
  const undoLast = useEnvFeatureStore(s => s.undoLast);
  const clearAll = useEnvFeatureStore(s => s.clearAll);

  // 已完成特征渲染层组 / 绘制草稿层组
  const featureGroupRef = useRef<any>(null);
  const draftGroupRef = useRef<any>(null);
  const draftPointsRef = useRef<LatLng[]>([]);
  const drawToolRef = useRef<EnvDrawTool>(drawTool);
  drawToolRef.current = drawTool;

  // ── 初始化两个层组 ──
  useEffect(() => {
    if (!map || !L) return;
    featureGroupRef.current = L.layerGroup().addTo(map);
    draftGroupRef.current = L.layerGroup().addTo(map);
    return () => {
      try { featureGroupRef.current && map.removeLayer(featureGroupRef.current); } catch { /* noop */ }
      try { draftGroupRef.current && map.removeLayer(draftGroupRef.current); } catch { /* noop */ }
    };
  }, [map, L]);

  // ── 完成一次多点绘制 ──
  const finishDraft = useCallback(() => {
    // Leaflet dblclick 前会先派发两次 click，去掉末尾近重复顶点（约 <1m）
    const raw = draftPointsRef.current;
    const pts: LatLng[] = [];
    for (const p of raw) {
      const last = pts[pts.length - 1];
      if (last && Math.abs(last[0] - p[0]) < 1e-5 && Math.abs(last[1] - p[1]) < 1e-5) continue;
      pts.push(p);
    }
    const tool = drawToolRef.current;
    if (!tool || GEOM[tool] === 'point') return;
    const minPts = GEOM[tool] === 'polygon' ? 3 : 2;
    if (pts.length >= minPts) {
      addFeature({ type: tool, points: pts.slice() });
    }
    draftPointsRef.current = [];
    draftGroupRef.current?.clearLayers();
    setDrawTool(null);
  }, [addFeature, setDrawTool]);

  const cancelDraft = useCallback(() => {
    draftPointsRef.current = [];
    draftGroupRef.current?.clearLayers();
    setDrawTool(null);
  }, [setDrawTool]);

  // ── 重绘草稿预览 ──
  const redrawDraft = useCallback(() => {
    const g = draftGroupRef.current;
    if (!g || !L) return;
    g.clearLayers();
    const tool = drawToolRef.current;
    const pts = draftPointsRef.current;
    if (!tool || pts.length === 0) return;
    const st = STYLE[tool];
    if (GEOM[tool] === 'polygon' && pts.length >= 2) {
      L.polygon(pts, { color: st.color, weight: 2, dashArray: '5,5', fillOpacity: 0.1 }).addTo(g);
    } else if (pts.length >= 2) {
      L.polyline(pts, { color: st.color, weight: 2, dashArray: '5,5' }).addTo(g);
    }
    pts.forEach((p, i) => {
      L.circleMarker(p, { radius: 4, color: st.color, fillColor: '#fff', fillOpacity: 1, weight: 2 })
        .addTo(g).bindTooltip(String(i + 1), { permanent: true, direction: 'top', className: 'env-draft-idx' });
    });
  }, [L]);

  // ── 地图点击：绘制入口 ──
  useEffect(() => {
    if (!map || !L) return;
    const onClick = (e: any) => {
      const tool = drawToolRef.current;
      if (!tool) return;
      const latlng: LatLng = [e.latlng.lat, e.latlng.lng];
      if (GEOM[tool] === 'point') {
        // 单点类：立即放置
        const extra: Partial<EnvFeature> = {};
        if (tool === 'sharp_sha') extra.direction = facing ?? 0;
        if (tool === 'building') extra.height = 20;
        const id = addFeature({ type: tool, points: [latlng], ...extra });
        setDrawTool(null);
        if (tool === 'sharp_sha') setEditingId(id); // 立即进入方向调整
      } else {
        draftPointsRef.current = [...draftPointsRef.current, latlng];
        redrawDraft();
      }
    };
    const onDblClick = (e: any) => {
      if (!drawToolRef.current || GEOM[drawToolRef.current] === 'point') return;
      if (e?.originalEvent) L.DomEvent.stop(e.originalEvent);
      finishDraft();
    };
    const onContextMenu = (e: any) => {
      if (!drawToolRef.current) return;
      if (e?.originalEvent) L.DomEvent.preventDefault(e.originalEvent);
      cancelDraft();
    };
    map.on('click', onClick);
    map.on('dblclick', onDblClick);
    map.on('contextmenu', onContextMenu);
    return () => {
      map.off('click', onClick);
      map.off('dblclick', onDblClick);
      map.off('contextmenu', onContextMenu);
    };
  }, [map, L, facing, addFeature, setDrawTool, setEditingId, redrawDraft, finishDraft, cancelDraft]);

  // ── 绘制态下禁用地图拖拽/双击缩放（防止点击被拖拽手势吞掉、地图乱移）；键盘 Enter/Esc ──
  useEffect(() => {
    if (!map) return;
    if (drawTool) {
      map.dragging?.disable();
    } else {
      map.dragging?.enable();
    }
    if (drawTool && GEOM[drawTool] !== 'point') {
      map.doubleClickZoom?.disable();
    } else {
      map.doubleClickZoom?.enable();
    }
    const onKey = (ev: KeyboardEvent) => {
      if (!drawToolRef.current) return;
      if (ev.key === 'Enter') { ev.preventDefault(); finishDraft(); }
      else if (ev.key === 'Escape') { ev.preventDefault(); cancelDraft(); }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      map.doubleClickZoom?.enable();
      map.dragging?.enable();
    };
  }, [map, drawTool, finishDraft, cancelDraft]);

  // ── 工具栏内联合并后：切换工具即清除残留草稿（原工具栏 cancelDraft 职责迁移至此） ──
  useEffect(() => {
    draftPointsRef.current = [];
    draftGroupRef.current?.clearLayers();
  }, [drawTool]);

  // ── 渲染已完成特征 ──
  useEffect(() => {
    const g = featureGroupRef.current;
    if (!g || !L) return;
    g.clearLayers();
    for (const f of features) {
      if (!f.points?.length) continue;
      const st = STYLE[f.type];
      const active = f.enabled !== false;
      const opacity = active ? 1 : 0.35;
      const geom = GEOM[f.type];

      if (geom === 'polygon') {
        L.polygon(f.points, { color: st.color, weight: 2, fillColor: st.fill, fillOpacity: active ? 0.18 : 0.06, opacity })
          .addTo(g).on('click', () => setEditingId(f.id === editingId ? null : f.id));
      } else if (geom === 'line') {
        const isBow = f.type === 'reverse_bow';
        L.polyline(f.points, { color: st.color, weight: f.type === 'water' ? 3 : 2.5, opacity, dashArray: isBow ? '8,4' : undefined })
          .addTo(g).on('click', () => setEditingId(f.id === editingId ? null : f.id));
        // 水路流向箭头（首点=上游 → 末点）
        if (f.type === 'water' && f.points.length >= 2) {
          const mid = midpoint(f.points);
          const ang = bearing(f.points[0], f.points[f.points.length - 1]);
          L.marker(mid, { icon: arrowIcon(L, st.color, ang), interactive: false }).addTo(g);
        }
      } else {
        // 单点类
        L.marker(f.points[0], { icon: pointIcon(L, f), opacity })
          .addTo(g).on('click', () => setEditingId(f.id === editingId ? null : f.id));
        // 尖角煞方向锥
        if (f.type === 'sharp_sha' && typeof f.direction === 'number') {
          L.marker(f.points[0], { icon: shaConeIcon(L, f.direction), interactive: false, opacity }).addTo(g);
        }
      }
    }

    // ── 选中特征：顶点拖拽把手 + 尖角方向把手 ──
    const editing = features.find(f => f.id === editingId);
    if (editing && editing.points.length) {
      editing.points.forEach((p, idx) => {
        const handle = L.marker(p, { draggable: true, icon: vertexIcon(L) }).addTo(g);
        handle.on('drag', (ev: any) => {
          const ll = ev.target.getLatLng();
          const nextPts = editing.points.slice();
          nextPts[idx] = [ll.lat, ll.lng];
          // 拖拽期间实时不落库过频，dragend 落库；此处仅视觉，交由 dragend 存储
          (handle as any)._pending = nextPts;
        });
        handle.on('dragend', () => {
          const nextPts = (handle as any)._pending as LatLng[] | undefined;
          if (nextPts) updateFeature(editing.id, { points: nextPts });
        });
      });
      // 尖角煞方向把手：距点约 30m 处一个可拖拽点，拖拽改 direction
      if (editing.type === 'sharp_sha') {
        const dir = editing.direction ?? 0;
        const handlePos = destPoint(editing.points[0], dir, 40);
        const dh = L.marker(handlePos, { draggable: true, icon: dirHandleIcon(L) }).addTo(g);
        dh.on('drag', (ev: any) => {
          const ll = ev.target.getLatLng();
          const nd = bearing(editing.points[0], [ll.lat, ll.lng]);
          (dh as any)._dir = nd;
        });
        dh.on('dragend', () => {
          const nd = (dh as any)._dir;
          if (typeof nd === 'number') updateFeature(editing.id, { direction: Math.round(nd) });
        });
      }
    }
  }, [features, editingId, L, setEditingId, updateFeature]);

  // ── 工具栏 UI（R6 插槽制度：定位/层级交给 OverlaySlot，可被总开关收起） ──
  // R：toolbarInline=true 时工具栏由 TerrainMap 的 fs-toolbar 内联合并渲染（阳宅），此处不再自绘
  if (toolbarInline) return null;
  return (
    <OverlaySlot slot="top-center">
      <OverlayCollapsible title="外环境标注" icon={<MapPin className="w-3 h-3" />}>
        <EnvFeatureToolbar />
      </OverlayCollapsible>
    </OverlaySlot>
  );
}

/**
 * 外环境标注工具栏（可独立于绘制层渲染，供 TerrainMap fs-toolbar 内联合并）
 * 状态读写 useEnvFeatureStore，与 EnvFeatureDrawLayer 共享同一份绘制状态。
 */
export function EnvFeatureToolbar() {
  const features = useEnvFeatureStore(s => s.features);
  const drawTool = useEnvFeatureStore(s => s.drawTool);
  const editingId = useEnvFeatureStore(s => s.editingId);
  const setDrawTool = useEnvFeatureStore(s => s.setDrawTool);
  const setEditingId = useEnvFeatureStore(s => s.setEditingId);
  const undoLast = useEnvFeatureStore(s => s.undoLast);
  const clearAll = useEnvFeatureStore(s => s.clearAll);
  return (
    <div
      className="flex flex-wrap items-center gap-1 px-2 py-1.5 rounded-lg bg-slate-900/85 border border-slate-700 shadow-lg backdrop-blur-sm"
      style={{ maxWidth: '95%' }}
    >
      <span className="text-[10px] text-slate-400 mr-1 select-none">外环境标注</span>
      {TOOLS.map(t => (
        <button
          key={t.key}
          onClick={() => { setEditingId(null); setDrawTool(drawTool === t.key ? null : t.key); }}
          title={`绘制${t.label}`}
          className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] transition-colors ${
            drawTool === t.key ? 'bg-cyan-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
          }`}
        >
          {t.icon}<span>{t.label}</span>
        </button>
      ))}
      <div className="w-px h-5 bg-slate-600 mx-0.5" />
      <button
        onClick={() => { setEditingId(null); setDrawTool(null); }}
        title="退出绘制/选择"
        className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] ${
          !drawTool && !editingId ? 'bg-slate-700 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
        }`}
      >
        <Move className="w-3.5 h-3.5" />
      </button>
      <button onClick={() => undoLast()} title="撤销最近一条"
        className="flex items-center gap-1 px-2 py-1 rounded text-[11px] bg-slate-800 text-slate-300 hover:bg-slate-700">
        <Undo2 className="w-3.5 h-3.5" />
      </button>
      <button onClick={() => { if (confirm('清空所有外环境标注？')) clearAll(); }} title="清空全部"
        className="flex items-center gap-1 px-2 py-1 rounded text-[11px] bg-slate-800 text-red-300 hover:bg-red-900/50">
        <Trash2 className="w-3.5 h-3.5" />
      </button>
      {drawTool && GEOM[drawTool] !== 'point' && (
        <span className="text-[10px] text-cyan-300 ml-1 select-none flex items-center gap-1">
          <RotateCcw className="w-3 h-3" />连续点击加点，双击/回车完成，Esc/右键取消
        </span>
      )}
      {editingId && (
        <span className="text-[10px] text-amber-300 ml-1 select-none">已选中「{editingLabel(features, editingId)}」，拖拽顶点微调</span>
      )}
    </div>
  );
}

// ═══════════════════════════════════════
// 几何 & 图标工具（纯本地，避免耦合渲染器）
// ═══════════════════════════════════════

function editingLabel(features: EnvFeature[], id: string): string {
  const f = features.find(x => x.id === id);
  return f ? (f.label || TYPE_LABEL[f.type]) : '';
}

function midpoint(pts: LatLng[]): LatLng {
  const i = Math.floor(pts.length / 2);
  return pts[i];
}

function bearing(a: LatLng, b: LatLng): number {
  const φ1 = a[0] * Math.PI / 180, φ2 = b[0] * Math.PI / 180;
  const Δλ = (b[1] - a[1]) * Math.PI / 180;
  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
}

/** 从 origin 沿 bearing（度）前进 distMeters 米的近似坐标 */
function destPoint(origin: LatLng, bearingDeg: number, distMeters: number): LatLng {
  const R = 6371000;
  const δ = distMeters / R;
  const θ = bearingDeg * Math.PI / 180;
  const φ1 = origin[0] * Math.PI / 180, λ1 = origin[1] * Math.PI / 180;
  const φ2 = Math.asin(Math.sin(φ1) * Math.cos(δ) + Math.cos(φ1) * Math.sin(δ) * Math.cos(θ));
  const λ2 = λ1 + Math.atan2(Math.sin(θ) * Math.sin(δ) * Math.cos(φ1), Math.cos(δ) - Math.sin(φ1) * Math.sin(φ2));
  return [φ2 * 180 / Math.PI, λ2 * 180 / Math.PI];
}

function pointIcon(L: any, f: EnvFeature): any {
  const st = STYLE[f.type];
  let inner = '●';
  if (f.type === 'target') inner = '⌖';
  else if (f.type === 'building') inner = '🏢';
  else if (f.type === 'energy_boost') inner = '✦';
  else if (f.type === 'sharp_sha') inner = '▲';
  const html = `<div style="font-size:16px;color:${st.color};text-shadow:0 0 3px #000,0 0 3px #000;line-height:1">${inner}</div>`;
  return L.divIcon({ html, className: 'env-point-icon', iconSize: [18, 18], iconAnchor: [9, 9] });
}

function arrowIcon(L: any, color: string, angleDeg: number): any {
  const html = `<div style="transform:rotate(${angleDeg}deg);font-size:14px;color:${color};text-shadow:0 0 2px #000;line-height:1">➤</div>`;
  return L.divIcon({ html, className: 'env-arrow-icon', iconSize: [14, 14], iconAnchor: [7, 7] });
}

function shaConeIcon(L: any, dirDeg: number): any {
  // 红色锥形指向 dir
  const html = `<div style="transform:rotate(${dirDeg}deg);color:${FS_COLORS.inauspicious};font-size:22px;line-height:1;text-shadow:0 0 3px #000;opacity:0.85">↑</div>`;
  return L.divIcon({ html, className: 'env-cone-icon', iconSize: [22, 22], iconAnchor: [11, 11] });
}

function vertexIcon(L: any): any {
  const html = `<div style="width:10px;height:10px;background:#fff;border:2px solid #06b6d4;border-radius:50%;box-shadow:0 0 3px #000"></div>`;
  return L.divIcon({ html, className: 'env-vertex-icon', iconSize: [10, 10], iconAnchor: [5, 5] });
}

function dirHandleIcon(L: any): any {
  const html = `<div style="width:12px;height:12px;background:${FS_COLORS.warning};border:2px solid #fff;border-radius:50%;box-shadow:0 0 3px #000"></div>`;
  return L.divIcon({ html, className: 'env-dir-handle', iconSize: [12, 12], iconAnchor: [6, 6] });
}
