/**
 * 阶段E — 后台管理「授权监管」Tab
 *
 * 码→使用者台账（谁在用哪个授权码）+ 重复使用/越权违规告警。
 * 数据源：GET /api/admin/license/usage + POST /api/admin/license/violations
 * （服务端纯函数引擎见 server/license_usage_audit.ts）。
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw, AlertTriangle, ShieldAlert, Loader2 } from 'lucide-react';
import { useAdminToken, adminFetch, box, boxStyle, inputCls, btnCls } from './shared';

interface CodeUsageView {
  code: string;
  modules: string[];
  usedCount: number;
  deviceCount: number;
  userCount: number;
  firstUsedAt: number;
  lastUsedAt: number;
  users: { deviceId: string; userId?: string; userName?: string; redeemedAt: number }[];
}
interface UsageViolation {
  kind: 'repeated' | 'unauthorized';
  code?: string;
  module?: string;
  userId?: string;
  deviceId?: string;
  at?: number;
  detail: string;
}

const fmt = (t?: number) => (t ? new Date(t).toLocaleString('zh-CN') : '—');

const LicenseUsageTab: React.FC = () => {
  const token = useAdminToken();
  const [usage, setUsage] = useState<CodeUsageView[]>([]);
  const [repeated, setRepeated] = useState<UsageViolation[]>([]);
  const [unauthorized, setUnauthorized] = useState<UsageViolation[]>([]);
  const [busy, setBusy] = useState(false);
  const [eventsJson, setEventsJson] = useState('');
  const [msg, setMsg] = useState('');
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reqIdRef = useRef(0);

  const load = useCallback(async () => {
    const id = ++reqIdRef.current;
    setBusy(true);
    setMsg('');
    // JSON 解析与请求解耦：非法输入仅刷新 usage，violations 跳过并提示
    let events: unknown[] = [];
    let jsonInvalid = false;
    if (eventsJson.trim()) {
      try {
        const parsed: unknown = JSON.parse(eventsJson);
        if (Array.isArray(parsed)) events = parsed;
        else jsonInvalid = true;
      } catch {
        jsonInvalid = true;
      }
    }
    try {
      const u = await adminFetch('/api/admin/license/usage', token);
      if (id !== reqIdRef.current) return; // 过期响应丢弃
      setUsage(u.usage ?? []);
      if (jsonInvalid) {
        setMsg('⚠ 越权事件 JSON 非法，仅刷新台账');
      } else {
        const v = await adminFetch('/api/admin/license/violations', token, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ events }),
        });
        if (id !== reqIdRef.current) return;
        setRepeated(v.repeated ?? []);
        setUnauthorized(v.unauthorized ?? []);
      }
    } catch (e) {
      if (id !== reqIdRef.current) return;
      setMsg(e instanceof Error ? e.message : String(e));
    } finally {
      if (id === reqIdRef.current) setBusy(false);
    }
  }, [token, eventsJson]);

  // 防抖 400ms：避免每击键触发 usage + violations 双请求（初挂载同样经防抖后执行）
  useEffect(() => {
    debounceRef.current = setTimeout(() => void load(), 400);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [load]);

  // 手动刷新：取消待执行的防抖定时器，避免与防抖触发重复请求
  const refresh = () => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    void load();
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <ShieldAlert className="w-4 h-4 text-amber-400" />
        <h3 className="text-sm font-bold">授权码使用监管</h3>
        <button
          onClick={refresh}
          disabled={busy}
          className={btnCls}
        >
          {busy ? <Loader2 className="w-3 h-3 inline mr-1 animate-spin" /> : <RefreshCw className="w-3 h-3 inline mr-1" />}刷新
        </button>
      </div>
      {msg && <div className="text-[11px] text-red-400">{msg}</div>}

      {repeated.length + unauthorized.length > 0 && (
        <div className={box} style={{ ...boxStyle, borderColor: 'rgba(248,113,113,.4)' }}>
          <div className="text-xs font-bold text-red-400 mb-1">⚠ 违规告警（{repeated.length + unauthorized.length}）</div>
          <div className="space-y-1">
            {[...repeated, ...unauthorized].map((v, i) => (
              <div key={i} className="text-[11px] text-red-300 flex gap-1.5">
                <AlertTriangle className="w-3 h-3 mt-0.5 shrink-0" />
                <span>{v.detail}{v.at ? `（${fmt(v.at)}）` : ''}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className={box} style={boxStyle}>
        <div className="text-xs font-bold text-slate-200 mb-2">授权码使用台账（{usage.length} 码）</div>
        <div className="overflow-x-auto">
          <table className="w-full text-[11px]">
            <thead>
              <tr className="text-slate-500 text-left">
                <th className="py-1 pr-2">授权码</th>
                <th className="py-1 pr-2">模块</th>
                <th className="py-1 pr-2">核销</th>
                <th className="py-1 pr-2">设备</th>
                <th className="py-1 pr-2">用户</th>
                <th className="py-1 pr-2">最后使用</th>
                <th className="py-1 pr-2">使用者</th>
              </tr>
            </thead>
            <tbody>
              {usage.length === 0 && !busy && (
                <tr><td colSpan={7} className="py-3 text-center text-slate-500">暂无核销记录。</td></tr>
              )}
              {usage.map((u, i) => (
                <tr key={i} className="border-t border-theme/40 align-top">
                  <td className="py-1.5 pr-2 font-mono text-amber-300">{u.code}</td>
                  <td className="py-1.5 pr-2">{u.modules.join('+')}</td>
                  <td className="py-1.5 pr-2">{u.usedCount}</td>
                  <td className="py-1.5 pr-2">{u.deviceCount}</td>
                  <td className="py-1.5 pr-2">{u.userCount}</td>
                  <td className="py-1.5 pr-2">{fmt(u.lastUsedAt)}</td>
                  <td className="py-1.5 pr-2 text-slate-400">
                    {u.users.map((s, j) => (
                      // G7.1：账号显示"用户名（ID）"；账号已删除/未登记时降级显示 ID 并标注
                      <div key={j}>{s.userId ? `账号 ${s.userName ? `${s.userName}（${s.userId}）` : `${s.userId}（未登记姓名）`} / ` : ''}{s.deviceId} @ {fmt(s.redeemedAt)}</div>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className={box} style={boxStyle}>
        <div className="text-xs font-bold text-slate-200 mb-1">越权检测输入（可选）</div>
        <p className="text-[10px] text-slate-500 mb-1">
          粘贴访问事件 JSON 数组 [{'{'}deviceId...module{'}'}]；重复使用检测不依赖此项。后续可由 ModuleGate 锁定拦截点自动上报。
        </p>
        <textarea
          value={eventsJson}
          onChange={e => setEventsJson(e.target.value)}
          placeholder={JSON.stringify([{ at: Date.now(), deviceId: 'd1', userId: 'u1', module: 'bazi' }])}
          className={`${inputCls} w-full h-20 font-mono`}
        />
      </div>
    </div>
  );
};

export default LicenseUsageTab;
