/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * SettingsDrawer：出生表单 + 版本配置 + 存档管理（可选）
 * 消除 App.tsx 中多处重复的抽屉代码
 * P5.1：手写抽屉 → shadcn Sheet（接口 open/onClose/zIndex 保持不变，App.tsx 调用零改动）
 */

import React, { useState } from "react";
import { Trash2 } from "lucide-react";
import BirthInputForm from "./BirthInputForm.tsx";
import type { BirthInputFormProps } from "./BirthInputForm.tsx";
import VersionConfigPanel from "../panels/VersionConfigPanel.tsx";
import type { VersionConfigPanelProps } from "../panels/VersionConfigPanel.tsx";
import SavedChartsPanel from "../panels/SavedChartsPanel.tsx";
import type { SavedChartsPanelProps } from "../panels/SavedChartsPanel.tsx";
import UISettingsPanel from "../common/UISettingsPanel.tsx";
import { clearLocalCache } from "../../utils/clear_cache.ts";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "../ui/sheet.tsx";
import { Button } from "../ui/button.tsx";

export interface SettingsDrawerProps {
  open: boolean;
  onClose: () => void;
  zIndex?: number;
  birthInputProps: BirthInputFormProps;
  versionConfigProps: VersionConfigPanelProps;
  savedChartsProps?: SavedChartsPanelProps;
}

export default function SettingsDrawer({
  open, onClose, zIndex: _zIndex = 50,
  birthInputProps, versionConfigProps, savedChartsProps,
}: SettingsDrawerProps) {
  // B2.2：清除本地缓存状态（地理/DEM/分析结果缓存，保留用户数据）
  const [clearing, setClearing] = useState(false);
  const [cacheMsg, setCacheMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleClearCache = async () => {
    if (clearing) return;
    setClearing(true);
    setCacheMsg(null);
    try {
      const { cleared, failed } = await clearLocalCache();
      if (failed.length > 0) {
        setCacheMsg({ type: 'err', text: `已清除 ${cleared.length} 项；失败：${failed.join('、')}` });
      } else {
        setCacheMsg({ type: 'ok', text: `已清除 ${cleared.length} 项缓存，下次分析会自动重新拉取` });
      }
    } catch (err: any) {
      setCacheMsg({ type: 'err', text: `清除失败：${err?.message ?? '未知错误'}` });
    } finally {
      setClearing(false);
    }
  };

  // 注：Radix Sheet 渲染于 Portal（fixed z-50），原 zIndex 参数（50/60）由 Sheet 层级统一承载，
  // 因此此处忽略 zIndex 数值（保留参数仅为接口兼容）。
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent
        side="right"
        className="w-full sm:max-w-md overflow-y-auto custom-scrollbar bg-[#0f0f23] border-l border-[#1a1a3e]"
      >
        <SheetHeader>
          <SheetTitle className="text-sm font-bold text-slate-200">设置 · 命盘配置</SheetTitle>
        </SheetHeader>
        <div className="flex flex-col gap-4 px-4 pb-4">
          <BirthInputForm {...birthInputProps} />
          <VersionConfigPanel {...versionConfigProps} />
          <UISettingsPanel />
          {savedChartsProps && <SavedChartsPanel {...savedChartsProps} />}
          {/* B2.2：清除本地缓存入口（仅缓存类数据，保留户型方案/保存盘/手工煞等用户数据） */}
          <div className="glass-card rounded-xl p-3">
            <p className="text-xs font-medium text-slate-400 mb-2">🧹 本地缓存</p>
            <Button
              onClick={handleClearCache}
              disabled={clearing}
              variant="outline"
              className="w-full bg-red-500/10 text-red-300 border-red-500/30 hover:border-red-400/60 hover:bg-red-500/10 disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {clearing ? '清除中...' : '清除本地缓存'}
            </Button>
            <p className="text-[10px] text-slate-500 mt-2">
              清除地理要素 / 地形瓦片 / 分析结果缓存（可再生成）；户型方案、保存的命盘等用户数据不受影响。
            </p>
            {cacheMsg && (
              <p className={`text-[10px] mt-1 ${cacheMsg.type === 'ok' ? 'text-emerald-400' : 'text-red-400'}`}>
                {cacheMsg.text}
              </p>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
