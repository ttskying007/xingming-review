/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";

interface FullscreenChartModalProps {
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
}

export default function FullscreenChartModal({ isOpen, onClose, children }: FullscreenChartModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-md p-4 animate-fade-in">
      <div className="relative bg-[#070b19] border border-slate-800 rounded-2xl p-6 max-w-[950px] w-full flex flex-col items-center gap-4 shadow-2xl">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-slate-400 hover:text-slate-200 text-xs font-bold bg-slate-900 hover:bg-slate-800 border border-slate-800 p-2 px-3 rounded-lg cursor-pointer transition-all"
        >
          关闭
        </button>
        <h3 className="text-sm font-bold text-slate-300 font-sans tracking-wide">
          🌌 星命易学平台高精天体分野星盘 (全画幅高清呈现)
        </h3>
        <div className="w-full max-w-[880px] aspect-square flex items-center justify-center bg-black/40 rounded-xl border border-slate-950 p-2">
          <div className="w-full h-full max-w-[860px] aspect-square">
            {children}
          </div>
        </div>
        <p className="text-[10px] text-slate-500 italic text-center">
          💡 提示：在此模式下，您可以极其清晰地查看二十八宿的度数刻度和交宫交界细节。
        </p>
      </div>
    </div>
  );
}
