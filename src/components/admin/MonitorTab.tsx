/**
 * 后台实时监视 Tab — 运行时请求流水 / 错误 / 慢请求 / LLM 调用聚合
 *
 * 数据源（ADMIN_TOKEN 鉴权，3s 轮询）：
 *   - /api/admin/logs/summary：窗口聚合（5xx/4xx/慢请求/LLM 失败/路径分布）
 *   - /api/admin/logs/activity：请求流水（?type/status/path 过滤）
 *
 * 用途：前台逐个模块测试时，实时观察请求是否 4xx/5xx、是否超时、LLM 是否失败。
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity, AlertTriangle, CheckCircle2, Loader2, RefreshCw,
  ScrollText, Timer, XCircle, Cpu,
} from 'lucide-react';
import {
  useAdminToken, adminFetch, box, boxStyle, btnCls,
  type ActivityLogRow, type ActivitySummary,
} from './shared';

const fmtTime = (ms: number): string => new Date(ms).toLocaleTimeString('zh-CN', { hour12: false });
const fmtDate = (ms: number): string => new Date(ms).toLocaleString('zh-CN', { hour12: false });

/** 状态码着色 */
function statusCls(st: number | undefined): string {
  if (st === undefined) return 'text-slate-400';
  if (st >= 500) return 'text-red-400 font-medium';
  if (st >= 400) return 'text-amber-300 font-medium';
  if (st >= 300) return 'text-sky-300';
  return 'text-green-400';
}

const MonitorTab: React.FC = () => {
  const token = useAdminToken();
  const [summary, setSummary] = useState<ActivitySummary | null>(null);
  const [rows, setRows] = useState<ActivityLogRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [auto, setAuto] = useState(true);
  const [filters, setFilters] = useState({ type: '', status: '', path: '' });
  const lastRefresh = useRef<number>(0);

  const load = useCallback(async () => {
    setBusy(true);
    try {
      const params = new URLSearchParams();
      if (filters.type) params.set('type', filters.type);
      if (filters.status) params.set('status', filters.status);
      if (filters.path) params.set('path', filters.path);
      params.set('limit', '200');
      const [b, s] = await Promise.all([
        adminFetch(`/api/admin/logs/activity?${params}`, token),
        adminFetch('/api/admin/logs/summary', token),
      ]);
      setRows(b.logs ?? []);
      setSummary(s.summary ?? null);
      setErr(null);
      lastRefresh.current = Date.now();
    } catch (e) {
      setErr(e instanceof Error ? e.message : '加载失败');
    } finally {
      setBusy(false);
    }
  }, [token, filters.type, filters.status, filters.path]);

  useEffect(() => {
    void load();
    const timer = setInterval(() => { if (auto) void load(); }, 3000);
    return () => clearInterval(timer);
  }, [load, auto]);

  const sum = summary;
  const statCards = [
    { label: '请求量', value: sum?.requests ?? 0, cls: 'text-slate-100', icon: Activity },
    { label: '5xx 错误', value: sum?.errors5xx ?? 0, cls: (sum?.errors5xx ?? 0) > 0 ? 'text-red-400' : 'text-green-400', icon: XCircle },
    { label: '4xx', value: sum?.errors4xx ?? 0, cls: (sum?.errors4xx ?? 0) > 0 ? 'text-amber-300' : 'text-green-400', icon: AlertTriangle },
    { label: '慢请求(>2s)', value: sum?.slowCount ?? 0, cls: (sum?.slowCount ?? 0) > 0 ? 'text-amber-300' : 'text-green-400', icon: Timer },
    { label: 'LLM 调用', value: sum?.llmTotal ?? 0, cls: 'text-slate-100', icon: Cpu },
    { label: 'LLM 失败', value: sum?.llmFailed ?? 0, cls: (sum?.llmFailed ?? 0) > 0 ? 'text-red-400' : 'text-green-400', icon: XCircle },
  ];

  return (
    <div className="space-y-3">
      {err && <div className="text-xs text-red-400">{err}</div>}

      {/* 统计卡 */}
      <div className="grid grid-cols-3 md:grid-cols-6 gap-2">
        {statCards.map((c) => (
          <div key={c.label} className="rounded-lg bg-slate-900/60 border border-slate-800 p-2.5">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
              <c.icon size={12} /> {c.label}
            </div>
            <div className={`text-lg font-semibold ${c.cls}`}>{c.value}</div>
          </div>
        ))}
      </div>

      {/* 工具条 */}
      <div className="flex flex-wrap items-center gap-2">
        <input
          value={filters.type}
          onChange={(e) => setFilters((f) => ({ ...f, type: e.target.value }))}
          placeholder="类型 (request/calc/map...)"
          className="rounded-md bg-slate-900/70 border border-slate-700 px-2 py-1 text-xs w-40"
        />
        <input
          value={filters.status}
          onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
          placeholder="状态 (500/404...)"
          className="rounded-md bg-slate-900/70 border border-slate-700 px-2 py-1 text-xs w-24"
        />
        <input
          value={filters.path}
          onChange={(e) => setFilters((f) => ({ ...f, path: e.target.value }))}
          placeholder="路径关键字 (/api/analyze)"
          className="rounded-md bg-slate-900/70 border border-slate-700 px-2 py-1 text-xs w-44"
        />
        <button className={btnCls} onClick={() => void load()} disabled={busy}>
          {busy ? <Loader2 size={12} className="animate-spin" /> : <RefreshCw size={12} />} 刷新
        </button>
        <label className="flex items-center gap-1.5 text-xs text-slate-400 cursor-pointer ml-2">
          <input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} className="accent-indigo-500" />
          自动轮询(3s)
        </label>
        <span className="ml-auto text-[11px] text-slate-500">
          {lastRefresh.current ? `最近刷新 ${fmtTime(lastRefresh.current)}` : ''}
        </span>
      </div>

      {/* 请求流水 */}
      <div className={box} style={boxStyle}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-200">
            <ScrollText size={13} className="text-indigo-300" /> 请求流水（最近 {rows.length} 条）
          </div>
        </div>
        <div className="max-h-96 overflow-auto rounded-md border border-slate-800">
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-slate-900 text-slate-400">
              <tr>
                <th className="text-left px-2 py-1.5">时间</th>
                <th className="text-left px-2 py-1.5">路径</th>
                <th className="text-right px-2 py-1.5">状态</th>
                <th className="text-right px-2 py-1.5">耗时</th>
                <th className="text-left px-2 py-1.5">用户</th>
                <th className="text-left px-2 py-1.5">IP</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => {
                const slow = (r.durationMs ?? 0) > 2000;
                const isErr = (r.status ?? 0) >= 400;
                return (
                  <tr key={`${r.ts}-${i}`} className={`border-t border-slate-800/60 ${isErr ? 'bg-red-950/20' : slow ? 'bg-amber-950/15' : ''}`}>
                    <td className="px-2 py-1 whitespace-nowrap text-slate-400">{fmtTime(r.ts)}</td>
                    <td className="px-2 py-1 font-mono text-[11px] text-slate-300 break-all">{r.path ?? r.type ?? ''}</td>
                    <td className={`px-2 py-1 text-right ${statusCls(r.status)}`}>{r.status ?? '-'}</td>
                    <td className={`px-2 py-1 text-right ${slow ? 'text-amber-300' : 'text-slate-400'}`}>
                      {r.durationMs != null ? `${r.durationMs}ms` : '-'}
                    </td>
                    <td className="px-2 py-1 text-slate-400">{r.userId ?? '-'}</td>
                    <td className="px-2 py-1 text-slate-500">{r.ip ?? '-'}</td>
                  </tr>
                );
              })}
              {rows.length === 0 && (
                <tr><td colSpan={6} className="px-2 py-4 text-center text-slate-500">暂无请求日志（等待前台操作…）</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 错误 + 慢请求 TOP */}
      <div className="grid md:grid-cols-2 gap-3">
        <div className={box} style={boxStyle}>
          <div className="flex items-center gap-1.5 text-xs font-medium text-red-300 mb-2">
            <XCircle size={13} /> 错误请求 TOP
          </div>
          {sum && sum.errorTop.length === 0 && (
            <div className="flex items-center gap-1.5 text-xs text-green-400"><CheckCircle2 size={12} /> 窗口内无 4xx/5xx</div>
          )}
          <div className="space-y-1.5 max-h-52 overflow-auto">
            {sum?.errorTop.map((r, i) => (
              <div key={`e-${r.ts}-${i}`} className="flex items-center gap-2 text-xs rounded bg-slate-900/60 px-2 py-1">
                <span className="text-red-400 font-medium w-8">{r.status}</span>
                <span className="font-mono text-[11px] text-slate-300 flex-1 break-all">{r.path}</span>
                <span className="text-slate-500 whitespace-nowrap">{fmtTime(r.ts)}</span>
              </div>
            ))}
          </div>
        </div>
        <div className={box} style={boxStyle}>
          <div className="flex items-center gap-1.5 text-xs font-medium text-amber-300 mb-2">
            <Timer size={13} /> 慢请求 TOP（{'>'}2s）
          </div>
          {sum && sum.slowTop.length === 0 && (
            <div className="flex items-center gap-1.5 text-xs text-green-400"><CheckCircle2 size={12} /> 窗口内无慢请求</div>
          )}
          <div className="space-y-1.5 max-h-52 overflow-auto">
            {sum?.slowTop.map((r, i) => (
              <div key={`s-${r.ts}-${i}`} className="flex items-center gap-2 text-xs rounded bg-slate-900/60 px-2 py-1">
                <span className="text-amber-300 font-medium w-16">{r.durationMs}ms</span>
                <span className="font-mono text-[11px] text-slate-300 flex-1 break-all">{r.path}</span>
                <span className="text-slate-500 whitespace-nowrap">{fmtTime(r.ts)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* LLM 调用 */}
      <div className={box} style={boxStyle}>
        <div className="flex items-center gap-1.5 text-xs font-medium text-slate-200 mb-2">
          <Cpu size={13} className="text-purple-300" /> LLM 调用（窗口内 {sum?.llmTotal ?? 0} 次，失败 {sum?.llmFailed ?? 0}）
        </div>
        <div className="space-y-1.5 max-h-48 overflow-auto">
          {sum?.llmErrors.map((c, i) => (
            <div key={`l-${c.ts}-${i}`} className="rounded bg-red-950/25 border border-red-900/40 px-2 py-1.5 text-xs">
              <div className="flex items-center gap-2">
                <span className="text-red-400 font-medium">失败</span>
                <span className="text-slate-400">{c.provider ?? 'llm'}</span>
                <span className="text-slate-500">{fmtDate(c.ts)}</span>
                <span className="text-amber-300 ml-auto">{c.durationMs != null ? `${c.durationMs}ms` : ''}</span>
              </div>
              <div className="text-slate-300 mt-0.5 break-all">问：{c.message ?? ''}</div>
              <div className="text-red-300/80 mt-0.5 break-all">错：{c.error}</div>
            </div>
          ))}
          {sum && sum.llmTotal === 0 && (
            <div className="text-xs text-slate-500">窗口内无 LLM 调用</div>
          )}
          {sum && sum.llmTotal > 0 && sum.llmErrors.length === 0 && (
            <div className="flex items-center gap-1.5 text-xs text-green-400"><CheckCircle2 size={12} /> 全部成功</div>
          )}
        </div>
      </div>
    </div>
  );
};

export default MonitorTab;
