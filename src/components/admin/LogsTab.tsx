/**
 * R10 后台管理 — 操作日志 Tab
 *
 * 管理操作审计（grant/revoke/reset-password/set-status/generate-codes/toggle-module），
 * 数据源 /api/admin/audit-logs（倒序，limit 默认 100）。
 */

import React, { useCallback, useEffect, useState } from 'react';
import { ScrollText, RefreshCw, Loader2 } from 'lucide-react';
import {
  useAdminToken, adminFetch, box, boxStyle, btnCls, type AuditLogView,
} from './shared';

const ACTION_COLOR: Record<string, string> = {
  grant: 'text-green-400',
  revoke: 'text-red-400',
  'reset-password': 'text-amber-300',
  'set-status': 'text-amber-300',
  'generate-codes': 'text-sky-300',
  'toggle-module': 'text-purple-300',
  'unlock-login': 'text-cyan-300',
};

const ACTION_LABELS: Record<string, string> = {
  grant: '补发授权',
  revoke: '撤销授权',
  'reset-password': '重置密码',
  'set-status': '账号状态',
  'generate-codes': '生成兑换码',
  'toggle-module': '模块启停',
  'unlock-login': '解锁登录',
};

const fmtDate = (ms: number): string => new Date(ms).toLocaleString('zh-CN', { hour12: false });

const LogsTab: React.FC = () => {
  const token = useAdminToken();
  const [logs, setLogs] = useState<AuditLogView[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    setBusy(true); setMsg(null);
    try {
      const b = await adminFetch('/api/admin/audit-logs?limit=200', token);
      setLogs(b.logs ?? []);
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : '加载失败' });
    } finally {
      setBusy(false);
    }
  }, [token]);

  useEffect(() => { void load(); }, [load]);

  return (
    <div className="space-y-3">
      {msg && <div className={`text-xs ${msg.ok ? 'text-green-400' : 'text-red-400'}`}>{msg.text}</div>}

      <div className={box} style={boxStyle}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-200">
            <ScrollText className="w-3.5 h-3.5 text-amber-400" /> 管理操作审计（最近 {logs.length} 条）
          </div>
          <button onClick={load} disabled={busy} className={btnCls}>
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />} 刷新
          </button>
        </div>

        {logs.length === 0 ? (
          <div className="text-[11px] text-slate-500">暂无操作记录。</div>
        ) : (
          <div className="max-h-96 overflow-y-auto space-y-1">
            {logs.map(l => (
              <div key={l.id} className="flex items-center justify-between text-[11px] text-slate-300 border-b border-theme/30 py-1">
                <span className="text-slate-500 whitespace-nowrap">{fmtDate(l.at)}</span>
                <span className={`font-medium ${ACTION_COLOR[l.action] ?? 'text-slate-300'}`}>
                  {ACTION_LABELS[l.action] ?? l.action}
                </span>
                <span className="font-mono text-slate-400 truncate max-w-[160px]">{l.target}</span>
                <span className="text-slate-500 truncate flex-1 text-right pl-2">{l.detail}</span>
              </div>
            ))}
          </div>
        )}
        <p className="text-[10px] text-slate-500">审计日志随主数据落库（环形截断 5000 条），含操作类型/对象/描述。</p>
      </div>
    </div>
  );
};

export default LogsTab;
