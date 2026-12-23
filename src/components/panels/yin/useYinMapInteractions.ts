/**
 * 阴宅面板 · 地图交互与城市切换 hook（阶段1-11 拆分）
 *
 * 从 FengshuiYinPanel 拆出：地图点击（编辑态优先写覆盖记录）、框选 bbox、
 * 城市切换（有结果时弹确认）、确认/取消切换、浏览器定位。
 */

import { useState, useCallback } from 'react';
import { CITY_PRESETS } from '../../../engine/fengshui/city_presets';
import { useYinOverrideStore } from '../../../stores/yinOverrideStore';
import { useEnvFeatureStore } from '../../../stores/envFeatureStore';

interface UseYinMapInteractionsParams {
  selectedCity: string;
  setSelectedCity: (name: string) => void;
  setMapCenter: (c: [number, number]) => void;
  setMapZoom: (z: number) => void;
  setSelectedPoint: (p: [number, number] | null) => void;
  setBbox: (b: [number, number, number, number] | null) => void;
  mapStateSetBbox: (b: [number, number, number, number]) => void;
  searchRadiusKm: number;
  hasReport: boolean;
  setError: (msg: string) => void;
}

export function useYinMapInteractions({
  selectedCity, setSelectedCity, setMapCenter, setMapZoom,
  setSelectedPoint, setBbox, mapStateSetBbox, searchRadiusKm, hasReport, setError,
}: UseYinMapInteractionsParams) {
  // === 城市切换确认弹窗 ===
  const [pendingCity, setPendingCity] = useState<string | null>(null);

  // 地图点击事件（编辑态优先：点选写覆盖记录，不重设 bbox）
  const handleMapClick = useCallback((latlng: [number, number]) => {
    // 绘制态守卫：外环境标注绘制中，点击归绘制层处理，不选点/不重设 bbox/不触发重分析
    if (useEnvFeatureStore.getState().drawTool) return;
    const ovStore = useYinOverrideStore.getState();
    if (ovStore.editMode && ovStore.editTarget) {
      if (ovStore.editTarget === 'dragonVein') {
        // 龙脉节点：连点追加路径
        const prev = (ovStore.overrides.dragonVein?.value as [number, number][] | undefined) ?? [];
        ovStore.setOverride('dragonVein', [...prev, latlng]);
      } else {
        ovStore.setOverride(ovStore.editTarget, latlng);
      }
      return;
    }
    setSelectedPoint(latlng);
    // 自动以点击点为中心生成 bbox（边长 = 2 × searchRadiusKm）
    const delta = searchRadiusKm / 111; // km → 纬度度数（经度近似同值，高纬略宽容）
    setBbox([latlng[1] - delta, latlng[0] - delta, latlng[1] + delta, latlng[0] + delta]);
    mapStateSetBbox([latlng[1] - delta, latlng[0] - delta, latlng[1] + delta, latlng[0] + delta]);
  }, [setSelectedPoint, setBbox, mapStateSetBbox, searchRadiusKm]);

  // 框选 bbox 回调
  const handleBboxSelect = useCallback((newBbox: [number, number, number, number]) => {
    setBbox(newBbox);
    mapStateSetBbox(newBbox);
    // 更新选中点为 bbox 中心
    const centerLng = (newBbox[0] + newBbox[2]) / 2;
    const centerLat = (newBbox[1] + newBbox[3]) / 2;
    setSelectedPoint([centerLat, centerLng]);
  }, [setBbox, mapStateSetBbox, setSelectedPoint]);

  // === 城市切换 ===
  const handleCityChange = useCallback((e: React.ChangeEvent<HTMLSelectElement>) => {
    const cityName = e.target.value;
    if (cityName === selectedCity) return; // 防止重复触发

    // 如果已有分析结果，弹窗确认
    if (hasReport) {
      setPendingCity(cityName);
      // 恢复 select 显示为当前城市（用户尚未确认）
      e.target.value = selectedCity;
      return;
    }

    // 无分析结果，直接切换
    const city = CITY_PRESETS.find(c => c.name === cityName);
    if (city) {
      setSelectedCity(cityName);
      setMapCenter(city.center);
      setMapZoom(city.zoom);
      setError('');
    }
  }, [selectedCity, hasReport, setSelectedCity, setMapCenter, setMapZoom, setError]);

  // 确认切换城市
  const confirmCitySwitch = useCallback(() => {
    if (!pendingCity) return;
    const city = CITY_PRESETS.find(c => c.name === pendingCity);
    if (city) {
      setSelectedCity(pendingCity);
      setMapCenter(city.center);
      setMapZoom(city.zoom);
      // 保留现有分析结果，仅移动地图
      setError('');
    }
    setPendingCity(null);
  }, [pendingCity, setSelectedCity, setMapCenter, setMapZoom, setError]);

  // 取消切换城市
  const cancelCitySwitch = useCallback(() => {
    setPendingCity(null);
  }, []);

  // === 定位当前位置 ===
  const handleLocateMe = useCallback(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(pos => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setMapCenter([lat, lng]);
        setMapZoom(12);
        const delta = searchRadiusKm / 111;
        setBbox([lng - delta, lat - delta, lng + delta, lat + delta]);
      });
    }
  }, [setMapCenter, setMapZoom, setBbox, searchRadiusKm]);

  return {
    pendingCity, handleMapClick, handleBboxSelect,
    handleCityChange, confirmCitySwitch, cancelCitySwitch, handleLocateMe,
  };
}
