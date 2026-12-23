/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { Settings, Compass } from "lucide-react";
import type { ZiweiMode } from "../../engine/ziwei/ziwei_mode_config.ts";
import type { MansionSystemVal, SiyuAlgorithmVal, SourceEditionVal } from "../../engine/types.ts";

export interface VersionConfigPanelProps {
  mansionSystem: MansionSystemVal;
  setMansionSystem: React.Dispatch<React.SetStateAction<MansionSystemVal>>;
  siyuAlgorithm: SiyuAlgorithmVal;
  setSiyuAlgorithm: React.Dispatch<React.SetStateAction<SiyuAlgorithmVal>>;
  sourceEdition: SourceEditionVal;
  setSourceEdition: React.Dispatch<React.SetStateAction<SourceEditionVal>>;
  dayNightPrecision: boolean;
  setDayNightPrecision: (v: boolean) => void;
  limitMode: string;
  setLimitMode: (v: any) => void;
  ziweiMode?: ZiweiMode;
  setZiweiMode?: (v: ZiweiMode) => void;
  triggerAnalysis: () => void;
  loading: boolean;
}

export default function VersionConfigPanel({
  mansionSystem, setMansionSystem,
  siyuAlgorithm, setSiyuAlgorithm,
  sourceEdition, setSourceEdition,
  dayNightPrecision, setDayNightPrecision,
  limitMode, setLimitMode,
  ziweiMode = "feixing", setZiweiMode,
  triggerAnalysis, loading,
}: VersionConfigPanelProps) {
  const mansionBtnClass = (key: string) =>
    `px-3 py-1.5 text-left text-xs font-medium rounded transition-all duration-200 border ${
      mansionSystem === key
        ? "bg-[#1e1b4b] border-indigo-500 text-indigo-200"
        : "bg-[#04060f] border-slate-900 text-slate-400 hover:border-slate-800"
    }`;

  return (
    <div className="glass-card glow-border rounded-xl p-5 shadow-2xl flex flex-col gap-5">
      <h3 className="text-sm font-semibold tracking-wide text-slate-300 flex items-center gap-2 font-serif">
        <Settings className="w-4 h-4 text-indigo-400" />
        刊本版本、四余及分野设定
      </h3>

      <div>
        <label className="block text-xs text-slate-500 mb-1.5 font-sans font-medium">
          二十八宿黄赤多版本配置 (卷四第十)
        </label>
        <div className="grid grid-cols-1 gap-2">
          <button type="button" onClick={() => setMansionSystem("CLASSICAL_LIMIT")} className={mansionBtnClass("CLASSICAL_LIMIT")} id="mansion_classical">
            📖 传统古籍版（广雅/步天歌度）
          </button>
          <button type="button" onClick={() => setMansionSystem("MODERN_ECLIPTIC")} className={mansionBtnClass("MODERN_ECLIPTIC")} id="mansion_modern">
            🌌 现代平分黄道宿度版（修正岁差）
          </button>
          <button type="button" onClick={() => setMansionSystem("CHINESE_EQUATORIAL")} className={mansionBtnClass("CHINESE_EQUATORIAL")} id="mansion_equatorial">
            🚀 宿度校勘赤道投影版
          </button>
        </div>
      </div>

      <div>
        <label className="block text-xs text-slate-500 mb-1.5 font-sans font-medium">四余计算多版本算法 (罗计紫孛)</label>
        <select value={siyuAlgorithm} onChange={(e: any) => setSiyuAlgorithm(e.target.value as SiyuAlgorithmVal)}
          className="w-full bg-[#030612] border border-slate-800 rounded px-3 py-2 text-xs text-slate-400 focus:outline-none focus:border-amber-500 font-mono" id="siyu_algorithm_select">
          <option value="CONSTANT_DRIVE">CONSTANT_DRIVE (平黄极无差线性驱动)</option>
          <option value="PULSATING_EPHEMERIS">PULSATING_EPHEMERIS (周期正弦离心率摄动模拟)</option>
          <option value="GEOCENTRIC_CORRECTED">GEOCENTRIC_CORRECTED (地心地平弧高度精细投影校准)</option>
        </select>
      </div>

      <div>
        <label className="block text-xs text-slate-500 mb-1.5 font-sans font-medium">《星命易学》刊本版本校勘</label>
        <select value={sourceEdition} onChange={(e: any) => setSourceEdition(e.target.value as SourceEditionVal)}
          className="w-full bg-[#030612] border border-slate-800 rounded px-3 py-2 text-xs text-slate-400 focus:outline-none focus:border-amber-500 font-mono" id="source_edition_select">
          <option value="XMSY_V1_GUJI">XMSY_V1_GUJI (实验性工程法则)</option>
        </select>
      </div>

      <div className="flex items-center justify-between border-t border-slate-900 pt-3">
        {/* B958：开关语义如实化——开=天文地平判据（太阳高度>−0.833°，含晨昏微光带），
            关=传统钟点判据（真太阳时 6–18 时，与「日出卯日入酉」同源）。此前开关写而不读。 */}
        <span className="text-xs text-slate-400 font-medium" title="开：天文地平判据（太阳高度 > −0.833°，依出生地经纬与时刻，高纬/极昼场景更准）；关：传统钟点判据（真太阳时 6–18 时，含晨昏微光带，与古籍『日出卯、日入酉』同源）">开启晨昏天文微光判定（关则用传统钟点口径）</span>
        <button type="button" onClick={() => setDayNightPrecision(!dayNightPrecision)}
          className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${dayNightPrecision ? "bg-amber-500" : "bg-slate-800"}`}
          id="daynight_precision_toggle">
          <span className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${dayNightPrecision ? "translate-x-4" : "translate-x-0"}`} />
        </button>
      </div>

      <div>
        <label className="block text-xs text-slate-500 mb-1.5 font-sans font-medium">洞微大限度数/百六宫分限计算模式</label>
        <select value={limitMode} onChange={(e: any) => setLimitMode(e.target.value as any)}
          className="w-full bg-[#030612] border border-slate-800 rounded px-3 py-2 text-xs text-slate-400 focus:outline-none focus:border-amber-500 font-mono" id="limit_mode_select">
          <option value="DONGWEI_DEGREE">一岁一度行限 (洞微度限)</option>
          <option value="DONGWEI_PALACE">百六宫分非匀速限 (百六限)</option>
        </select>
      </div>

      {/* 紫微斗数排盘模式选择器 */}
      {setZiweiMode && (
        <div>
          <label className="block text-xs text-slate-500 mb-1.5 font-sans font-medium">
            紫微斗数排盘模式
          </label>
          <div className="grid grid-cols-3 gap-1.5">
            {([
              { key: "feixing" as ZiweiMode, label: "飞星盘", desc: "梁派·宫干飞化" },
              { key: "sanhe" as ZiweiMode, label: "三合盘", desc: "中州·庙旺格局" },
              { key: "sihua" as ZiweiMode, label: "四化盘", desc: "四化星驱动" },
            ]).map(({ key, label, desc }) => (
              <button
                type="button"
                key={key}
                onClick={() => setZiweiMode(key)}
                className={`px-2 py-2 rounded-lg border text-center transition-all duration-200 cursor-pointer ${
                  ziweiMode === key
                    ? "bg-[#1e1b4b] border-indigo-500 text-indigo-200"
                    : "bg-[#04060f] border-slate-900 text-slate-400 hover:border-slate-800"
                }`}
                id={`ziwei_mode_${key}`}
              >
                <div className="text-xs font-medium">{label}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">{desc}</div>
              </button>
            ))}
          </div>
        </div>
      )}

      <button type="button" onClick={triggerAnalysis} disabled={loading}
        className="w-full bg-[#f59e0b] hover:bg-amber-600 disabled:bg-slate-800 disabled:text-slate-600 text-slate-950 font-bold py-2.5 rounded-lg transition-all duration-300 shadow-xl flex items-center justify-center gap-2 mt-2 cursor-pointer"
        id="calculate_btn">
        {loading ? (
          <>
            <div className="animate-spin rounded-full h-4 w-4 border-2 border-slate-950 border-t-transparent" />
            <span>极宿计算中...</span>
          </>
        ) : (
          <>
            <Compass className="w-4 h-4" />
            <span>排盘开始：星体宿度定位</span>
          </>
        )}
      </button>
    </div>
  );
}
