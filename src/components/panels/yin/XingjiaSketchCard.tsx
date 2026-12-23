/**
 * 形峦线稿截图卡片（XingjiaSketchCard）
 *
 * 紧凑小图标布局：默认收起显示 3 个核心视角快捷按钮（卫星平面/总览/来龙侧视），
 * 点击展开全部 12 视角小图标网格（5 组），截图缩略图紧凑行，AI 辅助单按钮。
 *
 * 架构：纯展示组件，不持有引擎引用，通过回调触发截图与 AI 视觉。
 */
import React, { useState, useCallback } from 'react';
import { Camera, Download, ChevronDown, ChevronUp, Loader2, Minimize2, BrainCircuit } from 'lucide-react';
import type { SketchViewPreset } from '../../../engine/fengshui/yin/xingjia_sketch';
import { SKETCH_VIEW_PRESET_INFO, SKETCH_VIEW_GROUPS } from '../../../engine/fengshui/yin/xingjia_sketch';

export interface XingjiaSketchCardProps {
  /** 截图生成回调（preset → PNG dataURL；null=失败） */
  onCapture: (preset: SketchViewPreset) => Promise<string | null>;
  /** AI 视觉辅助回调（dataURL → 结构化结果，返回字符串用于展示） */
  onAiAssist?: (imageBase64: string) => Promise<string | null>;
  /** 是否启用（Cesium 场景就绪） */
  enabled: boolean;
  /** 线稿风格是否开启（sketchStyle !== null 才显示卡片） */
  sketchActive: boolean;
}

/** 收起态快捷视角（3 个核心） */
const QUICK_PRESETS: SketchViewPreset[] = ['satellite-plan', 'overview', 'side'];

export const XingjiaSketchCard: React.FC<XingjiaSketchCardProps> = ({
  onCapture, onAiAssist, enabled, sketchActive,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [captured, setCaptured] = useState<Record<SketchViewPreset, string | null>>({} as any);
  const [capturing, setCapturing] = useState<SketchViewPreset | null>(null);
  const [previewImg, setPreviewImg] = useState<string | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiResult, setAiResult] = useState<string | null>(null);
  const [captureError, setCaptureError] = useState<string | null>(null);
  // 最近一次成功截图（AI 辅助优先用；跨 12 视角通用）
  const lastCapturedRef = React.useRef<string | null>(null);

  const handleCapture = useCallback(async (preset: SketchViewPreset) => {
    if (!enabled) return;
    setCapturing(preset);
    setAiResult(null);
    setCaptureError(null);
    try {
      const dataUrl = await onCapture(preset);
      if (dataUrl) {
        setCaptured(prev => ({ ...prev, [preset]: dataUrl }));
        lastCapturedRef.current = dataUrl;
      } else {
        setCaptureError('截图失败：请先切换到 卫星3D 视图');
      }
    } catch {
      setCaptureError('截图异常，请重试');
    } finally {
      setCapturing(null);
    }
  }, [enabled, onCapture]);

  const hasAny = Object.values(captured).some(Boolean);

  const handleAiAssist = useCallback(async () => {
    if (!onAiAssist || !hasAny) return;
    setAiBusy(true);
    setAiResult(null);
    const img = lastCapturedRef.current ?? Object.values(captured).find(Boolean) ?? null;
    if (!img) { setAiBusy(false); return; }
    try {
      const base64 = img.replace(/^data:image\/\w+;base64,/, '');
      const result = await onAiAssist(base64);
      setAiResult(result);
    } finally {
      setAiBusy(false);
    }
  }, [onAiAssist, captured, hasAny, lastCapturedRef]);

  const handleDownload = useCallback((dataUrl: string, label: string) => {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `xingjia-${label}.png`;
    a.click();
  }, []);

  if (!sketchActive) return null;

  const quickBtn = (key: SketchViewPreset) => {
    const info = SKETCH_VIEW_PRESET_INFO[key];
    return (
      <button
        key={key}
        onClick={() => handleCapture(key)}
        disabled={!enabled || capturing === key}
        title={`${info.label}：${info.desc}`}
        className="flex flex-col items-center justify-center gap-0.5 px-0.5 py-1 rounded-md text-[11px] border bg-[#141a30] border-[#2a2a4e] text-slate-400 hover:text-slate-200 hover:bg-[#1a1a2e] disabled:opacity-40 disabled:cursor-not-allowed"
      >
        {capturing === key
          ? <Loader2 className="w-3 h-3 animate-spin text-sky-400" />
          : <span className="text-[11px]">{info.icon}</span>}
        <span className="truncate w-full text-center">{info.label}</span>
      </button>
    );
  };

  return (
    <div className="w-44 rounded-xl border border-[#2a2a4e] bg-[#0b1020]/90 backdrop-blur-sm shadow-lg overflow-hidden z-[1200]">
      {/* 头部：折叠开关 + 计数 */}
      <div
        className="flex items-center justify-between px-2 py-1.5 cursor-pointer hover:bg-[#1a1a2e]"
        onClick={() => setExpanded(!expanded)}
        title={expanded ? '收起' : '展开全部视角'}
      >
        <div className="flex items-center gap-1.5">
          <Camera className="w-3 h-3 text-sky-400" />
          <span className="text-[11px] font-bold text-sky-300">形峦截图</span>
          {hasAny && <span className="text-[11px] text-emerald-400">●</span>}
        </div>
        {expanded ? <ChevronUp className="w-3 h-3 text-slate-400" /> : <ChevronDown className="w-3 h-3 text-slate-400" />}
      </div>

      {expanded ? (
        <div className="px-2 py-1.5 space-y-1.5 max-h-[52vh] overflow-y-auto">
          {/* 12 视角小图标网格（5 组） */}
          {SKETCH_VIEW_GROUPS.map(({ group, presets }) => (
            <div key={group}>
              <div className="text-[11px] text-slate-500 mb-0.5">{group}</div>
              <div className="grid grid-cols-4 gap-1">
                {presets.map((key) => {
                  const info = SKETCH_VIEW_PRESET_INFO[key];
                  const done = !!captured[key];
                  return (
                    <button
                      key={key}
                      onClick={() => handleCapture(key)}
                      disabled={!enabled || capturing === key}
                      title={`${info.label}：${info.desc}`}
                      className={`flex flex-col items-center justify-center gap-0.5 px-0.5 py-1 rounded-md text-[11px] border transition-colors ${
                        done
                          ? 'bg-emerald-900/30 border-emerald-600/40 text-emerald-300'
                          : 'bg-[#141a30] border-[#2a2a4e] text-slate-400 hover:text-slate-200 hover:bg-[#1a1a2e]'
                      } ${!enabled ? 'opacity-40 cursor-not-allowed' : ''}`}
                    >
                      {capturing === key ? (
                        <Loader2 className="w-3 h-3 animate-spin text-sky-400" />
                      ) : (
                        <span className="text-[11px]">{info.icon}</span>
                      )}
                      <span className="truncate w-full text-center">{info.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          {/* 预览缩略图（紧凑行） */}
          {hasAny && (
            <div className="flex flex-wrap gap-1">
              {Object.entries(captured).filter(([, v]) => v).map(([k, img]) => (
                <div key={k} className="relative group">
                  <img
                    src={img!}
                    alt={k}
                    className="w-10 h-8 object-cover rounded cursor-pointer border border-[#2a2a4e] hover:border-sky-500/50"
                    onClick={() => setPreviewImg(img)}
                    title={SKETCH_VIEW_PRESET_INFO[k as SketchViewPreset]?.label ?? k}
                  />
                  <button
                    onClick={(e) => { e.stopPropagation(); handleDownload(img!, k); }}
                    className="absolute top-0 right-0 p-1 rounded bg-black/70 hidden group-hover:block text-slate-300"
                    title="下载"
                  >
                    {/* B5699：图标 8px→12px（原 w-2 h-2 过小，缩略图角上几乎看不见/不好点） */}
                    <Download className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* AI 辅助 + 提示 */}
          {onAiAssist && (
            <button
              onClick={handleAiAssist}
              disabled={!hasAny || aiBusy}
              className={`w-full flex items-center justify-center gap-1 py-1 rounded-md text-[10px] border ${
                aiBusy ? 'opacity-50' : ''
              } bg-[#141a30] border-[#2a2a4e] text-slate-300 hover:text-slate-100 hover:bg-[#1a1a2e]`}
            >
              {aiBusy ? <Loader2 className="w-3 h-3 animate-spin" /> : <BrainCircuit className="w-3 h-3 text-purple-400" />}
              {aiBusy ? 'AI 分析中…' : 'AI 辅助确认'}
            </button>
          )}
          {aiResult && (
            <div className="text-[10px] text-slate-300 bg-[#0f172a] rounded p-1.5 max-h-24 overflow-y-auto whitespace-pre-wrap">{aiResult}</div>
          )}
          {captureError && <div className="text-[10px] text-red-400 bg-red-950/40 rounded p-1">{captureError}</div>}
          {!enabled && <div className="text-[10px] text-amber-400/90 bg-amber-950/30 rounded p-1">请先切换到 卫星3D 视图</div>}
        </div>
      ) : (
        /* 收起态：3 个核心视角快捷按钮（小图标） */
        <div className="px-2 py-1.5 grid grid-cols-3 gap-1">
          {QUICK_PRESETS.map(quickBtn)}
        </div>
      )}

      {/* 放大预览 Modal */}
      {previewImg && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm cursor-pointer"
          onClick={() => setPreviewImg(null)}
        >
          <div className="relative max-w-[90vw] max-h-[90vh]">
            <img src={previewImg} alt="形峦截图放大" className="max-w-full max-h-[85vh] object-contain rounded-lg" />
            <button
              onClick={() => setPreviewImg(null)}
              className="absolute top-2 right-2 p-1 rounded bg-black/60 hover:bg-black/80 text-white"
            >
              <Minimize2 className="w-4 h-4" />
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); handleDownload(previewImg, 'xingjia'); }}
              className="absolute bottom-2 right-2 p-1.5 rounded bg-black/60 hover:bg-black/80 text-slate-300"
              title="下载"
            >
              <Download className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
