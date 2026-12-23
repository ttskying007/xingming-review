/**
 * R10 后台管理 — API 管理 Tab
 *
 * 服务端端点清单（搜索过滤）+ 限流快照 + 引擎健康（与总览 Tab 数据同源 /api/admin/api-catalog）。
 */

import React, { useCallback, useEffect, useState } from 'react';
import { Braces, Search, RefreshCw, Loader2, Gauge, Activity } from 'lucide-react';
import {
  useAdminToken, adminFetch, box, boxStyle, inputCls, btnCls, type ApiCatalogView,
} from './shared';

const METHOD_COLOR: Record<string, string> = {
  GET: 'text-green-400',
  POST: 'text-amber-300',
};

const ApiTab: React.FC = () => {
  const token = useAdminToken();
  const [catalog, setCatalog] = useState<ApiCatalogView | null>(null);
  const [q, setQ] = useState('');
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

  const needle = q.trim().toLowerCase();
  const filtered = (catalog?.endpoints ?? []).filter(e =>
    !needle ||
    e.path.toLowerCase().includes(needle) ||
    e.method.toLowerCase().includes(needle) ||
    e.description.includes(needle) ||
    e.guard.toLowerCase().includes(needle),
  );

  return (
    <div className="space-y-3">
      {msg && <div className={`text-xs ${msg.ok ? 'text-green-400' : 'text-red-400'}`}>{msg.text}</div>}

      {/* 端点清单 */}
      <div className={box} style={boxStyle}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-200">
            <Braces className="w-3.5 h-3.5 text-amber-400" /> 服务端端点清单（{filtered.length}/{catalog?.endpoints.length ?? 0}）
          </div>
          <div className="flex gap-2 items-center">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                value={q}
                onChange={e => setQ(e.target.value)}
                placeholder="搜索路径/方法/说明"
                className={`${inputCls} pl-7 w-56`}
              />
            </div>
            <button onClick={load} disabled={busy} className={btnCls}>
              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />} 刷新
            </button>
          </div>
        </div>

        {!catalog ? (
          <div className="text-[11px] text-slate-500">加载中…</div>
        ) : (
          <div className="max-h-96 overflow-y-auto">
            <table className="w-full text-[11px]">
              <thead>
                <tr className="text-slate-500 border-b border-theme/50 text-left sticky top-0 bg-[#0a0a1a]">
                  <th className="py-1.5 pr-2 font-normal">方法</th>
                  <th className="py-1.5 pr-2 font-normal">路径</th>
                  <th className="py-1.5 pr-2 font-normal">模块守卫</th>
                  <th className="py-1.5 pr-2 font-normal">限流</th>
                  <th className="py-1.5 font-normal">说明</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(e => (
                  <tr key={`${e.method}_${e.path}`} className="text-slate-300 border-b border-theme/30 align-top">
                    <td className={`py-1.5 pr-2 font-mono ${METHOD_COLOR[e.method] ?? 'text-slate-400'}`}>{e.method}</td>
                    <td className="py-1.5 pr-2 font-mono text-slate-200">{e.path}</td>
                    <td className="py-1.5 pr-2 text-slate-400">{e.guard}</td>
                    <td className="py-1.5 pr-2 text-slate-400">{e.rateLimit}</td>
                    <td className="py-1.5 text-slate-500">{e.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 限流 + 引擎健康 */}
      {catalog && (
        <div className="grid md:grid-cols-2 gap-3">
          <div className={box} style={boxStyle}>
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-200">
              <Gauge className="w-3.5 h-3.5 text-amber-400" /> 通用限流
            </div>
            <ul className="space-y-1">
              {Object.entries(catalog.rateLimits).map(([k, v]) => (
                <li key={k} className="text-[11px] text-slate-300">
                  <span className="text-amber-300 font-medium">{k}</span> — {v}
                </li>
              ))}
            </ul>
          </div>
          <div className={box} style={boxStyle}>
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-200">
              <Activity className="w-3.5 h-3.5 text-amber-400" /> 引擎健康
            </div>
            <ul className="space-y-1">
              {catalog.engines.map(e => (
                <li key={e.name} className="flex justify-between text-[11px] text-slate-300">
                  <span>{e.name}</span>
                  <span className={e.status === 'ok' ? 'text-green-400' : 'text-red-400'}>
                    {e.status === 'ok' ? '正常' : e.detail ?? '异常'}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
};

export default ApiTab;
