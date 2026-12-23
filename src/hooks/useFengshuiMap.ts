/**
 * 风水地图状态 Hook — 管理视口范围、缩放级别、图层切换
 */

import { useState, useCallback } from 'react';

/** 地图视口状态 */
export interface MapViewport {
  center: [number, number];  // [lat, lng]
  zoom: number;
  bbox?: [number, number, number, number]; // [minLng, minLat, maxLng, maxLat]
}

/** 图层开关 */
export interface MapLayers {
  terrain: boolean;
  dragonVein: boolean;
  waterSystem: boolean;
  fourSymbols: boolean;
  xuePoints: boolean;
  selectionBox: boolean;
}

export interface FengshuiMapState {
  viewport: MapViewport;
  layers: MapLayers;
  setViewport: (vp: MapViewport) => void;
  setCenter: (center: [number, number]) => void;
  setZoom: (zoom: number) => void;
  toggleLayer: (layer: keyof MapLayers) => void;
  setBbox: (bbox: [number, number, number, number]) => void;
  resetView: () => void;
}

const DEFAULT_VIEWPORT: MapViewport = {
  center: [30.0, 120.0], // 杭州附近
  zoom: 14,
};

const DEFAULT_LAYERS: MapLayers = {
  terrain: true,
  dragonVein: true,
  waterSystem: true,
  fourSymbols: true,
  xuePoints: true,
  selectionBox: false,
};

export function useFengshuiMap(): FengshuiMapState {
  const [viewport, setViewportState] = useState<MapViewport>(DEFAULT_VIEWPORT);
  const [layers, setLayers] = useState<MapLayers>(DEFAULT_LAYERS);

  const setViewport = useCallback((vp: MapViewport) => {
    setViewportState(vp);
  }, []);

  const setCenter = useCallback((center: [number, number]) => {
    setViewportState(prev => ({ ...prev, center }));
  }, []);

  const setZoom = useCallback((zoom: number) => {
    setViewportState(prev => ({ ...prev, zoom }));
  }, []);

  const toggleLayer = useCallback((layer: keyof MapLayers) => {
    setLayers(prev => ({ ...prev, [layer]: !prev[layer] }));
  }, []);

  const setBbox = useCallback((bbox: [number, number, number, number]) => {
    setViewportState(prev => ({ ...prev, bbox }));
  }, []);

  const resetView = useCallback(() => {
    setViewportState(DEFAULT_VIEWPORT);
    setLayers(DEFAULT_LAYERS);
  }, []);

  return {
    viewport,
    layers,
    setViewport,
    setCenter,
    setZoom,
    toggleLayer,
    setBbox,
    resetView,
  };
}
