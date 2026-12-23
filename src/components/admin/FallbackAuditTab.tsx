/**
 * G42 后台管理 — 兜底审计 Tab
 *
 * 前端引擎各兜底点（DEM 降级/NaN 填充/平原阈值放宽/合成龙脉/瓦片回退/简化元运式/七政评分兜底）
 * 采样上报 POST /api/audit/fallbacks 后，服务端同模块落内存缓冲；
 * 本 Tab 经 GET /api/admin/audit/fallbacks 审计展示（最新在前），支持刷新与清空。
 * 隐私铁律：detail 仅含算法/数据面描述（计数、阈值、数据源名），不含任何用户信息。
 */

import React, { useCallback, useEffect, useState } from 'react';
import { ClipboardList, RefreshCw, Loader2, Trash2 } from 'lucide-react';
import { useAdminToken, adminFetch, box, boxStyle, btnCls, dangerBtnCls } from './shared';
import type { FallbackLogEntry } from '../../engine/audit/fallback_log';

const fmtDate = (ms: number): string => new Date(ms).toLocaleString('zh-CN', { hour12: false });

const MODULE_COLOR: Record<string, string> = {
  'yin-dem': 'text-sky-300',
  'yin-dragon': 'text-emerald-300',
  'tile-fallback': 'text-orange-300',
  'jiugong-yunstar': 'text-purple-300',
  'qizheng-year': 'text-rose-300',
};

const FallbackAuditTab: React.FC = () => {
  const token = useAdminToken();
  const [fallbacks, setFallbacks] = useState<FallbackLogEntry[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    setBusy(true); setMsg(null);
    try {
      const b = await adminFetch('/api/admin/audit/fallbacks', token);
      setFallbacks(b.fallbacks ?? []);
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : '加载失败' });
    } finally {
      setBusy(false);
    }
  }, [token]);

  useEffect(() => { void load(); }, [load]);

  const doClear = useCallback(async () => {
    setBusy(true); setMsg(null);
    try {
      await adminFetch('/api/admin/audit/fallbacks/clear', token, { method: 'POST' });
      setFallbacks([]);
      setMsg({ ok: true, text: '已清空兜底审计缓冲' });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : '清空失败' });
    } finally {
      setBusy(false);
    }
  }, [token]);

  return (
    <div className="space-y-3">
      {msg && <div className={`text-xs ${msg.ok ? 'text-green-400' : 'text-red-400'}`}>{msg.text}</div>}

      <div className={box} style={boxStyle}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-200">
            <ClipboardList className="w-3.5 h-3.5 text-amber-400" /> 兜底审计（缓冲 {fallbacks.length} 条，最新在前）
          </div>
          <div className="flex items-center gap-2">
            <button onClick={load} disabled={busy} className={btnCls}>
              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />} 刷新
            </button>
            <button onClick={doClear} disabled={busy || fallbacks.length === 0} className={dangerBtnCls}>
              <Trash2 className="w-3.5 h-3.5" /> 清空
            </button>
          </div>
        </div>

        {fallbacks.length === 0 ? (
          <div className="text-[11px] text-slate-500">
            暂无兜底记录。前端引擎实际触发兜底策略（DEM 降级、合成龙脉、瓦片回退等）后自动采样上报。
          </div>
        ) : (
          <div className="max-h-96 overflow-y-auto">
            <table className="w-full text-[11px] text-slate-300">
              <thead>
                <tr className="text-left text-slate-500 border-b border-theme/40">
                  <th className="py-1 pr-2 font-normal whitespace-nowrap">时间</th>
                  <th className="py-1 pr-2 font-normal">模块</th>
                  <th className="py-1 pr-2 font-normal">触发原因</th>
                  <th className="py-1 pr-2 font-normal">兜底策略</th>
                  <th className="py-1 pr-2 font-normal text-right">次数</th>
                  <th className="py-1 font-normal">细节</th>
                </tr>
              </thead>
              <tbody>
                {fallbacks.map(f => (
                  <tr key={f.id} className="border-b border-theme/20 align-top">
                    <td className="py-1.5 pr-2 text-slate-500 whitespace-nowrap">{fmtDate(f.ts)}</td>
                    <td className={`py-1.5 pr-2 font-mono whitespace-nowrap ${MODULE_COLOR[f.module] ?? 'text-slate-300'}`}>{f.module}</td>
                    <td className="py-1.5 pr-2">{f.reason}</td>
                    <td className="py-1.5 pr-2">{f.fallback}</td>
                    <td className="py-1.5 pr-2 text-right text-amber-300 font-mono">{f.count}</td>
                    <td className="py-1.5 text-slate-500">{f.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="text-[10px] text-slate-500">
          兜底审计用于发现引擎降级路径并迭代修复（如九宫伪算法 g53 替换后应消除 jiugong-yunstar 记录）。
          服务端缓冲随进程重启清空；detail 仅含算法/数据面描述，不含用户隐私。
        </p>
      </div>
    </div>
  );
};

export default FallbackAuditTab;
