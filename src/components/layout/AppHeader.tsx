/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { Compass } from "lucide-react";
import { FullXMSYReport } from "../../engine/types.ts";
import { t } from "../../utils/i18n.ts";
import { formatMansionSystem, formatSiyuAlgorithm } from '../../utils/display_labels';   // B5342

interface AppHeaderProps {
  showConn: boolean;
  setShowConn: (v: boolean) => void;
  showBounds: boolean;
  setShowBounds: (v: boolean) => void;
  showEnergy: boolean;
  setShowEnergy: (v: boolean) => void;
  report: FullXMSYReport | null;
}

export default function AppHeader({
  showConn, setShowConn,
  showBounds, setShowBounds,
  showEnergy, setShowEnergy,
  report,
}: AppHeaderProps) {
  return (
    <header className="border-b border-cosmic-border bg-[#02040a]/80 backdrop-blur-md py-4 px-6 md:px-12 flex flex-col md:flex-row items-center justify-between gap-4" id="app_header">
      <div className="flex items-center gap-3">
        <div className="bg-indigo-950/40 p-2 rounded-lg border border-indigo-900/30">
          <Compass className="w-6 h-6 text-amber-500 animate-spin-slow" />
        </div>
        <div>
          <h1 className="text-xl font-bold tracking-wider font-serif bg-clip-text text-transparent bg-gradient-to-r from-slate-100 via-amber-200 to-indigo-100">
            {t('app.title')}
          </h1>
          <p className="text-xs text-slate-500 font-mono tracking-wide mt-0.5">
            Strictly adheres to classical 果老星宗 & Qizheng Siyu computational parameters
          </p>
        </div>
      </div>

      {/* Active configurations indicators */}
      <div className="flex flex-wrap items-center gap-2">
         <button onClick={() => setShowConn(!showConn)} className={`text-[10px] font-mono px-2 py-0.5 rounded border ${showConn ? 'bg-indigo-900/50 border-indigo-500/45 text-indigo-200' : 'bg-slate-900/40 border-slate-800/40 text-slate-500'}`}>连线 {showConn ? "ON" : "OFF"}</button>
         <button onClick={() => setShowBounds(!showBounds)} className={`text-[10px] font-mono px-2 py-0.5 rounded border ${showBounds ? 'bg-indigo-900/50 border-indigo-500/45 text-indigo-200' : 'bg-slate-900/40 border-slate-800/40 text-slate-500'}`}>分野 {showBounds ? "ON" : "OFF"}</button>
         <button onClick={() => setShowEnergy(!showEnergy)} className={`text-[10px] font-mono px-2 py-0.5 rounded border ${showEnergy ? 'bg-indigo-900/50 border-indigo-500/45 text-indigo-200' : 'bg-slate-900/40 border-slate-800/40 text-slate-500'}`}>能量 {showEnergy ? "ON" : "OFF"}</button>

        {report?.meta?.systemVersion && (
          <>
            <span className="text-[10px] font-mono bg-slate-900/50 px-2 py-0.5 rounded border border-slate-800/40 text-slate-400">
              宿表: {formatMansionSystem(report.meta.systemVersion.mansionSystem)}
            </span>
            <span className="text-[10px] font-mono bg-slate-900 px-2 py-0.5 rounded border border-slate-800 text-slate-400">
              四余: {formatSiyuAlgorithm(report.meta.systemVersion.siyuAlgorithm)}
            </span>
            <span className="text-[10px] font-mono bg-slate-900 px-2 py-0.5 rounded border border-slate-800 text-amber-400">
              版本: {report.meta.sourceEditionText || report.meta.systemVersion.sourceEdition || '未标注'}
            </span>
          </>
        )}
      </div>
    </header>
  );
}
