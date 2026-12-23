/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 迁坟计算面板（GraveRelocationPanel）
 *
 * 输入：原坟位置（地图点选）+ 原坐向 + 墓主生辰/喜用神 + 去世年份 + 新坟位置
 * 流程：原坟分析 → 新坟分析 → 对比评估 → 坐向推荐 → 三阶段择日 → 流程/禁忌
 * 全部结果在页面内展示（不做 PDF 导出）。
 */

import React, { useState, useCallback, useEffect, useRef } from "react";
import { MapPin, Compass, CalendarClock, Sparkles, AlertTriangle, CheckCircle2, ArrowRight } from "lucide-react";
// B2684：leaflet 基础样式必须静态导入（此前仅动态 import("leaflet") 无 CSS →
// leaflet-container 无 overflow:hidden/z-index 体系，瓦片溢出到表单区且 marker 图标缺失；
// B2680 瓦片代理修复后瓦片可加载，此缺陷暴露）。与 TerrainMap 同一打包口径。
import "leaflet/dist/leaflet.css";
import type { FengshuiReport } from "../../../engine/fengshui/types";
import { calculateRelocation, type RelocationResult } from "../../../engine/fengshui/yin/grave_relocation";
import { softErrorMessage } from '../../../utils/error_fingerprint.ts'; // B3725：中文引导原样显示，异常原文走指纹

interface PointPick {
  name: string;
  coords: [number, number] | null;
}

const SCORE_COLOR = (v: number) => (v >= 70 ? "text-emerald-400" : v >= 50 ? "text-amber-400" : "text-red-400");
const DELTA_COLOR = (d: number) => (d > 0 ? "text-emerald-400" : d < 0 ? "text-red-400" : "text-slate-400");

export default function GraveRelocationPanel() {
  const [oldPoint, setOldPoint] = useState<PointPick>({ name: "原坟", coords: null });
  const [newPoint, setNewPoint] = useState<PointPick>({ name: "新坟", coords: null });
  const [oldSitting, setOldSitting] = useState("子山");
  const [oldFacing, setOldFacing] = useState("午向");
  const [ownerBirth, setOwnerBirth] = useState(""); // B2684：去世日期时间（datetime-local，供择日真四柱）
  const [ownerElement, setOwnerElement] = useState("");
  const [deathYear, setDeathYear] = useState("");
  const [relocateYear, setRelocateYear] = useState(String(new Date().getFullYear()));
  const [result, setResult] = useState<RelocationResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState("");
  const mapRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]);

  // 地图初始化（Leaflet 懒加载）
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const L = await import("leaflet");
        if (cancelled || mapRef.current) return;
        // B2850：React StrictMode 开发环境双挂载下，第一次 effect 的 map.remove() 会清掉容器
        // 上的 leaflet-container 类但可能残留 leaflet-pane 空壳（时序竞争），第二次 L.map(id)
        // 抛 "Map container is already initialized" 被下方 catch 吞掉 → 无活地图 →
        // 「点选原坟/新坟」永远无效（实机 2026-10-11 录得：点击后坐标始终「未选」，
        // 计算报「请在地图上分别点选原坟与新坟位置」）。修复：init 失败时清残留 pane
        // 与容器 _leaflet_id 后重试一次，保证二挂载拿到活地图。
        let map: any;
        try {
          map = L.map("grave-relocation-map", { center: [30, 120], zoom: 13, attributionControl: true });
        } catch (initErr) {
          const host = document.getElementById("grave-relocation-map");
          if (host) {
            const stalePane = host.querySelector(".leaflet-map-pane, .leaflet-control-container");
            if (stalePane) stalePane.remove();
            const anyLeaflet = host as any;
            if (anyLeaflet._leaflet_id != null) delete anyLeaflet._leaflet_id;
          }
          map = L.map("grave-relocation-map", { center: [30, 120], zoom: 13, attributionControl: true });
          void initErr;
        }
        // B2680：瓦片改走服务端代理（红线⑥「客户端零直连地图瓦片」——原直连 openstreetmap.org 漏改）。
        // 与 TerrainMap 同源常量：VITE_TILE_PROXY_ENABLED=false 构建期降级时仍回直连。
        const { TILE_PROXY_ENABLED, OSM_TILE_URL_PROXY_LEAFLET, OSM_TILE_URL_DIRECT_LEAFLET } = await import("../../../utils/tile_fallback");
        const tileUrl = TILE_PROXY_ENABLED ? OSM_TILE_URL_PROXY_LEAFLET : OSM_TILE_URL_DIRECT_LEAFLET;
        L.tileLayer(tileUrl, {
          maxZoom: 19,
          attribution: "© OpenStreetMap",
        }).addTo(map);
        mapRef.current = map;
        map.on("click", (e: any) => {
          const latlng: [number, number] = [e.latlng.lat, e.latlng.lng];
          // 最近点的判定交给用户点击两个按钮设置
          void latlng;
        });
      } catch (err) {
        console.warn("[GraveRelocation] map init failed:", err);
      }
    })();
    return () => {
      cancelled = true;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  // 清除标记
  const clearMarkers = useCallback(() => {
    for (const m of markersRef.current) {
      if (m?.remove) m.remove();
    }
    markersRef.current = [];
  }, []);

  // 放置标记
  const placeMarker = useCallback(async (coords: [number, number], color: string, label: string) => {
    const L = await import("leaflet");
    const map = mapRef.current;
    if (!map) return;
    const divIcon = L.divIcon({
      html: `<div style="background:${color};color:#fff;border-radius:50%;width:18px;height:18px;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:bold;border:2px solid #fff;box-shadow:0 0 6px rgba(0,0,0,.6)">${label[0]}</div>`,
      className: "", iconSize: [18, 18], iconAnchor: [9, 9],
    });
    const marker = L.marker(coords, { icon: divIcon }).addTo(map);
    markersRef.current.push(marker);
    map.setView(coords, 14);
  }, []);

  // 设置原坟点
  const handlePickOld = useCallback(async () => {
    if (!mapRef.current) return;
    const L = await import("leaflet");
    const map = mapRef.current;
    map.once("click", async (e: any) => {
      const coords: [number, number] = [e.latlng.lat, e.latlng.lng];
      setOldPoint(p => ({ ...p, coords }));
      clearMarkers();
      await placeMarker(coords, "#ef4444", "原");
    });
    map.getContainer().style.cursor = "crosshair";
    setTimeout(() => { map.getContainer().style.cursor = ""; }, 8000);
    void L;
  }, [clearMarkers, placeMarker]);

  // 设置新坟点
  const handlePickNew = useCallback(async () => {
    if (!mapRef.current) return;
    const map = mapRef.current;
    map.once("click", async (e: any) => {
      const coords: [number, number] = [e.latlng.lat, e.latlng.lng];
      setNewPoint(p => ({ ...p, coords }));
      await placeMarker(coords, "#f59e0b", "新");
    });
    map.getContainer().style.cursor = "crosshair";
    setTimeout(() => { map.getContainer().style.cursor = ""; }, 8000);
  }, [placeMarker]);

  // 分析单个位置（远程优先）
  const analyzeSite = useCallback(async (coords: [number, number], label: string): Promise<FengshuiReport> => {
    setProgress(`正在分析${label}…`);
    const bbox: [number, number, number, number] = [
      coords[1] - 0.03, coords[0] - 0.03, coords[1] + 0.03, coords[0] + 0.03,
    ];
    try {
      const { shouldUseRemoteAnalysis, remoteYinAnalysis } = await import("../../../services/analysis_gateway");
      if (shouldUseRemoteAnalysis()) {
        return await remoteYinAnalysis({
          latitude: coords[0], longitude: coords[1], bbox, resolution: 90,
        });
      }
    } catch (err) {
      console.warn(`[GraveRelocation] remote ${label} failed:`, err);
    }
    // 本地引擎兜底（含 DEM 获取）
    const { analyzeYinHouse } = await import("../../../engine/fengshui/yin/index");
    const { fetchTerrainData } = await import("../../../engine/fengshui/dem_client");
    let dem;
    try {
      dem = await fetchTerrainData(bbox, { resolution: 90, gridSize: "standard" });
    } catch {
      dem = undefined;
    }
    return analyzeYinHouse({ latitude: coords[0], longitude: coords[1], bbox, resolution: 90 }, dem, (p, m) => setProgress(`${label}：${m}`));
  }, []);

  // 计算迁坟
  const handleCalculate = useCallback(async () => {
    setError(null);
    setResult(null);
    if (!oldPoint.coords || !newPoint.coords) {
      setError("请在地图上分别点选原坟与新坟位置");
      return;
    }
    setLoading(true);
    try {
      setProgress("正在分析原坟…");
      let oldReport: FengshuiReport | null = null;
      try {
        oldReport = await analyzeSite(oldPoint.coords, "原坟");
      } catch (err) {
        console.warn("[GraveRelocation] old site failed, will estimate:", err);
      }
      setProgress("正在分析新坟…");
      const newReport = await analyzeSite(newPoint.coords, "新坟");
      setProgress("正在对比评估…");
      const res = await calculateRelocation(
        oldPoint.coords, oldSitting.replace(/山$/, ""), oldFacing.replace(/向$/, ""),
        newPoint.coords, newReport, oldReport ?? undefined,
        {
          ownerElement: ownerElement || undefined,
          yongShen: ownerElement ? [ownerElement] : undefined,
          deathYear: deathYear ? Number(deathYear) : undefined,
          deathDateTime: ownerBirth || undefined,
          deathLng: 116.4,
          deathLat: 39.9,
          relocateYear: relocateYear ? Number(relocateYear) : undefined,
        },
      );
      setResult(res);
    } catch (err) {
      setError(softErrorMessage("迁坟计算", err, "可检查穴位/朝向后重试"));
    } finally {
      setLoading(false);
      setProgress("");
    }
  }, [oldPoint, newPoint, oldSitting, oldFacing, ownerElement, deathYear, relocateYear, analyzeSite]);

  const inputCls =
    "w-full bg-[#030612] border border-slate-800 rounded px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-amber-500 font-mono";
  const selectCls =
    "w-full bg-[#030612] border border-slate-800 rounded px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-amber-500";

  return (
    <div className="flex flex-col gap-4">
      {/* 标题 */}
      <div className="flex items-center gap-2">
        <div className="w-1 h-5 rounded-full bg-amber-500" />
        <h2 className="text-sm font-bold text-slate-200 font-sans tracking-wide">迁坟计算 · 改葬择日</h2>
      </div>

      {/* 输入区 */}
      <div className="bg-[#090d1a] border border-slate-900 rounded-xl p-4 shadow-2xl">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
          <div>
            <label className="text-[11px] text-slate-400 font-sans mb-1 block">原坟位置（地图点选）</label>
            <div className="flex gap-2">
              <button type="button" onClick={handlePickOld} className="flex-1 px-3 py-2 rounded-lg bg-red-900/30 hover:bg-red-800/40 border border-red-800 text-red-300 text-xs font-semibold transition-colors cursor-pointer">
                📍 点选原坟
              </button>
              <span className="flex items-center text-xs text-slate-500">{oldPoint.coords ? `${oldPoint.coords[0].toFixed(4)},${oldPoint.coords[1].toFixed(4)}` : "未选"}</span>
            </div>
          </div>
          <div>
            <label className="text-[11px] text-slate-400 font-sans mb-1 block">新坟位置（地图点选）</label>
            <div className="flex gap-2">
              <button type="button" onClick={handlePickNew} className="flex-1 px-3 py-2 rounded-lg bg-amber-900/30 hover:bg-amber-800/40 border border-amber-800 text-amber-300 text-xs font-semibold transition-colors cursor-pointer">
                📍 点选新坟
              </button>
              <span className="flex items-center text-xs text-slate-500">{newPoint.coords ? `${newPoint.coords[0].toFixed(4)},${newPoint.coords[1].toFixed(4)}` : "未选"}</span>
            </div>
          </div>
          <div className="md:col-span-2">
            <div id="grave-relocation-map" className="w-full h-64 rounded-lg border border-slate-800 bg-[#0a0e1a]" />
          </div>
          <div>
            <label className="text-[11px] text-slate-400 font-sans mb-1 block">原坟坐向</label>
            <div className="flex gap-2">
              <select value={oldSitting} onChange={(e) => setOldSitting(e.target.value)} className={selectCls}>
                {["子", "丑", "艮", "寅", "甲", "卯", "乙", "辰", "巽", "巳", "丙", "午", "丁", "未", "坤", "申", "庚", "酉", "辛", "戌", "乾", "亥", "壬", "癸"].map(m => (
                  <option key={m} value={`${m}山`}>{m}山</option>
                ))}
              </select>
              <select value={oldFacing} onChange={(e) => setOldFacing(e.target.value)} className={selectCls}>
                {["子", "丑", "艮", "寅", "甲", "卯", "乙", "辰", "巽", "巳", "丙", "午", "丁", "未", "坤", "申", "庚", "酉", "辛", "戌", "乾", "亥", "壬", "癸"].map(m => (
                  <option key={m} value={`${m}向`}>{m}向</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="text-[11px] text-slate-400 font-sans mb-1 block">墓主喜用神五行</label>
            <select value={ownerElement} onChange={(e) => setOwnerElement(e.target.value)} className={selectCls}>
              <option value="">未知</option>
              <option value="木">木</option>
              <option value="火">火</option>
              <option value="土">土</option>
              <option value="金">金</option>
              <option value="水">水</option>
            </select>
          </div>
          <div>
            <label className="text-[11px] text-slate-400 font-sans mb-1 block">去世年份</label>
            <input type="number" value={deathYear} onChange={(e) => setDeathYear(e.target.value)} className={inputCls} placeholder="如 2015" />
          </div>
          <div className="md:col-span-2">
            <label className="text-[11px] text-slate-400 font-sans mb-1 block">去世日期时间（可选，填真值则择日按真四柱参合）</label>
            <input type="datetime-local" value={ownerBirth} onChange={(e) => setOwnerBirth(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className="text-[11px] text-slate-400 font-sans mb-1 block">迁坟年份</label>
            <input type="number" value={relocateYear} onChange={(e) => setRelocateYear(e.target.value)} className={inputCls} />
          </div>
        </div>
        <button
          type="button"
          onClick={handleCalculate}
          disabled={loading}
          className="px-5 py-2.5 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer flex items-center gap-2"
        >
          <Sparkles className="w-4 h-4" />
          {loading ? `计算中… ${progress}` : "开始迁坟计算"}
        </button>
      </div>

      {error && (
        <div className="bg-red-950/40 border border-red-900 text-red-200 rounded-lg p-3 text-sm">
          {error}
        </div>
      )}

      {result && <RelocationReport result={result} />}
    </div>
  );
}

/** 报告区 */
function RelocationReport({ result }: { result: RelocationResult }) {
  return (
    <div className="flex flex-col gap-4">
      {/* 综合判定 */}
      <div className={`bg-[#090d1a] border rounded-xl p-4 shadow-2xl ${result.conclusion.includes("宜迁") ? "border-emerald-800" : result.conclusion.includes("不建议") ? "border-red-800" : "border-slate-800"}`}>
        <h4 className="text-sm font-bold text-amber-400 mb-2 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> 综合判定
        </h4>
        <p className="text-sm text-slate-200 leading-relaxed">{result.conclusion}</p>
      </div>

      {/* 五维对比表 */}
      <div className="bg-[#090d1a] border border-slate-900 rounded-xl p-4 shadow-2xl">
        <h4 className="text-xs font-bold text-amber-400 mb-3 flex items-center gap-2">
          <ArrowRight className="w-3.5 h-3.5" /> 原坟 vs 新坟 五维对比
        </h4>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-slate-500 border-b border-slate-800">
                <th className="text-left py-1.5 pr-3">维度</th>
                <th className="text-right py-1.5 pr-3">原坟</th>
                <th className="text-right py-1.5 pr-3">新坟</th>
                <th className="text-right py-1.5 pr-3">差</th>
                <th className="text-left py-1.5 pl-3">判定</th>
              </tr>
            </thead>
            <tbody>
              {result.comparison.map((c) => (
                <tr key={c.dim} className="border-b border-slate-900/60">
                  <td className="py-1.5 pr-3 text-slate-300 font-semibold">{c.dim}</td>
                  <td className={`py-1.5 pr-3 text-right ${SCORE_COLOR(c.oldScore)}`}>{Math.round(c.oldScore * 10) / 10}</td>
                  <td className={`py-1.5 pr-3 text-right ${SCORE_COLOR(c.newScore)}`}>{Math.round(c.newScore * 10) / 10}</td>
                  <td className={`py-1.5 pr-3 text-right ${DELTA_COLOR(c.delta)}`}>{c.delta > 0 ? "+" : ""}{Math.round(c.delta * 10) / 10}</td>
                  <td className="py-1.5 pl-3 text-slate-400">{c.verdict}</td>
                </tr>
              ))}
              <tr className="font-bold">
                <td className="py-2 pr-3 text-slate-200">总分</td>
                <td className={`py-2 pr-3 text-right ${SCORE_COLOR(result.oldSite.totalScore)}`}>{Math.round(result.oldSite.totalScore * 10) / 10}</td>
                <td className={`py-2 pr-3 text-right ${SCORE_COLOR(result.newSite.totalScore)}`}>{Math.round(result.newSite.totalScore * 10) / 10}</td>
                <td className={`py-2 pr-3 text-right ${DELTA_COLOR(result.newSite.totalScore - result.oldSite.totalScore)}`}>
                  {(() => { const d = Math.round((result.newSite.totalScore - result.oldSite.totalScore) * 10) / 10; return d > 0 ? `+${d}` : d; })()}
                </td>
                <td className="py-2 pl-3 text-slate-400">地形：{result.newSite.terrainType === "mountain" ? "山地" : result.newSite.terrainType === "hilly" ? "丘陵" : "平原"}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* 收益分析 + 问题/优势 */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-[#090d1a] border border-slate-900 rounded-xl p-4">
          <h4 className="text-xs font-bold text-amber-400 mb-2">迁移收益分析</h4>
          <div className="flex flex-col gap-1">
            {result.benefitAnalysis.map((b, i) => (
              <p key={i} className="text-[11px] text-slate-300 leading-relaxed">▸ {b}</p>
            ))}
          </div>
        </div>
        <div className="bg-[#090d1a] border border-slate-900 rounded-xl p-4">
          <h4 className="text-xs font-bold text-red-400 mb-2 flex items-center gap-1">
            <AlertTriangle className="w-3 h-3" /> 原坟问题
          </h4>
          <div className="flex flex-col gap-1">
            {result.oldProblems.map((p, i) => (
              <p key={i} className="text-[11px] text-red-300/80 leading-relaxed">▸ {p}</p>
            ))}
          </div>
        </div>
        <div className="bg-[#090d1a] border border-slate-900 rounded-xl p-4">
          <h4 className="text-xs font-bold text-emerald-400 mb-2">新坟优势</h4>
          <div className="flex flex-col gap-1">
            {result.newStrengths.map((s, i) => (
              <p key={i} className="text-[11px] text-emerald-300/80 leading-relaxed">▸ {s}</p>
            ))}
          </div>
        </div>
      </div>

      {/* 形煞对比 */}
      {(result.oldSite.sha.length > 0 || result.newSite.sha.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-[#090d1a] border border-slate-900 rounded-xl p-4">
            <h4 className="text-xs font-bold text-red-400 mb-2">原坟形煞（{result.oldSite.shaStats.high}严重/{result.oldSite.shaStats.medium}中等/{result.oldSite.shaStats.low}轻微）</h4>
            <div className="flex flex-col gap-1">
              {result.oldSite.sha.length === 0 ? <p className="text-[11px] text-slate-500">无明显形煞</p> : result.oldSite.sha.map((s, i) => (
                <p key={i} className="text-[11px] text-red-300/70 leading-relaxed">▸ {s}</p>
              ))}
            </div>
          </div>
          <div className="bg-[#090d1a] border border-slate-900 rounded-xl p-4">
            <h4 className="text-xs font-bold text-amber-400 mb-2">新坟形煞（{result.newSite.shaStats.high}严重/{result.newSite.shaStats.medium}中等/{result.newSite.shaStats.low}轻微）</h4>
            <div className="flex flex-col gap-1">
              {result.newSite.sha.length === 0 ? <p className="text-[11px] text-slate-500">无明显形煞</p> : result.newSite.sha.map((s, i) => (
                <p key={i} className="text-[11px] text-amber-300/70 leading-relaxed">▸ {s}</p>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 坐向推荐 */}
      <div className="bg-[#090d1a] border border-slate-900 rounded-xl p-4">
        <h4 className="text-xs font-bold text-amber-400 mb-2 flex items-center gap-2">
          <Compass className="w-3.5 h-3.5" /> 新坟目的坐向推荐
        </h4>
        <p className="text-sm text-amber-200 font-bold mb-1">推荐向：{result.recommendedFacing}</p>
        <p className="text-[11px] text-slate-300 leading-relaxed">{result.facingDetail}</p>
      </div>

      {/* 三阶段择日 */}
      <div className="bg-[#090d1a] border border-slate-900 rounded-xl p-4">
        <h4 className="text-xs font-bold text-amber-400 mb-3 flex items-center gap-2">
          <CalendarClock className="w-3.5 h-3.5" /> 迁坟择日（三阶段）
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {result.dates.map((d) => (
            <div key={d.stage} className="bg-[#030612]/60 border border-slate-900/60 rounded-lg p-3">
              <p className="text-xs font-bold text-slate-200 mb-1">{d.stage}</p>
              <p className="text-[10px] text-slate-500 mb-2">{d.note}</p>
              {d.candidates.length === 0 ? (
                <p className="text-[10px] text-slate-600">（择日模块暂不可用）</p>
              ) : (
                <div className="flex flex-col gap-1">
                  {d.candidates.slice(0, 3).map((c, i) => (
                    <div key={i} className="flex items-center justify-between text-[10px]">
                      <span className="text-slate-300">{c.date}（{c.lunarDate}）</span>
                      <span className={c.score >= 60 ? "text-emerald-400" : "text-amber-400"}>{c.score}分</span>
                    </div>
                  ))}
                  {/* B4824：候选日只列前 3 个 —— 必须明说还有更多 */}
                  {d.candidates.length > 3 && (
                    <div className="text-[11px] text-slate-500 italic" data-testid="grave_candidates_more">
                      共 {d.candidates.length} 个，列前 3 个
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* 流程 */}
      <div className="bg-[#090d1a] border border-slate-900 rounded-xl p-4">
        <h4 className="text-xs font-bold text-amber-400 mb-3">迁坟流程（7 步）</h4>
        <div className="flex flex-col gap-2">
          {result.steps.map((s) => (
            <div key={s.step} className="flex items-start gap-2 bg-[#030612]/60 border border-slate-900/60 rounded-lg p-2.5">
              <span className="text-amber-500 font-bold text-xs shrink-0 w-6">{s.step.split(".")[0]}.</span>
              <div>
                <p className="text-xs font-semibold text-slate-200">{s.step.split(". ")[1] ?? s.step}</p>
                <p className="text-[11px] text-slate-400 leading-relaxed">{s.detail}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 注意事项 */}
      <div className="bg-[#090d1a] border border-amber-900/30 rounded-xl p-4">
        <h4 className="text-xs font-bold text-amber-400 mb-2 flex items-center gap-1">
          <AlertTriangle className="w-3 h-3" /> 注意事项与禁忌
        </h4>
        <div className="flex flex-col gap-1">
          {result.cautions.map((c, i) => (
            <p key={i} className="text-[11px] text-slate-300 leading-relaxed">▸ {c}</p>
          ))}
        </div>
      </div>
    </div>
  );
}
