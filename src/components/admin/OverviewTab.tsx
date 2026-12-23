/**
 * R10 后台管理 — 总览 Tab
 *
 * 汇总 /api/admin/api-catalog：引擎健康、配置问题（生产环境阻断/告警）、限流快照。
 */

import React, { useCallback, useEffect, useState } from 'react';
import { Activity, AlertTriangle, Gauge, RefreshCw, Loader2 } from 'lucide-react';
import { useAdminToken, adminFetch, box, boxStyle, btnCls, type ApiCatalogView } from './shared';

const OverviewTab: React.FC = () => {
  const token = useAdminToken();
  const [catalog, setCatalog] = useState<ApiCatalogView | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    setBusy(true); setMsg(null);
    try {
      const b = await adminFetch('/api/admin/api-catalog', token);
      setCatalog(b);
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : '加载失败' });
    } finally {
      setBusy(false);
    }
  }, [token]);

  useEffect(() => { void load(); }, [load]);

  return (
    <div className="space-y-4">
      {msg && <div className={`text-xs ${msg.ok ? 'text-green-400' : 'text-red-400'}`}>{msg.text}</div>}

      {/* 引擎健康 */}
      <div className={box} style={boxStyle}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-200">
            <Activity className="w-3.5 h-3.5 text-amber-400" /> 引擎健康
          </div>
          <button onClick={load} disabled={busy} className={btnCls}>
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />} 刷新
          </button>
        </div>
        {!catalog ? (
          <div className="text-[11px] text-slate-500">加载中…</div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
            {catalog.engines.map(e => (
              <div key={e.name} className="flex items-center justify-between rounded-lg bg-theme-inset/60 border border-theme/60 px-3 py-2">
                <span className="text-[11px] text-slate-300">{e.name}</span>
                <span className={`text-[10px] font-medium ${e.status === 'ok' ? 'text-green-400' : 'text-red-400'}`}>
                  {e.status === 'ok' ? '正常' : e.detail ?? '异常'}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 配置检查 */}
      <div className={box} style={boxStyle}>
        <div className="flex items-center gap-1.5 text-xs font-medium text-slate-200">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-400" /> 配置检查（生产环境）
        </div>
        {!catalog ? (
          <div className="text-[11px] text-slate-500">加载中…</div>
        ) : catalog.configIssues.length === 0 ? (
          <div className="text-[11px] text-green-400">生产配置无阻断项。</div>
        ) : (
          <ul className="space-y-1">
            {catalog.configIssues.map(iss => (
              <li key={iss.code} className={`text-[11px] ${iss.level === 'blocker' ? 'text-red-400' : 'text-amber-300'}`}>
                [{iss.code}] {iss.message}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* 限流快照 */}
      <div className={box} style={boxStyle}>
        <div className="flex items-center gap-1.5 text-xs font-medium text-slate-200">
          <Gauge className="w-3.5 h-3.5 text-amber-400" /> 通用限流配置（进程级静态，重启后调整生效）
        </div>
        {catalog && (
          <ul className="space-y-1">
            {Object.entries(catalog.rateLimits).map(([k, v]) => (
              <li key={k} className="text-[11px] text-slate-300">
                <span className="text-amber-300 font-medium">{k}</span> — {v}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

export default OverviewTab;
