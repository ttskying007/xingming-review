/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 门店外煞特征绘制层（MapLibre 版，R2-4）
 *
 * 挂在 FengshuiStoreLayoutPanel 的 MapViewBase 暴露的 MapLibre map 实例上，
 * 提供 17 类外煞特征的绘制工具链（阴宅 EnvFeatureDrawLayer 的门店版）：
 *   - 单点类（building / sharp_sha / energy_boost）：单击放置；sharp_sha 放置后
 *     出现方向把手（可拖拽）调整煞气朝向（默认指向门店）
 *   - 折线类（water / road / reverse_bow）：连续点击加点 → 双击 / 回车完成 → ESC / 右键取消
 *   - 多边形类（mountain）：连续点击加点 → 双击 / 回车完成（自动首尾闭合）
 * 特征数据由父组件持有（localStorage 持久化），绘制完成后经 featureShaContext
 * 转换为外煞上下文参与评估（energy_boost 为吉位，不参与扣分）。
 */

import React, { useEffect, useRef, useCallback, useState } from 'react';
import { Button } from '../ui/button.tsx';

// ═══ 类型与元数据 ═══

export type ShaFeatureKind = 'mountain' | 'water' | 'road' | 'reverse_bow' | 'building' | 'sharp_sha' | 'energy_boost'
  | 'chimney' | 'overpass' | 'sky_cut' | 'pole' | 'sharp_top' | 'wall_blade' | 'sickle' | 'heart_pierce' | 'corner_gap' | 'peeping_head';

export interface ShaFeature {
  id: string;
  kind: ShaFeatureKind;
  geom: 'point' | 'line' | 'polygon';
  /** [lat, lng] 坐标序列（point 仅 1 项；polygon 展示时自动首尾闭合） */
  coords: [number, number][];
  /** 尖角煞箭头方向（度，0=北，箭头指向门店） */
  direction?: number;
}

export const SHA_TOOL_ORDER: ShaFeatureKind[] = [
  'mountain', 'water', 'road', 'reverse_bow', 'building', 'sharp_sha', 'energy_boost',
  // R8-3: 形煞补全（与 SHA_CATALOG 一一对应；pole→枪煞 spear、sharp_top→火形煞 fire_shape）
  'chimney', 'overpass', 'sky_cut', 'pole', 'sharp_top', 'wall_blade', 'sickle', 'heart_pierce', 'corner_gap', 'peeping_head',
];

export const SHA_TOOL_META: Record<ShaFeatureKind, { label: string; color: string; geom: 'point' | 'line' | 'polygon'; desc: string }> = {
  mountain: { label: '山体', color: '#d4a574', geom: 'polygon', desc: '框选范围，自动首尾闭合' },
  water: { label: '水体/河道', color: '#38bdf8', geom: 'line', desc: '沿走向连续加点，首点=上游' },
  road: { label: '道路', color: '#34d399', geom: 'line', desc: '沿走向连续加点，首点=来向' },
  reverse_bow: { label: '反弓路/河', color: '#f87171', geom: 'line', desc: '沿走向连续加点，首点=来向' },
  building: { label: '高楼', color: '#94a3b8', geom: 'point', desc: '单击放置' },
  sharp_sha: { label: '尖角煞', color: '#f97316', geom: 'point', desc: '单击放置，拖动方向点旋转箭头' },
  energy_boost: { label: '能量增加', color: '#fbbf24', geom: 'point', desc: '吉位标记，不参与扣分' },
  // R8-3: 形煞/相煞补全 10 类（点=单击放置；线=沿走向加点，首点=来向）
  chimney: { label: '烟囱/高塔', color: '#a78bfa', geom: 'point', desc: '单击放置（烟囱/高塔/水塔）' },
  overpass: { label: '天桥/高架', color: '#fb7185', geom: 'line', desc: '沿高架走向连续加点' },
  sky_cut: { label: '天斩缝', color: '#c084fc', geom: 'line', desc: '沿两楼缝隙画线（线位=缝隙）' },
  pole: { label: '杆柱/枪煞', color: '#60a5fa', geom: 'point', desc: '单击放置（电线杆/旗杆/路灯/塔吊）' },
  sharp_top: { label: '尖顶/火形', color: '#fb923c', geom: 'point', desc: '单击放置（尖顶楼/塔尖/尖塔）' },
  wall_blade: { label: '壁刀煞', color: '#f87171', geom: 'line', desc: '沿大楼侧壁切面画线' },
  sickle: { label: '镰刀煞', color: '#facc15', geom: 'line', desc: '沿弧形路/桥走向连续加点' },
  heart_pierce: { label: '穿心煞', color: '#ef4444', geom: 'point', desc: '单击放置（横穿头顶的高架/天桥）' },
  corner_gap: { label: '隔角煞', color: '#e879f9', geom: 'point', desc: '单击放置（两楼夹缝/建筑缺口）' },
  peeping_head: { label: '探头煞', color: '#f97316', geom: 'point', desc: '单击放置（高塔/高楼俯视探头）' },
};

/** 特征 → 外煞类型映射（energy_boost 为吉位，null 表示不参与扣分评估） */
export const KIND_TO_SHA_TYPE: Partial<Record<ShaFeatureKind, string>> = {
  mountain: 'independent_peak',
  water: 'cut_foot',
  road: 'road_rush',
  reverse_bow: 'reverse_bow',
  building: 'lonely_tall',
  sharp_sha: 'sharp_corner',
  // R8-3: 新增 10 类映射（pole→枪煞 spear、sharp_top→火形煞 fire_shape；
  // 距离超限由 assessExternalSha 的 MANUAL_MAX_DIST_BY_SHA 拒识并提示无实际影响）
  chimney: 'chimney',
  overpass: 'overpass',
  sky_cut: 'sky_cut',
  pole: 'spear',
  sharp_top: 'fire_shape',
  wall_blade: 'wall_blade',
  sickle: 'sickle',
  heart_pierce: 'heart_pierce',
  corner_gap: 'corner_gap',
  peeping_head: 'peeping_head',
};

// ═══ 几何工具 ═══

/** 方位角（度，0=北，顺时针） */
export function bearingBetween(origin: [number, number], target: [number, number]): number {
  const [lat1, lng1] = origin;
  const [lat2, lng2] = target;
  const φ1 = lat1 * Math.PI / 180;
  const φ2 = lat2 * Math.PI / 180;
  const Δλ = (lng2 - lng1) * Math.PI / 180;
  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
}

export function haversineMeters(origin: [number, number], target: [number, number]): number {
  const R = 6371000;
  const [lat1, lng1] = origin;
  const [lat2, lng2] = target;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/** 原点 + 方位角/距离 → 目标经纬度 [lat, lng]（方向把手反算坐标） */
export function destLatLng(origin: [number, number], bearing: number, meters: number): [number, number] {
  const R = 6371000;
  const [lat0, lng0] = origin;
  const δ = meters / R;
  const θ = bearing * Math.PI / 180;
  const φ1 = lat0 * Math.PI / 180;
  const λ1 = lng0 * Math.PI / 180;
  const φ2 = Math.asin(Math.sin(φ1) * Math.cos(δ) + Math.cos(φ1) * Math.sin(δ) * Math.cos(θ));
  const λ2 = λ1 + Math.atan2(Math.sin(θ) * Math.sin(δ) * Math.cos(φ1), Math.cos(δ) - Math.sin(φ1) * Math.sin(φ2));
  return [φ2 * 180 / Math.PI, λ2 * 180 / Math.PI];
}

/** 点 p 到线段 a-b 的最近点（平面近似，近距离内足够） */
function nearestOnSeg(p: [number, number], a: [number, number], b: [number, number]): [number, number] {
  const [px, py] = p;
  const [ax, ay] = a;
  const [bx, by] = b;
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  if (len2 < 1e-12) return a;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  return [ax + t * dx, ay + t * dy];
}

/** 特征 → 外煞上下文条目（以门店为原点的方位/距离；energy_boost 返回 null） */
export function featureShaContext(f: ShaFeature, origin: [number, number]): { type: string; direction: number; distance: number } | null {
  const shaType = KIND_TO_SHA_TYPE[f.kind];
  if (!shaType) return null;
  let ref: [number, number];
  if (f.geom === 'point') {
    ref = f.coords[0];
  } else {
    // 折线取最近边（不闭合）；多边形取最近边（含首尾闭合边）
    const edges = f.geom === 'polygon' ? f.coords.length : f.coords.length - 1;
    let best = f.coords[0];
    let bestDist = Infinity;
    for (let i = 0; i < edges; i++) {
      const a = f.coords[i];
      const b = f.coords[(i + 1) % f.coords.length];
      const near = nearestOnSeg(origin, a, b);
      const d = haversineMeters(origin, near);
      if (d < bestDist) { bestDist = d; best = near; }
    }
    ref = best;
  }
  return {
    type: shaType,
    direction: Math.round(((bearingBetween(origin, ref) % 360) + 360) % 360),
    distance: Math.max(1, Math.round(haversineMeters(origin, ref))),
  };
}

// ═══ 图层常量 ═══

const FEAT_SOURCE = 'store-sha-features';
const DRAFT_SOURCE = 'store-sha-draft';
const VERTS_SOURCE = 'store-sha-verts';

/** 内部 [lat, lng] → GeoJSON [lng, lat] */
const toGeo = (p: [number, number]): [number, number] => [p[1], p[0]];

const LAYER_DEFS: any[] = [
  { id: 'store-sha-fill', type: 'fill', source: FEAT_SOURCE, filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': ['get', 'color'], 'fill-opacity': 0.22 } },
  { id: 'store-sha-fill-sel', type: 'fill', source: FEAT_SOURCE, filter: ['all', ['==', ['geometry-type'], 'Polygon'], ['==', ['feature-state', 'selected'], true]], paint: { 'fill-color': '#fbbf24', 'fill-opacity': 0.32 } },
  { id: 'store-sha-outline', type: 'line', source: FEAT_SOURCE, filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'line-color': ['get', 'color'], 'line-width': 2, 'line-dasharray': [3, 2] } },
  { id: 'store-sha-line', type: 'line', source: FEAT_SOURCE, filter: ['==', ['geometry-type'], 'LineString'], paint: { 'line-color': ['get', 'color'], 'line-width': 3.5, 'line-cap': 'round' } },
  { id: 'store-sha-line-sel', type: 'line', source: FEAT_SOURCE, filter: ['all', ['==', ['geometry-type'], 'LineString'], ['==', ['feature-state', 'selected'], true]], paint: { 'line-color': '#fbbf24', 'line-width': 7, 'line-opacity': 0.35 } },
  { id: 'store-sha-verts', type: 'circle', source: VERTS_SOURCE, paint: { 'circle-radius': 4, 'circle-color': ['get', 'color'], 'circle-stroke-width': 1.5, 'circle-stroke-color': '#fff' } },
  { id: 'store-sha-draft-fill', type: 'fill', source: DRAFT_SOURCE, filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': '#fbbf24', 'fill-opacity': 0.15 } },
  { id: 'store-sha-draft-line', type: 'line', source: DRAFT_SOURCE, filter: ['==', ['geometry-type'], 'LineString'], paint: { 'line-color': '#fbbf24', 'line-width': 2.5, 'line-dasharray': [2, 2] } },
  { id: 'store-sha-draft-pt', type: 'circle', source: DRAFT_SOURCE, filter: ['==', ['geometry-type'], 'MultiPoint'], paint: { 'circle-radius': 4, 'circle-color': '#fbbf24', 'circle-stroke-width': 1, 'circle-stroke-color': '#fff' } },
];

const LAYER_IDS = LAYER_DEFS.map(l => l.id);

interface StoreShaDrawLayerProps {
  /** MapViewBase 的 MapLibre map 实例 */
  map: any;
  /** maplibre-gl 模块 */
  maplibregl: any;
  /** 当前绘制工具（null = 非绘制态） */
  drawTool: ShaFeatureKind | null;
  /** 已完成特征 */
  features: ShaFeature[];
  /** 门店位置 [lat, lng]（尖角煞默认箭头朝向；null 时兜底 180） */
  origin: [number, number] | null;
  onAddFeature: (f: ShaFeature) => void;
  onRemoveFeature: (id: string) => void;
  onUpdateFeature: (id: string, patch: Partial<ShaFeature>) => void;
  onExitDraw: () => void;
}

export default function StoreShaDrawLayer({ map, maplibregl, drawTool, features, origin, onAddFeature, onRemoveFeature, onUpdateFeature, onExitDraw }: StoreShaDrawLayerProps) {
  // 绘制草稿点 [lat, lng]
  const draftRef = useRef<[number, number][]>([]);
  // ref 镜像（事件闭包读最新值，避免首帧捕获）
  const drawToolRef = useRef<ShaFeatureKind | null>(drawTool);
  drawToolRef.current = drawTool;
  const originRef = useRef<[number, number] | null>(origin);
  originRef.current = origin;
  const onAddRef = useRef(onAddFeature); onAddRef.current = onAddFeature;
  const onRemoveRef = useRef(onRemoveFeature); onRemoveRef.current = onRemoveFeature;
  const onUpdateRef = useRef(onUpdateFeature); onUpdateRef.current = onUpdateFeature;
  const onExitRef = useRef(onExitDraw); onExitRef.current = onExitDraw;
  // point 特征 HTML marker（含 sharp_sha 方向把手）管理
  const markersRef = useRef<Map<string, { main: any; handle?: any }>>(new Map());
  // 选中特征（底部删除浮层）
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selectedIdRef = useRef<string | null>(null);
  const setSel = useCallback((id: string | null) => { selectedIdRef.current = id; setSelectedId(id); }, []);

  // ── 草稿图层刷新（加点/完成/取消后调用） ──
  const redrawDraft = useCallback(() => {
    if (!map) return;
    const pts = draftRef.current;
    const coords = pts.map(toGeo);
    const features: any[] = [{ type: 'Feature', properties: {}, geometry: { type: 'MultiPoint', coordinates: coords } }];
    if (coords.length >= 2) features.push({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: coords } });
    if (coords.length >= 3) features.push({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[...coords, coords[0]]] } });
    const src = map.getSource(DRAFT_SOURCE);
    if (src) (src as any).setData({ type: 'FeatureCollection', features });
  }, [map]);

  // ── 完成多点绘制（去重近邻点；polygon 需 ≥3 点，line ≥2 点） ──
  const finishDraft = useCallback(() => {
    const tool = drawToolRef.current;
    if (!tool) return;
    const raw = draftRef.current;
    const pts: [number, number][] = [];
    for (const p of raw) {
      const last = pts[pts.length - 1];
      if (last && Math.abs(last[0] - p[0]) < 1e-5 && Math.abs(last[1] - p[1]) < 1e-5) continue;
      pts.push(p);
    }
    const geom = SHA_TOOL_META[tool].geom;
    const minPts = geom === 'polygon' ? 3 : 2;
    if (geom !== 'point' && pts.length >= minPts) {
      // 框选自动首尾闭合：末点与首点不一致时补一点，存储即闭合环（显示层不再重复拼接）
      if (geom === 'polygon') {
        const first = pts[0];
        const last = pts[pts.length - 1];
        if (Math.abs(first[0] - last[0]) > 1e-5 || Math.abs(first[1] - last[1]) > 1e-5) {
          pts.push([first[0], first[1]]);
        }
      }
      onAddRef.current({ id: `${Date.now()}_${tool}_${Math.random().toString(36).slice(2, 6)}`, kind: tool, geom, coords: pts.slice() });
    }
    draftRef.current = [];
    redrawDraft();
    onExitRef.current();
  }, [redrawDraft]);

  const cancelDraft = useCallback(() => {
    draftRef.current = [];
    redrawDraft();
    onExitRef.current();
  }, [redrawDraft]);

  // ── 初始化 source/图层 + 地图事件（style 就绪后才可 addSource） ──
  useEffect(() => {
    if (!map || !maplibregl) return;
    let disposed = false;
    const init = () => {
      if (disposed) return;
      try {
        for (const id of [FEAT_SOURCE, DRAFT_SOURCE, VERTS_SOURCE]) {
          if (!map.getSource(id)) map.addSource(id, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        }
        for (const def of LAYER_DEFS) {
          if (!map.getLayer(def.id)) map.addLayer(def);
        }
      } catch { /* style 加载竞态：忽略，由 isStyleLoaded 分支兜底 */ }
      // 地图点击：绘制态加点 / 单点立即放置；非绘制态由父组件 click 处理（本层不拦截）
      const onMapClick = (e: any) => {
        const tool = drawToolRef.current;
        if (!tool) return;
        const pt: [number, number] = [e.lngLat.lat, e.lngLat.lng];
        const meta = SHA_TOOL_META[tool];
        if (meta.geom === 'point') {
          const f: ShaFeature = { id: `${Date.now()}_${tool}_${Math.random().toString(36).slice(2, 6)}`, kind: tool, geom: 'point', coords: [pt] };
          if (tool === 'sharp_sha') {
            const o = originRef.current;
            f.direction = o ? Math.round(((bearingBetween(pt, o) % 360) + 360) % 360) : 180;
          }
          onAddRef.current(f);
          onExitRef.current();
        } else {
          draftRef.current = [...draftRef.current, pt];
          redrawDraft();
        }
      };
      const onDblClick = (e: any) => {
        const tool = drawToolRef.current;
        if (!tool || SHA_TOOL_META[tool].geom === 'point') return;
        e.originalEvent?.preventDefault?.();
        finishDraft();
      };
      const onCtxMenu = (e: any) => {
        if (!drawToolRef.current) return;
        e.preventDefault?.();
        cancelDraft();
      };
      // 图层点击 → 选中高亮（fill 或 line 或 端点圆）
      const onLayerClick = (e: any) => {
        if (drawToolRef.current) return; // 绘制态不响应选中
        const f = e?.features?.[0];
        if (!f || typeof f.id !== 'string') return;
        const prevId = selectedIdRef.current;
        const next = prevId === f.id ? null : f.id;
        if (prevId && prevId !== next) {
          try { map.setFeatureState({ source: FEAT_SOURCE, id: prevId }, { selected: false }); } catch { /* 忽略 */ }
        }
        if (next) {
          try { map.setFeatureState({ source: FEAT_SOURCE, id: next }, { selected: true }); } catch { /* 忽略 */ }
        }
        setSel(next);
      };
      const onKey = (e: KeyboardEvent) => {
        const tool = drawToolRef.current;
        if (!tool) return;
        if (e.key === 'Enter') { e.preventDefault(); finishDraft(); }
        else if (e.key === 'Escape') { e.preventDefault(); cancelDraft(); }
      };
      map.on('click', onMapClick);
      map.on('dblclick', onDblClick);
      map.on('contextmenu', onCtxMenu);
      for (const id of ['store-sha-fill', 'store-sha-line', 'store-sha-verts']) map.on('click', id, onLayerClick);
      window.addEventListener('keydown', onKey);
      (map as any)._shaDrawCleanup = () => {
        map.off('click', onMapClick);
        map.off('dblclick', onDblClick);
        map.off('contextmenu', onCtxMenu);
        for (const id of ['store-sha-fill', 'store-sha-line', 'store-sha-verts']) map.off('click', id, onLayerClick);
        window.removeEventListener('keydown', onKey);
        delete (map as any)._shaDrawCleanup;
      };
    };
    if (map.isStyleLoaded?.()) init();
    else map.once('load', init);
    return () => {
      disposed = true;
      try { (map as any)._shaDrawCleanup?.(); } catch { /* 忽略 */ }
      // 移除本层添加的 source/图层（地图销毁时这些也会随之清理，此处兜底）
      for (const id of LAYER_IDS) { try { if (map.getLayer(id)) map.removeLayer(id); } catch { /* 忽略 */ } }
      for (const id of [FEAT_SOURCE, DRAFT_SOURCE, VERTS_SOURCE]) { try { if (map.getSource(id)) map.removeSource(id); } catch { /* 忽略 */ } }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, maplibregl]);

  // ── 已完成特征 → GeoJSON（含端点标记 source；清理失效选中态） ──
  useEffect(() => {
    if (!map) return;
    const push = () => {
      const feats = features.map(f => {
        const coords = f.coords.map(toGeo);
        const geometry = f.geom === 'polygon'
          ? { type: 'Polygon', coordinates: [[...coords, coords[0]]] }
          : f.geom === 'line'
            ? { type: 'LineString', coordinates: coords }
            : { type: 'Point', coordinates: coords[0] };
        return {
          type: 'Feature', id: f.id,
          properties: { color: SHA_TOOL_META[f.kind].color, kind: f.kind, label: SHA_TOOL_META[f.kind].label },
          geometry,
        };
      });
      const src = map.getSource(FEAT_SOURCE);
      if (src) (src as any).setData({ type: 'FeatureCollection', features: feats });
      const vSrc = map.getSource(VERTS_SOURCE);
      if (vSrc) {
        (vSrc as any).setData({
          type: 'FeatureCollection',
          features: features.filter(f => f.geom !== 'point').map(f => ({
            type: 'Feature',
            properties: { color: SHA_TOOL_META[f.kind].color },
            geometry: { type: 'MultiPoint', coordinates: f.coords.map(toGeo) },
          })),
        });
      }
      // 被删除特征的选中态清理
      if (selectedIdRef.current && !features.some(f => f.id === selectedIdRef.current)) setSel(null);
    };
    if (map.isStyleLoaded?.()) push();
    else map.once('load', push);
  }, [map, features, setSel]);

  // ── 绘制态地图交互（禁拖拽/禁双击缩放 + 十字光标；卸载恢复） ──
  useEffect(() => {
    if (!map) return;
    if (drawTool) {
      try { map.dragPan.disable(); map.doubleClickZoom.disable(); } catch { /* 忽略 */ }
      const c = map.getContainer(); if (c) c.style.cursor = 'crosshair';
    } else {
      try { map.dragPan.enable(); map.doubleClickZoom.enable(); } catch { /* 忽略 */ }
      const c = map.getContainer(); if (c) c.style.cursor = '';
    }
    return () => {
      if (!map) return;
      try { map.dragPan.enable(); map.doubleClickZoom.enable(); } catch { /* 忽略 */ }
      const c = map.getContainer(); if (c) c.style.cursor = '';
    };
  }, [map, drawTool]);

  // ── point 特征 HTML marker 同步（重建式；数量少，拖拽中 features 不变不打断） ──
  useEffect(() => {
    if (!map || !maplibregl) return;
    for (const [, m] of markersRef.current) {
      try { m.main.remove(); } catch { /* 忽略 */ }
      if (m.handle) { try { m.handle.remove(); } catch { /* 忽略 */ } }
    }
    markersRef.current.clear();
    const placing = drawToolRef.current !== null;
    for (const f of features) {
      if (f.geom !== 'point') continue;
      const meta = SHA_TOOL_META[f.kind];
      const el = document.createElement('div');
      el.className = 'store-sha-point';
      el.style.cssText = `width:26px; height:26px; position:relative; transform:translate(-50%,-50%); pointer-events:${placing ? 'none' : 'auto'}; cursor:grab;`;
      const dir = f.kind === 'sharp_sha'
        ? (f.direction ?? (originRef.current ? Math.round(((bearingBetween(f.coords[0], originRef.current) % 360) + 360) % 360) : 180))
        : 0;
      const arrowHtml = f.kind === 'sharp_sha'
        ? `<div style="position:absolute; left:50%; top:50%; width:0; height:0; pointer-events:none; z-index:0;
            border-left:4px solid transparent; border-right:4px solid transparent; border-bottom:14px solid ${meta.color};
            transform:translate(-50%,-50%) rotate(${dir}deg); transform-origin:50% 100%;"></div>`
        : '';
      el.innerHTML = `
        ${arrowHtml}
        <div style="position:absolute; left:50%; top:50%; width:18px; height:18px; margin:-9px 0 0 -9px; z-index:1;
          border-radius:50%; background:${meta.color}; border:2px solid #fff; box-shadow:0 2px 6px rgba(0,0,0,.55);"></div>
        <div style="position:absolute; left:50%; bottom:100%; margin-bottom:3px; transform:translateX(-50%);
          white-space:nowrap; padding:1px 6px; border-radius:4px; background:rgba(15,15,35,.85);
          border:1px solid ${meta.color}66; color:#e2e8f0; font-size:10px; line-height:1.3; pointer-events:none;
          box-shadow:0 1px 4px rgba(0,0,0,.4); z-index:2;">${meta.label}</div>
      `;
      const ML = maplibregl.default ?? maplibregl; // B3407：v6 无 default
      const main = new ML.Marker({ element: el, draggable: true })
        .setLngLat(toGeo(f.coords[0]))
        .addTo(map);
      main.on('dragend', () => {
        const ll = main.getLngLat();
        onUpdateRef.current(f.id, { coords: [[ll.lat, ll.lng]] });
      });
      let handle: any = null;
      if (f.kind === 'sharp_sha') {
        const hp = destLatLng(f.coords[0], dir, 60);
        const hel = document.createElement('div');
        hel.className = 'store-sha-handle';
        hel.style.cssText = `width:16px; height:16px; position:relative; transform:translate(-50%,-50%); pointer-events:${placing ? 'none' : 'auto'}; cursor:grab; z-index:3;`;
        hel.innerHTML = `
          <div style="position:absolute; left:50%; top:50%; width:10px; height:10px; margin:-5px 0 0 -5px;
            border-radius:50%; background:${meta.color}; border:1.5px solid #fff;
            box-shadow:0 0 8px rgba(249,115,22,.8);"></div>
        `;
        handle = new ML.Marker({ element: hel, draggable: true })
          .setLngLat(toGeo(hp))
          .addTo(map);
        handle.on('dragend', () => {
          const ll = handle.getLngLat();
          const d = Math.round(((bearingBetween(f.coords[0], [ll.lat, ll.lng]) % 360) + 360) % 360);
          onUpdateRef.current(f.id, { direction: d });
        });
      }
      markersRef.current.set(f.id, { main, handle });
    }
  }, [map, maplibregl, features]);

  const selectedFeature = selectedId ? features.find(x => x.id === selectedId) ?? null : null;

  return (
    <div className="absolute inset-0 pointer-events-none z-30">
      {/* 绘制提示条（激活工具时显示） */}
      {drawTool && (
        <div className="absolute top-2 left-1/2 -translate-x-1/2 pointer-events-auto">
          <div className="px-3 py-1.5 rounded-md bg-[#0f0f23]/92 border border-amber-500/50 text-xs text-amber-200 shadow-lg flex items-center gap-2">
            <span className="w-2 h-2 rounded-full shrink-0" style={{ background: SHA_TOOL_META[drawTool].color }} />
            <span>绘制「{SHA_TOOL_META[drawTool].label}」：{SHA_TOOL_META[drawTool].desc}</span>
            <span className="text-slate-400 hidden sm:inline">双击/回车完成 · ESC/右键取消</span>
            <button
              onClick={onExitDraw}
              className="ml-1 px-1.5 py-0.5 rounded bg-black/30 hover:bg-black/50 text-[11px] text-white transition-colors"
            >退出</button>
          </div>
        </div>
      )}
      {/* 选中特征操作浮层（底部删除） */}
      {selectedFeature && (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 pointer-events-auto">
          <div className="px-3 py-1.5 rounded-lg bg-[#0f0f23]/95 border border-orange-500/40 text-xs text-slate-200 shadow-xl flex items-center gap-3">
            <span className="w-2 h-2 rounded-full shrink-0" style={{ background: SHA_TOOL_META[selectedFeature.kind].color }} />
            <span className="font-medium">{SHA_TOOL_META[selectedFeature.kind].label}</span>
            <span className="text-slate-500">
              {selectedFeature.geom === 'point' ? '单点' : selectedFeature.geom === 'line' ? '线' : '范围'} · {selectedFeature.coords.length} 点
            </span>
            <Button
              onClick={() => { if (selectedIdRef.current) onRemoveRef.current(selectedIdRef.current); setSel(null); }}
              variant="outline"
              className="px-2 py-0.5 rounded bg-red-600/70 hover:bg-red-500 hover:text-white text-[11px] text-white border-transparent h-auto"
            >删除</Button>
            <button onClick={() => setSel(null)} className="text-slate-500 hover:text-slate-300 text-[11px]">取消</button>
          </div>
        </div>
      )}
    </div>
  );
}
